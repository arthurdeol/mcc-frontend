import { useEffect, useState } from "react";
import styled from "styled-components";

// Every measure is relative to the slide itself (cqw/cqh), so the projector and the small
// previews show exactly the same thing.
const Frame = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  container-type: size;
  background: #000000;
  color: #ffffff;
  font-family: Nunito, Arial, sans-serif;

  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    object-fit: cover;
  }
`;

const Text = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 0 4cqw;
  text-align: center;
  text-wrap: balance; /* a line that breaks never leaves one word alone */
  color: #ffe83b;
  font-weight: 700;
  line-height: 1.32;
  text-shadow: 0 0.2cqh 1.2cqh rgba(0, 0, 0, 0.85);
`;

// The church's picture, used unless another one is chosen: with a bar on top for the title,
// on the first slide of a song, and without it on the others. Both are also listed in
// service-worker.js, to open offline.
const CHURCH_WITH_BAR = "/images/slides-background.webp";
const CHURCH_PLAIN = "/images/slides-background-plain.webp";
const BAR = 10.2; // height of the bar, % of the picture

const Bar = styled.div`
  position: absolute;
  inset: 0 0 auto 0;
  height: ${BAR}cqh;
  padding: 0 6cqw; /* the trumpets are on the left */
  line-height: ${BAR}cqh;
  text-align: center;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const TEXT_SIZE = 6.5; // height of the letters, % of the slide; smaller only when it has to fit
const LONG_LINE = 42; // letters; a longer line breaks in two

/** The text size, smaller if needed to fit in `height` % of the slide: by the lines and the longest one. */
export function fontSizeFor(lines, height = 100) {
  const rows = lines.reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / LONG_LINE)), 0);
  const longest = Math.min(LONG_LINE, Math.max(1, ...lines.map((line) => line.length)));
  return `min(${TEXT_SIZE}cqh, ${((0.88 * height) / (rows * 1.32)).toFixed(2)}cqh, ${(92 / (longest * 0.56)).toFixed(2)}cqw)`;
}

/** The address of a picture kept as a Blob, while it is on the screen. */
export function useImageUrl(image) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!image) {
      setUrl(null);
      return undefined;
    }
    const created = URL.createObjectURL(image);
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [image]);
  return url;
}

/**
 * One slide, filling the box it is in. slide: { lines, heading }, where the heading (the song's
 * title) is only on the first slide of a song. imageUrl: a picture in place of the church's.
 */
export default function Slide({ slide, imageUrl = null, dim = 0, black = false }) {
  if (black) return <Frame />;
  const { heading = "", lines = [] } = slide || {};
  const bar = heading ? BAR : 0;
  return (
    <Frame>
      {imageUrl ? (
        <img src={imageUrl} alt="" style={{ filter: `brightness(${1 - dim})` }} />
      ) : (
        // Both always there, so going from one to the other never blinks.
        <>
          <img src={CHURCH_PLAIN} alt="" />
          <img
            src={CHURCH_WITH_BAR}
            alt=""
            style={{ objectPosition: "left top", visibility: heading ? "visible" : "hidden" }}
          />
        </>
      )}
      {heading && (
        <Bar style={{ fontSize: `min(5cqh, ${(88 / (heading.length * 0.56)).toFixed(2)}cqw)` }}>
          {heading}
        </Bar>
      )}
      {lines.length > 0 && (
        <Text style={{ top: `${bar}%`, fontSize: fontSizeFor(lines, 100 - bar) }}>
          {lines.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </Text>
      )}
    </Frame>
  );
}
