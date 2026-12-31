// Finds the slides in a PowerPoint exported as a video, for the special slides with animations.
// Done in the admin, once; what is found goes with the video (see slideTimes.js).
//
// In the video, PowerPoint waits some seconds where a person would click: before the next slide, and
// before what comes in on a click in the same slide. So whatever changes after a wait is a new slide
// here, called by its own "Next". What changes without one is an animation of the slide, and what moves
// all the time (a GIF) is not a change: the same pictures come back every second or two.

import { pictureOfCanvas } from "./canvasPicture";
import { withTimes } from "./slideTimes";

const STEP = 0.2; // seconds between the frames that are looked at
const steps = (seconds) => Math.round(seconds / STEP);
const CALM = steps(0.8); // the least it waits (a change counts for 0.4 s more, see news)
const BIG = 25; // % of the picture
const WIDTH = 96; // of the small copies that are compared
const HEIGHT = 54;
const MAX_WIDTH = 1920;
const WAIT = 15000;

/** How much of the picture is different, in %. Each frame: its pixels, 4 numbers each. */
export function change(a, b) {
  let different = 0;
  for (let i = 0; i < a.length; i += 4) {
    const by = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    if (by > 40) different++;
  }
  return (different * 400) / a.length;
}

const range = (from, to) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

/** The least a frame differs from those from 0.4 to 2 seconds before it. */
const news = (frames, at) =>
  Math.min(...range(2, 11).map((back) => change(frames[at], frames[Math.max(0, at - back)])));

const isBlack = (frame) => frame.every((value, i) => i % 4 === 3 || value < 16);

/** Where each slide starts to come in, as positions in the list of frames (one every STEP). */
export function startsOf(frames) {
  const starts = [0];
  const recent = []; // the news of the last 9 frames
  let calm = 0;
  for (let k = 1; k < frames.length - steps(1); k++) {
    const now = news(frames, k);
    const usual = [...recent].sort((a, b) => a - b)[Math.floor(recent.length / 3)] || 0;
    const limit = Math.max(0.8, 3 * usual); // for what moves without coming back exactly
    if (now <= limit) calm++;
    else {
      const ahead = range(5, 13).map((by) => frames[Math.min(k + by, frames.length - 1)]);
      // A blink is over at once. Two slides may be the same, but then all of it changes between them.
      const stays = ahead.every((frame) => change(frames[k - 2] || frames[0], frame) > limit);
      const big = range(k, k + steps(1)).some((i) => news(frames, i) > BIG);
      if (calm >= CALM && (stays || big)) starts.push(k);
      calm = 0;
    }
    recent.push(now);
    if (recent.length > 9) recent.shift();
  }
  // The black before the first slide comes in is part of it.
  if (starts.length > 1 && isBlack(frames[Math.max(0, starts[1] - 2)])) starts.splice(1, 1);
  return starts;
}

/**
 * From when to go on again, so that a slide keeps moving: the earliest frame just like its last
 * one. Null when it ends still.
 */
function loopOf(frames, first, last) {
  const still = range(1, steps(1.4)).every((back) => change(frames[last], frames[Math.max(first, last - back)]) < 0.05);
  if (still) return null;
  const before = range(first, last - steps(1) + 1).map((k) => ({ k, by: change(frames[last], frames[k]) }));
  if (before.length === 0) return null;
  const least = Math.min(...before.map(({ by }) => by));
  return before.find(({ by }) => by <= least + 0.05).k;
}

const seconds = (frame) => Number((frame * STEP).toFixed(2));

/** { from, to, loop } of each slide: see slideTimes.js. */
export function timesFrom(frames, starts) {
  return starts.map((start, i) => {
    const first = Math.max(0, start - 1); // it began to change between the two frames
    const last = Math.max(first, (starts[i + 1] ?? frames.length) - 2);
    const loop = loopOf(frames, first, last);
    return { from: seconds(first), to: seconds(last), loop: loop === null ? null : seconds(loop) };
  });
}

const eventOf = (video, name) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${name}`)), WAIT);
    video.addEventListener(name, () => { clearTimeout(timer); resolve(); }, { once: true });
    video.addEventListener("error", () => { clearTimeout(timer); reject(video.error); }, { once: true });
  });

const drawn = (video, canvas, width, height) => {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: width === WIDTH });
  context.drawImage(video, 0, 0, width, height);
  return context;
};

/**
 * Reads a video (MP4): { file, frames, starts, pictures, video }, with one picture (Blob) for each
 * slide, as it ends, and the video with the times inside. onProgress(done, total). Throws if it
 * cannot be read.
 */
export async function slidesOfVideo(file, onProgress = () => {}) {
  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  const goTo = async (time) => {
    const there = eventOf(video, "seeked");
    video.currentTime = time;
    await there;
  };
  try {
    video.muted = true;
    video.preload = "auto";
    const ready = eventOf(video, "loadeddata");
    video.src = url;
    await ready;
    if (!video.videoWidth) throw new Error("no picture");

    const canvas = document.createElement("canvas");
    const frames = [];
    const total = Math.floor(video.duration / STEP);
    for (let k = 0; k < total; k++) {
      onProgress(k, total);
      await goTo(k * STEP);
      frames.push(drawn(video, canvas, WIDTH, HEIGHT).getImageData(0, 0, WIDTH, HEIGHT).data);
    }

    const starts = startsOf(frames);
    const times = timesFrom(frames, starts);
    const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
    const pictures = [];
    for (const { to } of times) {
      await goTo(to);
      drawn(video, canvas, Math.round(video.videoWidth * scale), Math.round(video.videoHeight * scale));
      pictures.push(await pictureOfCanvas(canvas));
    }
    return { file, frames, starts, pictures, video: withTimes(file, times) };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** The same, with a slide (by its position) joined to the one before. */
export function joinSlide(made, position) {
  const starts = made.starts.filter((_, i) => i !== position);
  return {
    ...made,
    starts,
    pictures: made.pictures.filter((_, i) => i !== position - 1), // the later one is how it ends
    video: withTimes(made.file, timesFrom(made.frames, starts)),
  };
}
