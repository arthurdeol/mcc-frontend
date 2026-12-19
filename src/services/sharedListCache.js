// Keeps shared lists (/shared-praises-list/:id) on the device (IndexedDB), so a list
// opened once with internet still opens without it. The songs of the list are kept by
// songCache.js. Every function fails quietly: without IndexedDB the page works as before.

import { run, withTimeout } from "./deviceDb";

// Bump when the shape of a saved list changes; lists saved with another number are ignored.
export const FORMAT_VERSION = 1;

const keyFor = (id) => `sharedList:${id}`;

/** The saved shared list, or null. */
export async function loadSharedList(id) {
  try {
    const saved = await withTimeout(
      run(["cache"], "readonly", ({ cache }) => cache.get(keyFor(id)))
    );
    if (!saved || saved.formatVersion !== FORMAT_VERSION) return null;
    return saved.list;
  } catch {
    return null;
  }
}

/** Saves a shared list as it came from GET /SongBookMapList/{id}. */
export async function saveSharedList(id, list) {
  try {
    await withTimeout(
      run(["cache"], "readwrite", ({ cache }) =>
        cache.put(
          { formatVersion: FORMAT_VERSION, savedAt: Date.now(), list },
          keyFor(id)
        )
      )
    );
  } catch {
    // Not saved: works online as before.
  }
}
