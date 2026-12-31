import { useEffect } from "react";
import Backdrop from "@mui/material/Backdrop";
import CircularProgress from "@mui/material/CircularProgress";
import LinearProgress from "@mui/material/LinearProgress";
import styled from "styled-components";

const Card = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: min(340px, 85vw);
  padding: 28px 24px;
  border-radius: 12px;
  background: var(--color-background-white);
  color: var(--color-dark-red);
  text-align: center;

  p {
    color: var(--color-black);
  }

  small {
    color: var(--color-dark-gray);
  }
`;

/**
 * Over an admin page while it saves, so nothing is changed or sent twice. saving: null, or
 * { message, percent }, where percent (0 to 100) is only for what takes long.
 */
export default function SavingScreen({ saving }) {
  const open = Boolean(saving);

  // Leaving now would lose what is being sent: the browser asks first.
  useEffect(() => {
    if (!open) return undefined;
    const ask = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [open]);

  return (
    // Not hidden from screen readers, as a backdrop usually is: this one has something to say.
    <Backdrop open={open} aria-hidden={!open} sx={{ zIndex: "tooltip", backgroundColor: "rgba(0, 0, 0, 0.6)" }}>
      {open && (
        <Card>
          <CircularProgress color="inherit" />
          <p role="status">{saving.message}</p>
          {saving.percent !== undefined && (
            <LinearProgress
              variant="determinate"
              color="inherit"
              value={saving.percent}
              aria-label="Sent"
              sx={{ width: "100%", height: 8, borderRadius: 4 }}
            />
          )}
          <small>Do not close this page.</small>
        </Card>
      )}
    </Backdrop>
  );
}
