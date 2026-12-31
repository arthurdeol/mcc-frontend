import { useEffect, useRef, useState } from "react";

const WAIT = 4000; // for the video to be ready

/**
 * A slide with animations: a part of the video of the song (see slideTimes.js). It comes in with its
 * transition and stays moving, or still, until another slide is called. clip: { id, file, from, to,
 * loop }; of another video (id), it must be another Clip. fallback: when the video does not play.
 */
export default function Clip({ clip: { id, file, from, to, loop }, fallback }) {
  const player = useRef(null);
  const latestFile = useRef(file);
  latestFile.current = file;
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  // Not by the file: the projector gets another copy of it with each slide, and loading the video
  // again would leave the screen black.
  useEffect(() => {
    const created = URL.createObjectURL(latestFile.current);
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [id]);

  useEffect(() => {
    const video = player.current;
    if (!url || !video) return undefined;
    let frame = 0;
    let left = false;
    const fail = () => !left && setFailed(true);
    const timer = setTimeout(() => video.readyState < 2 && fail(), WAIT);
    const check = () => {
      if (video.currentTime < to) return;
      if (loop === null) video.pause();
      else video.currentTime = loop;
    };
    const watch = () => {
      check();
      frame = requestAnimationFrame(watch);
    };
    const start = () => {
      video.currentTime = from;
      Promise.resolve(video.play()).catch((error) => error?.name !== "AbortError" && fail());
      cancelAnimationFrame(frame);
      watch();
    };
    video.muted = true; // or the browser would not let it start by itself
    if (video.readyState >= 1) start();
    else video.addEventListener("loadedmetadata", start, { once: true });
    video.addEventListener("timeupdate", check); // the frames stop when the window is covered
    video.addEventListener("error", fail);
    return () => {
      left = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      video.removeEventListener("loadedmetadata", start);
      video.removeEventListener("timeupdate", check);
      video.removeEventListener("error", fail);
    };
  }, [url, from, to, loop]);

  if (failed) return fallback;
  return (
    url && (
      <video
        ref={player}
        src={url}
        muted
        playsInline
        preload="auto"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }}
      />
    )
  );
}
