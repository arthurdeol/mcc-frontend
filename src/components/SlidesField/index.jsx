import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Slide from "../Slide";
import { draftFromLyrics, hasChorus, slidesWithTitle } from "../../services/slides";
import { Drafts, Help, Previews, title } from "./styles";

/**
 * Editor of the text projected in the service, with every slide as it will look.
 * replaced: the song has special slides, so this text is not projected.
 */
export default function SlidesField({ value, onChange, lyrics, heading, replaced = false }) {
  const text = value.trim() ? value : draftFromLyrics(lyrics);
  const written = value.trim() ? "How it will be projected" : "Without a slides text, the lyrics are projected";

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
            Lines like Chorus or Sing 2x show in yellow, and so does anything in (parentheses) or
            [brackets], like [instrumental]. Write [M] or [W] at the end of the line for who sings:
            the ones who answer show in yellow. For an empty line inside a slide, write [blank].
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
        {text.trim() && (
          <div className="preview-column">
            <Typography sx={title} component="h2">
              {replaced ? "Not projected: the special slides below are used" : written}
            </Typography>
            <Previews>
              {slidesWithTitle(text, heading).map((slide, i) => (
                <li key={i}><Slide slide={slide} /></li>
              ))}
            </Previews>
          </div>
        )}
      </div>
    </div>
  );
}
