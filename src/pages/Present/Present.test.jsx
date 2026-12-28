import { render, screen, act, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import api from "../../services/api";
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
  sessionStorage.clear();
  global.BroadcastChannel = FakeChannel;
  answer = () => Promise.resolve({ data: { songs: SONGS.map((song) => ({ song })) } });
  api.get = () => answer();
});
afterEach(() => {
  api.get = realGet;
  delete global.BroadcastChannel;
});

const page = async (path) => {
  let view;
  await act(async () => {
    view = render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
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
  expect(control.getByText("The slides are not open on the projector")).toBeInTheDocument();
  const projector = await page("/present/screen");
  expect(control.getByText(/Slides open/)).toBeInTheDocument();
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

test("keys move the slides, B turns the screen black, and a reload keeps the place", async () => {
  const first = await page("/present?list=L1");
  await press("PageDown");
  await press("ArrowRight");
  await press("ArrowLeft");
  expect(first.getByRole("button", { name: "Slide 2" })).toHaveAttribute("aria-current", "true");
  await press("b");
  expect(first.getByRole("button", { name: /Black screen/ })).toHaveAttribute("aria-pressed", "true");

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

test("nothing to show: says so instead of a blank page", async () => {
  answer = () => Promise.reject(new Error("offline"));
  const control = await page("/present?list=L1");
  expect(await control.findByText(/No songs to present/)).toBeInTheDocument();
});

describe("the projector window", () => {
  const realOpen = window.open;
  let opened;
  beforeEach(() => {
    opened = { closed: false, asked: [], postMessage(...message) { this.asked.push(message); } };
    window.open = () => opened;
  });
  afterEach(() => {
    window.open = realOpen;
    delete document.fullscreenElement;
  });
  const setFull = (element) =>
    act(async () => {
      Object.defineProperty(document, "fullscreenElement", { value: element, configurable: true });
      fireEvent(document, new Event("fullscreenchange"));
    });
  const click = (view, name) =>
    act(async () => { fireEvent.click(view.getByRole("button", { name })); });

  test("the first move asks for full screen; after an Esc, only the button does", async () => {
    const control = await page("/present?list=L1");
    await click(control, "Open slides");
    await page("/present/screen");
    await click(control, "Next");
    expect(opened.asked).toEqual([
      ["mcc-full-screen", { targetOrigin: window.location.origin, delegate: "fullscreen" }],
    ]);

    await setFull(document.body);
    expect(control.getByText("Slides in full screen")).toBeInTheDocument();
    expect(control.queryByRole("button", { name: "Full screen" })).toBeNull();
    await setFull(null); // Esc on the projector
    expect(control.getByText("Slides open, not in full screen")).toBeInTheDocument();
    await click(control, "Next");
    expect(opened.asked).toHaveLength(1);
    await click(control, "Full screen");
    expect(opened.asked).toHaveLength(2);
  });

  test("Close slides closes the projector window and offers to open it again", async () => {
    const realClose = window.close;
    let closed = 0;
    window.close = () => { closed += 1; };
    const control = await page("/present?list=L1");
    await page("/present/screen");
    await click(control, "Close slides");
    window.close = realClose;
    expect(closed).toBe(1);
    await act(async () => { fireEvent(window, new Event("pagehide")); }); // what closing does
    expect(control.getByRole("button", { name: "Open slides" })).toBeInTheDocument();
    expect(control.queryByRole("button", { name: "Close slides" })).toBeNull();
  });
});
