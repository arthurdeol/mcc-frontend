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
    `Verse one\n\n${CHORUS}\n\nW: Verse two\nM: (answer)\n\nFinal\nEnding`
  );
});

test("the chorus can come back after each verse, but not after the ending", () => {
  expect(draftFromLyrics(LYRICS, { chorusAfterVerses: true })).toBe(
    `Verse one\n\n${CHORUS}\n\nW: Verse two\nM: (answer)\n\n${CHORUS}\n\nFinal\nEnding`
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

test("which parts of a line are instructions", () => {
  const yellow = (line) => piecesOf(line).filter((p) => p.kind === "instruction").map((p) => p.text.trim());
  for (const line of ["Chorus", "SING 2X", "Sing chorus 2x", "Chorus (final 2x)", "Final", "Verse 2", "(3x)", "Repeat"]) {
    expect(yellow(line)).toEqual([line]);
  }
  expect(piecesOf("[Only women]")).toEqual([{ text: "Only women", kind: "instruction" }]);
  expect(yellow("M: We praise You (2x)")).toEqual(["M:", "(2x)"]);
  expect(yellow("Alleluia (final 2x)")).toEqual(["(final 2x)"]);
  expect(yellow("Glory (Chorus)")).toEqual(["(Chorus)"]);
  expect(yellow("[Women] Holy [all] holy")).toEqual(["Women", "all"]);
  for (const line of ["Sing to the Lord", "All my need.", "Repeat the sounding joy", "Men of faith rise up"]) {
    expect(yellow(line)).toEqual([]);
  }
});

test("what is answered, in parentheses, is told from what everybody sings", () => {
  const answers = (line) => piecesOf(line).filter((p) => p.kind === "answer").map((p) => p.text);
  expect(piecesOf("I love You (I love You) Lord (3x)")).toEqual([
    { text: "I love You ", kind: "sung" },
    { text: "(I love You)", kind: "answer" },
    { text: " Lord", kind: "sung" },
    { text: " (3x)", kind: "instruction" },
  ]);
  expect(answers("M: (All of my days)")).toEqual(["(All of my days)"]);
  expect(answers("(Holy, holy) You are (worthy)")).toEqual(["(Holy, holy)", "(worthy)"]);
  // Written in two lines.
  expect(answers("I will sing (I will sing")).toEqual(["(I will sing"]);
  expect(answers("and worship) forever")).toEqual(["and worship)"]);
  for (const line of ["(2x in the end)", "(to repeat)", "(Chorus)", "Holy, holy"]) expect(answers(line)).toEqual([]);
});

test("[instrumental] is a slide, and the chorus does not come back because of it", () => {
  const lyrics = "[chorus]\nRefrain\n[%%]\n[instrumental]\n[%%]\nVerse\n[%%]\n[instrumental]\n[%%]\n[final]\nBye";
  expect(draftFromLyrics(lyrics, { chorusAfterVerses: true })).toBe(
    "Chorus\nRefrain\n\n[instrumental]\n\nVerse\n\nChorus\nRefrain\n\n[instrumental]\n\nFinal\nBye"
  );
  expect(slidesFromText("One\n\n[instrumental]\n\nTwo\n[Instrumental]")).toEqual([
    ["One"], ["[instrumental]"], ["Two", "[Instrumental]"],
  ]);
  expect(piecesOf("[instrumental]")).toEqual([{ text: "instrumental", kind: "instruction" }]);
  expect(piecesOf("[instrumental] 2x").map((p) => p.kind)).toEqual(["instruction", "instruction"]);
});

test("[blank] is an empty line in the same slide", () => {
  expect(slidesFromText("One\n[blank]\nTwo")).toEqual([["One", "[blank]", "Two"]]);
  expect(piecesOf("[Blank]")).toEqual([{ text: "\u00a0", kind: "sung" }]);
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
