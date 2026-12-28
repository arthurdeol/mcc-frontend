import { draftFromLyrics, hasChorus, slidesFromText, slidesOfSong } from "./slides";

const LYRICS = [
  "[intro]", "Verse one", "[%%]",
  "[chorus] (2x in the end)", "[.2]Chorus a", "[.2][@]Chorus b", "[%%]",
  "[b]Rhythm: slow", "[W]Verse two", "[M](answer)", "[%%]",
  "[final]", "Ending", "[%%]", "[b]Repeat song",
].join("\r\n");

test("the lyrics become slides without the marks and the instructions to who plays", () => {
  expect(draftFromLyrics(LYRICS)).toBe(
    "Verse one\n\nChorus a\nChorus b (2x)\n\nW: Verse two\nM: (answer)\n\nEnding"
  );
});

test("the chorus can come back after each verse, but not after the ending", () => {
  expect(draftFromLyrics(LYRICS, { chorusAfterVerses: true })).toBe(
    "Verse one\n\nChorus a\nChorus b (2x)\n\nW: Verse two\nM: (answer)\n\nChorus a\nChorus b (2x)\n\nEnding"
  );
  expect(hasChorus(LYRICS)).toBe(true);
  expect(hasChorus("Verse\n[%%]\nOther")).toBe(false);
});

test("the chorus mark alone before the separator is the title of the next block", () => {
  expect(draftFromLyrics("One\n[%%]\n[chorus]\n[%%]\nRefrain\n[%%]\nTwo", { chorusAfterVerses: true })).toBe(
    "One\n\nRefrain\n\nTwo\n\nRefrain"
  );
});

test("a long block of the lyrics is split, one written by hand is not", () => {
  const ten = Array.from({ length: 10 }, (_, i) => `Line ${i}`).join("\n");
  expect(slidesFromText(draftFromLyrics(ten)).map((s) => s.length)).toEqual([5, 5]);
  expect(slidesFromText(ten).map((s) => s.length)).toEqual([10]);
});

test("a blank line starts a slide, however many there are", () => {
  expect(slidesFromText("\n\nA\nB\n  \n\n\nC\n")).toEqual([["A", "B"], ["C"]]);
  expect(slidesFromText("")).toEqual([]);
});

test("a song shows its title, then its own slides or else the lyrics", () => {
  const song = { englishTitle: "Grace", englishSongBookNumber: "1", portugueseTitle: "Graça", lyrics: "From lyrics" };
  expect(slidesOfSong({ ...song, slides: "Own" })).toEqual([
    { heading: "1 - Grace", subtitle: "Graça" },
    { heading: "1 - Grace", lines: ["Own"] },
  ]);
  expect(slidesOfSong({ ...song, slides: "  " })[1]).toEqual({ heading: "1 - Grace", lines: ["From lyrics"] });
  expect(slidesOfSong({ portugueseTitle: "Graça", portugueseSongBookNumber: "7" })).toEqual([
    { heading: "7 - Graça", subtitle: "" },
  ]);
});
