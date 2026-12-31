import { draftFromLyrics, hasChorus, piecesOf, slidesFromText, slidesOfSong } from "./slides";

const LYRICS = [
  "[intro]", "Verse one", "[%%]",
  "[chorus] (2x in the end)", "[.2]Chorus a", "[.2][@]Chorus b", "[%%]",
  "[b]Rhythm: slow", "[W]Verse two", "[M](answer)", "[%%]",
  "[final]", "Ending", "[%%]", "[b]Repeat song",
].join("\r\n");

const CHORUS = "Chorus (2x in the end) (2x)\nChorus a\nChorus b";

test("the lyrics become slides, with the instructions to who sings on their own line", () => {
  expect(draftFromLyrics(LYRICS)).toBe(
    `Verse one\n\n${CHORUS}\n\nVerse two [W]\n(answer) [M]\n\nFinal\nEnding`
  );
});

test("the chorus can come back after each verse, but not after the ending", () => {
  expect(draftFromLyrics(LYRICS, { chorusAfterVerses: true })).toBe(
    `Verse one\n\n${CHORUS}\n\nVerse two [W]\n(answer) [M]\n\n${CHORUS}\n\nFinal\nEnding`
  );
  expect(hasChorus(LYRICS)).toBe(true);
  expect(hasChorus("Verse\n[%%]\nOther")).toBe(false);
});

test("the chorus mark alone before the separator is the title of the next block", () => {
  expect(draftFromLyrics("One\n[%%]\n[chorus]\n[%%]\nRefrain\n[%%]\nTwo", { chorusAfterVerses: true })).toBe(
    "One\n\nChorus\nRefrain\n\nTwo\n\nChorus\nRefrain"
  );
});

test("a repeat is announced before it, or marked where it ends when more is sung after it", () => {
  expect(draftFromLyrics("[.2]A\n[.2][@]B")).toBe("Sing 2x\nA\nB");
  expect(draftFromLyrics("Once\n[.3]A\n[.3][@]B")).toBe("Once\nSing 3x\nA\nB");
  expect(draftFromLyrics("[.2][@]A\nB")).toBe("A (2x)\nB");
  expect(draftFromLyrics("A   } 2x")).toBe("A (2x)");
});

test("a repeat too long for one slide comes again in full", () => {
  const lines = Array.from({ length: 10 }, (_, i) => `L${i}`);
  const [one, two] = [lines.slice(0, 5).join("\n"), lines.slice(5).join("\n")];
  const repeated = lines.map((line, i) => `[.2]${i ? "" : "[@]"}${line}`).join("\n");
  expect(draftFromLyrics(repeated)).toBe([one, two, one, two].join("\n\n"));
  expect(draftFromLyrics(`${lines.join("\n")}\n[.2]A\n[.2][@]B`)).toBe([one, two, "Sing 2x\nA\nB"].join("\n\n"));
});

/** The yellow parts of a slide. */
const yellow = (...lines) => piecesOf(lines).flat().filter((p) => p.yellow && p.text.trim()).map((p) => p.text.trim());

test("which parts of a line are instructions", () => {
  for (const line of ["Chorus", "SING 2X", "Sing chorus 2x", "Chorus (final 2x)", "Final", "Verse 2", "(3x)", "Repeat"]) {
    expect(yellow(line)).toEqual([line]);
  }
  expect(piecesOf(["[Only women]"])).toEqual([[{ text: "Only women", yellow: true }]]);
  expect(yellow("Men: We praise You (2x)")).toEqual(["Men:", "(2x)"]);
  expect(yellow("Alleluia (final 2x)")).toEqual(["(final 2x)"]);
  for (const line of ["Sing to the Lord", "All my need.", "Repeat the sounding joy", "Men of faith rise up"]) {
    expect(yellow(line)).toEqual([]);
  }
});

test("what is answered, in parentheses, is yellow", () => {
  expect(piecesOf(["I love You (I love You) Lord (3x)"])).toEqual([[
    { text: "I love You " },
    { text: "(I love You)", yellow: true },
    { text: " Lord" },
    { text: " (3x)", yellow: true },
  ]]);
  // Written in two lines.
  expect(yellow("I will sing (I will sing", "and worship) forever")).toEqual(["(I will sing", "and worship)"]);
});

test("who sings comes after what they sing, and the second voice is yellow", () => {
  const read = (text) => slidesFromText(text)[0];
  expect(read("[W]Holy\n[M] (holy)\n[M]Awake [W](awake)\nDo Your will [M](Your will)\nAll")).toEqual([
    "Holy [W]", "(holy) [M]", "Awake [M] (awake) [W]", "Do Your will (Your will) [M]", "All",
  ]);
  for (const line of ["Holy [W]", "Awake [M] (awake) [W]", "Holy [M] (2x)"]) expect(read(line)).toEqual([line]);
  expect(draftFromLyrics("[.2][W]A\n[.2][@][M]B\nC")).toBe("A [W]\nB [M] (2x)\nC");

  expect(piecesOf(["This hour [W]", "By the blood [M]", "In need"])).toEqual([
    [{ text: "This hour " }, { text: "[W]", yellow: true }],
    [{ text: "By the blood ", yellow: true }, { text: "[M]", yellow: true }],
    [{ text: "In need" }],
  ]);
  // Whoever starts is in white, the men or the women, also when an answer comes before.
  expect(yellow("A [M]", "(a) [W]", "B [M]")).toEqual(["[M]", "(a)", "[W]", "[M]"]);
  expect(yellow("(a) [W]", "A [M]")).toEqual(["(a)", "[W]", "[M]"]);
});

test("[instrumental] goes below what is sung before it, and the chorus does not come back because of it", () => {
  const lyrics = "[instrumental]\n[%%]\n[chorus]\nRefrain\n[%%]\n[instrumental]\n[%%]\nVerse\n[%%]\n[instrumental]\n[%%]\n[final]\nBye";
  const chorus = "Chorus\nRefrain\n[blank]\n[instrumental]";
  expect(draftFromLyrics(lyrics, { chorusAfterVerses: true })).toBe(
    `[instrumental]\n\n${chorus}\n\nVerse\n\n${chorus}\n\nFinal\nBye`
  );
  // Written by hand, it stays where it was put.
  expect(slidesFromText("One\n\n[instrumental]\n\nTwo\n[Instrumental]")).toEqual([
    ["One"], ["[instrumental]"], ["Two", "[Instrumental]"],
  ]);
  expect(piecesOf(["[instrumental]"])).toEqual([[{ text: "instrumental", yellow: true, italic: true }]]);
});

test("[blank] is an empty line in the same slide", () => {
  expect(slidesFromText("One\n[blank]\nTwo")).toEqual([["One", "[blank]", "Two"]]);
  expect(piecesOf(["[Blank]"])).toEqual([[{ text: "\u00a0" }]]);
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

test("the title is on the first slide only, and the end on the last; own slides win over the lyrics", () => {
  const song = { englishTitle: "Grace", englishSongBookNumber: "1", portugueseTitle: "Graça", lyrics: "From lyrics" };
  expect(slidesOfSong({ ...song, slides: "Own\n\nSecond" })).toEqual([
    { heading: "Grace", lines: ["Own"] },
    { lines: ["Second"], end: true },
  ]);
  expect(slidesOfSong({ ...song, slides: "  " })[0]).toEqual({ heading: "Grace", lines: ["From lyrics"], end: true });
  expect(slidesOfSong({ portugueseTitle: "Graça", portugueseSongBookNumber: "7" })).toEqual([
    { heading: "Graça", lines: [] },
  ]);
});
