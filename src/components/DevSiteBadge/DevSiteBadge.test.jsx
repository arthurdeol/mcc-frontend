import { render, screen } from "@testing-library/react";
import DevSiteBadge from ".";

afterEach(() => {
  delete process.env.REACT_APP_DEV_SITE;
});

test("never shows on the official site", () => {
  const { container } = render(<DevSiteBadge />);
  expect(container).toBeEmptyDOMElement();
});

test("shows on the test site", () => {
  process.env.REACT_APP_DEV_SITE = "true";
  render(<DevSiteBadge />);
  expect(screen.getByText("DEV - real data")).toBeInTheDocument();
});
