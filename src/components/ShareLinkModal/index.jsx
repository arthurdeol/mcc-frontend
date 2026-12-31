import Box from "@mui/material/Box";
import { LuShare, LuX } from "react-icons/lu";
import { FaWhatsapp } from "react-icons/fa";
import Typography from "@mui/material/Typography";
import Modal from "@mui/material/Modal";
import { useState } from "react";
import { ThemeProvider } from "@mui/material/styles";
import TextField from "@mui/material/TextField";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import { LuCopy } from "react-icons/lu";
import { LuCopyCheck } from "react-icons/lu";
import { nativeApp } from "../../services/nativeApp";
import {
  style,
  title,
  theme,
  XClose,
  linkInput,
  CopyButton,
  InputContainer,
  WhatsappButton,
  ButtonsContainer,
} from "./styles";

/**
 * Dialog to share a link: copy it, or send it by WhatsApp (whatsAppText, or only the link). In the
 * iPhone app, also by anything else the iPhone shares with.
 */
export default function ShareLinkModal({
  openModal,
  onCloseModal,
  heading,
  link,
  whatsAppText = link,
}) {
  const shareOnWhatsApp = () => {
    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(whatsAppText)}`,
      "_blank"
    );
  };

  const [open, setOpen] = useState(false);
  const [snackbarData, setSnackbarData] = useState({
    status: "success",
    message: "...",
    time: 1000,
  });

  const handleClickSnackbar = () => {
    setOpen(true);
  };

  const handleCloseSnackbar = (event, reason) => {
    if (reason === "clickaway") {
      return;
    }
    setOpen(false);
  };

  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setSnackbarData({
        status: "success",
        message: "Link Copied!",
        time: 1000,
      });
    } catch {
      setSnackbarData({
        status: "error",
        message: "Could not copy. Select the link and copy it.",
        time: 4000,
      });
    }
    handleClickSnackbar();
  }

  return (
    <ThemeProvider theme={theme}>
      <>
        <Modal open={openModal}>
          <Box sx={style}>
            <XClose role="button" aria-label="Close" onClick={onCloseModal}>
              <LuX />
            </XClose>

            <Typography
              sx={title}
              id="modal-modal-title"
              variant="h5"
              component="h2"
            >
              {heading}
            </Typography>
            <InputContainer>
              <TextField
                sx={linkInput}
                value={link}
                slotprops={{
                  input: {
                    readOnly: true,
                  },
                }}
                id="outlined-basic"
                label="Link"
                variant="outlined"
              />
            </InputContainer>
            <ButtonsContainer>
              <CopyButton role="button" aria-label="Copy link" onClick={handleCopy}>
                {copied ? (
                  <LuCopyCheck color={"var(--color-green)"} size={23} />
                ) : (
                  <LuCopy color={"var(--color-gray-2)"} size={23} />
                )}
              </CopyButton>

              <WhatsappButton
                role="button"
                aria-label="Send by WhatsApp"
                onClick={shareOnWhatsApp}
              >
                <FaWhatsapp
                  className={style.whatsappButton}
                  color={"var(--color-green)"}
                  size={25}
                />
              </WhatsappButton>

              {nativeApp() && (
                <CopyButton
                  role="button"
                  aria-label="Share by another app"
                  onClick={() => nativeApp().share({ text: whatsAppText })}
                >
                  <LuShare color={"var(--color-gray-2)"} size={23} />
                </CopyButton>
              )}
            </ButtonsContainer>
          </Box>
        </Modal>
        <Snackbar
          open={open}
          autoHideDuration={snackbarData.time}
          onClose={handleCloseSnackbar}
          anchorOrigin={{ vertical: "top", horizontal: "center" }}
        >
          <Alert
            onClose={handleCloseSnackbar}
            severity={snackbarData.status}
            sx={{ width: "100%" }}
          >
            {snackbarData.message}
          </Alert>
        </Snackbar>
      </>
    </ThemeProvider>
  );
}
