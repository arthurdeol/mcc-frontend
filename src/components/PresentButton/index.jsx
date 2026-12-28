import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { LuPresentation } from "react-icons/lu";
import { Button } from "../SharedListInApp/styles";
import { isComputer } from "../../services/computer";
import { isProjectorOpen, openProjector } from "../../services/presentation";

// In a narrow window only the icon fits beside the others.
const Label = styled.span`
  @media (max-width: 599px) {
    display: none;
  }
`;

/**
 * Opens the projector window and the control of the slides of a song ("song=<id>"), a shared list ("list=<id>") or my list ("mine=1").
 * Only on computers: it needs a second screen.
 */
export default function PresentButton({ source }) {
  const navigate = useNavigate();
  if (!isComputer()) return null;

  function handleClick() {
    if (!isProjectorOpen()) openProjector(); // one already open goes on, in full screen
    navigate(`/present?${source}`);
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
