import { songFromTexts, syncSongTexts } from "./songTextsCache";

const entry = {
  songBookMapId: "song-1",
  englishTitle: "Amazing Grace",
  flagLyrics: false,
  flagChords: false,
  hasLyrics: true,
  hasChords: true,
};

describe("songFromTexts (song shown offline from the device)", () => {
  test("song from the list entry with the saved texts, and no files", () => {
    const song = songFromTexts(entry, { lyrics: "Amazing grace...", chords: "[G]Amazing" });

    expect(song.englishTitle).toBe("Amazing Grace");
    expect(song.lyrics).toBe("Amazing grace...");
    expect(song.chords).toBe("[G]Amazing");
    expect(song.chordsPdf).toEqual([]);
    expect(song.textsOnly).toBe(true);
  });

  test("shows the text even when the song normally shows the file (the file isn't here)", () => {
    const song = songFromTexts(entry, { lyrics: "Amazing grace...", chords: null });

    expect(song.flagLyrics).toBe(true);
    expect(song.flagChords).toBe(false); // no chords text: the chords tab shows the message
  });

  test("nothing on the device: null", () => {
    expect(songFromTexts(null, { lyrics: "x" })).toBeNull();
    expect(songFromTexts(entry, null)).toBeNull();
  });
});

describe("syncSongTexts", () => {
  test("without IndexedDB (nowhere to keep it) it doesn't download", async () => {
    let calls = 0;
    global.fetch = async () => {
      calls++;
      return { ok: true, text: async () => "[]" };
    };
    await syncSongTexts(); // jsdom has no IndexedDB
    expect(calls).toBe(0);
  });
});
