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

const LONG_LINE = 42; // letters; a longer line breaks in two

/** The largest text that fits: by the number of lines and by the longest one. */
export function fontSizeFor(lines) {
  const rows = lines.reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / LONG_LINE)), 0);
  const longest = Math.min(LONG_LINE, Math.max(1, ...lines.map((line) => line.length)));
  return `min(10cqh, ${(88 / (rows * 1.32)).toFixed(2)}cqh, ${(92 / (longest * 0.56)).toFixed(2)}cqw)`;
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

/** One slide, filling the box it is in. slide: { lines } or { title, number, subtitle }. */
export default function Slide({ slide, imageUrl = null, dim = 0, black = false }) {
  const isTitle = Boolean(slide) && !slide.lines;
  const heading = isTitle ? [slide.number, slide.title].filter(Boolean).join(" - ") : "";
  return (
    <Frame>
      {!black && imageUrl && <img src={imageUrl} alt="" style={{ filter: `brightness(${1 - dim})` }} />}
      {!black && slide && (
        <Text
          style={{
            fontSize: fontSizeFor(isTitle ? [heading, slide.subtitle || ""].filter(Boolean) : slide.lines),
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
