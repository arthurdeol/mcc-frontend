import { render, screen, act, fireEvent } from "@testing-library/react";
import SharePraiseButton from ".";

const song = { songBookMapId: "abc-1", englishSongBookNumber: "12", englishTitle: "Amazing Grace ", portugueseTitle: "Outro" };
const URL = "https://mccsongbook.netlify.app/praise/abc-1/chords";
const setNavigator = (key, value) =>
  Object.defineProperty(window.navigator, key, { value, configurable: true });

afterEach(() => {
  setNavigator("share", undefined);
  setNavigator("clipboard", undefined);
});

const tapShare = (props) => {
  render(<SharePraiseButton song={song} tab="chords" {...props} />);
  return act(async () => { fireEvent.click(screen.getByRole("button", { name: "Share this song" })); });
};

test("opens the phone's menu with the name and the official link of the open tab", async () => {
  const shared = [];
  setNavigator("share", async (data) => { shared.push(data); });
  await tapShare();
  expect(shared).toEqual([{ title: "12 - Amazing Grace", text: "12 - Amazing Grace", url: URL }]);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a song without English title shares the Portuguese one", async () => {
  const shared = [];
  setNavigator("share", async (data) => { shared.push(data); });
  await tapShare({ song: { songBookMapId: "x", portugueseSongBookNumber: "7", portugueseTitle: "Pelo sangue" } });
  expect(shared[0].text).toBe("7 - Pelo sangue");
});

test("closing the menu without sharing does nothing else", async () => {
  const copied = [];
  setNavigator("share", () => Promise.reject(Object.assign(new Error(), { name: "AbortError" })));
  setNavigator("clipboard", { writeText: async (text) => { copied.push(text); } });
  await tapShare();
  expect(copied).toEqual([]);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("without that menu, copies the link", async () => {
  const copied = [];
  setNavigator("clipboard", { writeText: async (text) => { copied.push(text); } });
  await tapShare();
  expect(copied).toEqual([URL]);
  expect(screen.getByText("Link copied!")).toBeInTheDocument();
});

test("can't copy either: shows the link", async () => {
  await tapShare();
  expect(screen.getByText(URL)).toBeInTheDocument();
});
