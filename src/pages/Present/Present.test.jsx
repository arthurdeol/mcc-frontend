import { render, screen, act, fireEvent, within } from "@testing-library/react";
import { BrowserRouter, MemoryRouter, Routes, Route } from "react-router-dom";
import api from "../../services/api";
import { openChannel } from "../../services/presentation";
import PresentButton from "../../components/PresentButton";
import Present from ".";
import Screen from "./Screen";

const SONGS = [
  { songBookMapId: "s1", englishTitle: "First", englishSongBookNumber: "1", lyrics: "Lyrics one\n[%%]\nLyrics two" },
  { songBookMapId: "s2", englishTitle: "Second", lyrics: "Not this", slides: "Own slide" },
  { songBookMapId: "s3", englishTitle: "Third", lyrics: null },
];

// Both windows of one browser: what one sends, the others get.
const open = new Set();
class FakeChannel {
  constructor() { open.add(this); }
  postMessage(data) { [...open].forEach((c) => c !== this && c.onmessage?.({ data })); }
  close() { open.delete(this); }
}

const realGet = api.get;
let answer;
beforeEach(() => {
  open.clear();
  window.name = "mcc-projector"; // jsdom has one window for both pages; the projector minds its name
  sessionStorage.clear();
  global.BroadcastChannel = FakeChannel;
  answer = () => Promise.resolve({ data: { songs: SONGS.map((song) => ({ song })) } });
  api.get = () => answer();
});
afterEach(() => {
  api.get = realGet;
  delete global.BroadcastChannel;
  window.name = "";
});

const page = async (path) => {
  let view;
  await act(async () => {
    view = render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/song" element={<PresentButton source="list=L1" />} />
          <Route path="/present" element={<Present />} />
          <Route path="/present/screen" element={<Screen />} />
        </Routes>
      </MemoryRouter>
    );
  });
  return within(view.container);
};
const press = (key, target = window) => act(async () => { fireEvent.keyDown(target, { key }); });

test("the projector follows the control window through every song", async () => {
  const control = await page("/present?list=L1");
  expect(control.getByText("Slides closed")).toBeInTheDocument();
  const projector = await page("/present/screen");
  expect(control.getByText("Slides on the projector")).toBeInTheDocument();
  expect(projector.getByText("First")).toBeInTheDocument(); // the number is only for the operator
  expect(control.getByRole("button", { name: "1. 1 - First" })).toBeInTheDocument();
  expect(projector.getByText("Lyrics one")).toBeInTheDocument();

  const seen = [];
  for (let i = 0; i < 4; i++) {
    // jsdom has one window for both pages, so the key is sent to the control page only.
    await act(async () => { fireEvent.click(control.getByRole("button", { name: "Next" })); });
    const shown = projector.queryAllByText(/Lyrics|Second|Own|Third|Not this/);
    seen.push(shown.map((element) => element.textContent).join(" | "));
  }
  // The song's title is only on its first slide.
  expect(seen).toEqual(["Lyrics two", "Second | Own slide", "Third", "Third"]);
  expect(control.getByRole("button", { name: "Next" })).toBeDisabled();
});

test("keys move the slides, B shows the standby screen, and a reload keeps the place", async () => {
  const first = await page("/present?list=L1");
  await press("PageDown");
  await press("ArrowRight");
  await press("ArrowLeft");
  expect(first.getByRole("button", { name: "Slide 2" })).toHaveAttribute("aria-current", "true");
  await press("b");
  expect(first.getByRole("button", { name: /Standby screen/ })).toHaveAttribute("aria-pressed", "true");

  const again = await page("/present?list=L1");
  expect(again.getByRole("button", { name: "Slide 2" })).toHaveAttribute("aria-current", "true");
  const other = await page("/present?list=L2");
  expect(other.getByRole("button", { name: "Slide 1" })).toHaveAttribute("aria-current", "true");
});

test("choosing a song goes to its first slide; one without text says so", async () => {
  const control = await page("/present?list=L1");
  expect(control.getByRole("button", { name: /3\. Third.*only the title/ })).toBeInTheDocument();
  await act(async () => { fireEvent.click(control.getByRole("button", { name: /2\. Second/ })); });
  expect(control.getByRole("button", { name: "Slide 1" })).toHaveAttribute("aria-current", "true");
  expect(control.getByRole("button", { name: "Slide 1" })).toHaveTextContent("Own slide");
});

test("a picture chosen for the standby screen shows whole, also on the projector", async () => {
  const real = { url: URL.createObjectURL, revoke: URL.revokeObjectURL, create: HTMLCanvasElement.prototype.getContext, blob: HTMLCanvasElement.prototype.toBlob };
  URL.createObjectURL = () => "blob:standby";
  URL.revokeObjectURL = () => {};
  global.createImageBitmap = async () => ({ width: 800, height: 600 });
  HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
  HTMLCanvasElement.prototype.toBlob = (done) => done(new Blob(["x"]));

  const control = await page("/present?list=L1");
  const button = (name) => control.queryByRole("button", { name });
  const shown = () => [...document.querySelectorAll("img")].filter((img) => img.src === "blob:standby").length;
  // Not the key: jsdom has one window, and both pages would hear it.
  const toggle = () => act(async () => { fireEvent.click(control.getByRole("button", { name: /Standby screen/ })); });
  const file = new File(["x"], "fixed.png", { type: "image/png" });
  await act(async () => { fireEvent.change(control.getByLabelText("File of the standby image"), { target: { files: [file] } }); });
  expect(shown()).toBe(0); // chosen, but the slide is still there
  expect(button("Change slide background")).toBeEnabled();

  // With the slides on the projector, no picture changes by a wrong click.
  const projector = await page("/present/screen");
  for (const name of ["Change slide background", "Change standby image", "Reset standby image"]) {
    expect(button(name)).toBeDisabled();
  }
  await toggle();
  expect(shown()).toBe(2); // the control's preview and the projector
  expect(projector.queryByText("Lyrics one")).toBeNull();
  await toggle();
  expect(projector.getByText("Lyrics one")).toBeInTheDocument();

  // Closed: they work again.
  await act(async () => { fireEvent(window, new Event("pagehide")); });
  expect(button("Change standby image")).toBeEnabled();
  await act(async () => { fireEvent.click(button("Reset standby image")); });
  expect(button("Reset standby image")).toBeNull();
  await toggle();
  expect([...document.querySelectorAll("img")].filter((img) => img.src === "blob:standby")).toHaveLength(0);

  URL.createObjectURL = real.url;
  URL.revokeObjectURL = real.revoke;
  HTMLCanvasElement.prototype.getContext = real.create;
  HTMLCanvasElement.prototype.toBlob = real.blob;
  delete global.createImageBitmap;
});

describe("special slides", () => {
  const real = { fetch: global.fetch, url: URL.createObjectURL, revoke: URL.revokeObjectURL };
  let downloads; // address -> what comes
  beforeEach(() => {
    URL.createObjectURL = (blob) => `blob:${blob.name}`;
    URL.revokeObjectURL = () => {};
    downloads = { p1: { name: "p1" }, p2: { name: "p2" } };
    global.fetch = async (url) => {
      const blob = downloads[url.match(/SongBookMapFiles\/(\w+)\/Content/)[1]];
      return { ok: Boolean(blob), blob: async () => blob };
    };
    api.get = async (url) => {
      if (url.includes("SongBookMapList")) return { data: { songs: SONGS.map((song) => ({ song })) } };
      const song = SONGS.find(({ songBookMapId }) => url === `/SongBookMap/${songBookMapId}/Details`);
      const files = ["p1", "p2"].map((id) => ({ songBookMapFilesId: id, fileType: "SlidePicture" }));
      return { data: { ...song, slidePictures: song.songBookMapId === "s2" ? files : [] } };
    };
  });
  afterAll(() => { // only now: the pages still use them when they leave
    global.fetch = real.fetch;
    URL.createObjectURL = real.url;
    URL.revokeObjectURL = real.revoke;
  });

  test("are projected in place of the text, among the other songs of a list", async () => {
    const control = await page("/present?list=L1");
    const projector = await page("/present/screen");
    const shown = () => {
      const [img] = document.querySelectorAll("img[src^='blob:']");
      return projector.queryByText(/Lyrics|Third|Own slide/)?.textContent || (img && "a picture");
    };
    const pictures = () => [...document.querySelectorAll("img[src^='blob:']")].map((img) => img.getAttribute("src"));
    const seen = [];
    for (let i = 0; i < 4; i++) {
      await act(async () => { fireEvent.click(control.getByRole("button", { name: "Next" })); });
      seen.push(shown());
      // the slide now, in the control and on the projector
      if (i === 1) expect(pictures().filter((src) => src === "blob:p1").length).toBeGreaterThanOrEqual(3);
    }
    expect(seen).toEqual(["Lyrics two", "a picture", "a picture", "Third"]);
    expect(control.queryByText("Own slide")).toBeNull();
  });

  test("that cannot be downloaded give way to the text, and the operator is told", async () => {
    delete downloads.p2;
    const control = await page("/present?song=s2");
    expect(control.getByRole("button", { name: /Second.*Special slides not loaded/ })).toBeInTheDocument();
    expect(control.getByRole("button", { name: "Slide 1" })).toHaveTextContent("Own slide");
  });
});

describe("special slides with animations", () => {
  const real = { fetch: global.fetch, create: URL.createObjectURL, revoke: URL.revokeObjectURL, play: HTMLMediaElement.prototype.play };
  let sendVideo; // the video takes longer than the pictures
  beforeEach(() => {
    URL.createObjectURL = (blob) => `blob:${blob.name}`;
    URL.revokeObjectURL = () => {};
    HTMLMediaElement.prototype.play = async () => {};
    const times = JSON.stringify([{ from: 0, to: 5, loop: 2 }, { from: 5.4, to: 11, loop: null }]);
    const size = String.fromCharCode(0, 0, 0, times.length);
    const bytes = Uint8Array.from(`video${times}${size}mcc-slides-1`, (letter) => letter.charCodeAt(0));
    const part = (from, to) => ({ arrayBuffer: async () => bytes.slice(from, to).buffer });
    const video = { name: "video", size: bytes.length, slice: part };
    global.fetch = (url) =>
      url.endsWith("/SlideVideos/v1")
        ? new Promise((resolve) => { sendVideo = (ok) => act(async () => resolve({ ok, blob: async () => video })); })
        : Promise.resolve({ ok: true, blob: async () => ({ name: url.match(/Files\/(\w+)/)[1] }) });
    api.get = async () => ({
      data: {
        ...SONGS[1],
        slidePictures: ["p1", "p2"].map((id) => ({ songBookMapFilesId: id, fileType: "SlidePicture" })),
        slideVideo: { songBookMapFilesId: "v1", fileType: "SlideVideo" },
      },
    });
  });
  afterAll(() => {
    global.fetch = real.fetch;
    URL.createObjectURL = real.create;
    URL.revokeObjectURL = real.revoke;
    HTMLMediaElement.prototype.play = real.play;
  });
  const videos = () => [...document.querySelectorAll("video")];
  const start = async () => {
    await act(async () => { videos().forEach((video) => video.dispatchEvent(new Event("loadedmetadata"))); });
    return videos().map((video) => video.currentTime);
  };

  test("are still until the video comes, and then move on the projector only", async () => {
    const control = await page("/present?song=s2");
    await page("/present/screen");
    expect(control.getByText(/Loading the animations: showing still slides/)).toBeInTheDocument();
    expect(videos()).toEqual([]);
    await sendVideo(true);
    expect(control.queryByText(/still slides/)).toBeNull();
    // It was already there, as it ends: it goes on from there instead of coming in again.
    expect(await start()).toEqual([2]);
    await act(async () => { fireEvent.click(control.getByRole("button", { name: "Next" })); });
    expect(await start()).toEqual([5.4]);
  });

  test("come in from the beginning when the slides open after the video came", async () => {
    await page("/present?song=s2");
    await sendVideo(true);
    await page("/present/screen");
    expect(await start()).toEqual([0]);
  });

  test("stay still when the video cannot be downloaded, and the operator is told", async () => {
    const control = await page("/present?song=s2");
    await sendVideo(false);
    expect(control.getByRole("button", { name: /Second.*Animations not loaded: showing still slides/ })).toBeInTheDocument();
    expect(videos()).toEqual([]);
  });
});

test("nothing to show: says so instead of a blank page", async () => {
  answer = () => Promise.reject(new Error("offline"));
  const control = await page("/present?list=L1");
  expect(await control.findByText(/No songs to present/)).toBeInTheDocument();
});

describe("starting and closing the slides", () => {
  const real = { open: window.open, close: window.close };
  let asked; // what the browser was asked for, in order
  let full;
  const setFull = (is) => {
    full = is;
    document.dispatchEvent(new Event("fullscreenchange"));
  };
  const screens = (extended) => {
    const [laptop, projector] = [
      { availLeft: 0, availTop: 0, availWidth: 1600, availHeight: 860 },
      { availLeft: 1600, availTop: 0, availWidth: 1920, availHeight: 1080 },
    ];
    Object.defineProperty(window.screen, "isExtended", { value: extended, configurable: true });
    window.getScreenDetails = async () => ({ screens: [laptop, projector], currentScreen: laptop });
    return projector;
  };
  beforeEach(() => {
    asked = [];
    full = false;
    window.name = "";
    Object.defineProperty(document, "fullscreenElement", { get: () => (full ? document.body : null), configurable: true });
    document.documentElement.requestFullscreen = async (options) => { asked.push(["full", options]); setFull(true); };
    document.exitFullscreen = async () => setFull(false);
    window.open = (...args) => { asked.push(args); return {}; };
    window.close = () => asked.push("closed");
  });
  afterEach(() => {
    window.name = ""; // or the pages, as they leave, would close jsdom's window
    Object.assign(window, real);
    delete document.fullscreenElement;
    delete document.exitFullscreen;
    delete document.documentElement.requestFullscreen;
    delete window.screen.isExtended;
    delete window.getScreenDetails;
  });
  const click = (view, name) =>
    act(async () => { fireEvent.click(view.getByRole("button", { name })); });

  test("two screens: one click fills the projector and opens the control on this screen", async () => {
    const projector = screens(true);
    const view = await page("/song");
    await click(view, "Present");
    expect(asked).toEqual([
      ["full", { screen: projector }],
      ["/present?list=L1", "mcc-control", "popup,left=0,top=0,width=1600,height=860"],
    ]);
    expect(view.queryByRole("button")).toBeNull(); // only the slide

    const control = await page("/present?list=L1"); // what the new window shows
    // jsdom has one document: the control thinks it is in full screen too, and shows a slide.
    await act(async () => { setFull(false); }); // too soon to be an Esc: the slides stay, to be clicked
    expect(control.getByText("Slides on the projector")).toBeInTheDocument();
    expect(view.getByText(/Click here for full screen|click it for full screen/)).toBeInTheDocument();

    const now = Date.now;
    Date.now = () => now() + 5000;
    await act(async () => { setFull(true); });
    await act(async () => { setFull(false); }); // Esc on the projector
    Date.now = now;
    expect(control.getByText("Slides closed")).toBeInTheDocument();
  });

  test("two screens: closing the slides goes back to the control, at the same slide", async () => {
    screens(true);
    window.history.replaceState({ idx: 0 }, "", "/song");
    const view = render(
      <BrowserRouter>
        <Routes>
          <Route path="/song" element={<PresentButton source="list=L1" />} />
          <Route path="/present" element={<Present />} />
          <Route path="/present/screen" element={<Screen />} />
        </Routes>
      </BrowserRouter>
    );
    await click(view, "Present");
    expect(window.location.pathname).toBe("/present/screen");

    // The control, in its own window, at the second slide.
    const control = openChannel(() => {});
    await act(async () => {
      control.send({ type: "show", slide: null, standby: false, place: { source: "list=L1", position: 1 } });
    });
    const now = Date.now;
    Date.now = () => now() + 5000;
    await act(async () => {
      control.send({ type: "close" });
      await new Promise((done) => setTimeout(done, 50)); // jsdom goes back later
    });
    Date.now = now;
    control.close();

    expect(window.location.pathname + window.location.search).toBe("/present?list=L1");
    expect(view.getByText("Slides closed")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Slide 2" })).toHaveAttribute("aria-current", "true");
    for (const name of ["Change slide background", "Change standby image", "Open slides"]) {
      expect(view.getByRole("button", { name })).toBeEnabled();
    }
  });

  test("one screen: one click shows the slide over everything, Esc shows the control", async () => {
    screens(false);
    const view = await page("/song");
    await click(view, "Present");
    expect(asked).toEqual([["full", undefined]]);
    expect(view.getByText("Lyrics one")).toBeInTheDocument();
    expect(view.queryByRole("button")).toBeNull();
    await press("ArrowRight");
    expect(view.getByText("Lyrics two")).toBeInTheDocument();
    await act(async () => { setFull(false); });
    expect(view.getByRole("button", { name: "Open slides" })).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Slide 2" })).toHaveAttribute("aria-current", "true");
  });

  test("a browser without that opens a window, which Close slides and Esc close", async () => {
    const view = await page("/song");
    await click(view, "Present");
    expect(asked).toEqual([["/present/screen", "mcc-projector", "popup,width=1280,height=720"]]);
    window.name = "mcc-projector";
    await page("/present/screen");
    await click(view, "Close slides");
    expect(asked.slice(1)).toEqual(["closed"]);
    await act(async () => { setFull(true); });
    await act(async () => { setFull(false); });
    expect(asked.slice(1)).toEqual(["closed", "closed"]);
  });

  test("the control's own window closes with the slides", async () => {
    window.name = "mcc-projector";
    const projector = await page("/present/screen");
    await page("/present?list=L1");
    expect(projector.getByText("Lyrics one")).toBeInTheDocument();
    window.name = "mcc-control";
    await act(async () => { fireEvent(window, new Event("pagehide")); });
    expect(asked).toEqual(["closed"]);
  });
});
