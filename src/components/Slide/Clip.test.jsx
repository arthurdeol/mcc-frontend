import { render, act, screen } from "@testing-library/react";
import Slide from ".";

// jsdom plays no video: what matters is where the player is told to go.
const real = {
  play: HTMLMediaElement.prototype.play,
  pause: HTMLMediaElement.prototype.pause,
  create: URL.createObjectURL,
  revoke: URL.revokeObjectURL,
  frame: window.requestAnimationFrame,
};
let played;
let urls;
beforeEach(() => {
  played = 0;
  urls = 0;
  HTMLMediaElement.prototype.play = async function () { played++; this.running = true; };
  HTMLMediaElement.prototype.pause = function () { this.running = false; };
  URL.createObjectURL = () => `blob:${++urls}`;
  URL.revokeObjectURL = () => {};
  window.requestAnimationFrame = () => 0; // only the events of the video
});
afterAll(() => {
  HTMLMediaElement.prototype.play = real.play;
  HTMLMediaElement.prototype.pause = real.pause;
  URL.createObjectURL = real.create;
  URL.revokeObjectURL = real.revoke;
  window.requestAnimationFrame = real.frame;
});

const file = {};
const clip = (from, to, loop) => ({ picture: "still.webp", clip: { id: "v1", file: { ...file }, from, to, loop } });
const player = () => document.querySelector("video");
const tell = (event) => act(async () => { player().dispatchEvent(new Event(event)); });
const reach = async (time) => {
  player().currentTime = time;
  await tell("timeupdate");
  return player().currentTime;
};

test("plays its part of the video, over and over, and the next slide goes on in the same player", async () => {
  const { rerender } = render(<Slide moving slide={clip(6, 12, 8)} />);
  await tell("loadedmetadata");
  const video = player();
  expect(video.currentTime).toBe(6);
  expect(video.muted).toBe(true);
  expect(await reach(11.9)).toBe(11.9);
  expect(await reach(12.01)).toBe(8);

  Object.defineProperty(video, "readyState", { value: 4 });
  rerender(<Slide moving slide={clip(12.2, 18, null)} />);
  expect(player()).toBe(video);
  expect(urls).toBe(1); // not loaded again, although the file came again
  expect(video.currentTime).toBe(12.2);
  expect(await reach(18.02)).toBe(18.02); // this one ends still
  expect(video.running).toBe(false);
});

test("the standby picture covers it without starting it again", async () => {
  const { rerender } = render(<Slide moving slide={clip(6, 12, 8)} />);
  await tell("loadedmetadata");
  await reach(9);
  const slide = clip(6, 12, 8);
  rerender(<Slide moving standby slide={slide} />);
  expect(document.querySelector("img[src*='standby']")).toBeInTheDocument();
  rerender(<Slide moving slide={slide} />);
  expect(player().currentTime).toBe(9);
  expect(played).toBe(1);
});

test("a video that does not play gives way to the picture; the previews are only pictures", async () => {
  const { unmount } = render(<Slide moving slide={clip(6, 12, 8)} />);
  await tell("error");
  expect(player()).toBeNull();
  expect(document.querySelector("img[src='still.webp']")).toBeInTheDocument();
  unmount();
  render(<Slide slide={clip(6, 12, 8)} />);
  expect(player()).toBeNull();
  expect(screen.getByAltText("")).toHaveAttribute("src", "still.webp");
});
