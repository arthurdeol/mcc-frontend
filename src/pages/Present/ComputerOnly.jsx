import { useNavigate } from "react-router-dom";
import { isComputer } from "../../services/computer";
import { Action, Page } from "./styles";

/** The projection does not open on phones and tablets, not even from a link. */
export default function ComputerOnly({ children }) {
  const navigate = useNavigate();
  if (isComputer()) return children;
  return (
    <Page>
      <div className="bar">
        <span className="status" role="status">The projection works only on a computer.</span>
        <Action type="button" onClick={() => navigate("/")}>Go to the songs</Action>
      </div>
    </Page>
  );
}
