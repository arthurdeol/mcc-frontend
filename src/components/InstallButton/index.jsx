import { useState, useSyncExternalStore } from "react";
import Modal from "@mui/material/Modal";
import Box from "@mui/material/Box";
import { LuDownload, LuShare } from "react-icons/lu";
import { installMode, promptInstall, subscribe } from "../../services/installApp";
import { style, ButtonStyledRed, FooterFilter } from "../OpenYoutubeModal/styles";
import { Button, Steps } from "./styles";

/** "Install" button: only shows where the site can be installed and isn't yet. */
export default function InstallButton() {
  const mode = useSyncExternalStore(subscribe, installMode);
  const [showSteps, setShowSteps] = useState(false);
  const closeSteps = () => setShowSteps(false);

  if (!mode) return null;

  return (
    <>
      <Button
        type="button"
        onClick={() => (mode === "prompt" ? promptInstall() : setShowSteps(true))}
      >
        <LuDownload size={18} aria-hidden="true" />
        Install
      </Button>

      <Modal open={showSteps} onClose={closeSteps} aria-labelledby="install-title">
        <Box sx={style}>
          <h2 id="install-title" style={{ fontSize: "1.1rem" }}>
            Install MCC Praises
          </h2>
          <Steps>
            <li>
              Tap <strong>Share</strong> <LuShare size={18} aria-hidden="true" /> in
              your browser. If you don't see it, tap <strong>•••</strong> first.
            </li>
            <li>
              Scroll down and tap <strong>Add to Home Screen</strong>.
            </li>
            <li>
              Tap <strong>Add</strong>, then open the app once with internet so the
              songs are saved.
            </li>
          </Steps>
          <p style={{ fontSize: "0.85rem", color: "#666" }}>
            Opened this page from WhatsApp? Open it in Safari first.
          </p>
          <FooterFilter>
            <ButtonStyledRed onClick={closeSteps}>Got it</ButtonStyledRed>
          </FooterFilter>
        </Box>
      </Modal>
    </>
  );
}
