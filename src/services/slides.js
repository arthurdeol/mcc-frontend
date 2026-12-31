// The slides projected in the service. A song has its own slides text (the "slides" field,
// written in the admin): one slide per block, blocks separated by a blank line, in the order
// it is sung. Without one, the slides are made from the lyrics.

const BLOCK_END = /\n[ \t]*\n|\[%%\]|\[break\]/;
const MAX_LINES = 8; // a longer block of the lyrics becomes two or more slides

/**
 * The marks of the lyrics (see TablePraiseSymbols) taken out: only what is sung stays, with
 * the instructions to who sings on a line of their own ("Chorus", "Sing 2x").
 */
function readBlock(text) {
  let part = null; // "Chorus" or "Final", with what is written after it: "Chorus (final 2x)"
  let group = null; // open "[.2]" group: { times, shown, from }
  const groups = [];
  const lines = [];
  const closeGroup = () => {
    if (group?.shown && lines.length > group.from) groups.push({ ...group, to: lines.length });
    group = null;
  };

  for (const raw of text.split("\n")) {
    let line = raw;
    const start = line.match(/^\s*\[\.(\d+)\]/);
    if (!start) closeGroup();
    else {
      group = group || { times: Number(start[1]), shown: false, from: lines.length };
      group.shown = group.shown || line.includes("[@]");
      line = line.replace(start[0], "");
    }
    const title = line.match(/\[(chorus|final)\](.*)/);
    if (title) part = `${title[1] === "chorus" ? "Chorus" : "Final"} ${title[2].trim()}`.trim();
    // Instructions to who plays ("Repeat song", "Rhythm: ...") are not for the slides.
    if (title || /\[(intro|instrumental|b|repeat[^\]]*)\]/.test(line)) continue;
    line = line
      .replace(/\[@\]/g, "")
      .replace(/\[([MW])\]\s*/g, "$1: ")
      .replace(/\s*[}|]\s*(\d+)\s*x\s*$/i, " ($1x)") // a brace typed by hand
      .trim();
    if (line) lines.push(line);
  }
  closeGroup();

  // A repeat that goes to the end of the block is announced before it; any other one is
  // marked where it ends.
  const last = groups[groups.length - 1];
  const repeat = last?.to === lines.length ? groups.pop() : null;
  groups.forEach(({ times, to }) => {
    lines[to - 1] += ` (${times}x)`;
  });
  return { part, lines, repeat };
}

/** Too long for one slide: the repeated end goes apart from what is sung once. */
function separateRepeat(block) {
  const { part, lines, repeat } = block;
  if (lines.length <= MAX_LINES || !repeat?.from) return [block];
  return [
    { part, lines: lines.slice(0, repeat.from), repeat: null },
    { part: null, lines: lines.slice(repeat.from), repeat: { ...repeat, from: 0 } },
  ];
}

function readBlocks(text) {
  const blocks = [];
  let part = null; // "[chorus]" alone before the separator: it is the title of the next block
  for (const piece of (text || "").replace(/\r\n?/g, "\n").split(BLOCK_END)) {
    const block = readBlock(piece);
    if (block.lines.length === 0) {
      part = block.part || part;
      continue;
    }
    blocks.push({ ...block, part: block.part || part });
    part = null;
  }
  return blocks;
}

function splitLong(lines) {
  if (lines.length <= MAX_LINES) return [lines];
  const parts = Math.ceil(lines.length / MAX_LINES);
  const size = Math.ceil(lines.length / parts);
  return Array.from({ length: parts }, (_, i) => lines.slice(i * size, (i + 1) * size));
}

/** The slides of a block, as lists of lines, with its instructions. */
function slidesOfBlock({ part, lines, repeat }) {
  const slides = splitLong(lines);
  if (slides.length > 1) {
    // "Sing 2x" on the first of two slides would repeat only half: they come again instead.
    const all = Array.from({ length: repeat?.times || 1 }, () => slides).flat();
    return part ? [[part, ...all[0]], ...all.slice(1)] : all;
  }
  if (!repeat) return [part ? [part, ...lines] : lines];
  if (repeat.from > 0) {
    const before = lines.slice(0, repeat.from);
    const again = [`Sing ${repeat.times}x`, ...lines.slice(repeat.from)];
    return [[...(part ? [part] : []), ...before, ...again]];
  }
  return [[part ? `${part} (${repeat.times}x)` : `Sing ${repeat.times}x`, ...lines]];
}

const isChorus = (block) => Boolean(block?.part?.startsWith("Chorus"));

/** After the chorus is first sung, again after each verse. Not after the ending. */
function withChorusBack(blocks) {
  const first = blocks.findIndex(isChorus);
  if (first === -1) return blocks;
  return blocks.flatMap((block, i) => {
    const comesBack =
      i > first && !block.part && !isChorus(blocks[i + 1]);
    return comesBack ? [block, blocks[first]] : [block];
  });
}

/** A first version of the slides text, made from the lyrics, to be changed by hand. */
export function draftFromLyrics(lyrics, { chorusAfterVerses = false } = {}) {
  const blocks = readBlocks(lyrics);
  return (chorusAfterVerses ? withChorusBack(blocks) : blocks)
    .flatMap(separateRepeat)
    .flatMap(slidesOfBlock)
    .map((lines) => lines.join("\n"))
    .join("\n\n");
}

export const hasChorus = (lyrics) => readBlocks(lyrics).some(isChorus);

/** Each slide as a list of lines. What was written by hand is never split. */
export const slidesFromText = (slides) =>
  readBlocks(slides).flatMap((block) =>
    block.part || block.repeat ? slidesOfBlock(block) : [block.lines]
  );

const WHO = "chorus|final|ending|bridge|verse|men|women|all|everyone|sing|repeat";
const INSTRUCTION = new RegExp(
  "^(?:\\[.+\\]" + // [anything in brackets]
    `|(?:${WHO})(?: (?:the )?(?:chorus|verse|song|bridge))?(?: \\d+)?(?: ?\\(.*\\)| ?\\d* ?x)?:?` +
    "|\\(?\\d+ ?x\\)?)$",
  "i"
);

/**
 * What a line of a slide has: { text, instruction } pieces. Instructions (in another color)
 * are lines like "Chorus", "Sing 2x" or "[anything in brackets]", a "Men:" / "W:" in the
 * beginning and a "(2x)" at the end.
 */
export function piecesOf(line) {
  if (INSTRUCTION.test(line)) {
    return [{ text: line.replace(/^\[(.+)\]$/, "$1"), instruction: true }];
  }
  const [, who, sung, times] = line.match(
    /^((?:M|W|M\/W|Men|Women|All): *)?(.*?)( *\(?\d+ ?x\)?)?$/i
  );
  return [
    { text: who, instruction: true },
    { text: sung, instruction: false },
    { text: times, instruction: true },
  ].filter((piece) => piece.text);
}

/** The title and number of a song, in English when it has an English title. */
export function titleOf(song) {
  return song.englishTitle?.trim()
    ? { title: song.englishTitle.trim(), number: song.englishSongBookNumber || "" }
    : { title: (song.portugueseTitle || "").trim(), number: song.portugueseSongBookNumber || "" };
}

/**
 * The slides of a song: { lines }, from its own slides text or, without one, the lyrics. The
 * first one also has the title ({ heading, lines }); it is alone when the song has no text.
 * A song with special slides ("pictures", see presentation.js) has only them: { picture }, and also
 * { clip } when they move, which is where the slide is in the video of the song (see Clip).
 */
export function slidesOfSong(song) {
  if (song.pictures?.length > 0) {
    const { id, file, times } = song.clips || {};
    return song.pictures.map((picture, i) => ({
      picture,
      lines: [],
      ...(times && { clip: { id, file, ...times[i] } }),
    }));
  }
  const text = song.slides?.trim() ? song.slides : draftFromLyrics(song.lyrics);
  const [first = [], ...others] = slidesFromText(text);
  return [{ heading: titleOf(song).title, lines: first }, ...others.map((lines) => ({ lines }))];
}
