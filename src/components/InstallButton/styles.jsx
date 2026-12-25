import styled from "styled-components";

export const Button = styled.button`
  display: flex;
  align-items: center;
  gap: 6px;
  height: 45px;
  padding: 0 12px;
  margin-left: auto; /* next to the list button, on the right */
  margin-right: 8px;
  background: var(--color-background-white);
  color: var(--color-dark-red);
  border: 1px solid var(--color-dark-red-1);
  border-radius: 10px;
  font-size: 0.9rem;
  cursor: pointer;
`;

export const Steps = styled.ol`
  margin: 16px 0;
  padding-left: 20px;
  font-size: 0.95rem;
  line-height: 1.5;

  li {
    margin-bottom: 10px;
  }

  svg {
    vertical-align: text-bottom;
  }
`;
