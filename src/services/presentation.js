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
 * window sends what to show, and "close"; the projector sends "hello" (opened, and if it is in
 * full screen), "bye" and the keys pressed on it. Never null: without support in the browser, sends nothing.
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

const FULL_SCREEN = "mcc-full-screen";
const PROJECTOR = "mcc-projector";
let projectorWindow = null;

export const isProjectorOpen = () => Boolean(projectorWindow && !projectorWindow.closed);

/** In the projector window: tells the window that opened it where it is, also after a reload. */
export function greetOpener() {
  window.opener?.postMessage(PROJECTOR, window.location.origin);
}

/** In the control window: keeps the projector window that greets it. Returns how to stop. */
export function findProjector() {
  const onMessage = ({ origin, data, source }) => {
    if (origin === window.location.origin && data === PROJECTOR) projectorWindow = source;
  };
  window.addEventListener("message", onMessage);
  return () => window.removeEventListener("message", onMessage);
}

/**
 * Asks the projector window to fill its screen. A browser allows it only from a click or key, and
 * one click is worth one thing: the one that opens the window cannot also do this. So this must be
 * called from another click, which Chrome and Edge let this window hand over ("delegate").
 */
export function askFullScreen() {
  if (!isProjectorOpen()) return;
  try {
    projectorWindow.postMessage(FULL_SCREEN, {
      targetOrigin: window.location.origin,
      delegate: "fullscreen",
    });
  } catch {
    // No click to hand over: the projector window still has its own hint.
  }
}

/** In the projector window: when the control window asks for full screen. Returns how to stop. */
export function onFullScreenAsked(goFullScreen) {
  const onMessage = ({ origin, data }) => {
    if (origin === window.location.origin && data === FULL_SCREEN) goFullScreen();
  };
  window.addEventListener("message", onMessage);
  return () => window.removeEventListener("message", onMessage);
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
        // Not the whole screen: from that size, Chrome leaves a black border in full screen.
        const [width, height] = [other.availWidth - 40, other.availHeight - 40];
        place = `left=${other.availLeft + 20},top=${other.availTop + 20},width=${width},height=${height}`;
      }
    }
  } catch {
    // Not allowed: opens here, to be dragged to the projector.
  }
  projectorWindow = window.open("/present/screen", PROJECTOR, `popup,${place}`);
  return Boolean(projectorWindow);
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
