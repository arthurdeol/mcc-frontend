import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Slide, { useImageUrl } from "../../components/Slide";
import {
  NO_BACKGROUND,
  actionOfKey,
  askFullScreen,
  findProjector,
  loadBackground,
  loadSongs,
  openChannel,
  openProjector,
  readImage,
  saveBackground,
} from "../../services/presentation";
import { slidesOfSong, titleOf } from "../../services/slides";
import { Action, Box, Page, SongOption, Thumb } from "./styles";

const STATUS = {
  closed: "The slides are not open on the projector",
  window: "Slides open. The first click or arrow key puts them in full screen",
  left: "Slides open, not in full screen",
  full: "Slides in full screen",
};
const POSITION = "presentPosition"; // reloading the page goes on from the same slide

function savedPosition(source) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(POSITION));
    return saved?.source === source ? saved.position : 0;
  } catch {
    return 0;
  }
}

/** The control window: what is on the projector, what comes next, and every slide. */
export default function Present() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const source = params.toString();

  const [songs, setSongs] = useState(null); // null: loading
  const [position, setPosition] = useState(() => savedPosition(source));
  const [black, setBlack] = useState(false);
  const [background, setBackground] = useState(NO_BACKGROUND);
  const [projector, setProjector] = useState(false); // false, "window", "full" or "left" (after an Esc)
  const wasFull = useRef(false);
  const [notice, setNotice] = useState("");
  const channel = useRef(null);
  const fileInput = useRef(null);
  const imageUrl = useImageUrl(background.image);

  useEffect(() => {
    let left = false;
    loadSongs(new URLSearchParams(source)).then((loaded) => !left && setSongs(loaded));
    loadBackground().then((saved) => !left && setBackground(saved));
    return () => {
      left = true;
    };
  }, [source]);

  // Every slide of every song, one after the other.
  const deck = useMemo(
    () => (songs || []).flatMap((song, songIndex) => slidesOfSong(song).map((slide) => ({ slide, songIndex }))),
    [songs]
  );
  const at = Math.min(position, Math.max(0, deck.length - 1));
  const current = deck[at];
  const next = deck[at + 1];

  // The first move after the window opens also puts it in full screen (see askFullScreen).
  // Not again after an Esc on it: then the button does it.
  const fillScreen = useCallback(() => {
    if (!wasFull.current) askFullScreen();
  }, []);

  const act = useCallback(
    (action) => {
      if (action === "black") setBlack((is) => !is);
      if (action === "next") setPosition((p) => Math.min(p + 1, Math.max(0, deck.length - 1)));
      if (action === "previous") setPosition((p) => Math.max(0, Math.min(p, deck.length - 1) - 1));
    },
    [deck.length]
  );

  useEffect(() => {
    if (deck.length > 0) sessionStorage.setItem(POSITION, JSON.stringify({ source, position: at }));
  }, [source, at, deck.length]);

  // What the projector must be showing, for when it opens or is reloaded.
  const latest = useRef({});
  latest.current = {
    show: { type: "show", slide: current?.slide || null, black },
    background: { type: "background", background },
    act,
  };

  useEffect(() => {
    const opened = openChannel((message) => {
      if (message.type === "hello") {
        if (message.full) wasFull.current = true;
        setProjector(message.full ? "full" : wasFull.current ? "left" : "window");
        setNotice("");
        opened.send(latest.current.background);
        opened.send(latest.current.show);
      }
      if (message.type === "bye") {
        setProjector(false);
        wasFull.current = false;
      }
      if (message.type === "key") latest.current.act(message.action);
    });
    channel.current = opened;
    const stopFinding = findProjector();
    opened.send({ type: "ping" }); // a projector window left open from before

    const onKey = (event) => {
      const action = actionOfKey(event);
      if (!action) return;
      event.preventDefault();
      fillScreen();
      latest.current.act(action);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      stopFinding();
      window.removeEventListener("keydown", onKey);
      opened.close();
    };
  }, [fillScreen]);

  useEffect(() => channel.current?.send(latest.current.show), [current, black]);
  useEffect(() => channel.current?.send(latest.current.background), [background]);

  async function handleOpenProjector() {
    if (!(await openProjector())) {
      setNotice("The browser blocked the window. Allow pop-ups for this site and try again.");
    }
  }

  async function changeBackground(changed) {
    setBackground(changed);
    if (!(await saveBackground(changed))) {
      setNotice("The background works now, but could not be kept for next time.");
    }
  }

  async function handleImage(event) {
    const [file] = event.target.files;
    event.target.value = ""; // so the same picture can be chosen again
    if (!file) return;
    try {
      const image = await readImage(file);
      setNotice("");
      changeBackground({ ...background, image });
    } catch {
      setNotice("Could not read this picture. Try a JPG or PNG.");
    }
  }

  if (!current) {
    return (
      <Page>
        <div className="bar">
          <span className="status" role="status">
            {songs === null ? "Loading songs..." : "No songs to present. Check your internet or the list."}
          </span>
          <Action type="button" onClick={() => navigate(-1)}>Back</Action>
        </div>
      </Page>
    );
  }

  const firstOf = (songIndex) => deck.findIndex((entry) => entry.songIndex === songIndex);
  const move = (action) => {
    fillScreen();
    act(action);
  };
  const goTo = (slide) => {
    fillScreen();
    setPosition(slide);
  };
  const look = { imageUrl, dim: background.dim };

  return (
    <Page>
      <div className="bar">
        {!projector && (
          <Action type="button" $main onClick={handleOpenProjector}>Open slides</Action>
        )}
        {projector && projector !== "full" && (
          <Action type="button" $main onClick={askFullScreen}>Full screen</Action>
        )}
        {projector && (
          <Action type="button" onClick={() => channel.current.send({ type: "close" })}>
            Close slides
          </Action>
        )}
        <span className="status" role="status">
          {notice || STATUS[projector || "closed"]}
        </span>
        <Action type="button" onClick={() => fileInput.current.click()}>
          {background.image ? "Change image" : "Use another image"}
        </Action>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          aria-label="Background image file"
          onChange={handleImage}
        />
        {background.image && (
          <>
            <label>
              Darken
              <input
                type="range"
                min="0"
                max="0.9"
                step="0.1"
                value={background.dim}
                onChange={(event) => setBackground({ ...background, dim: Number(event.target.value) })}
                onPointerUp={(event) => {
                  changeBackground(background);
                  event.target.blur(); // gives the arrow keys back to the slides
                }}
                onBlur={() => changeBackground(background)}
              />
            </label>
            <Action type="button" onClick={() => changeBackground({ ...background, image: null })}>
              Back to the church image
            </Action>
          </>
        )}
        <Action type="button" aria-pressed={black} $main={black} onClick={() => act("black")}>
          Black screen (B)
        </Action>
        <Action type="button" onClick={() => navigate(-1)}>Back</Action>
      </div>

      <ol className="songs" aria-label="Songs">
        {songs.map((song, i) => {
          const { number, title } = titleOf(song);
          const [{ lines }] = slidesOfSong(song);
          return (
            <li key={`${song.songBookMapId}-${i}`}>
              <SongOption
                type="button"
                $current={i === current.songIndex}
                onClick={() => goTo(firstOf(i))}
              >
                {i + 1}. {[number, title].filter(Boolean).join(" - ")}
                {lines.length === 0 && <small>No text: only the title shows</small>}
              </SongOption>
            </li>
          );
        })}
      </ol>

      <div className="stage">
        <div className="now">
          <div>
            <h2>{black ? "Black screen (press B to show the slide)" : "Now"}</h2>
            <Box><Slide slide={current.slide} black={black} {...look} /></Box>
            <div className="moves">
              <Action type="button" disabled={at === 0} onClick={() => move("previous")}>Previous</Action>
              <Action type="button" $main disabled={!next} onClick={() => move("next")}>Next</Action>
            </div>
          </div>
          <div>
            <h2>{next ? "Next" : "Last slide"}</h2>
            <Box>{next && <Slide slide={next.slide} {...look} />}</Box>
          </div>
        </div>
        <ol className="slides" aria-label="Slides of this song">
          {deck.map((entry, i) =>
            entry.songIndex === current.songIndex ? (
              <li key={i}>
                <Thumb
                  type="button"
                  aria-label={`Slide ${i - firstOf(current.songIndex) + 1}`}
                  aria-current={i === at}
                  $current={i === at}
                  onClick={() => goTo(i)}
                >
                  <Slide slide={entry.slide} {...look} />
                </Thumb>
              </li>
            ) : null
          )}
        </ol>
      </div>
    </Page>
  );
}
