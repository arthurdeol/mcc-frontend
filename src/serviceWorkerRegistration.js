// Registers the service worker (src/service-worker.js), only in the published site.
// See src/service-worker.js for what it does, and docs/service-worker.md to turn it off.

export function registerServiceWorker({
  nav = typeof navigator !== "undefined" ? navigator : undefined,
  win = typeof window !== "undefined" ? window : undefined,
  doc = typeof document !== "undefined" ? document : undefined,
  isProduction = process.env.NODE_ENV === "production",
  publicUrl = process.env.PUBLIC_URL || "",
} = {}) {
  if (!isProduction || !nav || !("serviceWorker" in nav) || !win) return false;

  const register = () => {
    nav.serviceWorker
      .register(`${publicUrl}/service-worker.js`)
      .then((registration) => {
        // A site left open (or added to the home screen) can stay open for days:
        // check for a new version whenever it comes back to the screen.
        doc?.addEventListener("visibilitychange", () => {
          if (doc.visibilityState === "visible") {
            registration.update().catch(() => {});
          }
        });
      })
      .catch((err) => console.error("Service worker registration failed:", err));
  };

  // Register after the page has loaded, so it doesn't compete with the first load.
  if (doc?.readyState === "complete") register();
  else win.addEventListener("load", register);
  return true;
}
