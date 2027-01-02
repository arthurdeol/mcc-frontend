import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import Slide, { preloadStandby, useImageUrl } from "../../components/Slide";
import {
  NO_BACKGROUND,
  POSITION,
  actionOfKey,
  isFullScreen,
  isProjectorWindow,
  justStarted,
  openChannel,
} from "../../services/presentation";
import { Full } from "./styles";
import { goBack, useKeepAwake } from "./shared";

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

/**
 * The projector: only the slide. Everything comes from the control window. Leaving the full screen
 * (Esc) closes the slides: the window made for them closes, any other goes back to where it was.
 */
export default function Screen() {
  const navigate = useNavigate();
  const [shown, setShown] = useState({ slide: null, standby: false });
  const [background, setBackground] = useState(NO_BACKGROUND);
  const [fullScreen, setFullScreen] = useState(isFullScreen);
  const channel = useRef(null);
  const imageUrl = useImageUrl(background.image);
  const standbyUrl = useImageUrl(background.standby);

  useEffect(() => {
    const title = document.title;
    document.title = "MCC Praises - Projector";
    const close = () => {
      if (isProjectorWindow()) window.close();
      else if (isFullScreen()) document.exitFullscreen(); // and then onFullScreen
      else goBack(navigate);
    };
    if (!isProjectorWindow() && !isFullScreen() && !justStarted()) {
      close(); // reloaded: there is no full screen any more
      return undefined;
    }
    const opened = openChannel((message) => {
      if (message.type === "show") {
        setShown({ slide: message.slide, standby: message.standby });
        // This window is the control again when the slides close: from the same slide.
        if (message.place) sessionStorage.setItem(POSITION, JSON.stringify(message.place));
      }
      if (message.type === "background") setBackground(message.background);
      if (message.type === "close") close();
      if (message.type === "ping") opened.send({ type: "hello" });
    });
    channel.current = opened;
    opened.send({ type: "hello" });

    const onKey = (event) => {
      const action = actionOfKey(event);
      if (!action) return;
      event.preventDefault();
      if (action === "close") close();
      else opened.send({ type: "key", action });
    };
    const onFullScreen = () => {
      setFullScreen(isFullScreen());
      const takenAway = justStarted() && !isProjectorWindow(); // stays, to be clicked
      if (!isFullScreen() && !takenAway) close();
    };
    const onLeave = () => opened.send({ type: "bye" });
    window.addEventListener("keydown", onKey);
    window.addEventListener("pagehide", onLeave);
    document.addEventListener("fullscreenchange", onFullScreen);
    return () => {
      document.title = title;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pagehide", onLeave);
      document.removeEventListener("fullscreenchange", onFullScreen);
      onLeave();
      opened.close();
    };
  }, [navigate]);
  useKeepAwake();
  useEffect(preloadStandby, []);

  return (
    <Full
      $hideCursor={fullScreen}
      onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
    >
      <Slide {...shown} moving imageUrl={imageUrl} dim={background.dim} standbyUrl={standbyUrl} />
      {!fullScreen && <Hint>Move this window to the projector, then click it for full screen.</Hint>}
    </Full>
  );
}
