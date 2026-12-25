import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/global.css";
import "./services/installApp"; // early: hears that the site can be installed
import App from "./App";
import { registerServiceWorker } from "./serviceWorkerRegistration";
import { syncSongTexts } from "./services/songTextsCache";

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);

// Keeps the site on the device so it opens without internet (only in the published site).
registerServiceWorker();

// Keeps the lyrics and chords of every song on the device, so they open without internet.
// A few seconds after opening, so it doesn't compete with the page itself.
setTimeout(syncSongTexts, 5000);
