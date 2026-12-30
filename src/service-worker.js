/* eslint-disable no-restricted-globals */

// Service worker: keeps the site itself (HTML, JavaScript, CSS, images, font) on the
// device, so the site opens without internet. The data (song list and songs) is kept
// separately in IndexedDB (src/services/songListCache.js and songCache.js); calls to the
// API are NOT handled here.
//
// Create React App builds this file into build/service-worker.js on `npm run build` and
// fills self.__WB_MANIFEST with the list of the site's files (with their hashes).
//
// Updates are automatic: when a new version is published, the new service worker
// installs in the background and takes over at once (skipWaiting + clientsClaim). A page
// already open keeps working with what it has loaded; the new version shows the next
// time the site is opened. The page is never reloaded by itself (that could interrupt
// someone in the middle of a service).
//
// To turn the service worker off on everyone's device, see docs/service-worker.md.

import { clientsClaim } from "workbox-core";
import { CacheableResponsePlugin } from "workbox-cacheable-response";
import { ExpirationPlugin } from "workbox-expiration";
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { CacheFirst, StaleWhileRevalidate } from "workbox-strategies";

self.skipWaiting();
clientsClaim();

// The site's own files (index.html, main.js, main.css...), listed at build time, plus
// the images from public/ that must show offline from the first visit (logo, error image, slides background).
// If one of these images changes, bump its revision.
// Not what is loaded apart, with import(): today, only the PDF library of the admin
// (src/services/pdfPictures.js), larger than the whole site.
precacheAndRoute([
  ...self.__WB_MANIFEST.filter(({ url }) => !/\.chunk\.js$|\/pdf\./.test(url)),
  { url: "/images/logomcc.jpeg", revision: "1" },
  { url: "/images/music-not-found.png", revision: "1" },
  { url: "/images/slides-background.webp", revision: "1" },
  { url: "/images/slides-background-plain.webp", revision: "1" },
  { url: "/images/slides-standby.webp", revision: "1" },
]);
// Removes the files of older versions.
cleanupOutdatedCaches();

// Any page of the site (/, /praise/..., /my-praises-list, admin...) is the same
// index.html: React decides what to show. Served from the device, so it opens offline.
const fileExtension = /\/[^/?]+\.[^/]+$/;
registerRoute(({ request, url }) => {
  if (request.mode !== "navigate") return false;
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.match(fileExtension)) return false; // a real file, like /images/x.png
  return true;
}, createHandlerBoundToURL(process.env.PUBLIC_URL + "/index.html"));

// Images in public/ (logo...): from the device, refreshed in the background.
registerRoute(
  ({ request, url }) =>
    url.origin === self.location.origin && request.destination === "image",
  new StaleWhileRevalidate({
    cacheName: "images",
    plugins: [new ExpirationPlugin({ maxEntries: 50 })],
  })
);

// Nunito font (Google Fonts): the CSS refreshed in the background, the font files kept.
registerRoute(
  ({ url }) => url.origin === "https://fonts.googleapis.com",
  new StaleWhileRevalidate({ cacheName: "google-fonts-stylesheets" })
);
registerRoute(
  ({ url }) => url.origin === "https://fonts.gstatic.com",
  new CacheFirst({
    cacheName: "google-fonts-webfonts",
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 30, maxAgeSeconds: 365 * 24 * 60 * 60 }),
    ],
  })
);
