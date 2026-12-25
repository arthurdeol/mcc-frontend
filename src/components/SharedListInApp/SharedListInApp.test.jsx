import { render, screen, act, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useParams } from "react-router-dom";
import api from "../../services/api";
import { OpenListButton, UseInAppButton } from ".";
import { lastSharedList, rememberSharedList, sharedListIdFrom } from "../../services/sharedListLink";

const ID = "5D1ECD85-F406-4A61-B3A9-4B7172CAED62";
const LINK = `https://mccsongbook.netlify.app/shared-praises-list/${ID}`;
const realAgent = window.navigator.userAgent;
const setNavigator = (key, value) =>
  Object.defineProperty(window.navigator, key, { value, configurable: true });

const iPhone = ({ app }) => {
  setNavigator("userAgent", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)");
  setNavigator("standalone", app);
};
const clipboard = (readText, writeText) => setNavigator("clipboard", { readText, writeText });

const RECENT = [
  { songBookMapListId: "aaa-1", listDate: "2026-12-27T15:00:00", church: "", userName: "Ana", songCount: 4, firstSongs: ["One", "Two", "Three"] },
  { songBookMapListId: "bbb-2", listDate: "2026-12-24T15:00:00", church: "", userName: "Rui", songCount: 1, firstSongs: ["Four"] },
  { songBookMapListId: "ccc-3", listDate: "2026-12-23T15:00:00", church: "", userName: "Empty", songCount: 0, firstSongs: [] },
];
const realGet = api.get;
let requests;
const answerWith = (answer) => { api.get = (url) => { requests.push(url); return answer(); }; };

beforeEach(() => {
  requests = [];
  answerWith(() => Promise.resolve({ data: RECENT }));
});

afterEach(() => {
  api.get = realGet;
  delete window.matchMedia;
  setNavigator("userAgent", realAgent);
  setNavigator("standalone", undefined);
  setNavigator("clipboard", undefined);
});

const ListPage = () => <p>list {useParams().id}</p>;
const renderApp = () =>
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<OpenListButton />} />
        <Route path="/shared-praises-list/:id" element={<ListPage />} />
      </Routes>
    </MemoryRouter>
  );
const click = (name) =>
  act(async () => { fireEvent.click(screen.getByRole("button", { name })); });

test("finds the list in a link or in the whole WhatsApp message", () => {
  expect(sharedListIdFrom(LINK)).toBe(ID);
  expect(sharedListIdFrom(`1 - Song\n2 - Other\n\n${LINK}\n`)).toBe(ID);
  expect(sharedListIdFrom("https://example.com/")).toBeNull();
  expect(sharedListIdFrom(undefined)).toBeNull();
});

test("app on iPhone: a copied link opens the list at once", async () => {
  iPhone({ app: true });
  clipboard(() => Promise.resolve(`1 - Song\n\n${LINK}`));
  renderApp();
  await click("Open list");
  expect(screen.getByText(`list ${ID}`)).toBeInTheDocument();
  expect(requests).toEqual([]);
});

test("the same copied link doesn't open again: shows the recent lists", async () => {
  iPhone({ app: true });
  clipboard(() => Promise.resolve(LINK));
  const { unmount } = renderApp();
  await click("Open list");
  unmount();
  renderApp();
  await click("Open list");
  expect(requests).toEqual(["/SongBookMapList/Recent"]);
  await click(/2026\/12\/27 - Ana/);
  expect(screen.getByText("list aaa-1")).toBeInTheDocument();
});

test("recent lists tell who, when and which songs; empty ones are left out", async () => {
  iPhone({ app: true });
  clipboard(() => Promise.resolve("hello"));
  renderApp();
  await click("Open list");
  expect(screen.getByText("4 songs: One, Two, Three...")).toBeInTheDocument();
  expect(screen.getByText("1 song: Four")).toBeInTheDocument();
  expect(screen.queryByText(/Empty/)).toBeNull();
});

test("reading the copied text not allowed: lists and the box still work", async () => {
  iPhone({ app: true });
  clipboard(() => Promise.reject(new Error("NotAllowedError")));
  renderApp();
  await click("Open list");
  expect(screen.getByText("1 song: Four")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Link of the list"), { target: { value: LINK } });
  expect(screen.getByText(`list ${ID}`)).toBeInTheDocument();
});

test("without internet: says so, and the last list still opens", async () => {
  iPhone({ app: true });
  clipboard(() => Promise.resolve(""));
  answerWith(() => Promise.reject(new Error("Network Error")));
  rememberSharedList(ID, { church: "Toronto", listDate: "2026-12-27T00:00:00" });
  renderApp();
  await click("Open list");
  expect(screen.getByRole("alert")).toHaveTextContent("Check your internet");
  await click(/Last list opened/);
  expect(screen.getByText(`list ${ID}`)).toBeInTheDocument();
});

test("app on Android: recent lists, without reading what was copied", async () => {
  window.matchMedia = (query) => ({ matches: query === "(display-mode: standalone)" });
  let reads = 0;
  clipboard(() => { reads += 1; return Promise.resolve(LINK); });
  renderApp();
  await click("Open list");
  expect(reads).toBe(0);
  expect(screen.getByText("1 song: Four")).toBeInTheDocument();
});

test("an unreadable last list is ignored", () => {
  localStorage.setItem("lastSharedList", "{nope");
  expect(lastSharedList()).toBeNull();
});

test("Safari on iPhone: copies the link, with only a short notice", async () => {
  iPhone({ app: false });
  const written = [];
  clipboard(null, (text) => { written.push(text); return Promise.resolve(); });
  window.history.pushState({}, "", `/shared-praises-list/${ID}`);
  render(<UseInAppButton />);
  await click("Use in the app");
  expect(written).toEqual([`${window.location.origin}/shared-praises-list/${ID}`]);
  expect(screen.getByRole("alert")).toHaveTextContent("Copied!");
  expect(screen.queryByRole("heading")).toBeNull();
  window.history.pushState({}, "", "/");
});

test("Safari can't copy: shows the link to copy by hand", async () => {
  iPhone({ app: false });
  clipboard(null, () => Promise.reject(new Error("no")));
  render(<UseInAppButton />);
  await click("Use in the app");
  expect(screen.getByLabelText("Link of this list")).toBeInTheDocument();
});

test("each button only shows where it is useful", () => {
  const both = () => render(<MemoryRouter><OpenListButton /><UseInAppButton /></MemoryRouter>);
  const names = () => screen.queryAllByRole("button").map((b) => b.textContent.trim());

  const other = both(); // in a browser tab on Android or a computer: nothing
  expect(names()).toEqual([]);
  other.unmount();
  iPhone({ app: true });
  const app = both();
  expect(names()).toEqual(["Open list"]);
  app.unmount();
  iPhone({ app: false });
  both();
  expect(names()).toEqual(["Use in the app"]);
});
