import { useRef, useState } from "react";
import Typography from "@mui/material/Typography";
import Slide from "../Slide";
import { Drafts, Help, Previews, title } from "../SlidesField/styles";

const MB = 1024 * 1024;
const MAX_PICTURES = 25 * MB;
const MAX_VIDEO = 100 * MB; // the API takes a little more than both

async function readPdf(file, setMessage) {
  const { picturesOfPdf } = await import(/* webpackChunkName: "pdf" */ "../../services/pdfPictures");
  setMessage("Reading the PDF...");
  const pictures = await picturesOfPdf(file, (done, total) =>
    setMessage(`Preparing slide ${done + 1} of ${total}...`)
  );
  return { pictures, video: null };
}

async function readVideo(file, setMessage) {
  const { slidesOfVideo } = await import(/* webpackChunkName: "video" */ "../../services/videoSlides");
  return slidesOfVideo(file, (done, total) =>
    setMessage(`Looking for the slides in the video: ${Math.round((100 * done) / total)}%`)
  );
}

/**
 * Slides made in PowerPoint, for the songs with a presentation of their own: sent as a PDF and kept
 * as pictures or, when they have animations, as a video, kept with a picture of each slide.
 * saved: the pictures the song has, and savedVideo, whether they move. changed: null (nothing to
 * save), the new { pictures, video }, or no pictures to take them out; only saved with the rest of
 * the page. sending: how the saving goes.
 */
export default function SpecialSlidesField({ saved, savedVideo, changed, onChange, sending }) {
  const input = useRef(null);
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);
  const pictures = changed?.pictures || saved;
  const isVideo = changed ? Boolean(changed.video) : savedVideo;
  const busy = working || Boolean(sending);

  async function handleFile(file) {
    const kind = file.name.match(/\.(pdf|mp4)$/i)?.[1].toLowerCase();
    if (!kind) {
      setMessage(
        "This is not a PDF or an MP4 video. In PowerPoint: File > Save as > PDF, or File > Export > Create a Video when it has animations. Then choose that file here."
      );
      return;
    }
    if (kind === "mp4" && file.size > MAX_VIDEO) {
      setMessage("This video is too large (more than 100 MB). In PowerPoint, create it again as HD (720p).");
      return;
    }
    setWorking(true);
    try {
      const made = await (kind === "pdf" ? readPdf : readVideo)(file, setMessage);
      if (made.pictures.reduce((sum, picture) => sum + picture.size, 0) > MAX_PICTURES) {
        setMessage("This presentation is too large. Split it, or use smaller pictures in it.");
      } else {
        onChange(made);
        setMessage("");
      }
    } catch (error) {
      console.error(error);
      setMessage(`Could not read this ${kind === "pdf" ? "PDF" : "video"}. Make it again in PowerPoint and try once more.`);
    }
    setWorking(false);
  }

  function handleRemove() {
    setMessage("");
    onChange(saved.length > 0 ? { pictures: [], video: null } : null);
  }

  async function handleJoin(position) {
    const { joinSlide } = await import(/* webpackChunkName: "video" */ "../../services/videoSlides");
    onChange(joinSlide(changed, position));
  }

  const waiting = changed
    ? changed.pictures.length > 0
      ? `${changed.pictures.length} new slides${isVideo ? ", with animations" : ""}: click Apply Settings to save.`
      : "Special slides removed: click Apply Settings to save."
    : savedVideo && "With animations.";

  return (
    <div className="data-container">
      <Typography sx={title} component="h2">Special slides:</Typography>
      <Help>
        For a song with its own PowerPoint: its slides are projected in place of the slides text.
        Without animations, save it as PDF (File &gt; Save as &gt; PDF). With animations, make a
        video (File &gt; Export &gt; Create a Video, Full HD, 5 seconds on each slide): each slide
        keeps moving until you go to the next one. The sound is not played.
      </Help>
      <Drafts>
        <button type="button" disabled={busy} onClick={() => input.current.click()}>
          {pictures.length > 0 ? "Choose another file" : "Choose the PDF or video"}
        </button>
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf,video/mp4,.mp4"
          hidden
          aria-label="Special slides file"
          onChange={(event) => {
            const [file] = event.target.files;
            event.target.value = ""; // so the same file can be chosen again
            if (file) handleFile(file);
          }}
        />
        {pictures.length > 0 && (
          <button type="button" disabled={busy} onClick={handleRemove}>Remove special slides</button>
        )}
        {changed && (
          <button type="button" disabled={busy} onClick={() => onChange(null)}>Undo</button>
        )}
      </Drafts>
      <p role="status">{sending || message || waiting}</p>
      {changed?.video && pictures.length > 1 && (
        <Help>
          Check that all the slides are here. What comes in on a click counts as one more slide. If
          one of them should come in by itself, join it to the one before.
        </Help>
      )}
      {pictures.length > 0 && (
        <Previews aria-label="Special slides">
          {pictures.map((picture, i) => (
            <li key={i}>
              <Slide slide={{ picture }} />
              {changed?.video && i > 0 && (
                <button type="button" disabled={busy} onClick={() => handleJoin(i)} aria-label={`Join slide ${i + 1} to the one before`}>
                  Join to the one before
                </button>
              )}
            </li>
          ))}
        </Previews>
      )}
    </div>
  );
}
