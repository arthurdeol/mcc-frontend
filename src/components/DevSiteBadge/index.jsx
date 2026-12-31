import styled from "styled-components";
import { isDevSite } from "../../config";

const Badge = styled.div`
  position: fixed;
  left: 8px;
  bottom: 8px;
  z-index: 2000; /* above the modals too */
  padding: 4px 10px;
  border-radius: 12px;
  background: #1f4e8c;
  color: #ffffff;
  font-size: 0.75rem;
  font-weight: 700;
  pointer-events: none; /* never in the way of a tap */
`;

/** Only on the test site: which site this is, and that what is saved here is real. */
export default function DevSiteBadge() {
  // Not on the projector: it would cover the slide.
  if (!isDevSite() || window.location.pathname === "/present/screen") return null;
  return <Badge>DEV - real data</Badge>;
}
