import { useEffect } from "react";
import { SITE_URL } from "../config";

/** What the iPhone gives to the site inside the app (iphone/native/bridge.js); null in a browser. */
export const nativeApp = () => window.mccApp || null;

/** The page of a link that opened the app, of the site or "mccpraises://...": only songs and lists. */
export function pageOfLink(url) {
  const page = [SITE_URL, "mccpraises:/"].find((start) => url?.startsWith(`${start}/`));
  const [path] = page ? url.slice(page.length).split(/[?#]/) : [];
  return /^\/(praise\/[\w-]+\/\w+|shared-praises-list\/[\w-]+)\/?$/.test(path) ? path : null;
}

/** In the app, the screen stays on while the song is being played or sung. */
export function useKeepAwakeInApp() {
  useEffect(() => {
    const app = nativeApp();
    app?.keepAwake(true);
    return () => app?.keepAwake(false);
  }, []);
}
