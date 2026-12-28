// The slides projected in the service. A song has its own slides text (the "slides" field,
// written in the admin): one slide per block, blocks separated by a blank line, in the order
// it is sung. Without one, the slides are made from the lyrics.

const BLOCK_END = /\n[ \t]*\n|\[%%\]|\[break\]/;
const MAX_LINES = 8; // a longer block of the lyrics becomes two or more slides

/** The marks of the lyrics (see TablePraiseSymbols) taken out: only what is sung stays. */
function readBlock(text) {
  let isChorus = false;
  let isFinal = false;
  let repeat = null; // open "[.2]" group: { times, shown }
  const lines = [];
  const closeRepeat = () => {
    if (repeat?.shown && lines.length > 0) lines[lines.length - 1] += ` (${repeat.times}x)`;
    repeat = null;
  };

  for (const raw of text.split("\n")) {
    let line = raw;
    const group = line.match(/^\s*\[\.(\d+)\]/);
    if (!group) closeRepeat();
    else {
      repeat = { times: group[1], shown: repeat?.shown || line.includes("[@]") };
      line = line.replace(group[0], "");
    }
    if (line.includes("[chorus]")) isChorus = true;
    if (line.includes("[final]")) isFinal = true;
    // Titles of a part and instructions to who plays ("Repeat song", "Rhythm: ...").
    if (/\[(chorus|final|intro|instrumental|b|repeat[^\]]*)\]/.test(line)) continue;
    line = line
      .replace(/\[@\]/g, "")
      .replace(/\[([MW])\]\s*/g, "$1: ")
      .trim();
    if (line) lines.push(line);
  }
  closeRepeat();
  return { lines, isChorus, isFinal };
}

function readBlocks(text) {
  const blocks = [];
  let pending = null; // "[chorus]" alone before the separator: it is the title of the next block
  for (const part of (text || "").replace(/\r\n?/g, "\n").split(BLOCK_END)) {
    const block = readBlock(part);
    if (block.lines.length === 0) {
      if (block.isChorus || block.isFinal) pending = block;
      continue;
    }
    blocks.push({
      lines: block.lines,
      isChorus: block.isChorus || Boolean(pending?.isChorus),
      isFinal: block.isFinal || Boolean(pending?.isFinal),
    });
    pending = null;
  }
  return blocks;
}

function splitLong(lines) {
  if (lines.length <= MAX_LINES) return [lines];
  const parts = Math.ceil(lines.length / MAX_LINES);
  const size = Math.ceil(lines.length / parts);
  return Array.from({ length: parts }, (_, i) => lines.slice(i * size, (i + 1) * size));
}

/** After the chorus is first sung, again after each verse. Not after the ending. */
function withChorusBack(blocks) {
  const first = blocks.findIndex((block) => block.isChorus);
  if (first === -1) return blocks;
  return blocks.flatMap((block, i) => {
    const comesBack =
      i > first && !block.isChorus && !block.isFinal && !blocks[i + 1]?.isChorus;
    return comesBack ? [block, blocks[first]] : [block];
  });
}

/** A first version of the slides text, made from the lyrics, to be changed by hand. */
export function draftFromLyrics(lyrics, { chorusAfterVerses = false } = {}) {
  const blocks = readBlocks(lyrics);
  return (chorusAfterVerses ? withChorusBack(blocks) : blocks)
    .flatMap((block) => splitLong(block.lines))
    .map((lines) => lines.join("\n"))
    .join("\n\n");
}

export const hasChorus = (lyrics) => readBlocks(lyrics).some((block) => block.isChorus);

/** Each slide as a list of lines. What was written by hand is never split. */
export const slidesFromText = (slides) => readBlocks(slides).map((block) => block.lines);

/** The title and number of a song, in English when it has an English title. */
export function titleOf(song) {
  return song.englishTitle?.trim()
    ? { title: song.englishTitle.trim(), number: song.englishSongBookNumber || "" }
    : { title: (song.portugueseTitle || "").trim(), number: song.portugueseSongBookNumber || "" };
}

/**
 * The slides of a song: { lines }, from its own slides text or, without one, the lyrics. The
 * first one also has the title ({ heading, lines }); it is alone when the song has no text.
 */
export function slidesOfSong(song) {
  const text = song.slides?.trim() ? song.slides : draftFromLyrics(song.lyrics);
  const [first = [], ...others] = slidesFromText(text);
  return [{ heading: titleOf(song).title, lines: first }, ...others.map((lines) => ({ lines }))];
}
