import styled from "styled-components";
import { useNavigate } from "react-router-dom";
import { LuPresentation } from "react-icons/lu";
import { Button } from "../SharedListInApp/styles";

// Only on computers and large tablets: it needs a second screen.
const Wide = styled(Button)`
  @media (max-width: 1023px) {
    display: none;
  }
`;

/** Opens the slides of a song ("song=<id>"), a shared list ("list=<id>") or my list ("mine=1"). */
export default function PresentButton({ source }) {
  const navigate = useNavigate();
  return (
    <Wide type="button" onClick={() => navigate(`/present?${source}`)}>
      <LuPresentation size={18} aria-hidden="true" />
      Present
    </Wide>
  );
}
