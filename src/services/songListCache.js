// Keeps a copy of the song list on the device (IndexedDB), so the list can be shown
// right away on the next visit and still works without internet.
//
// Every function here fails quietly: if IndexedDB is missing (old browser, some private
// modes) or broken, the page simply works as before, loading the list from the API.

const DB_NAME = "mcc";
const DB_VERSION = 1;
const STORE = "cache";
const KEY = "songListSummary";

// Bump this when the shape of the saved list changes (for example, the API returns
// different fields). Copies saved with another number are ignored and replaced.
export const FORMAT_VERSION = 1;

// A broken IndexedDB can hang instead of failing; never make the page wait on it.
const TIMEOUT_MS = 1500;

function withTimeout(promise) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(null), TIMEOUT_MS)),
  ]);
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function run(mode, action) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = action(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(request.result);
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      })
  );
}

/** The saved song list, or null if there is none (or it can't be read). */
export async function loadSongList() {
  try {
    const saved = await withTimeout(run("readonly", (store) => store.get(KEY)));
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
      run("readwrite", (store) =>
        store.put(
          { formatVersion: FORMAT_VERSION, savedAt: Date.now(), songs },
          KEY
        )
      )
    );
  } catch {
    // Not saved: the next visit loads from the API, as before.
  }
}
