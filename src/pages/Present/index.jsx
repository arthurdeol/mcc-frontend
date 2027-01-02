import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Slide, { preloadStandby, useImageUrl } from "../../components/Slide";
import {
  NO_BACKGROUND,
  POSITION,
  actionOfKey,
  hasVideo,
  isControlWindow,
  isFullScreen,
  loadBackground,
  loadSongs,
  openChannel,
  readImage,
  saveBackground,
  startSlides,
  withClips,
} from "../../services/presentation";
import { slidesOfSong, titleOf } from "../../services/slides";
import PictureButton from "./PictureButton";
import { goBack, useKeepAwake } from "./shared";
import { Action, Box, Full, Page, SongOption, Thumb } from "./styles";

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
  const [standby, setStandby] = useState(false);
  const [background, setBackground] = useState(NO_BACKGROUND);
  const [projector, setProjector] = useState(false);
  const [here, setHere] = useState(isFullScreen); // one screen: the slides cover this page
  const [notice, setNotice] = useState("");
  const channel = useRef(null);
  const imageUrl = useImageUrl(background.image);
  const standbyUrl = useImageUrl(background.standby);

  useEffect(() => {
    let left = false;
    const change = (id, changed) =>
      setSongs((now) => now.map((song) => (song.songBookMapId === id ? { ...song, ...changed } : song)));
    async function load() {
      const loaded = await loadSongs(new URLSearchParams(source));
      if (left) return;
      setSongs(loaded);
      // The videos not on this computer yet, one at a time: the pictures are already there.
      const missing = new Map(
        loaded.filter((song) => hasVideo(song) && !song.clips).map((song) => [song.songBookMapId, song])
      );
      for (const [id, song] of missing) {
        const clips = await withClips(song).then((ready) => ready.clips, () => null);
        if (left) return;
        change(id, clips ? { clips } : { clipsMissing: true });
      }
    }
    load();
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

  // A video that arrives with its slide already on the projector goes on from how the slide ends,
  // which is the picture that is there: it starts to move, but does not come in again.
  const { current: shown } = useRef({});
  const onScreen = projector || here;
  if (shown.at !== at || !onScreen) Object.assign(shown, { at, late: false });
  if (onScreen && current && !current.slide.clip) shown.late = true;
  const slideNow = useMemo(() => {
    const { slide = null } = current || {};
    return slide?.clip && shown.late ? { ...slide, clip: { ...slide.clip, from: slide.clip.to } } : slide;
  }, [current, shown]);
  const next = deck[at + 1];

  const act = useCallback(
    (action) => {
      if (action === "close") channel.current?.send({ type: "close" });
      if (action === "standby") setStandby((is) => !is);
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
    show: { type: "show", slide: slideNow, standby, place: { source, position: at } },
    background: { type: "background", background },
    act,
  };

  useEffect(() => {
    const opened = openChannel((message) => {
      if (message.type === "hello") {
        setProjector(true);
        setNotice("");
        opened.send(latest.current.background);
        opened.send(latest.current.show);
      }
      if (message.type === "bye") {
        setProjector(false);
        if (isControlWindow()) window.close(); // opened only for these slides
      }
      if (message.type === "key") latest.current.act(message.action);
    });
    channel.current = opened;
    opened.send({ type: "ping" }); // a projector window left open from before

    const onKey = (event) => {
      const action = actionOfKey(event);
      if (!action) return;
      event.preventDefault();
      latest.current.act(action);
    };
    const onFullScreen = () => setHere(isFullScreen());
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullScreen);
    return () => {
      document.removeEventListener("fullscreenchange", onFullScreen);
      window.removeEventListener("keydown", onKey);
      opened.close();
    };
  }, []);
  useKeepAwake();
  useEffect(preloadStandby, []);

  useEffect(() => channel.current?.send(latest.current.show), [current, standby]);
  useEffect(() => channel.current?.send(latest.current.background), [background]);

  async function handleOpenProjector() {
    const started = await startSlides(source);
    if (started === "screen") navigate("/present/screen");
    if (!started) setNotice("The browser blocked the slides. Allow pop-ups for this site and try again.");
  }

  async function changeBackground(changed) {
    setBackground(changed);
    if (!(await saveBackground(changed))) {
      setNotice("The background works now, but could not be kept for next time.");
    }
  }

  /** which: "image" (of the slides) or "standby" */
  async function handlePicture(which, file) {
    try {
      const picture = await readImage(file);
      setNotice("");
      changeBackground({ ...background, [which]: picture });
    } catch {
      setNotice("Could not read this picture. Try a JPG or PNG.");
    }
  }

  const look = { imageUrl, dim: background.dim, standbyUrl };
  if (here && (current || songs === null)) {
    return (
      <Full $hideCursor onClick={() => act("next")}>
        <Slide slide={slideNow} standby={standby} moving {...look} />
      </Full>
    );
  }

  if (!current) {
    return (
      <Page>
        <div className="bar">
          <span className="status" role="status">
            {songs === null ? "Loading songs..." : "No songs to present. Check your internet or the list."}
          </span>
          <Action type="button" onClick={() => goBack(navigate)}>Back</Action>
        </div>
      </Page>
    );
  }

  const firstOf = (songIndex) => deck.findIndex((entry) => entry.songIndex === songIndex);

  return (
    <Page>
      <div className="bar">
        {projector ? (
          <Action type="button" onClick={() => act("close")}>Close slides</Action>
        ) : (
          <Action type="button" $main onClick={handleOpenProjector}>Open slides</Action>
        )}
        <span className="status" role="status">
          {notice || (projector ? "Slides on the projector" : "Slides closed")}
        </span>
        <PictureButton
          name="slide background"
          locked={projector}
          chosen={background.image}
          onFile={(file) => handlePicture("image", file)}
          onReset={() => changeBackground({ ...background, image: null })}
        />
        {background.image && (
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
        )}
        <PictureButton
          name="standby image"
          locked={projector}
          chosen={background.standby}
          onFile={(file) => handlePicture("standby", file)}
          onReset={() => changeBackground({ ...background, standby: null })}
        />
        <Action type="button" aria-pressed={standby} $main={standby} onClick={() => act("standby")}>
          Standby screen (B)
        </Action>
        <Action type="button" onClick={() => goBack(navigate)}>Back</Action>
      </div>

      <ol className="songs" aria-label="Songs">
        {songs.map((song, i) => {
          const { number, title } = titleOf(song);
          const [{ lines, picture }] = slidesOfSong(song);
          return (
            <li key={`${song.songBookMapId}-${i}`}>
              <SongOption
                type="button"
                $current={i === current.songIndex}
                onClick={() => setPosition(firstOf(i))}
              >
                {i + 1}. {[number, title].filter(Boolean).join(" - ")}
                {song.picturesMissing && <small>Special slides not loaded: showing the text</small>}
                {hasVideo(song) && !song.clips && (
                  <small>
                    {song.clipsMissing ? "Animations not loaded" : "Loading the animations"}: showing still slides
                  </small>
                )}
                {!picture && lines.length === 0 && <small>No text: only the title shows</small>}
              </SongOption>
            </li>
          );
        })}
      </ol>

      <div className="stage">
        <div className="now">
          <div>
            <h2>{standby ? "Standby screen (press B to show the slide)" : "Now"}</h2>
            <Box><Slide slide={current.slide} standby={standby} {...look} /></Box>
            <div className="moves">
              <Action type="button" disabled={at === 0} onClick={() => act("previous")}>Previous</Action>
              <Action type="button" $main disabled={!next} onClick={() => act("next")}>Next</Action>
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
                  onClick={() => setPosition(i)}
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
