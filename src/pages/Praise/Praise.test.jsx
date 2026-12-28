import { render, screen, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useNavigate } from "react-router-dom";
import Praise from ".";
import { installFakeFetch, callsTo } from "../../testUtils/fakeApi";

const DETAIL = /^\/SongBookMap\/[^/]+\/Details$/;

let goTo;
function NavigationProbe() {
  goTo = useNavigate();
  return null;
}

function renderPraise(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <NavigationProbe />
      <Routes>
        <Route path="/praise/:id/:file" element={<Praise />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("Praise page data loading", () => {
  test("shows the lyrics of the song", async () => {
    installFakeFetch();
    renderPraise("/praise/song-1/lyrics");

    expect(await screen.findByText(/Amazing grace\.\.\./)).toBeInTheDocument();
  });

  test("switching tabs (lyrics -> chords -> lyrics) does not download the song again", async () => {
    const fetchMock = installFakeFetch();
    renderPraise("/praise/song-1/lyrics");
    await screen.findByText(/Amazing grace\.\.\./);
    expect(callsTo(fetchMock, DETAIL)).toBe(1);

    await act(async () => goTo("/praise/song-1/chords"));
    await act(async () => goTo("/praise/song-1/lyrics"));
    expect(await screen.findByText(/Amazing grace\.\.\./)).toBeInTheDocument();

    expect(callsTo(fetchMock, DETAIL)).toBe(1);
  });

  test("opening another song does download that song", async () => {
    const fetchMock = installFakeFetch();
    renderPraise("/praise/song-1/lyrics");
    await screen.findByText(/Amazing grace\.\.\./);

    await act(async () => goTo("/praise/song-2/lyrics"));

    expect(await screen.findByText(/O Lord my God\.\.\./)).toBeInTheDocument();
    await waitFor(() => expect(callsTo(fetchMock, DETAIL)).toBe(2));
  });
});

describe("Share button", () => {
  const setStandalone = (value) =>
    Object.defineProperty(window.navigator, "standalone", { value, configurable: true });
  afterEach(() => setStandalone(undefined));

  test("shows in the installed app", async () => {
    setStandalone(true);
    installFakeFetch();
    renderPraise("/praise/song-1/lyrics");
    await screen.findByText(/Amazing grace\.\.\./);
    expect(screen.getByRole("button", { name: "Share this song" })).toBeInTheDocument();
  });

  test("does not show in a browser tab", async () => {
    installFakeFetch();
    renderPraise("/praise/song-1/lyrics");
    await screen.findByText(/Amazing grace\.\.\./);
    expect(screen.queryByRole("button", { name: "Share this song" })).toBeNull();
  });
});
