import { useRef, useState } from "react";
import Typography from "@mui/material/Typography";
import Slide from "../Slide";
import { Drafts, Help, Previews, title } from "../SlidesField/styles";

const MAX_BYTES = 25 * 1024 * 1024; // the API takes up to 30 MB at once

/**
 * Slides made in PowerPoint, sent as a PDF and kept as pictures, for the songs with a presentation
 * of their own. saved: the pictures the song has. changed: null (nothing to save), the new
 * pictures, or [] to take them out; only saved with the rest of the page.
 */
export default function SpecialSlidesField({ saved, changed, onChange }) {
  const input = useRef(null);
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);
  const pictures = changed || saved;

  async function handleFile(file) {
    if (!/\.pdf$/i.test(file.name)) {
      setMessage("This is not a PDF. In PowerPoint: File > Save as > PDF, then choose that file here.");
      return;
    }
    setWorking(true);
    setMessage("Reading the PDF...");
    try {
      const { picturesOfPdf } = await import(/* webpackChunkName: "pdf" */ "../../services/pdfPictures");
      const made = await picturesOfPdf(file, (done, total) =>
        setMessage(`Preparing slide ${done + 1} of ${total}...`)
      );
      if (made.reduce((sum, picture) => sum + picture.size, 0) > MAX_BYTES) {
        setMessage("This presentation is too large. Split it, or use smaller pictures in it.");
      } else {
        onChange(made);
        setMessage("");
      }
    } catch (error) {
      console.error(error);
      setMessage("Could not read this PDF. Save it again in PowerPoint and try once more.");
    }
    setWorking(false);
  }

  function handleRemove() {
    setMessage("");
    onChange(saved.length > 0 ? [] : null);
  }

  return (
    <div className="data-container">
      <Typography sx={title} component="h2">Special slides:</Typography>
      <Help>
        For a song with its own PowerPoint. Save it as PDF (File &gt; Save as &gt; PDF) and choose
        it here: its pages are projected in place of the slides text. Animations, videos and
        sounds do not come along.
      </Help>
      <Drafts>
        <button type="button" disabled={working} onClick={() => input.current.click()}>
          {pictures.length > 0 ? "Choose another PDF" : "Choose the PDF"}
        </button>
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          aria-label="Special slides file"
          onChange={(event) => {
            const [file] = event.target.files;
            event.target.value = ""; // so the same file can be chosen again
            if (file) handleFile(file);
          }}
        />
        {pictures.length > 0 && (
          <button type="button" disabled={working} onClick={handleRemove}>Remove special slides</button>
        )}
        {changed && (
          <button type="button" disabled={working} onClick={() => onChange(null)}>Undo</button>
        )}
      </Drafts>
      <p role="status">
        {message ||
          (changed && `${changed.length > 0 ? `${changed.length} new slides` : "Special slides removed"}: click Apply Settings to save.`)}
      </p>
      {pictures.length > 0 && (
        <Previews aria-label="Special slides">
          {pictures.map((picture, i) => (
            <li key={i}><Slide slide={{ picture }} /></li>
          ))}
        </Previews>
      )}
    </div>
  );
}
