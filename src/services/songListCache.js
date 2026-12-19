// Keeps a copy of the song list on the device (IndexedDB), so the list can be shown
// right away on the next visit and still works without internet.
//
// Every function here fails quietly: if IndexedDB is missing (old browser, some private
// modes) or broken, the page simply works as before, loading the list from the API.

import { run, withTimeout } from "./deviceDb";

const KEY = "songListSummary";

// Bump this when the shape of the saved list changes (for example, the API returns
// different fields). Copies saved with another number are ignored and replaced.
export const FORMAT_VERSION = 1;

/** The saved song list, or null if there is none (or it can't be read). */
export async function loadSongList() {
  try {
    const saved = await withTimeout(
      run(["cache"], "readonly", ({ cache }) => cache.get(KEY))
    );
    if (
      !saved ||
      saved.formatVersion !== FORMAT_VERSION ||
      !Array.isArray(saved.songs)
    ) {
      return null;
    }
    return saved.songs;
  } catch {
    return null;
  }
}

/** Saves the song list as it came from the API. */
export async function saveSongList(songs) {
  try {
    await withTimeout(
      run(["cache"], "readwrite", ({ cache }) =>
        cache.put(
          { formatVersion: FORMAT_VERSION, savedAt: Date.now(), songs },
          KEY
        )
      )
    );
  } catch {
    // Not saved: the next visit loads from the API, as before.
  }
}
