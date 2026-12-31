import { render, screen, act, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../../../AuthContext";
import api from "../../../services/api";
import AddPraise from ".";

const post = api.post;
afterEach(() => {
  api.post = post;
});

test("a new praise is added only once, however many times the button is clicked", async () => {
  let finish;
  const added = [];
  api.post = (url) => {
    if (url !== "/SongBookMap") return Promise.resolve();
    added.push(url);
    return new Promise((resolve) => { finish = resolve; });
  };
  await act(async () => {
    render(<AuthProvider><MemoryRouter><AddPraise /></MemoryRouter></AuthProvider>);
  });
  localStorage.setItem("user", JSON.stringify({ userName: "Tester", email: "t@example.com" }));
  const click = () => act(async () => { fireEvent.click(document.querySelector("button[type=submit]")); });
  // By its place: several fields of this page have the same id, which confuses their names.
  const name = screen.getByText("English Name", { selector: "label" }).parentElement.querySelector("input");
  fireEvent.change(name, { target: { value: "New one" } });
  fireEvent.mouseDown(document.querySelector("[aria-haspopup=listbox]"));
  fireEvent.click(screen.getAllByRole("option")[0]);

  await click();
  expect(screen.getByText("Saving...")).toBeInTheDocument();
  await click();
  await act(async () => finish());
  expect(screen.queryByText("Saving...")).toBeNull();
  expect(screen.getByText(/added with Success/)).toBeInTheDocument();
  await click(); // while the message shows, before the page closes
  expect(added).toHaveLength(1);
});
