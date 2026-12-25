/** Opened from the home screen icon (public/manifest.json), not in a browser tab. */
export const isInstalledApp = () =>
  window.navigator.standalone === true || // iPhone and iPad
  Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches);
