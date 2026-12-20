import { render, screen, act } from "@testing-library/react";
import { AuthProvider, useAuth, savedSession, tokenExpiresAt } from "./AuthContext";

// A token like the API's: header.payload.signature, payload with "exp" in seconds.
const tokenExpiringAt = (ms) =>
  ["h", btoa(JSON.stringify({ exp: Math.floor(ms / 1000) })).replace(/=+$/, ""), "s"].join(".");

const save = (session) => localStorage.setItem("user", JSON.stringify(session));

function Who() {
  const { user, login, logout } = useAuth();
  return (
    <>
      <span>{user ? `logged in as ${user.email}` : "logged out"}</span>
      <button onClick={() => login({ email: "new@admin", token: tokenExpiringAt(Date.now() + 60000) })}>login</button>
      <button onClick={logout}>logout</button>
    </>
  );
}

const renderWho = () => render(<AuthProvider><Who /></AuthProvider>);

afterEach(() => localStorage.clear());

test("reads the expiry from the token", () => {
  expect(tokenExpiresAt(tokenExpiringAt(1_800_000_000_000))).toBe(1_800_000_000_000);
  expect(tokenExpiresAt("garbage")).toBeNull();
});

test("a reload keeps the admin logged in while the token is valid", () => {
  save({ email: "a@admin", token: tokenExpiringAt(Date.now() + 3600_000) });
  renderWho();
  expect(screen.getByText("logged in as a@admin")).toBeInTheDocument();
});

test("an expired login is dropped", () => {
  save({ email: "a@admin", token: tokenExpiringAt(Date.now() - 1000) });
  renderWho();
  expect(screen.getByText("logged out")).toBeInTheDocument();
  expect(localStorage.getItem("user")).toBeNull();
});

test("old saved logins without a token, or unreadable ones, count as logged out", () => {
  save({ email: "a@admin" });
  expect(savedSession()).toBeNull();
  localStorage.setItem("user", "{not json");
  expect(savedSession()).toBeNull();
});

test("login saves the API answer (with the token); logout clears it", () => {
  renderWho();
  act(() => screen.getByText("login").click());
  expect(screen.getByText("logged in as new@admin")).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem("user")).token).toBeTruthy();

  act(() => screen.getByText("logout").click());
  expect(screen.getByText("logged out")).toBeInTheDocument();
  expect(localStorage.getItem("user")).toBeNull();
});
