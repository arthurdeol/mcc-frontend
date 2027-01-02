import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { LuPresentation } from "react-icons/lu";
import { Button } from "../SharedListInApp/styles";
import { isComputer } from "../../services/computer";
import { POSITION, isProjecting, startSlides } from "../../services/presentation";

// In a narrow window only the icon fits beside the others.
const Label = styled.span`
  @media (max-width: 599px) {
    display: none;
  }
`;

/**
 * Puts on the projector the slides of a song ("song=<id>"), a shared list ("list=<id>") or my list ("mine=1").
 * Only on computers: it needs a second screen.
 */
export default function PresentButton({ source }) {
  const navigate = useNavigate();
  if (!isComputer()) return null;

  async function handleClick() {
    // Already projecting: only the songs change.
    let started = null;
    if (!isProjecting()) {
      sessionStorage.removeItem(POSITION); // from the first slide
      started = await startSlides(source);
    }
    navigate(`/present?${source}`);
    // Over it, so that closing the slides goes back to the control, where the pictures can be changed.
    if (started === "screen") navigate("/present/screen");
  }

  return (
    <Button
      type="button"
      title="Show the slides on the projector"
      aria-label="Present"
      onClick={handleClick}
    >
      <LuPresentation size={18} aria-hidden="true" />
      <Label>Present</Label>
    </Button>
  );
}
