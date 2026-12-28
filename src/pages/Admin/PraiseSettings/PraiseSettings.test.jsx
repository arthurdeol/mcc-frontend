import { render, screen, act, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../../../AuthContext";
import api from "../../../services/api";
import PraiseSettings from ".";

const song = {
  songBookMapId: "s1", active: true, theme: "Worship", englishTitle: "Grace", englishSongBookNumber: "1",
  portugueseTitle: "", portugueseSongBookNumber: "", lyrics: "From the lyrics", chords: "", chordsKey: "C",
  chordsPdf: [], lyricsPdf: [], sheetMusicPdf: [], audioFile: [], gesturesFile: [],
};
const real = { put: api.put, post: api.post, fetch: window.fetch };
let calls;
beforeEach(() => {
  calls = [];
  api.put = async (url, body) => { calls.push(["PUT", url, body]); };
  api.post = async (url, body) => { calls.push(["POST", url, body]); };
});
afterEach(() => {
  Object.assign(api, { put: real.put, post: real.post });
  window.fetch = real.fetch;
});

async function openPage(fromList, fromApi) {
  window.fetch = async () => ({ ok: true, json: async () => ({ ...song, ...fromApi }) });
  const state = { praiseId: "s1", praiseData: { ...song, ...fromList } };
  await act(async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={[{ pathname: "/praise-settings", state }]}>
          <PraiseSettings />
        </MemoryRouter>
      </AuthProvider>
    );
  });
  // Who is saving, for the history (AuthProvider drops a login without a valid token).
  localStorage.setItem("user", JSON.stringify({ userName: "Tester", email: "t@example.com" }));
}
const field = () => screen.getByRole("textbox", { name: "Slides text" });
const save = () =>
  act(async () => { fireEvent.click(document.querySelector("button[type=submit]")); });
const slidesCalls = () => calls.filter(([, url]) => url.endsWith("/Slides"));

test("Save also saves the slides, once, and the history says so", async () => {
  await openPage({ slides: "Old" }, { slides: "Old" });
  fireEvent.change(field(), { target: { value: "Verse\n\nChorus" } });
  await save();
  expect(calls[0].slice(0, 2)).toEqual(["PUT", "/SongBookMap"]);
  expect(slidesCalls()).toEqual([["PUT", "/SongBookMap/s1/Slides", { slides: "Verse\n\nChorus" }]]);
  const log = calls.find(([, url]) => url === "/log")[2];
  expect(JSON.parse(log.log).change).toContain("slides");
  await save();
  expect(slidesCalls()).toHaveLength(1);
});

test("slides that were not changed are not sent", async () => {
  await openPage({ slides: "Old" }, { slides: "Old" });
  await save();
  expect(calls[0].slice(0, 2)).toEqual(["PUT", "/SongBookMap"]);
  expect(slidesCalls()).toEqual([]);
});

test("after a reload shows the saved slides, not the ones from when the list opened", async () => {
  await openPage({ slides: "Old" }, { slides: "Newer" });
  expect(field().value).toBe("Newer");
});
