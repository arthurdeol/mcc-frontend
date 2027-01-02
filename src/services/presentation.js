import api from "./api";
import { loadSharedList, saveSharedList } from "./sharedListCache";
import { loadSongFromTexts } from "./songTextsCache";
import { getSongFile, loadSong as loadSavedSong, loadSongFile, saveSong } from "./songCache";
import { timesOf } from "./slideTimes";
import { run, withTimeout } from "./deviceDb";

// A bad connection must not hold the service: after this, what is on the device is used.
const WAIT = { timeout: 10000 };

/** The song from the API (kept for next time) or, without internet, from the device. */
async function loadSong(id) {
  try {
    const { data } = await api.get(`/SongBookMap/${id}/Details`, WAIT);
    await saveSong(id, data); // before its special slides, which are kept with it
    return data;
  } catch {
    return (await loadSavedSong(id)) || loadSongFromTexts(id);
  }
}

/** The songs of a shared list come without their files: the special slides are in the song itself. */
const withFiles = (songs) =>
  Promise.all(songs.map(async (song) => ({ ...(await loadSong(song.songBookMapId)), ...song })));

async function songsOfList(id) {
  try {
    const { data } = await api.get(`/SongBookMapList/${id}`, WAIT);
    saveSharedList(id, data);
    return withFiles(data.songs.map((item) => item.song));
  } catch {
    const saved = await loadSharedList(id);
    return saved ? withFiles(saved.songs.map((item) => item.song)) : [];
  }
}

function songsOfMyList() {
  const saved = JSON.parse(localStorage.getItem("servicePraisesList") || "[]");
  return Promise.all(saved.map((song) => loadSong(song.songBookMapId)));
}

const PICTURES_WAIT = 20000;

/**
 * The song with its special slides ("pictures", Blobs), when it has them. Without internet and
 * never downloaded here, it goes on with its text ("picturesMissing").
 */
async function withPictures(song) {
  if (!song?.slidePictures?.length) return song;
  let timer;
  const tooLong = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("too long")), PICTURES_WAIT);
  });
  try {
    const files = song.slidePictures.map((file) => getSongFile(song.songBookMapId, file));
    return { ...song, pictures: await Promise.race([Promise.all(files), tooLong]) };
  } catch {
    return { ...song, picturesMissing: true };
  } finally {
    clearTimeout(timer);
  }
}

export const hasVideo = (song) => Boolean(song.slideVideo && song.pictures);

/**
 * The song with the video of its special slides ("clips"), when they have animations. It has tens
 * of MB, so nobody waits for it: loadSongs only brings one that is already on this computer, and
 * the pictures are projected until this comes. Throws when it does not.
 */
export async function withClips(song, getVideo = getSongFile) {
  const { songBookMapFilesId: id } = song.slideVideo;
  const file = await getVideo(song.songBookMapId, song.slideVideo);
  const times = await timesOf(file);
  if (times.length !== song.pictures.length) throw new Error("not the video of these slides");
  return { ...song, clips: { id, file, times } };
}

const withSavedClips = (song) =>
  hasVideo(song)
    ? withClips(song, (songId, file) => loadSongFile(songId, file.songBookMapFilesId)).catch(() => song)
    : song;

/** The songs to project, in order: ?song=<id>, ?list=<shared list id> or ?mine=1. */
export async function loadSongs(params) {
  let songs = [];
  if (params.get("song")) songs = [await loadSong(params.get("song"))];
  else if (params.get("list")) songs = await songsOfList(params.get("list"));
  else if (params.get("mine")) songs = await songsOfMyList();
  return Promise.all(songs.filter(Boolean).map((song) => withPictures(song).then(withSavedClips)));
}

// ---------------------------------------------------------------- the two windows

/**
 * Between the control window and the projector window, both of this browser. The control
 * window sends what to show (and its place in the songs), and "close"; the projector sends "hello" (opened), "bye" and the keys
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
  if (["b", "B", "."].includes(key)) return "standby";
  if (key === "Escape") return "close";
  return null;
}

export const POSITION = "presentPosition"; // in sessionStorage: a reload goes on from the same slide

const PROJECTOR = "mcc-projector";
const CONTROL = "mcc-control";
const SCREEN_PATH = "/present/screen";
let projectorWindow = null;
let startedAt = 0;

/** Full screen lost now was not an Esc: the browser took it away when the control opened. */
export const justStarted = () => Date.now() - startedAt < 1500;

export const isFullScreen = () => Boolean(document.fullscreenElement);
/** This is a window opened only for the slides, or only for the control: it closes with them. */
export const isProjectorWindow = () => window.name === PROJECTOR;
export const isControlWindow = () => window.name === CONTROL;

/** The slides are already on the projector, put there by this window or by the one that opened it. */
export function isProjecting() {
  return [projectorWindow, window.opener].some((other) => {
    try {
      return Boolean(other && !other.closed && other.location.pathname === SCREEN_PATH);
    } catch {
      return false; // of another site
    }
  });
}

const placeOf = ({ availLeft, availTop, availWidth, availHeight }) =>
  `left=${availLeft},top=${availTop},width=${availWidth},height=${availHeight}`;

/**
 * Starts the slides, in full screen from this same click. A browser never lets a new window open in
 * full screen, so it is this one that goes, and what it must show next is returned:
 * - "screen": it is on the projector, and the control opened in a new window on this screen;
 * - "here": there is one screen (or both show the same), and the slides cover the control;
 * - "window": this browser cannot do it, so the slides opened in a window, to be dragged and clicked;
 * - null: the browser blocked it.
 */
export async function startSlides(source) {
  const page = document.documentElement;
  const { isExtended } = window.screen;
  try {
    if (isExtended === false) {
      await page.requestFullscreen();
      return "here";
    }
    if (isExtended && window.getScreenDetails) {
      const { screens, currentScreen } = await window.getScreenDetails(); // asks for permission
      const place = placeOf(currentScreen); // before leaving it
      await page.requestFullscreen({ screen: screens.find((screen) => screen !== currentScreen) });
      startedAt = Date.now();
      if (isControlWindow()) window.name = ""; // it is the projector now
      if (window.open(`/present?${source}`, CONTROL, `popup,${place}`)) return "screen";
      await document.exitFullscreen();
      return null;
    }
  } catch {
    // Not allowed, or the answer to the permission took longer than a click is worth.
  }
  projectorWindow = window.open(SCREEN_PATH, PROJECTOR, "popup,width=1280,height=720");
  return projectorWindow ? "window" : null;
}

// ---------------------------------------------------------------- background image

// Pictures chosen in place of the usual ones, for the slides and for the standby screen. Kept on this computer only (IndexedDB), for the next services.
const BACKGROUND = "presentBackground";
export const NO_BACKGROUND = { image: null, dim: 0.5, standby: null };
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

/** { image: Blob or null, dim: 0 (as it is) to 1 (black), standby: Blob or null }. False when it could not be kept. */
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
