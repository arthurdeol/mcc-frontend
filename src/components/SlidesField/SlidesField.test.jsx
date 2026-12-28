import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import SlidesField from ".";

const LYRICS = "One\n[%%]\n[chorus]\nRefrain\n[%%]\nTwo";
const Editor = ({ start = "" }) => {
  const [value, setValue] = useState(start);
  return <SlidesField value={value} onChange={setValue} lyrics={LYRICS} />;
};
const text = () => screen.getByRole("textbox", { name: "Slides text" }).value;
const realConfirm = window.confirm;
afterEach(() => { window.confirm = realConfirm; });

test("starts from the lyrics, with or without the chorus coming back", () => {
  render(<Editor />);
  expect(screen.getByText(/the lyrics are projected/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Start from the lyrics" }));
  expect(text()).toBe("One\n\nChorus\nRefrain\n\nTwo");
  window.confirm = () => true;
  fireEvent.click(screen.getByRole("button", { name: /chorus after each verse/ }));
  expect(text()).toBe("One\n\nChorus\nRefrain\n\nTwo\n\nChorus\nRefrain");
  expect(screen.getAllByRole("listitem")).toHaveLength(4);
});

test("asks before replacing what was written", () => {
  window.confirm = () => false;
  render(<Editor start="Mine" />);
  fireEvent.click(screen.getByRole("button", { name: "Start from the lyrics" }));
  expect(text()).toBe("Mine");
});
