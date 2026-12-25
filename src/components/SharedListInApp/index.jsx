import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Modal from "@mui/material/Modal";
import Box from "@mui/material/Box";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import { LuListMusic, LuSmartphone } from "react-icons/lu";
import api from "../../services/api";
import { isAppleMobile, isInstalledApp } from "../../services/installApp";
import {
  lastSharedList,
  sharedListIdFrom,
  takeNewListId,
} from "../../services/sharedListLink";
import { style, ButtonStyled, FooterFilter } from "../OpenYoutubeModal/styles";
import { Button } from "../InstallButton/styles";
import { LinkInput, ListOption, Lists, Message } from "./styles";

const titleStyle = { fontSize: "1.1rem" };

/**
 * On a shared list in the iPhone's browser: copies its link, for "Open list" in the app.
 * (The iPhone has no way for a site to open its installed app.)
 */
export function UseInAppButton() {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const link = window.location.origin + window.location.pathname;

  if (!isAppleMobile() || isInstalledApp()) return null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <Button type="button" onClick={copyLink}>
        <LuSmartphone size={18} aria-hidden="true" />
        Use in the app
      </Button>

      <Snackbar
        open={copied}
        autoHideDuration={6000}
        onClose={(event, reason) => reason !== "clickaway" && setCopied(false)}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert severity="success" onClose={() => setCopied(false)}>
          Copied! Now open MCC Praises and tap Open list.
        </Alert>
      </Snackbar>

      <Modal open={failed} onClose={() => setFailed(false)} aria-labelledby="use-in-app-title">
        <Box sx={style}>
          <h2 id="use-in-app-title" style={titleStyle}>
            Copy this link
          </h2>
          <LinkInput
            aria-label="Link of this list"
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
          />
          <Message>Then open MCC Praises and tap Open list.</Message>
          <FooterFilter>
            <ButtonStyled onClick={() => setFailed(false)}>Close</ButtonStyled>
          </FooterFilter>
        </Box>
      </Modal>
    </>
  );
}

const dateOf = (list) => list.listDate?.substring(0, 10).replaceAll("-", "/");
const headerOf = (list) =>
  [dateOf(list), list.church, list.userName].filter(Boolean).join(" - ");
const songsOf = ({ songCount, firstSongs }) =>
  `${songCount} ${songCount === 1 ? "song" : "songs"}: ${firstSongs.join(", ")}${
    songCount > firstSongs.length ? "..." : ""
  }`;

/**
 * Only in the installed app. On iPhone, a list link just copied opens at once; otherwise
 * (and on Android, where links already open in the app) shows the recent lists to choose.
 */
export function OpenListButton() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState(null); // null: loading, false: could not load
  const [text, setText] = useState("");

  if (!isInstalledApp()) return null;

  const last = lastSharedList();
  const goTo = (id) => navigate(`/shared-praises-list/${id}`);

  async function handleClick() {
    if (isAppleMobile()) {
      try {
        const id = takeNewListId(await navigator.clipboard.readText());
        if (id) return goTo(id);
      } catch {
        // Not allowed to read what was copied: the lists below still work.
      }
    }
    setText("");
    setRecent(null);
    setOpen(true);
    try {
      const { data } = await api.get("/SongBookMapList/Recent");
      setRecent(Array.isArray(data) ? data.filter((list) => list.songCount > 0) : false);
    } catch {
      setRecent(false);
    }
  }

  function handleText(event) {
    setText(event.target.value);
    const id = sharedListIdFrom(event.target.value);
    if (id) goTo(id);
  }

  return (
    <>
      <Button type="button" onClick={handleClick}>
        <LuListMusic size={18} aria-hidden="true" />
        Open list
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} aria-labelledby="open-list-title">
        <Box sx={style}>
          <h2 id="open-list-title" style={titleStyle}>
            Open a shared list
          </h2>
          {last && (
            <ListOption type="button" $highlight onClick={() => goTo(last.id)}>
              <strong>Last list opened</strong>
              {last.name && <span>{last.name}</span>}
            </ListOption>
          )}
          {recent === null && <Message>Loading recent lists...</Message>}
          {recent === false && (
            <Message role="alert">Could not load the recent lists. Check your internet.</Message>
          )}
          {recent && (
            <Lists aria-label="Recent lists">
              {recent.map((list) => (
                <li key={list.songBookMapListId}>
                  <ListOption type="button" onClick={() => goTo(list.songBookMapListId)}>
                    <strong>{headerOf(list)}</strong>
                    <span>{songsOf(list)}</span>
                  </ListOption>
                </li>
              ))}
            </Lists>
          )}
          <LinkInput
            aria-label="Link of the list"
            placeholder="Or paste the link here"
            value={text}
            onChange={handleText}
          />
          <FooterFilter>
            <ButtonStyled onClick={() => setOpen(false)}>Cancel</ButtonStyled>
          </FooterFilter>
        </Box>
      </Modal>
    </>
  );
}
