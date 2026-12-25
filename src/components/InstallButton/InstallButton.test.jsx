import { render, screen, act, fireEvent } from "@testing-library/react";
import InstallButton from ".";

const realAgent = window.navigator.userAgent;
const setNavigator = (key, value) =>
  Object.defineProperty(window.navigator, key, { value, configurable: true });

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15";

const canInstall = () => {
  const event = new Event("beforeinstallprompt", { cancelable: true });
  event.prompt = jest.fn(() => Promise.resolve());
  act(() => { window.dispatchEvent(event); });
  return event;
};
const button = () => screen.queryByRole("button", { name: "Install" });

afterEach(() => {
  act(() => { window.dispatchEvent(new Event("appinstalled")); });
  setNavigator("userAgent", realAgent);
  setNavigator("maxTouchPoints", 0);
  setNavigator("standalone", undefined);
  delete window.matchMedia;
});

test("hidden where the browser can't install", () => {
  render(<InstallButton />);
  expect(button()).toBeNull();
});

test("opens the browser's installation, once, and hides", async () => {
  render(<InstallButton />);
  const event = canInstall();
  expect(event.defaultPrevented).toBe(true);
  await act(async () => { fireEvent.click(button()); });
  expect(event.prompt).toHaveBeenCalledTimes(1);
  expect(button()).toBeNull();
});

test("shows even if the browser's event came before the page", () => {
  canInstall();
  render(<InstallButton />);
  expect(button()).toBeInTheDocument();
});

test("hides after installing from the browser's menu", () => {
  render(<InstallButton />);
  canInstall();
  act(() => { window.dispatchEvent(new Event("appinstalled")); });
  expect(button()).toBeNull();
});

test("iPhone: shows the steps", () => {
  setNavigator("userAgent", IPHONE);
  render(<InstallButton />);
  fireEvent.click(button());
  expect(screen.getByText("Add to Home Screen")).toBeInTheDocument();
});

test("iPad (says it is a Mac) shows it; a real Mac doesn't", () => {
  setNavigator("userAgent", MAC);
  setNavigator("maxTouchPoints", 5);
  const { unmount } = render(<InstallButton />);
  expect(button()).toBeInTheDocument();
  unmount();
  setNavigator("maxTouchPoints", 0);
  render(<InstallButton />);
  expect(button()).toBeNull();
});

test("hidden inside the installed app (iPhone and Android)", () => {
  setNavigator("userAgent", IPHONE);
  setNavigator("standalone", true);
  const { unmount } = render(<InstallButton />);
  expect(button()).toBeNull();
  unmount();
  setNavigator("standalone", undefined);
  window.matchMedia = (query) => ({ matches: query === "(display-mode: standalone)" });
  render(<InstallButton />);
  expect(button()).toBeNull();
});
