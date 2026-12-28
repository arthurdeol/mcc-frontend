import { render, screen, act, fireEvent } from "@testing-library/react";
import SharePraiseButton from ".";
import ShareListLinkModal from "../ShareListLinkModal";

const LINK = "https://mccsongbook.netlify.app/praise/abc-1/chords";
const realOpen = window.open;
const setClipboard = (writeText) =>
  Object.defineProperty(window.navigator, "clipboard", { value: { writeText }, configurable: true });
const click = (name) =>
  act(async () => { fireEvent.click(screen.getByRole("button", { name })); });

let opened;
beforeEach(() => {
  opened = [];
  window.open = (url) => { opened.push(url); };
});
afterEach(() => {
  window.open = realOpen;
  setClipboard(undefined);
});

const openDialog = async () => {
  render(<SharePraiseButton id="abc-1" tab="chords" />);
  await click("Share this song");
};
const whatsAppText = () => new URL(opened[0]).searchParams.get("text");

test("shows the official link of the open tab, and closes", async () => {
  await openDialog();
  expect(screen.getByText("Share this song via this link:")).toBeInTheDocument();
  expect(screen.getByDisplayValue(LINK)).toBeInTheDocument();
  await click("Close");
  expect(screen.queryByDisplayValue(LINK)).toBeNull();
});

test("WhatsApp gets only the link", async () => {
  await openDialog();
  await click("Send by WhatsApp");
  expect(whatsAppText()).toBe(LINK);
});

test("copies the link", async () => {
  const copied = [];
  setClipboard(async (text) => { copied.push(text); });
  await openDialog();
  await click("Copy link");
  expect(copied).toEqual([LINK]);
  expect(screen.getByText("Link Copied!")).toBeInTheDocument();
});

test("doesn't say it copied when it couldn't", async () => {
  setClipboard(() => Promise.reject(new Error("not allowed")));
  await openDialog();
  await click("Copy link");
  expect(screen.queryByText("Link Copied!")).toBeNull();
  expect(screen.getByText(/Could not copy/)).toBeInTheDocument();
});

test("a list still goes to WhatsApp with its songs and link", async () => {
  const songs = [
    { englishTitle: "One", englishSongBookNumber: "1" },
    { englishTitle: "Two", containsInCiasSongBook: true },
    { portugueseTitle: "Tres", portugueseSongBookNumber: "3" },
  ];
  render(<ShareListLinkModal openModal onCloseModal={() => {}} listIdToShare="L1" servicePraises={songs} />);
  expect(screen.getByText("Share the list via this link:")).toBeInTheDocument();
  await click("Send by WhatsApp");
  expect(whatsAppText()).toBe(
    "1 - One\n(CIA's) Two\n3 - Tres\n\nhttps://mccsongbook.netlify.app/shared-praises-list/L1"
  );
});
