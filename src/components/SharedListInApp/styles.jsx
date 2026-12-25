import styled from "styled-components";
import { ButtonStyledRed } from "../OpenYoutubeModal/styles";

export const Message = styled.p`
  margin: 14px 0;
  font-size: 0.9rem;
  line-height: 1.4;
  color: ${({ $error }) => ($error ? "var(--color-dark-red)" : "#666")};
`;

export const PasteButton = styled(ButtonStyledRed)`
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 12px;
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

export const LastList = styled.button`
  width: 100%;
  margin-top: 14px;
  padding: 12px;
  font-size: 0.95rem;
  text-align: center;
  color: var(--color-black);
  background: var(--color-light-gray-1);
  border: 1px solid var(--color-light-gray);
  border-radius: 8px;
  cursor: pointer;
`;
