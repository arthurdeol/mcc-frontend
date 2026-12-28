import { useState } from "react";
import styled from "styled-components";
import { LuShare2 } from "react-icons/lu";
import { SITE_URL } from "../../config";
import ShareLinkModal from "../ShareLinkModal";

// At the top of the song and not fixed: scrolls away instead of covering the text.
const Button = styled.button`
  position: absolute;
  margin-top: 5.5rem;
  right: calc(4% + ${({ $buttonsBeside }) => $buttonsBeside * 60}px);
  display: flex;
  justify-content: center;
  align-items: center;
  width: 50px;
  height: 50px;
  border-radius: 50%;
  border: 1px solid var(--color-light-gray);
  background-color: var(--color-background-white);
  box-shadow: rgba(149, 157, 165, 0.2) 0px 2px 10px;
  cursor: pointer;

  /* Same size and line as the other round buttons of the page. */
  @media (max-width: 1024px) {
    margin-top: 5.4rem;
    right: calc(4% + ${({ $buttonsBeside }) => $buttonsBeside * 50}px);
    width: 40px;
    height: 40px;
  }
  @media (max-width: 430px) {
    margin-top: 4.85rem;
  }
`;

/**
 * Opens the same share dialog of the lists, with the link of the open song and tab: the
 * installed app has no address bar to copy it from.
 */
export default function SharePraiseButton({ id, tab, buttonsBeside = 0 }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        aria-label="Share this song"
        $buttonsBeside={buttonsBeside}
        onClick={() => setOpen(true)}
      >
        <LuShare2 size={20} color="var(--color-black)" aria-hidden="true" />
      </Button>
      {open && (
        <ShareLinkModal
          openModal
          onCloseModal={() => setOpen(false)}
          heading="Share this song via this link:"
          link={`${SITE_URL}/praise/${id}/${tab}`}
        />
      )}
    </>
  );
}
