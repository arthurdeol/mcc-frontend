import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Praise from ".";

// Offline, song never opened: shown from the saved list + saved texts.
// (Plain functions, not jest.fn: CRA resets jest.fn mocks before every test.)
jest.mock("../../services/songCache", () => ({
  loadSong: async () => null,
  saveSong: async () => {},
  prefetchSongs: async () => {},
  getSongFile: async () => {
    throw new TypeError("Failed to fetch");
  },
}));
jest.mock("../../services/songTextsCache", () => {
  const actual = jest.requireActual("../../services/songTextsCache");
  const store = { texts: {} };
  const { songs } = jest.requireActual("../../testUtils/fakeApi");
  return {
    __store: store,
    loadSongFromTexts: async (id) =>
      actual.songFromTexts(
        songs.find((s) => s.songBookMapId === id),
        store.texts[id] || null
      ),
  };
});
const device = jest.requireMock("../../services/songTextsCache").__store;

function renderOffline(path) {
  global.fetch = () => Promise.reject(new TypeError("Failed to fetch"));
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/praise/:id/:file" element={<Praise />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  device.texts = {};
});

describe("Song page offline, from the saved texts", () => {
  test("lyrics of a song never opened show from the saved texts", async () => {
    device.texts["song-2"] = { lyrics: "O Lord my God, when I...", chords: null };

    const { container } = renderOffline("/praise/song-2/lyrics");

    expect(await screen.findByText(/O Lord my God, when I/)).toBeInTheDocument();
    expect(container.querySelector(".text-error-page")).toBeNull();
  });

  test("a file tab (sheet music) shows the error message: files aren't saved", async () => {
    device.texts["song-2"] = { lyrics: "O Lord my God...", chords: null };

    const { container } = renderOffline("/praise/song-2/musicSheet");

    await act(async () => new Promise((r) => setTimeout(r, 50)));
    expect(container.querySelector(".text-error-page")).not.toBeNull();
    expect(screen.queryAllByAltText("praiseImg")).toEqual([]);
  });

  test("not in the saved texts either: the error message", async () => {
    const { container } = renderOffline("/praise/song-1/lyrics");

    await act(async () => new Promise((r) => setTimeout(r, 50)));
    expect(container.querySelector(".text-error-page")).not.toBeNull();
  });
});
