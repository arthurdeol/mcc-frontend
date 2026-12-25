import { render, screen, act, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useParams } from "react-router-dom";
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

afterEach(() => {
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

test("app on iPhone: opens the list from the copied link", async () => {
  iPhone({ app: true });
  clipboard(() => Promise.resolve(`1 - Song\n\n${LINK}`));
  renderApp();
  await click("Open list");
  await click("Paste link");
  expect(screen.getByText(`list ${ID}`)).toBeInTheDocument();
});

test("copied text without a list link: says so and stays", async () => {
  iPhone({ app: true });
  clipboard(() => Promise.resolve("hello"));
  renderApp();
  await click("Open list");
  await click("Paste link");
  expect(screen.getByRole("alert")).toHaveTextContent("no list link");
});

test("paste not allowed: the link can be put in the box", async () => {
  iPhone({ app: true });
  clipboard(() => Promise.reject(new Error("NotAllowedError")));
  renderApp();
  await click("Open list");
  await click("Paste link");
  fireEvent.change(screen.getByLabelText("Link of the list"), { target: { value: LINK } });
  expect(screen.getByText(`list ${ID}`)).toBeInTheDocument();
});

test("opens the last list again without the link", async () => {
  iPhone({ app: true });
  rememberSharedList(ID, { church: "Toronto", listDate: "2026-12-27T00:00:00" });
  renderApp();
  await click("Open list");
  await click("Last list opened: Toronto - 2026/12/27");
  expect(screen.getByText(`list ${ID}`)).toBeInTheDocument();
});

test("an unreadable last list is ignored", () => {
  localStorage.setItem("lastSharedList", "{nope");
  expect(lastSharedList()).toBeNull();
});

test("Safari on iPhone: copies the link and shows the steps", async () => {
  iPhone({ app: false });
  const written = [];
  clipboard(null, (text) => { written.push(text); return Promise.resolve(); });
  window.history.pushState({}, "", `/shared-praises-list/${ID}`);
  render(<UseInAppButton />);
  await click("Use in the app");
  expect(written).toEqual([`${window.location.origin}/shared-praises-list/${ID}`]);
  expect(screen.getByText("Link copied!")).toBeInTheDocument();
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

  const other = both(); // Android and computers: nothing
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
