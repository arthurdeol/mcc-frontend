import { useState } from "react";
import styled from "styled-components";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import { LuShare2 } from "react-icons/lu";
import { SITE_URL } from "../../config";

// At the top of the song and not fixed: scrolls away instead of covering the text.
const Button = styled.button`
  position: absolute;
  margin-top: 5.5rem;
  right: calc(4% + ${({ $buttonsBeside }) => $buttonsBeside * 60}px);
  display: flex;
  justify-content: center;
  align-items: center;
  width: 50px;
  height: 50px;
  border-radius: 50%;
  border: 1px solid var(--color-light-gray);
  background-color: var(--color-background-white);
  box-shadow: rgba(149, 157, 165, 0.2) 0px 2px 10px;
  cursor: pointer;

  /* Same size and line as the other round buttons of the page. */
  @media (max-width: 1024px) {
    margin-top: 5.4rem;
    right: calc(4% + ${({ $buttonsBeside }) => $buttonsBeside * 50}px);
    width: 40px;
    height: 40px;
  }
  @media (max-width: 430px) {
    margin-top: 4.85rem;
  }
`;

const nameOf = (song) => {
  const [number, title] = song.englishTitle
    ? [song.englishSongBookNumber, song.englishTitle]
    : [song.portugueseSongBookNumber, song.portugueseTitle];
  return [number, title?.trim()].filter(Boolean).join(" - ");
};

/**
 * Shares the open song (and tab) with the phone's own menu: WhatsApp, Messages, Copy...
 * The installed app has no address bar to copy the link from. Without that menu (some
 * browsers on computers), copies the link.
 */
export default function SharePraiseButton({ song, tab, buttonsBeside = 0 }) {
  const [notice, setNotice] = useState(null);
  const url = `${SITE_URL}/praise/${song.songBookMapId}/${tab}`;

  async function handleClick() {
    if (navigator.share) {
      try {
        await navigator.share({ title: nameOf(song), text: nameOf(song), url });
        return;
      } catch (error) {
        if (error.name === "AbortError") return; // closed the menu without sharing
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice({ severity: "success", message: "Link copied!" });
    } catch {
      setNotice({ severity: "info", message: url }); // to copy by hand
    }
  }

  return (
    <>
      <Button
        type="button"
        aria-label="Share this song"
        $buttonsBeside={buttonsBeside}
        onClick={handleClick}
      >
        <LuShare2 size={20} color="var(--color-black)" aria-hidden="true" />
      </Button>
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={notice?.severity === "success" ? 2000 : null}
        onClose={(event, reason) => reason !== "clickaway" && setNotice(null)}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert
          severity={notice?.severity}
          onClose={() => setNotice(null)}
          sx={{ width: "100%", overflowWrap: "anywhere" }}
        >
          {notice?.message}
        </Alert>
      </Snackbar>
    </>
  );
}
