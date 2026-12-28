import api from "./api";
import { loadSharedList, saveSharedList } from "./sharedListCache";
import { loadSongFromTexts } from "./songTextsCache";
import { loadSong as loadSavedSong, saveSong } from "./songCache";
import { run, withTimeout } from "./deviceDb";

// A bad connection must not hold the service: after this, what is on the device is used.
const WAIT = { timeout: 10000 };

/** The song from the API (kept for next time) or, without internet, from the device. */
async function loadSong(id) {
  try {
    const { data } = await api.get(`/SongBookMap/${id}/Details`, WAIT);
    saveSong(id, data);
    return data;
  } catch {
    return (await loadSavedSong(id)) || loadSongFromTexts(id);
  }
}

async function songsOfList(id) {
  try {
    const { data } = await api.get(`/SongBookMapList/${id}`, WAIT);
    saveSharedList(id, data);
    return data.songs.map((item) => item.song);
  } catch {
    const saved = await loadSharedList(id);
    return saved ? saved.songs.map((item) => item.song) : [];
  }
}

function songsOfMyList() {
  const saved = JSON.parse(localStorage.getItem("servicePraisesList") || "[]");
  return Promise.all(saved.map((song) => loadSong(song.songBookMapId)));
}

/** The songs to project, in order: ?song=<id>, ?list=<shared list id> or ?mine=1. */
export async function loadSongs(params) {
  let songs = [];
  if (params.get("song")) songs = [await loadSong(params.get("song"))];
  else if (params.get("list")) songs = await songsOfList(params.get("list"));
  else if (params.get("mine")) songs = await songsOfMyList();
  return songs.filter(Boolean);
}

// ---------------------------------------------------------------- the two windows

/**
 * Between the control window and the projector window, both of this browser. The control
 * window sends what to show; the projector sends "hello" (opened), "bye" and the keys
 * pressed on it. Never null: without support in the browser, sends nothing.
 */
export function openChannel(onMessage) {
  if (typeof BroadcastChannel === "undefined") return { send() {}, close() {} };
  const channel = new BroadcastChannel("mcc-present");
  channel.onmessage = (event) => onMessage(event.data);
  return { send: (message) => channel.postMessage(message), close: () => channel.close() };
}

/** What a key does, the same in both windows. Slide remotes send Page Up / Page Down. */
export function actionOfKey(event) {
  if (event.ctrlKey || event.altKey || event.metaKey) return null;
  const { key, target } = event;
  const tag = target?.tagName;
  if (tag === "INPUT" && target.type !== "range") return null;
  if ((key === " " || key === "Enter") && tag === "BUTTON") return null; // presses the button
  if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(key)) return "next";
  if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(key)) return "previous";
  if (["b", "B", "."].includes(key)) return "black";
  return null;
}

/**
 * Opens the projector window, on the second screen when the browser can tell where it is
 * (Chrome and Edge ask for permission). False when the browser blocked it.
 */
export async function openProjector() {
  let place = "width=1280,height=720";
  try {
    if (window.screen.isExtended && window.getScreenDetails) {
      const { screens, currentScreen } = await window.getScreenDetails();
      const other = screens.find((screen) => screen !== currentScreen);
      if (other) {
        place = `left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight}`;
      }
    }
  } catch {
    // Not allowed: opens here, to be dragged to the projector.
  }
  return Boolean(window.open("/present/screen", "mcc-projector", `popup,${place}`));
}

// ---------------------------------------------------------------- background image

// A picture chosen in place of the church's. Kept on this computer only (IndexedDB), for the next services.
const BACKGROUND = "presentBackground";
export const NO_BACKGROUND = { image: null, dim: 0.5 };
const MAX_SIDE = 1920;

export async function loadBackground() {
  try {
    const saved = await withTimeout(
      run(["cache"], "readonly", ({ cache }) => cache.get(BACKGROUND))
    );
    return saved || NO_BACKGROUND;
  } catch {
    return NO_BACKGROUND;
  }
}

/** { image: Blob or null, dim: 0 (as it is) to 1 (black) }. False when it could not be kept. */
export async function saveBackground(background) {
  try {
    await run(["cache"], "readwrite", ({ cache }) => cache.put(background, BACKGROUND));
    return true;
  } catch {
    return false;
  }
}

/** A chosen picture, no larger than the projector needs. Throws if it is not a picture. */
export async function readImage(file) {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("empty"))), "image/jpeg", 0.88)
  );
}
