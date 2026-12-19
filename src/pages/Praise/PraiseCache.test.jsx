import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useNavigate } from "react-router-dom";
import Praise from ".";
import { songDetail } from "../../testUtils/fakeApi";

// jsdom has no IndexedDB: an in-memory copy of the device song cache.
// (Plain functions, not jest.fn: CRA resets jest.fn mocks before every test.)
jest.mock("../../services/songCache", () => {
  const store = { songs: {}, readDelayMs: 0 };
  return {
    __store: store,
    loadSong: async (id) => {
      if (store.readDelayMs)
        await new Promise((r) => setTimeout(r, store.readDelayMs));
      return store.songs[id] || null;
    },
    saveSong: async (id, song) => {
      store.songs[id] = song;
    },
    prefetchSongs: async () => {},
    getSongFile: async () => new Blob(["<svg/>"], { type: "image/svg+xml" }),
  };
});
const cache = jest.requireMock("../../services/songCache").__store;

/** fetch whose answer the test decides (and when). */
function controlledApi() {
  let answer;
  global.fetch = jest.fn(
    () =>
      new Promise((resolve, reject) => {
        answer = {
          with: (body) =>
            resolve({ ok: true, status: 200, json: async () => body }),
          fail: () => reject(new TypeError("Failed to fetch")),
        };
      })
  );
  return {
    respond: (body) => act(async () => answer.with(body)),
    fail: () => act(async () => answer.fail()),
  };
}

function renderPraise(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/praise/:id/:file" element={<Praise />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  cache.songs = {};
  cache.readDelayMs = 0;
});

describe("Praise page device cache", () => {
  test("first open: shows the song from the API and saves it on the device", async () => {
    const api = controlledApi();
    renderPraise("/praise/song-1/lyrics");
    await api.respond(songDetail("song-1"));

    expect(await screen.findByText(/Amazing grace\.\.\./)).toBeInTheDocument();
    expect(cache.songs["song-1"]).toEqual(songDetail("song-1"));
  });

  test("next open: shows the saved song right away, before the API answers", async () => {
    cache.songs["song-1"] = songDetail("song-1");
    controlledApi(); // never answers

    renderPraise("/praise/song-1/lyrics");

    expect(await screen.findByText(/Amazing grace\.\.\./)).toBeInTheDocument();
  });

  test("when the song changed in the API, the screen and the saved copy are updated", async () => {
    cache.songs["song-1"] = songDetail("song-1");
    const api = controlledApi();
    renderPraise("/praise/song-1/lyrics");
    await screen.findByText(/Amazing grace\.\.\./);

    const edited = { ...songDetail("song-1"), lyrics: "Amazing grace, how sweet" };
    await api.respond(edited);

    expect(await screen.findByText(/how sweet/)).toBeInTheDocument();
    expect(cache.songs["song-1"].lyrics).toBe("Amazing grace, how sweet");
  });

  test("without internet, shows the saved song even if the API fails before it is read", async () => {
    cache.songs["song-1"] = songDetail("song-1");
    cache.readDelayMs = 50;
    const api = controlledApi();
    renderPraise("/praise/song-1/lyrics");

    await api.fail();

    expect(await screen.findByText(/Amazing grace\.\.\./)).toBeInTheDocument();
  });

  test("offline and the song was never saved: shows the error message, not an endless spinner", async () => {
    const api = controlledApi();
    const { container } = renderPraise("/praise/song-1/lyrics");

    await api.fail();

    expect(container.querySelector(".text-error-page")).not.toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  test("after an error, opening another (saved) song shows it", async () => {
    cache.songs["song-2"] = songDetail("song-2");
    const api = controlledApi();
    const { container } = render(
      <MemoryRouter initialEntries={["/praise/song-1/lyrics"]}>
        <CaptureNavigate />
        <Routes>
          <Route path="/praise/:id/:file" element={<Praise />} />
        </Routes>
      </MemoryRouter>
    );
    await api.fail();
    expect(container.querySelector(".text-error-page")).not.toBeNull();

    await act(async () => goTo("/praise/song-2/lyrics"));

    expect(await screen.findByText(/O Lord my God\.\.\./)).toBeInTheDocument();
    expect(container.querySelector(".text-error-page")).toBeNull();
  });
});

// Navigates inside the same router, like the next/previous song buttons.
let goTo = () => {};
function CaptureNavigate() {
  goTo = useNavigate();
  return null;
}
