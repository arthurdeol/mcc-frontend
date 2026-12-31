// Keeps the lyrics and chords texts of every song on the device (IndexedDB), from
// GET /SongBookMap/Texts, so any song's text opens without internet, even one never
// opened before. Together with the saved song list (songListCache.js) it is enough to
// show a song as text.
//
// Downloaded in the background each time the site opens; with the API's ETag the check
// costs ~100 bytes when nothing changed. Every function fails quietly.

import { run, withTimeout } from "./deviceDb";
import { loadSongList } from "./songListCache";
import { API_URL } from "../config";

const API = API_URL;
const KEY = "songTexts";

// Bump when the shape of the saved texts changes; copies with another number are ignored.
export const FORMAT_VERSION = 1;

async function loadRaw() {
  try {
    const saved = await withTimeout(
      run(["cache"], "readonly", ({ cache }) => cache.get(KEY))
    );
    if (!saved || saved.formatVersion !== FORMAT_VERSION) return null;
    return saved.text;
  } catch {
    return null;
  }
}

/** The saved texts by song id ({ [id]: { lyrics, chords, slides } }), or null. */
export async function loadSongTexts() {
  const text = await loadRaw();
  if (!text) return null;
  try {
    const byId = {};
    for (const t of JSON.parse(text)) {
      byId[t.songBookMapId] = { lyrics: t.lyrics, chords: t.chords, slides: t.slides };
    }
    return byId;
  } catch {
    return null;
  }
}

/**
 * Downloads the texts and saves them if they changed. Skipped without IndexedDB,
 * without internet or when the phone asks to save data.
 */
export async function syncSongTexts() {
  if (typeof indexedDB === "undefined") return;
  if (typeof navigator !== "undefined") {
    if (navigator.onLine === false) return;
    if (navigator.connection && navigator.connection.saveData) return;
  }
  try {
    const res = await fetch(`${API}/SongBookMap/Texts`);
    if (!res.ok) return;
    const text = await res.text();
    if (text === (await loadRaw())) return; // nothing changed: don't rewrite
    await withTimeout(
      run(["cache"], "readwrite", ({ cache }) =>
        cache.put({ formatVersion: FORMAT_VERSION, savedAt: Date.now(), text }, KEY)
      )
    );
  } catch {
    // Offline or API down: tried again next time the site opens.
  }
}

/**
 * Builds a song for the song page from what is on the device (saved song list + saved
 * texts), for when the song itself can't be fetched (offline). No files: when there is
 * a text, it is shown instead of the file. Null when it is not on the device.
 */
export function songFromTexts(entry, texts) {
  if (!entry || !texts) return null;
  return {
    ...entry,
    lyrics: texts.lyrics || null,
    chords: texts.chords || null,
    slides: texts.slides || null,
    flagLyrics: Boolean(texts.lyrics) || Boolean(entry.flagLyrics),
    flagChords: Boolean(texts.chords) || Boolean(entry.flagChords),
    lyricsPdf: [],
    chordsPdf: [],
    sheetMusicPdf: [],
    gesturesFile: [],
    audioFile: [],
    textsOnly: true,
  };
}

/** The song built from the device (see songFromTexts), or null. */
export async function loadSongFromTexts(id) {
  const [list, texts] = await Promise.all([loadSongList(), loadSongTexts()]);
  const lower = String(id).toLowerCase();
  const entry =
    list && list.find((s) => String(s.songBookMapId).toLowerCase() === lower);
  const textsKey =
    texts && Object.keys(texts).find((k) => k.toLowerCase() === lower);
  return songFromTexts(entry, textsKey ? texts[textsKey] : null);
}
