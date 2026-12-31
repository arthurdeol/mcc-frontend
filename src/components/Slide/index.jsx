import { useEffect, useState } from "react";
import styled from "styled-components";
import { piecesOf } from "../../services/slides";
import Clip from "./Clip";

const YELLOW = "#ffd352"; // the title, the instructions and who answers; the rest is white
const GRAY = "#a9b1bf";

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
  font-family: Arial, Helvetica, "Liberation Sans", sans-serif;
  font-weight: 700;
  text-transform: uppercase;
  text-shadow: 0.2cqh 0.3cqh 0.5cqh rgba(0, 0, 0, 0.7);

  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    object-fit: cover;
  }
`;

// Height of the letters, % of the slide; smaller only when it has to fit.
const TITLE_SIZE = 5.2;
const TEXT_SIZE = 5.6;
const LINE_HEIGHT = 1.42;
const LETTER = 0.62; // average width of a capital letter, for its height
const WIDE_LETTER = 0.7; // the title is on one line, so it counts with the widest ones
const LONG_LINE = 45; // letters; a longer line breaks in two

const Text = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 0 5cqw;
  text-align: left; /* the block is in the middle, its lines start together */
  text-wrap: balance; /* a line that breaks never leaves one word alone */
  line-height: ${LINE_HEIGHT};

  .yellow {
    color: ${YELLOW};
  }

  .italic {
    font-style: italic;
  }
`;

const End = styled.div`
  position: absolute;
  right: 2.5cqw;
  bottom: 2.5cqh;
  font-size: 2.8cqh;
  line-height: 1;
  text-transform: none;
  color: ${GRAY};
`;

// The church's picture, used unless another one is chosen: with a bar on top for the title,
// on the first slide of a song, and without it on the others. And the church's logo, for the
// standby screen. They are also listed in service-worker.js, to open offline.
const CHURCH_WITH_BAR = "/images/slides-background.webp";
const CHURCH_PLAIN = "/images/slides-background-plain.webp";
const STANDBY = "/images/slides-standby.webp";
const BAR = 10.2; // height of the bar, % of the picture

const Bar = styled.div`
  position: absolute;
  inset: 0 0 auto 0;
  height: ${BAR}cqh;
  padding: 0 6cqw; /* the trumpets are on the left */
  line-height: ${BAR}cqh;
  text-align: center;
  color: ${YELLOW};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

/** The text size, smaller if needed to fit in `height` % of the slide: by the lines and the longest one. */
export function fontSizeFor(lines, height = 100) {
  const rows = lines.reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / LONG_LINE)), 0);
  const longest = Math.min(LONG_LINE, Math.max(1, ...lines.map((line) => line.length)));
  return `min(${TEXT_SIZE}cqh, ${((0.88 * height) / (rows * LINE_HEIGHT)).toFixed(2)}cqh, ${(90 / (longest * LETTER)).toFixed(2)}cqw)`;
}

/** So that the standby screen, when it is called, does not blink. */
export function preloadStandby() {
  new Image().src = STANDBY;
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

/** A slide that is a picture: whole, whatever its shape. picture: a Blob or an address. */
function Picture({ picture }) {
  const [url, setUrl] = useState(typeof picture === "string" ? picture : null);
  useEffect(() => {
    if (typeof picture === "string") {
      setUrl(picture);
      return undefined;
    }
    let left = false;
    const created = URL.createObjectURL(picture);
    const image = new Image();
    image.src = created;
    // The one before stays until this one is ready, so it never blinks.
    Promise.resolve(image.decode?.())
      .catch(() => {})
      .then(() => !left && setUrl(created));
    return () => {
      left = true;
      URL.revokeObjectURL(created);
    };
  }, [picture]);
  return url && <img src={url} alt="" style={{ objectFit: "contain" }} />;
}

/**
 * One slide, filling the box it is in. slide: { picture } (see Picture) or { lines, heading, end }, where the
 * heading (the song's title) is only on the first slide of a song and end only on the last. imageUrl: a picture in place of the church's.
 * standby: the fixed picture instead of the slide, standbyUrl being one in place of the usual.
 * moving: a slide with animations ({ clip }) plays; without it, its picture shows.
 */
export default function Slide({ slide, imageUrl = null, dim = 0, standby = false, standbyUrl = null, moving = false }) {
  // One that was chosen shows whole: it may have words up to its edges.
  const standbyPicture = standby && (
    <img src={standbyUrl || STANDBY} alt="" style={{ objectFit: standbyUrl ? "contain" : "cover" }} />
  );
  if (moving && slide?.clip) {
    // It goes on under the standby picture, so it does not come in again after it.
    return (
      <Frame>
        <Clip key={slide.clip.id} clip={slide.clip} fallback={<Picture picture={slide.picture} />} />
        {standbyPicture}
      </Frame>
    );
  }
  if (standby) return <Frame>{standbyPicture}</Frame>;
  if (slide?.picture) return <Frame><Picture picture={slide.picture} /></Frame>;
  const { heading = "", lines = [], end = false } = slide || {};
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
        <Bar style={{ fontSize: `min(${TITLE_SIZE}cqh, ${(88 / (heading.length * WIDE_LETTER)).toFixed(2)}cqw)` }}>
          {heading}
        </Bar>
      )}
      {lines.length > 0 && (
        <Text style={{ top: `${bar}%`, fontSize: fontSizeFor(lines, 100 - bar) }}>
          <div>
            {piecesOf(lines).map((pieces, i) => (
              <div key={i}>
                {pieces.map(({ text, yellow, italic }, at) => (
                  <span key={at} className={[yellow && "yellow", italic && "italic"].filter(Boolean).join(" ")}>
                    {text}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </Text>
      )}
      {end && <End>End</End>}
    </Frame>
  );
}
