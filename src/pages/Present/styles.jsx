import styled from "styled-components";

export const Page = styled.div`
  display: grid;
  grid-template: auto minmax(0, 1fr) / 260px minmax(0, 1fr);
  height: 100vh;
  background: var(--color-background-white);
  color: var(--color-black);

  .bar {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--color-light-gray);
  }

  .bar .status {
    margin-right: auto;
    font-size: 0.9rem;
    color: var(--color-dark-gray);
  }

  .bar label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.9rem;
  }

  .songs {
    overflow-y: auto;
    padding: 10px;
    border-right: 1px solid var(--color-light-gray);
    list-style: none;
  }

  .stage {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-height: 0;
    overflow-y: auto;
    padding: 16px;
  }

  .now {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }

  h2 {
    margin-bottom: 6px;
    font-size: 0.85rem;
    color: var(--color-dark-gray);
  }

  .slides {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 10px;
    padding: 3px;
    list-style: none;
  }

  .moves {
    display: flex;
    gap: 10px;
    margin-top: 12px;
  }
`;

/** The slide over the whole screen. */
export const Full = styled.div`
  position: fixed;
  inset: 0;
  z-index: 2001; /* above the badge of the test site */
  background: #000000;
  cursor: ${({ $hideCursor }) => ($hideCursor ? "none" : "pointer")};
`;

export const Box = styled.div`
  aspect-ratio: 16 / 9;
  max-height: 48vh;
  max-width: 100%;
  border-radius: 6px;
  overflow: hidden;
  background: #000000;
`;

export const Thumb = styled.button`
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  padding: 0;
  border: 0;
  border-radius: 6px;
  overflow: hidden;
  cursor: pointer;
  outline: ${({ $current }) => ($current ? "3px solid var(--color-dark-red)" : "none")};
`;

export const Action = styled.button`
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid ${({ $main }) => ($main ? "var(--color-dark-red)" : "var(--color-gray)")};
  border-radius: 8px;
  background: ${({ $main }) => ($main ? "var(--color-dark-red)" : "var(--color-background-white)")};
  color: ${({ $main }) => ($main ? "#ffffff" : "var(--color-black)")};
  font-size: 0.9rem;
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;

export const SongOption = styled.button`
  width: 100%;
  margin-bottom: 4px;
  padding: 9px 10px;
  border: 0;
  border-radius: 8px;
  background: ${({ $current }) => ($current ? "var(--color-light-gray-2)" : "transparent")};
  color: inherit;
  font-size: 0.9rem;
  font-weight: ${({ $current }) => ($current ? 700 : 400)};
  text-align: left;
  cursor: pointer;

  small {
    display: block;
    color: var(--color-dark-red);
    font-weight: 400;
  }
`;
