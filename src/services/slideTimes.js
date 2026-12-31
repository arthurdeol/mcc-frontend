// The slides with animations are one video (a PowerPoint exported as MP4). Where each slide is in
// it goes inside the file itself, at its end, in a part that MP4 players skip ("free"): so the
// video and its times are never apart, and the API only keeps one more file.
//
// Each slide: { from, to, loop }, in seconds. It plays from "from" (it comes in with its transition)
// to "to", and then goes on from "loop" again and again, or stays still when loop is null.

const MARK = "mcc-slides-1";
const END = 4 + MARK.length; // the size of the text, and the mark

// Only numbers and names go in: one byte for each letter.
const bytesOf = (text) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));
const textOf = (bytes) => String.fromCharCode(...new Uint8Array(bytes));

/** The video (Blob) with the times of its slides inside. */
export function withTimes(video, slides) {
  const text = bytesOf(JSON.stringify(slides));
  const part = new Uint8Array(8 + text.length + END);
  const view = new DataView(part.buffer);
  view.setUint32(0, part.length);
  part.set(bytesOf("free"), 4);
  part.set(text, 8);
  view.setUint32(8 + text.length, text.length);
  part.set(bytesOf(MARK), 8 + text.length + 4);
  return new Blob([video, part], { type: "video/mp4" });
}

/** The times inside a video made by withTimes. Throws when there are none. */
export async function timesOf(video) {
  const end = await video.slice(video.size - END).arrayBuffer();
  if (textOf(end.slice(4)) !== MARK) throw new Error("a video without slides");
  const size = new DataView(end).getUint32(0);
  const text = await video.slice(video.size - END - size, video.size - END).arrayBuffer();
  return JSON.parse(textOf(text));
}
