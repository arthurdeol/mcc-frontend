// Only in the build that .github/workflows/iphone.yml makes: writes what works inside the app,
// to be read in its log. It never goes in the app that is published.
const start = performance.now();
const seconds = () => Math.round((performance.now() - start) / 100) / 10;
async function check() {
  const attempt = async (what) => {
    try {
      return await what();
    } catch (error) {
      return `ERROR ${error?.name}: ${error?.message}`;
    }
  };
  const header = document.querySelector("img.logo")?.parentElement;
  const asked = seconds();
  const api = await attempt(async () => (await fetch("https://mccapi.up.railway.app/SongBookMapList/Recent")).status);
  return {
    api: `${api} asked at ${asked} s, answered at ${seconds()} s`,
    songs: /\d+ - /.test(document.body.innerText),
    path: window.location.href,
    secure: window.isSecureContext,
    bridge: Object.keys(window.mccApp || {}),
    clipboard: typeof navigator.clipboard?.writeText,
    serviceWorker: "serviceWorker" in navigator,
    text: document.body.innerText.slice(0, 160),
    font: await attempt(() => document.fonts.check("700 18px Nunito")),
    fontsLoaded: [...document.fonts].filter((font) => font.status === "loaded").length,
    header: header && Math.round(header.getBoundingClientRect().top),
    screen: [window.innerWidth, window.innerHeight, window.screen.height],
    databases: await attempt(async () => (await indexedDB.databases()).map(({ name }) => name)),
  };
}
for (const time of [3, 12, 25]) {
  setTimeout(async () => console.log(`SELFTEST ${JSON.stringify(await check())}`), time * 1000);
}
