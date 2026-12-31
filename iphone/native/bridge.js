// What the iPhone gives to the site. It becomes window.mccApp, used by src/services/nativeApp.js;
// in a browser it does not exist. Kept here so that the site does not depend on Capacitor.
import { App } from "@capacitor/app";
import { Share } from "@capacitor/share";
import { KeepAwake } from "@capacitor-community/keep-awake";

window.mccApp = {
  /** The share sheet of the iPhone. Closing it without choosing is not an error. */
  share: (content) => Share.share(content).catch(() => {}),

  keepAwake: (on) => (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(() => {}),

  /** Calls open(url) for each link that opens the app, also the one that started it. */
  onLink(open) {
    const listener = App.addListener("appUrlOpen", ({ url }) => open(url));
    return () => listener.then((handle) => handle.remove());
  },
};
