// Installing the site on the home screen as an app (public/manifest.json).
//
// Chrome, Edge and Samsung Internet tell the page when it can be installed
// ("beforeinstallprompt") and let a button of ours open the installation. They don't send
// the event when it is already installed. iPhone and iPad have no such thing: there the
// person has to use the browser's Share menu, so we show the steps.

let promptEvent = null;
const listeners = new Set();

const setPromptEvent = (event) => {
  promptEvent = event;
  listeners.forEach((listener) => listener());
};

// The event can come before React shows the page: index.js imports this file at the start.
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault(); // our button instead of the browser's own banner
  setPromptEvent(event);
});
window.addEventListener("appinstalled", () => setPromptEvent(null));

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Opened from the home screen icon (not in a browser tab). */
export const isInstalledApp = () =>
  window.navigator.standalone === true ||
  Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches);

export const isAppleMobile = () =>
  /iPhone|iPad|iPod/.test(window.navigator.userAgent) ||
  // iPads introduce themselves as a Mac, but Macs have no touch screen.
  (/Macintosh/.test(window.navigator.userAgent) && window.navigator.maxTouchPoints > 1);

/**
 * How this device can install the site: "prompt" (our button opens the installation),
 * "steps" (iPhone/iPad: show how) or null (already the app, or the browser can't).
 */
export function installMode() {
  if (isInstalledApp()) return null;
  if (promptEvent) return "prompt";
  return isAppleMobile() ? "steps" : null;
}

/** Opens the browser's installation. The browser allows each event to be used only once. */
export async function promptInstall() {
  const event = promptEvent;
  if (!event) return;
  setPromptEvent(null);
  await event.prompt();
}
