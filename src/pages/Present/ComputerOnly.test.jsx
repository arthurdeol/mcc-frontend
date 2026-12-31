import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ComputerOnly from "./ComputerOnly";
import PresentButton from "../../components/PresentButton";

const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0 Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; SM-X910) Chrome/140.0.0.0 Safari/537.36";

const device = (userAgent, { touch = 0, coarse = false } = {}) => {
  Object.defineProperty(navigator, "userAgent", { value: userAgent, configurable: true });
  Object.defineProperty(navigator, "maxTouchPoints", { value: touch, configurable: true });
  window.matchMedia = (query) => ({ matches: query === "(pointer: coarse)" && coarse });
};
afterEach(() => {
  delete navigator.userAgent;
  delete navigator.maxTouchPoints;
  delete window.matchMedia;
});

const show = () =>
  render(
    <MemoryRouter>
      <PresentButton source="song=s1" />
      <ComputerOnly>slides</ComputerOnly>
    </MemoryRouter>
  );

test.each([
  ["Windows", WINDOWS, {}],
  ["Windows laptop with a touch screen", WINDOWS, { touch: 10 }],
  ["Mac", MAC, {}],
])("%s: has the button and the projection", (_, userAgent, options) => {
  device(userAgent, options);
  show();
  expect(screen.getByRole("button", { name: "Present" })).toBeInTheDocument();
  expect(screen.getByText("slides")).toBeInTheDocument();
});

test.each([
  ["iPhone", IPHONE, { touch: 5, coarse: true }],
  ["iPad", MAC, { touch: 5, coarse: true }],
  ["iPad with a mouse", MAC, { touch: 5 }],
  ["Android tablet with a mouse", ANDROID, { touch: 5 }],
])("%s: no button, and a link does not open the projection", (_, userAgent, options) => {
  device(userAgent, options);
  show();
  expect(screen.queryByRole("button", { name: "Present" })).not.toBeInTheDocument();
  expect(screen.queryByText("slides")).not.toBeInTheDocument();
  expect(screen.getByText("The projection works only on a computer.")).toBeInTheDocument();
});
