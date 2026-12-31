import { nativeApp } from "./nativeApp";

/** The iPhone app, or opened from the home screen icon (public/manifest.json): not in a browser tab. */
export const isInstalledApp = () =>
  Boolean(nativeApp()) ||
  window.navigator.standalone === true || // iPhone and iPad
  Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches);
