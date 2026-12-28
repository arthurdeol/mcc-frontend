import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import Slide, { useImageUrl } from "../../components/Slide";
import {
  NO_BACKGROUND,
  actionOfKey,
  greetOpener,
  onFullScreenAsked,
  openChannel,
} from "../../services/presentation";

const Full = styled.div`
  position: fixed;
  inset: 0;
  background: #000000;
  cursor: ${({ $fullScreen }) => ($fullScreen ? "none" : "pointer")};
`;

const Hint = styled.p`
  position: absolute;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: 90%;
  padding: 10px 18px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.75);
  color: #ffffff;
  text-align: center;
`;

const isFull = () => Boolean(document.fullscreenElement);
const goFullScreen = () => document.documentElement.requestFullscreen?.()?.catch(() => {});

/** The projector's window: only the slide. Everything comes from the control window. */
export default function Screen() {
  const [shown, setShown] = useState({ slide: null, black: false });
  const [background, setBackground] = useState(NO_BACKGROUND);
  const [fullScreen, setFullScreen] = useState(false);
  const channel = useRef(null);
  const imageUrl = useImageUrl(background.image);

  useEffect(() => {
    document.title = "MCC Praises - Projector";
    let wasFull = false; // after Esc, the keys do not bring the full screen back
    const greet = () => {
      greetOpener();
      opened.send({ type: "hello", full: isFull() });
    };
    const opened = openChannel((message) => {
      if (message.type === "show") setShown({ slide: message.slide, black: message.black });
      if (message.type === "background") setBackground(message.background);
      if (message.type === "ping") greet();
      if (message.type === "close") window.close();
    });
    channel.current = opened;
    greet();
    const stopAsking = onFullScreenAsked(goFullScreen);

    const onKey = (event) => {
      const action = actionOfKey(event);
      if (!action) return;
      event.preventDefault();
      if (!wasFull) goFullScreen();
      opened.send({ type: "key", action });
    };
    const onFullScreen = () => {
      wasFull = true;
      setFullScreen(isFull());
      opened.send({ type: "hello", full: isFull() });
    };
    const onLeave = () => opened.send({ type: "bye" });
    window.addEventListener("keydown", onKey);
    window.addEventListener("pagehide", onLeave);
    document.addEventListener("fullscreenchange", onFullScreen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pagehide", onLeave);
      document.removeEventListener("fullscreenchange", onFullScreen);
      stopAsking();
      onLeave();
      opened.close();
    };
  }, []);

  // The computer must not turn the screen off during a long prayer.
  useEffect(() => {
    const keepAwake = () => {
      if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").catch(() => {});
    };
    keepAwake();
    document.addEventListener("visibilitychange", keepAwake);
    return () => document.removeEventListener("visibilitychange", keepAwake);
  }, []);

  return (
    <Full
      $fullScreen={fullScreen}
      onClick={goFullScreen}
    >
      <Slide slide={shown.slide} black={shown.black} imageUrl={imageUrl} dim={background.dim} />
      {!fullScreen && <Hint>On the projector? Click here for full screen. If not, move this window there first.</Hint>}
    </Full>
  );
}
