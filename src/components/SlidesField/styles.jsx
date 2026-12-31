import styled from "styled-components";

export const title = { margin: "0 0 8px", color: "var(--color-dark-gray)" };

export const Help = styled.p`
  margin-bottom: 12px;
  font-size: 0.9rem;
  color: var(--color-dark-gray);
`;

export const Drafts = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;

  button {
    padding: 8px 12px;
    border: 1px solid var(--color-gray);
    border-radius: 8px;
    background: var(--color-background-white);
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

export const Previews = styled.ol`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 10px;
  list-style: none;

  li > div {
    height: auto;
    aspect-ratio: 16 / 9;
    border-radius: 6px;
  }

  button {
    width: 100%;
    margin-top: 4px;
    padding: 4px;
    border: 1px solid var(--color-gray);
    border-radius: 6px;
    background: var(--color-background-white);
    font-size: 0.8rem;
    cursor: pointer;
  }
`;
