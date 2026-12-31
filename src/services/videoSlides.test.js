import { joinSlide, startsOf, timesFrom } from "./videoSlides";
import { timesOf, withTimes } from "./slideTimes";

// Frames of 100 pixels, five a second. A slide fills them with its number; a GIF moves a few pixels
// and comes back every second.
const frame = (color, { gif = 0, part = 100 } = {}) => {
  const pixels = new Uint8ClampedArray(400);
  for (let i = 0; i < 100; i++) pixels.fill(i < part ? color : 0, i * 4, i * 4 + 4);
  if (gif) pixels.fill(255, 4 * (95 + (gif % 5)), 4 * (95 + (gif % 5)) + 4);
  return pixels;
};
const times = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const slide = (color, { transition = 4, hold = 27, gif = false, from = 0 } = {}) => [
  ...times(transition, (i) => frame(from + ((color - from) * (i + 1)) / (transition + 1))),
  ...times(hold, (i) => frame(color, { gif: gif ? 5 + i : 0 })),
];

test("each slide starts where the picture changes, not where a GIF moves", () => {
  const frames = [
    ...slide(100, { gif: true }), // 0 to 30
    ...slide(200, { from: 100 }), // 31 to 61
    ...slide(50, { from: 200, transition: 0 }), // 62 to 88: no transition at all
  ];
  expect(startsOf(frames)).toEqual([0, 31, 62]);
});

test("what comes in by itself is an animation of the slide; what waited for a click is one more", () => {
  const animated = (wait) => [
    ...slide(100),
    ...slide(200, { from: 100, hold: wait }), // 31: and after the wait, half of it changes
    ...times(20, () => frame(200, { part: 50 })),
    ...slide(90, { from: 200 }),
  ];
  expect(startsOf(animated(2))).toEqual([0, 31, 57]);
  expect(startsOf(animated(12))).toEqual([0, 31, 47, 67]);
});

test("a blink is not a slide, but two slides that are the same are, if all changes between them", () => {
  const blink = [...slide(100), ...times(2, () => frame(100, { part: 85 })), ...times(20, () => frame(100))];
  expect(startsOf(blink)).toEqual([0]);
  const throughBlack = [60, 20, 0, 20, 60].map((color) => frame(color));
  expect(startsOf([...slide(100), ...throughBlack, ...times(25, () => frame(100))])).toEqual([0, 31]);
});

test("one slide, or the black at the beginning and at the end of the video, is not another slide", () => {
  expect(startsOf(slide(100, { gif: true }))).toEqual([0]);
  expect(startsOf([...slide(100), ...times(4, () => frame(0))])).toEqual([0]);
  expect(startsOf(times(3, () => frame(9)))).toEqual([0]);
  expect(startsOf([...times(8, () => frame(0)), ...slide(100), ...slide(200, { from: 100 })])).toEqual([0, 39]);
});

test("a slide with a GIF goes on from a frame like its last one; a still one stops", () => {
  const frames = [...slide(100, { gif: true }), ...slide(200, { from: 100 })];
  const [moving, still] = timesFrom(frames, [0, 31]);
  expect(moving).toMatchObject({ from: 0, to: 5.8 });
  const at = (time) => frames[Math.round(time * 5)];
  expect(at(moving.loop)).toEqual(at(moving.to));
  expect(moving.to - moving.loop).toBeGreaterThanOrEqual(1);
  expect(still).toEqual({ from: 6, to: 12, loop: null });
  expect(moving.to).toBeLessThan(still.from); // never a bit of the next slide
});

describe("the times inside the video", () => {
  // jsdom's Blob cannot be read.
  const real = Blob.prototype.arrayBuffer;
  beforeAll(() => {
    Blob.prototype.arrayBuffer = function () {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsArrayBuffer(this);
      });
    };
  });
  afterAll(() => {
    Blob.prototype.arrayBuffer = real;
  });

  test("come out as they went in, after the video as it was", async () => {
    const slides = [{ from: 0, to: 5.8, loop: 1.2 }, { from: 6, to: 12, loop: null }];
    const video = withTimes(new Blob(["the video"]), slides);
    expect(await timesOf(video)).toEqual(slides);
    const bytes = new Uint8Array(await video.arrayBuffer());
    expect(String.fromCharCode(...bytes.slice(0, 9))).toBe("the video");
    // One more part, with its own size, as MP4 asks: players skip it.
    expect(new DataView(bytes.buffer).getUint32(9)).toBe(bytes.length - 9);
    expect(String.fromCharCode(...bytes.slice(13, 17))).toBe("free");
    await expect(timesOf(new Blob(["some other video, without them"]))).rejects.toThrow();
  });

  test("joining a slide to the one before leaves one, ending as the second", async () => {
    const frames = [...slide(100), ...slide(200, { from: 100 }), ...slide(50, { from: 200 })];
    const made = { file: new Blob(["v"]), frames, starts: [0, 31, 62], pictures: ["a", "b", "c"], video: null };
    const joined = joinSlide(made, 1);
    expect(joined.pictures).toEqual(["b", "c"]);
    expect(joined.starts).toEqual([0, 62]);
    expect((await timesOf(joined.video)).map(({ from }) => from)).toEqual([0, 12.2]);
  });
});
