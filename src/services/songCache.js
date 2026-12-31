// Keeps songs (lyrics, chords and their files) on the device (IndexedDB):
//  - every song the person opens, so it opens at once next time and works offline;
//  - the songs of the service list (❤️) and of an opened shared list, downloaded ahead,
//    so the whole service works without internet.
//
// The song comes from GET /SongBookMap/{id}/Details (texts and the list of its files);
// each file (sheet music, gestures...) is downloaded on its own, when its tab is opened or
// ahead for the service list, and kept in the "songFiles" store with key "songId/fileId".
// Songs saved before that (from GET .../Get) carry the files inside (file.document) and
// keep working.
//
// Files can weigh more than 1 MB each, so the cache has a size limit: when it is
// exceeded, the songs used longest ago go first, with their files. Songs in the service
// list stay.
//
// Every function fails quietly: without IndexedDB the site works as before.

import { run, withTimeout } from "./deviceDb";
import { API_URL } from "../config";
import { isComputer } from "./computer";

const API = API_URL;

// Bump when the shape of a saved song changes; songs saved with another number are ignored.
export const FORMAT_VERSION = 1;
const MB = 1024 * 1024;
/** A computer also keeps the special slides, and their videos have tens of MB each. */
const maxBytesHere = () => (isComputer() ? 600 : 100) * MB;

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

const FILE_LISTS = [
  "lyricsPdf",
  "chordsPdf",
  "sheetMusicPdf",
  "gesturesFile",
  "audioFile",
  "slidePictures",
  "slideVideo", // one file, not a list
];

/** The files of a song that are downloaded on their own (no content inside the song). */
export function filesOf(song) {
  return FILE_LISTS.flatMap((list) => (song && song[list]) || []).filter(
    (file) => file && file.songBookMapFilesId && !file.document
  );
}

/**
 * The files of a song the site shows, so the ones worth downloading and keeping: not
 * the lyrics/chords files when the song is set to show text (flagLyrics/flagChords),
 * not audio (never shown as a file), and the special slides only where there is projection.
 */
export function filesShown(song) {
  return filesOf(song).filter((file) => {
    if (file.fileType === "Audio") return false;
    if (["SlidePicture", "SlideVideo"].includes(file.fileType)) return isComputer();
    if (file.fileType === "Lyrics" && song.flagLyrics) return false;
    if (file.fileType === "Chords" && song.flagChords) return false;
    return true;
  });
}

const fileKey = (songId, fileId) => `${songId}/${fileId}`;
const filesOfSongRange = (songId) =>
  IDBKeyRange.bound(`${songId}/`, `${songId}/\uffff`);

/**
 * Saves a song as it came from GET /SongBookMap/{id}/Details and marks it as just used.
 * Saved files the song no longer shows (replaced, removed, or the song now shows text)
 * are deleted.
 */
export async function saveSong(id, song) {
  try {
    const songSize = JSON.stringify(song).length;
    const fileIds = new Set(filesShown(song).map((f) => f.songBookMapFilesId));
    await withTimeout(
      run(
        ["songs", "songMeta", "songFiles"],
        "readwrite",
        ({ songs, songMeta, songFiles }) => {
          songs.put({ formatVersion: FORMAT_VERSION, song }, id);
          let filesSize = 0;
          songFiles.openCursor(filesOfSongRange(id)).onsuccess = (e) => {
            const cursor = e.target.result;
            if (cursor) {
              const fileId = String(cursor.key).slice(id.length + 1);
              if (fileIds.has(fileId)) filesSize += cursor.value.size || 0;
              else cursor.delete();
              cursor.continue();
            } else {
              songMeta.put(
                { size: songSize + filesSize, songSize, filesSize, usedAt: Date.now() },
                id
              );
            }
          };
        }
      )
    );
    await pruneSongs();
  } catch {
    // Not saved (no IndexedDB, or the device is full): works online as before.
  }
}

/** A saved file of a song (Blob), or null. */
export async function loadSongFile(songId, fileId) {
  try {
    const saved = await withTimeout(
      run(["songFiles"], "readonly", ({ songFiles }) =>
        songFiles.get(fileKey(songId, fileId))
      )
    );
    return saved ? new Blob([saved.data], { type: saved.type }) : null;
  } catch {
    return null;
  }
}

/** Saves a file of a song that is saved (files of songs not saved are not kept). */
export async function saveSongFile(songId, fileId, blob) {
  try {
    const data = await blob.arrayBuffer();
    const size = data.byteLength;
    await withTimeout(
      run(["songMeta", "songFiles"], "readwrite", ({ songMeta, songFiles }) => {
        songMeta.get(songId).onsuccess = (e) => {
          const meta = e.target.result;
          if (!meta) return;
          const key = fileKey(songId, fileId);
          songFiles.get(key).onsuccess = (e2) => {
            const old = e2.target.result;
            const songSize = meta.songSize ?? meta.size;
            const filesSize = (meta.filesSize || 0) - ((old && old.size) || 0) + size;
            songFiles.put({ type: blob.type, data, size }, key);
            songMeta.put(
              { size: songSize + filesSize, songSize, filesSize, usedAt: Date.now() },
              songId
            );
          };
        };
      })
    );
    await pruneSongs();
  } catch {
    // Not saved: downloaded again next time.
  }
}

/**
 * A file of a song (Blob): from the device if saved, otherwise downloaded from the API
 * (GET /SongBookMapFiles/{fileId}/Content) and saved. Rejects offline when not saved.
 */
export async function getSongFile(songId, file) {
  const fileId = file.songBookMapFilesId;
  const saved = await loadSongFile(songId, fileId);
  if (saved) return saved;
  const res = await fetch(addressOf(file));
  if (!res.ok) throw new Error(`File download failed: ${res.status}`);
  const blob = await res.blob();
  saveSongFile(songId, fileId, blob);
  return blob;
}

const addressOf = ({ fileType, songBookMapFilesId }) =>
  fileType === "SlideVideo"
    ? `${API}/SlideVideos/${songBookMapFilesId}`
    : `${API}/SongBookMapFiles/${songBookMapFilesId}/Content`;

async function hasSongFile(songId, fileId) {
  try {
    const count = await withTimeout(
      run(["songFiles"], "readonly", ({ songFiles }) =>
        songFiles.count(fileKey(songId, fileId))
      ),
      0
    );
    return count > 0;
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

/** Removes the songs used longest ago until the cache fits maxBytes (service list stays). */
export async function pruneSongs(maxBytes = maxBytesHere()) {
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
      run(
        ["songs", "songMeta", "songFiles"],
        "readwrite",
        ({ songs, songMeta, songFiles }) => {
          for (const id of toRemove) {
            songs.delete(id);
            songMeta.delete(id);
            songFiles.delete(filesOfSongRange(id));
          }
        }
      )
    );
  } catch {
    // Nothing removed; tried again on the next save.
  }
}

const downloading = new Set();

/**
 * Downloads, one at a time and in the background, the songs not saved yet and the files
 * (sheet music, gestures...) of those songs not saved yet, so they open offline.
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
      let song = await loadSong(id);
      if (!song) {
        const res = await fetch(`${API}/SongBookMap/${id}/Details`);
        if (!res.ok) continue;
        song = await res.json();
        await saveSong(id, song);
      }
      for (const file of filesShown(song)) {
        // Too large to download for who only opens a list: it comes when the song is presented.
        if (file.fileType === "SlideVideo") continue;
        if (await hasSongFile(id, file.songBookMapFilesId)) continue;
        const res = await fetch(addressOf(file));
        if (!res.ok) continue;
        await saveSongFile(id, file.songBookMapFilesId, await res.blob());
      }
    } catch {
      // Offline or API down: tried again next time the list is opened.
    } finally {
      downloading.delete(id);
    }
  }
}
