import { useState } from "react";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ShareLinkModal from "../components/ShareLinkModal";
import PagesOfLinks from "../components/PagesOfLinks";
import { isInstalledApp } from "./installedApp";
import { pageOfLink, useKeepAwakeInApp } from "./nativeApp";

afterEach(() => {
  delete window.mccApp;
});

test("which links open a page of the app", () => {
  const site = "https://mccsongbook.netlify.app";
  expect(pageOfLink(`${site}/shared-praises-list/AFF2-1?x=1`)).toBe("/shared-praises-list/AFF2-1");
  expect(pageOfLink(`${site}/praise/AFF2-1/chords`)).toBe("/praise/AFF2-1/chords");
  expect(pageOfLink("mccpraises://praise/AFF2-1/lyrics")).toBe("/praise/AFF2-1/lyrics");
  for (const other of [undefined, "", site, `${site}/login-admin`, `${site}.evil.com/praise/a/b`, "https://other.com/praise/a/b"]) {
    expect(pageOfLink(other)).toBeNull();
  }
});

test("a link opens its page, new even when the same page is open", async () => {
  let open;
  let removed = false;
  window.mccApp = { onLink: (callback) => { open = callback; return () => { removed = true; }; } };
  let mounted = 0;
  const List = () => {
    const [number] = useState(() => ++mounted);
    return <p>List {number}</p>;
  };
  const { unmount } = render(
    <MemoryRouter>
      <PagesOfLinks>
        <Routes>
          <Route path="/" element={<p>Home</p>} />
          <Route path="/shared-praises-list/:id" element={<List />} />
        </Routes>
      </PagesOfLinks>
    </MemoryRouter>
  );
  expect(screen.getByText("Home")).toBeInTheDocument();
  await act(async () => open("https://mccsongbook.netlify.app/login-admin"));
  expect(screen.getByText("Home")).toBeInTheDocument();
  await act(async () => open("https://mccsongbook.netlify.app/shared-praises-list/L1"));
  expect(screen.getByText("List 1")).toBeInTheDocument();
  await act(async () => open("https://mccsongbook.netlify.app/shared-praises-list/L2"));
  expect(screen.queryByText("List 1")).toBeNull();
  unmount();
  expect(removed).toBe(true);
});

test("only the app has the share sheet of the iPhone, with the same text as WhatsApp", async () => {
  const dialog = <ShareLinkModal openModal onCloseModal={() => {}} heading="Share" link="L" whatsAppText="Songs L" />;
  const { unmount } = render(dialog);
  expect(screen.queryByRole("button", { name: "Share by another app" })).toBeNull();
  expect(isInstalledApp()).toBe(false);
  unmount();
  const shared = [];
  window.mccApp = { share: (content) => shared.push(content) };
  expect(isInstalledApp()).toBe(true);
  render(dialog);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Share by another app" })); });
  expect(shared).toEqual([{ text: "Songs L" }]);
});

test("the screen stays on only while the song is open, and only in the app", () => {
  const Song = () => { useKeepAwakeInApp(); return null; };
  render(<Song />).unmount(); // in a browser: nothing happens
  const calls = [];
  window.mccApp = { keepAwake: (on) => calls.push(on) };
  const { unmount } = render(<Song />);
  expect(calls).toEqual([true]);
  unmount();
  expect(calls).toEqual([true, false]);
});
