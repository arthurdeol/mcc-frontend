import { songsToRemove } from "./songCache";

const MB = 1024 * 1024;
const song = (id, sizeMb, usedAt) => ({ id, size: sizeMb * MB, usedAt });

describe("songsToRemove (device song cache size limit)", () => {
  test("removes nothing while under the limit", () => {
    const saved = [song("a", 30, 1), song("b", 30, 2)];
    expect(songsToRemove(saved, new Set(), 100 * MB)).toEqual([]);
  });

  test("removes the songs used longest ago until it fits", () => {
    const saved = [
      song("newest", 40, 300),
      song("oldest", 40, 100),
      song("middle", 40, 200),
    ];
    // 120 MB > 100 MB: removing the oldest (40 MB) is enough.
    expect(songsToRemove(saved, new Set(), 100 * MB)).toEqual(["oldest"]);
    // 120 MB > 50 MB: oldest and then middle.
    expect(songsToRemove(saved, new Set(), 50 * MB)).toEqual(["oldest", "middle"]);
  });

  test("never removes songs of the service list, even the oldest", () => {
    const saved = [
      song("in-service", 60, 1),
      song("old", 30, 2),
      song("recent", 30, 3),
    ];
    expect(songsToRemove(saved, new Set(["in-service"]), 100 * MB)).toEqual(["old"]);
  });

  test("if only service list songs are left, keeps them all", () => {
    const saved = [song("a", 80, 1), song("b", 80, 2)];
    expect(songsToRemove(saved, new Set(["a", "b"]), 100 * MB)).toEqual([]);
  });
});

describe("filesOf (files downloaded on their own)", () => {
  const { filesOf } = require("./songCache");

  test("lists the files of every tab that come without content", () => {
    const song = {
      chordsPdf: [{ songBookMapFilesId: "c1", document: null }],
      lyricsPdf: [],
      sheetMusicPdf: [{ songBookMapFilesId: "s1", document: null }],
      gesturesFile: [{ songBookMapFilesId: "g1" }],
      audioFile: null,
    };
    expect(filesOf(song).map((f) => f.songBookMapFilesId)).toEqual(["c1", "s1", "g1"]);
  });

  test("files that came inside the song (older version) are not downloaded", () => {
    const song = { chordsPdf: [{ songBookMapFilesId: "c1", document: { file: "x" } }] };
    expect(filesOf(song)).toEqual([]);
  });
});

describe("getSongFile", () => {
  const { getSongFile } = require("./songCache");

  test("not saved on the device: downloads the file from the API", async () => {
    const blob = new Blob(["<svg/>"], { type: "image/svg+xml" });
    const urls = [];
    global.fetch = async (url) => {
      urls.push(url);
      return { ok: true, status: 200, blob: async () => blob };
    };

    await expect(getSongFile("song-1", { songBookMapFilesId: "file-9" })).resolves.toBe(blob);
    expect(urls).toEqual(["https://mccapi.up.railway.app/SongBookMapFiles/file-9/Content"]);
  });

  test("API error: rejects (the page shows the error message)", async () => {
    global.fetch = async () => ({ ok: false, status: 404 });
    await expect(getSongFile("song-1", { songBookMapFilesId: "x" })).rejects.toThrow();
  });
});

describe("filesShown (files worth downloading)", () => {
  const { filesShown } = require("./songCache");
  const f = (id, fileType) => ({ songBookMapFilesId: id, fileType, document: null });
  const song = (flags) => ({
    ...flags,
    lyricsPdf: [f("l1", "Lyrics")],
    chordsPdf: [f("c1", "Chords")],
    sheetMusicPdf: [f("s1", "SheetMusic")],
    gesturesFile: [f("g1", "Gestures")],
    audioFile: [f("a1", "Audio")],
  });
  const ids = (s) => filesShown(s).map((x) => x.songBookMapFilesId);

  test("song showing files: every file but audio", () => {
    expect(ids(song({ flagLyrics: false, flagChords: false }))).toEqual(["l1", "c1", "s1", "g1"]);
  });

  test("the special slides and their video, only on a computer", () => {
    const special = { slidePictures: [f("p1", "SlidePicture")], slideVideo: f("v1", "SlideVideo") };
    expect(ids(special)).toEqual(["p1", "v1"]);
    const agent = jest.spyOn(navigator, "userAgent", "get").mockReturnValue("iPhone");
    expect(ids(special)).toEqual([]);
    agent.mockRestore();
  });

  test("lyrics and chords set to text: their files are skipped", () => {
    expect(ids(song({ flagLyrics: true, flagChords: false }))).toEqual(["c1", "s1", "g1"]);
    expect(ids(song({ flagLyrics: false, flagChords: true }))).toEqual(["l1", "s1", "g1"]);
    expect(ids(song({ flagLyrics: true, flagChords: true }))).toEqual(["s1", "g1"]);
  });
});
