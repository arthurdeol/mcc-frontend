/**
 * Opens the app in an iPhone or in an iPad simulator, only on a Mac: node simulator.js <App.app> <folder> <iPhone|iPad>.
 * Keeps in the folder pictures of the list, of a song opened by a link and of a shared list, and the log.
 */
import { execFileSync, spawn } from "node:child_process";
import { createWriteStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const [app, folder, kind] = process.argv.slice(2);
const APP_ID = "com.mccsongbook.praises";
const API = "https://mccapi.up.railway.app";
mkdirSync(folder, { recursive: true });
const simctl = (...args) => execFileSync("xcrun", ["simctl", ...args], { encoding: "utf8" });

const [recent] = await (await fetch(`${API}/SongBookMapList/Recent`)).json();
const list = await (await fetch(`${API}/SongBookMapList/${recent.songBookMapListId}`)).json();
const pages = {
  song: `mccpraises://praise/${list.songs[0].song.songBookMapId}/lyrics`,
  list: `mccpraises://shared-praises-list/${recent.songBookMapListId}`,
};

const devices = Object.values(JSON.parse(simctl("list", "devices", "available", "-j")).devices).flat();
const device = devices.filter(({ name }) => name.startsWith(kind)).at(-1);
if (!device) throw new Error(`There is no ${kind} simulator.`);
const { udid, name } = device;
const picture = (what) => simctl("io", udid, "screenshot", path.join(folder, `${kind}-${what}.png`));
simctl("bootstatus", udid, "-b");
simctl("install", udid, app);
// Without this the simulator asks before a link opens the app, and nobody is there to answer.
const approved = ["com.apple.launchservices.schemeapproval", "com.apple.CoreSimulator.CoreSimulatorBridge-->mccpraises"];
simctl("spawn", udid, "defaults", "write", ...approved, "-string", APP_ID);
const log = path.join(folder, `${kind}.log`);
writeFileSync(log, "");
const tests = () => readFileSync(log, "utf8").split("\n").filter((line) => line.includes("SELFTEST"));
let run;
const open = async (what) => {
  const before = tests().length;
  run = spawn("xcrun", ["simctl", "launch", "--console-pty", udid, APP_ID]);
  run.stdout.pipe(createWriteStream(log, { flags: "a" }));
  for (let seconds = 0; seconds < 120 && tests().length < before + 3; seconds += 2) await wait(2000);
  picture(what);
  const songs = tests().length > before && tests().at(-1).includes('"songs":true');
  console.log(`${what}: ${songs ? "shows the songs" : "WITHOUT the songs"}`);
  return songs;
};
const close = () => {
  simctl("terminate", udid, APP_ID);
  run.kill();
};
// A simulator that has just started may still be without internet: then a second try has to work.
if (!(await open("home"))) {
  close();
  if (!(await open("home-again"))) process.exitCode = 1;
}
for (const [what, link] of Object.entries(pages)) {
  simctl("openurl", udid, link);
  await wait(12000);
  picture(what);
}
// Closed, and opened by a link.
close();
simctl("openurl", udid, pages.list);
await wait(20000);
picture("cold-link");
console.log(`${name}\n${tests().join("\n") || readFileSync(log, "utf8").slice(-3000)}`);
