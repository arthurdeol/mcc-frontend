import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Modal from "@mui/material/Modal";
import Box from "@mui/material/Box";
import { LuClipboardPaste, LuListMusic, LuSmartphone } from "react-icons/lu";
import { isAppleMobile, isInstalledApp } from "../../services/installApp";
import { lastSharedList, sharedListIdFrom } from "../../services/sharedListLink";
import {
  style,
  ButtonStyled,
  ButtonStyledRed,
  FooterFilter,
} from "../OpenYoutubeModal/styles";
import { Button, Steps } from "../InstallButton/styles";
import { LastList, LinkInput, Message, PasteButton } from "./styles";

const titleStyle = { fontSize: "1.1rem" };

/** On a shared list in the iPhone's browser: copies its link and tells how to open it in the app. */
export function UseInAppButton() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const link = window.location.origin + window.location.pathname;

  if (!isAppleMobile() || isInstalledApp()) return null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
    setOpen(true);
  }

  return (
    <>
      <Button type="button" onClick={copyLink}>
        <LuSmartphone size={18} aria-hidden="true" />
        Use in the app
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} aria-labelledby="use-in-app-title">
        <Box sx={style}>
          <h2 id="use-in-app-title" style={titleStyle}>
            {copied ? "Link copied!" : "Copy this link"}
          </h2>
          {!copied && (
            <LinkInput
              aria-label="Link of this list"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
            />
          )}
          <Steps>
            <li>
              Open <strong>MCC Praises</strong> from your Home Screen.
            </li>
            <li>
              Tap <strong>Open list</strong>, at the top.
            </li>
            <li>
              Tap <strong>Paste link</strong>.
            </li>
          </Steps>
          <Message>
            Don't have the app yet? Tap the logo to go to the first page, then Install.
          </Message>
          <FooterFilter>
            <ButtonStyledRed onClick={() => setOpen(false)}>Got it</ButtonStyledRed>
          </FooterFilter>
        </Box>
      </Modal>
    </>
  );
}

/** In the app installed on an iPhone: opens a shared list from the link the person copied. */
export function OpenListButton() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");

  if (!isAppleMobile() || !isInstalledApp()) return null;

  const last = lastSharedList();
  const goTo = (id) => navigate(`/shared-praises-list/${id}`);

  function show() {
    setError("");
    setText("");
    setOpen(true);
  }

  async function paste() {
    let copied;
    try {
      copied = await navigator.clipboard.readText();
    } catch {
      setError("Could not read the copied link. Paste it in the box below.");
      return;
    }
    const id = sharedListIdFrom(copied);
    if (id) goTo(id);
    else setError("The copied text has no list link. Copy the link in WhatsApp and try again.");
  }

  function handleText(event) {
    setText(event.target.value);
    const id = sharedListIdFrom(event.target.value);
    if (id) goTo(id);
  }

  return (
    <>
      <Button type="button" onClick={show}>
        <LuListMusic size={18} aria-hidden="true" />
        Open list
      </Button>

      <Modal open={open} onClose={() => setOpen(false)} aria-labelledby="open-list-title">
        <Box sx={style}>
          <h2 id="open-list-title" style={titleStyle}>
            Open a shared list
          </h2>
          <Message>
            In WhatsApp, press and hold the link of the list and tap <strong>Copy</strong>.
            Then come back here:
          </Message>
          <PasteButton type="button" onClick={paste}>
            <LuClipboardPaste size={20} aria-hidden="true" />
            Paste link
          </PasteButton>
          {error && (
            <>
              <Message role="alert" $error>
                {error}
              </Message>
              <LinkInput
                aria-label="Link of the list"
                placeholder="Paste the link here"
                value={text}
                onChange={handleText}
              />
            </>
          )}
          {last && (
            <LastList type="button" onClick={() => goTo(last.id)}>
              Last list opened{last.name && `: ${last.name}`}
            </LastList>
          )}
          <FooterFilter>
            <ButtonStyled onClick={() => setOpen(false)}>Cancel</ButtonStyled>
          </FooterFilter>
        </Box>
      </Modal>
    </>
  );
}
