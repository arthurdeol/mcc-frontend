import styled from "styled-components";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Slide from "../Slide";
import { draftFromLyrics, hasChorus, slidesFromText } from "../../services/slides";

const title = { margin: "0 0 8px", color: "var(--color-dark-gray)" };

const Help = styled.p`
  margin-bottom: 12px;
  font-size: 0.9rem;
  color: var(--color-dark-gray);
`;

const Drafts = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;

  button {
    padding: 8px 12px;
    border: 1px solid var(--color-gray);
    border-radius: 8px;
    background: var(--color-background-white);
    cursor: pointer;
  }
`;

const Previews = styled.ol`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 10px;
  list-style: none;

  li > div {
    aspect-ratio: 16 / 9;
    border-radius: 6px;
  }
`;

/** Editor of the text projected in the service, with every slide as it will look. */
export default function SlidesField({ value, onChange, lyrics, heading }) {
  const slides = slidesFromText(value.trim() ? value : draftFromLyrics(lyrics));

  function startFrom(options) {
    const draft = draftFromLyrics(lyrics, options);
    if (value.trim() && !window.confirm("Replace the slides text you have now?")) return;
    onChange(draft);
  }

  return (
    <div className="data-container">
      <div className="editor-preview-columns">
        <div className="editor-column">
          <Typography sx={title} component="h2">Slides:</Typography>
          <Help>
            A blank line starts a new slide. Write the chorus again wherever it comes back.
            Lines like Chorus or Sing 2x show in yellow, and so does anything in [brackets].
          </Help>
          {lyrics && (
            <Drafts>
              <button type="button" onClick={() => startFrom({})}>Start from the lyrics</button>
              {hasChorus(lyrics) && (
                <button type="button" onClick={() => startFrom({ chorusAfterVerses: true })}>
                  Start from the lyrics, chorus after each verse
                </button>
              )}
            </Drafts>
          )}
          <TextField
            fullWidth
            multiline
            minRows={6}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            inputProps={{ "aria-label": "Slides text" }}
          />
        </div>
        {slides.length > 0 && (
          <div className="preview-column">
            <Typography sx={title} component="h2">
              {value.trim() ? "How it will be projected" : "Without a slides text, the lyrics are projected"}
            </Typography>
            <Previews>
              {slides.map((lines, i) => (
                <li key={i}><Slide slide={{ heading: i === 0 ? heading : "", lines }} /></li>
              ))}
            </Previews>
          </div>
        )}
      </div>
    </div>
  );
}
