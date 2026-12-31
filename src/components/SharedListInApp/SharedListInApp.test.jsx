import { render, screen, act, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useParams } from "react-router-dom";
import api from "../../services/api";
import { OpenListButton } from ".";
import { lastSharedList, rememberSharedList, sharedListIdFrom } from "../../services/sharedListLink";

const ID = "5D1ECD85-F406-4A61-B3A9-4B7172CAED62";
const LINK = `https://mccsongbook.netlify.app/shared-praises-list/${ID}`;
const setNavigator = (key, value) =>
  Object.defineProperty(window.navigator, key, { value, configurable: true });

const openedFromIcon = () => setNavigator("standalone", true);
const PHONE = "Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0.0.0 Mobile Safari/537.36";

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
  setNavigator("userAgent", PHONE);
  answerWith(() => Promise.resolve({ data: RECENT }));
});

afterEach(() => {
  api.get = realGet;
  delete window.matchMedia;
  setNavigator("standalone", undefined);
  delete window.navigator.userAgent;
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

test("recent lists tell who, when and which songs; empty ones are left out", async () => {
  openedFromIcon();
  renderApp();
  await click("Open list");
  expect(screen.getByText("4 songs: One, Two, Three...")).toBeInTheDocument();
  expect(screen.getByText("1 song: Four")).toBeInTheDocument();
  expect(screen.queryByText(/Empty/)).toBeNull();
});

test("without internet: says so, and the last list still opens", async () => {
  openedFromIcon();
  answerWith(() => Promise.reject(new Error("Network Error")));
  rememberSharedList(ID, { church: "Toronto", listDate: "2026-12-27T00:00:00" });
  renderApp();
  await click("Open list");
  expect(screen.getByRole("alert")).toHaveTextContent("Check your internet");
  await click(/Last list opened/);
  expect(screen.getByText(`list ${ID}`)).toBeInTheDocument();
});

test("an unreadable last list is ignored", () => {
  localStorage.setItem("lastSharedList", "{nope");
  expect(lastSharedList()).toBeNull();
});

test("choosing a recent list opens it", async () => {
  openedFromIcon();
  renderApp();
  await click("Open list");
  expect(requests).toEqual(["/SongBookMapList/Recent"]);
  await click(/2026\/12\/27 - Ana/);
  expect(screen.getByText("list aaa-1")).toBeInTheDocument();
});

test("a link pasted in the box opens its list", async () => {
  openedFromIcon();
  renderApp();
  await click("Open list");
  fireEvent.change(screen.getByLabelText("Link of the list"), { target: { value: LINK } });
  expect(screen.getByText(`list ${ID}`)).toBeInTheDocument();
});

test("shows in the installed app on Android too, but not in the browser of a phone", () => {
  const tab = renderApp();
  expect(screen.queryByRole("button")).toBeNull();
  tab.unmount();
  window.matchMedia = (query) => ({ matches: query === "(display-mode: standalone)" });
  renderApp();
  expect(screen.getByRole("button", { name: "Open list" })).toBeInTheDocument();
});

test("on a computer it shows in the browser too, and opens a list", async () => {
  delete window.navigator.userAgent; // jsdom's own: not a phone
  renderApp();
  await click("Open list");
  await click(/2026\/12\/27 - Ana/);
  expect(screen.getByText("list aaa-1")).toBeInTheDocument();
});
