import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Modal from "@mui/material/Modal";
import Box from "@mui/material/Box";
import { LuListMusic } from "react-icons/lu";
import api from "../../services/api";
import { listDateLabel } from "../../services/listDate";
import { isComputer } from "../../services/computer";
import { isInstalledApp } from "../../services/installedApp";
import { lastSharedList, sharedListIdFrom } from "../../services/sharedListLink";
import { style, ButtonStyled, FooterFilter } from "../OpenYoutubeModal/styles";
import { Button, LinkInput, ListOption, Lists, Message } from "./styles";

const titleStyle = { fontSize: "1.1rem" };

const headerOf = (list) =>
  [listDateLabel(list.listDate), list.church, list.userName].filter(Boolean).join(" - ");
const songsOf = ({ songCount, firstSongs }) =>
  `${songCount} ${songCount === 1 ? "song" : "songs"}: ${firstSongs.join(", ")}${
    songCount > firstSongs.length ? "..." : ""
  }`;

/**
 * Shows the recent shared lists to choose from. In the installed app, mostly for the iPhone,
 * where the link of a list always opens in the browser; and on computers, to find the list to
 * present. Not in the browser of a phone, where the link itself opens the list.
 */
export function OpenListButton() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState(null); // null: loading, false: could not load
  const [text, setText] = useState("");

  if (!isInstalledApp() && !isComputer()) return null;

  const last = lastSharedList();
  const goTo = (id) => navigate(`/shared-praises-list/${id}`);

  async function handleClick() {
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
