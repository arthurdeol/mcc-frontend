// Keeps songs (lyrics, chords and their files) on the device (IndexedDB):
//  - every song the person opens, so it opens at once next time and works offline;
//  - the songs of the service list (❤️) and of an opened shared list, downloaded ahead,
//    so the whole service works without internet.
//
// Songs with files can weigh more than 1 MB each, so the cache has a size limit: when it
// is exceeded, the songs used longest ago go first. Songs in the service list stay.
//
// Every function fails quietly: without IndexedDB the site works as before.

import { run, withTimeout } from "./deviceDb";

const API = "https://mccapi.up.railway.app";

// Bump when the shape of a saved song changes; songs saved with another number are ignored.
export const FORMAT_VERSION = 1;
export const MAX_BYTES = 100 * 1024 * 1024;

/** The saved song, or null. */
export async function loadSong(id) {
  try {
    const saved = await withTimeout(
      run(["songs"], "readonly", ({ songs }) => songs.get(id))
    );
    if (!saved || saved.formatVersion !== FORMAT_VERSION) return null;
    return saved.song;
  } catch {
    return null;
  }
}

/** Saves a song as it came from GET /SongBookMap/{id}/Get and marks it as just used. */
export async function saveSong(id, song) {
  try {
    const size = JSON.stringify(song).length;
    await withTimeout(
      run(["songs", "songMeta"], "readwrite", ({ songs, songMeta }) => {
        songs.put({ formatVersion: FORMAT_VERSION, song }, id);
        songMeta.put({ size, usedAt: Date.now() }, id);
      })
    );
    await pruneSongs();
  } catch {
    // Not saved (no IndexedDB, or the device is full): works online as before.
  }
}

async function isSaved(id) {
  try {
    const meta = await withTimeout(
      run(["songMeta"], "readonly", ({ songMeta }) => songMeta.get(id))
    );
    return Boolean(meta);
  } catch {
    return false;
  }
}

function serviceListIds() {
  try {
    const list = JSON.parse(localStorage.getItem("servicePraisesList") || "[]");
    return new Set(list.map((p) => p.songBookMapId));
  } catch {
    return new Set();
  }
}

/**
 * Which saved songs to remove so the total fits maxBytes: the ones used longest ago
 * first, never the ones in `keep` (the service list).
 * `saved` is a list of { id, size, usedAt }.
 */
export function songsToRemove(saved, keep, maxBytes) {
  let total = saved.reduce((sum, s) => sum + s.size, 0);
  const toRemove = [];
  for (const s of saved
    .filter((s) => !keep.has(s.id))
    .sort((a, b) => a.usedAt - b.usedAt)) {
    if (total <= maxBytes) break;
    toRemove.push(s.id);
    total -= s.size;
  }
  return toRemove;
}

/** Removes the songs used longest ago until the cache fits MAX_BYTES (service list stays). */
export async function pruneSongs(maxBytes = MAX_BYTES) {
  try {
    const all = await withTimeout(
      run(["songMeta"], "readonly", ({ songMeta }) => {
        const out = [];
        songMeta.openCursor().onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor) {
            out.push({ id: cursor.key, ...cursor.value });
            cursor.continue();
          }
        };
        return out;
      }),
      []
    );
    const toRemove = songsToRemove(all, serviceListIds(), maxBytes);
    if (toRemove.length === 0) return;
    await withTimeout(
      run(["songs", "songMeta"], "readwrite", ({ songs, songMeta }) => {
        for (const id of toRemove) {
          songs.delete(id);
          songMeta.delete(id);
        }
      })
    );
  } catch {
    // Nothing removed; tried again on the next save.
  }
}

const downloading = new Set();

/**
 * Downloads, one at a time and in the background, the songs not saved yet.
 * Skipped without internet or when the phone asks to save data.
 */
export async function prefetchSongs(ids) {
  // Nowhere to save them: downloading would only waste data.
  if (typeof indexedDB === "undefined") return;
  if (typeof navigator !== "undefined") {
    if (navigator.onLine === false) return;
    if (navigator.connection && navigator.connection.saveData) return;
  }
  for (const id of ids) {
    if (!id || downloading.has(id)) continue;
    downloading.add(id);
    try {
      if (await isSaved(id)) continue;
      const res = await fetch(`${API}/SongBookMap/${id}/Get`);
      if (!res.ok) continue;
      await saveSong(id, await res.json());
    } catch {
      // Offline or API down: tried again next time the list is opened.
    } finally {
      downloading.delete(id);
    }
  }
}
