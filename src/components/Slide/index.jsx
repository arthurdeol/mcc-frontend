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
  font-weight: 700;
  line-height: 1.32;
  text-shadow: 0 0.2cqh 1.2cqh rgba(0, 0, 0, 0.85);

  small {
    margin-top: 2cqh;
    font-size: 0.5em;
    font-weight: 600;
    opacity: 0.85;
  }
`;

// The church's picture, used unless another one is chosen: a bar on top, for the title of
// the song, and the rest for the text. Also listed in service-worker.js, to open offline.
const CHURCH_IMAGE = "/images/slides-background.webp";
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

const LONG_LINE = 42; // letters; a longer line breaks in two

/** The largest text that fits in `height` % of the slide: by the lines and the longest one. */
export function fontSizeFor(lines, height = 100) {
  const rows = lines.reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / LONG_LINE)), 0);
  const longest = Math.min(LONG_LINE, Math.max(1, ...lines.map((line) => line.length)));
  return `min(10cqh, ${((0.88 * height) / (rows * 1.32)).toFixed(2)}cqh, ${(92 / (longest * 0.56)).toFixed(2)}cqw)`;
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
 * One slide, filling the box it is in. slide: { heading, lines } or, for the title of a song,
 * { heading, subtitle }. imageUrl: a picture chosen in place of the church's.
 */
export default function Slide({ slide, imageUrl = null, dim = 0, black = false }) {
  const isTitle = Boolean(slide) && !slide.lines;
  const heading = slide?.heading || "";
  const bar = imageUrl ? 0 : BAR;
  return (
    <Frame>
      {!black &&
        (imageUrl ? (
          <img src={imageUrl} alt="" style={{ filter: `brightness(${1 - dim})` }} />
        ) : (
          <img src={CHURCH_IMAGE} alt="" style={{ objectPosition: "left top" }} />
        ))}
      {!black && !imageUrl && !isTitle && heading && (
        <Bar style={{ fontSize: `min(5.4cqh, ${(88 / (heading.length * 0.56)).toFixed(2)}cqw)` }}>
          {heading}
        </Bar>
      )}
      {!black && slide && (
        <Text
          style={{
            top: `${bar}%`,
            fontSize: fontSizeFor(
              isTitle ? [heading, slide.subtitle || ""].filter(Boolean) : slide.lines,
              100 - bar
            ),
          }}
        >
          {isTitle ? (
            <>
              <div>{heading}</div>
              {slide.subtitle && <small>{slide.subtitle}</small>}
            </>
          ) : (
            slide.lines.map((line, i) => <div key={i}>{line}</div>)
          )}
        </Text>
      )}
    </Frame>
  );
}
