# Service worker (site offline)

`src/service-worker.js` keeps the site itself (HTML, JavaScript, CSS, images, font) on
each device, so the site opens without internet. The song list and the songs are kept
separately in IndexedDB (`src/services/songListCache.js`, `src/services/songCache.js`).

## How updates reach the devices

1. A new version is published on Netlify.
2. Next time someone opens the site, the browser downloads `/service-worker.js` again
   (`netlify.toml` makes sure it is never cached) and sees it changed.
3. The new service worker installs in the background with the new files and takes over
   at once. The page already open keeps working; **the new version shows the next
   time the site is opened**. The page is never reloaded by itself.

A site left open or added to the home screen also checks for a new version every time it
comes back to the screen.

## If something goes wrong: turning it off on every device

Rolling back the deploy on Netlify is **not enough**: devices keep the site they saved.
To remove the service worker everywhere:

1. Replace the contents of `src/service-worker.js` with:

   ```js
   /* eslint-disable no-restricted-globals */
   // Kill switch: removes the saved site from the device and the service worker itself.
   // eslint-disable-next-line no-unused-vars
   const ignored = self.__WB_MANIFEST; // required by the build, not used
   self.addEventListener("install", () => self.skipWaiting());
   self.addEventListener("activate", (event) => {
     event.waitUntil(
       (async () => {
         const keys = await caches.keys();
         await Promise.all(keys.map((key) => caches.delete(key)));
         await self.registration.unregister();
         const windows = await self.clients.matchAll({ type: "window" });
         windows.forEach((client) => client.navigate(client.url));
       })()
     );
   });
   ```

2. In `src/index.js`, remove the `registerServiceWorker();` line.
3. Publish. Each device removes the service worker the next time the site is opened, and
   the site works online as before. (The song list and songs in IndexedDB stay; they are
   not affected.)

Keep the kill switch published for a few weeks, so devices that open the site rarely also
get it. Then `src/service-worker.js` can be deleted.

## Checking it on a device

Chrome: DevTools → Application → Service workers / Cache storage.
To test offline: open the site once online, then DevTools → Network → Offline, and reload.
