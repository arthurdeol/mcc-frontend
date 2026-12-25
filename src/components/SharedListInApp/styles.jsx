import styled from "styled-components";

export const Message = styled.p`
  margin: 14px 0;
  font-size: 0.9rem;
  line-height: 1.4;
  color: #666;
`;

/* 16px or more: with less, the iPhone zooms the page when the box is tapped. */
export const LinkInput = styled.input`
  width: 100%;
  margin-top: 14px;
  padding: 10px;
  font-size: 1rem;
  border: 1px solid var(--color-gray);
  border-radius: 8px;
`;

export const Lists = styled.ul`
  margin-top: 12px;
  max-height: 40vh;
  overflow-y: auto;
  list-style: none;
  border: 1px solid var(--color-light-gray);
  border-radius: 8px;

  li + li {
    border-top: 1px solid var(--color-light-gray);
  }

  button {
    margin: 0;
    border: 0;
  }
`;

export const ListOption = styled.button`
  display: block;
  width: 100%;
  margin-top: 14px;
  padding: 10px 12px;
  text-align: left;
  color: var(--color-black);
  background: ${({ $highlight }) =>
    $highlight ? "var(--color-light-gray-1)" : "var(--color-background-white)"};
  border: 1px solid var(--color-light-gray);
  border-radius: 8px;
  cursor: pointer;

  strong,
  span {
    display: block;
    font-size: 0.9rem;
  }

  span {
    margin-top: 2px;
    font-size: 0.8rem;
    color: #666;
  }
`;
