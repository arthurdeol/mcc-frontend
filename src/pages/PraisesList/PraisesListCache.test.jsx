import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PraisesList from ".";
import { songs, summaryOf } from "../../testUtils/fakeApi";

// jsdom has no IndexedDB: an in-memory copy of the device cache.
// (Plain functions, not jest.fn: CRA resets jest.fn mocks before every test.)
jest.mock("../../services/songListCache", () => {
  const store = { songs: null, saves: [], readDelayMs: 0 };
  return {
    __store: store,
    loadSongList: async () => {
      if (store.readDelayMs)
        await new Promise((r) => setTimeout(r, store.readDelayMs));
      return store.songs;
    },
    saveSongList: async (songs) => {
      store.songs = songs;
      store.saves.push(songs);
    },
  };
});
const cacheStore = jest.requireMock("../../services/songListCache").__store;

const apiSongs = songs.map(summaryOf);
const newSong = summaryOf({
  ...songs[0],
  songBookMapId: "song-3",
  englishSongBookNumber: "3",
  englishTitle: "Brand New Song",
  portugueseTitle: "Louvor Novo",
});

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

function renderList() {
  return render(
    <MemoryRouter>
      <PraisesList />
    </MemoryRouter>
  );
}

const errorShown = (container) => container.querySelector(".text-error-page");

beforeEach(() => {
  cacheStore.songs = null;
  cacheStore.saves = [];
  cacheStore.readDelayMs = 0;
});

describe("PraisesList device cache", () => {
  test("first visit: shows the list from the API and saves it on the device", async () => {
    const api = controlledApi();
    renderList();
    await api.respond(apiSongs);

    expect(await screen.findByText(/Amazing Grace/)).toBeInTheDocument();
    expect(cacheStore.saves).toEqual([apiSongs]);
  });

  test("next visit: shows the saved list right away, before the API answers", async () => {
    cacheStore.songs = apiSongs;
    controlledApi(); // never answers

    renderList();

    expect(await screen.findByText(/Amazing Grace/)).toBeInTheDocument();
    expect(screen.getByText(/How Great Thou Art/)).toBeInTheDocument();
  });

  test("when the API list changed, the screen and the saved copy are updated", async () => {
    cacheStore.songs = apiSongs;
    const api = controlledApi();
    renderList();
    await screen.findByText(/Amazing Grace/);
    expect(screen.queryByText(/Brand New Song/)).not.toBeInTheDocument();

    await api.respond([...apiSongs, newSong]);

    expect(await screen.findByText(/Brand New Song/)).toBeInTheDocument();
    expect(cacheStore.songs).toHaveLength(3);
  });

  test("without internet, keeps showing the saved list instead of an error", async () => {
    cacheStore.songs = apiSongs;
    const api = controlledApi();
    const { container } = renderList();
    await screen.findByText(/Amazing Grace/);

    await api.fail();

    expect(screen.getByText(/Amazing Grace/)).toBeInTheDocument();
    expect(errorShown(container)).toBeNull();
  });

  test("without internet, uses the saved list even if the API fails before it is read", async () => {
    // Offline, fetch fails at once, while IndexedDB is still reading.
    cacheStore.songs = apiSongs;
    cacheStore.readDelayMs = 50;
    const api = controlledApi();
    const { container } = renderList();

    await api.fail();

    expect(await screen.findByText(/Amazing Grace/)).toBeInTheDocument();
    expect(errorShown(container)).toBeNull();
  });

  test("without internet and nothing saved, shows the error as before", async () => {
    const api = controlledApi();
    const { container } = renderList();

    await api.fail();

    await waitFor(() => expect(errorShown(container)).not.toBeNull());
  });

  test("a search typed before the new list arrives is not replaced", async () => {
    cacheStore.songs = apiSongs;
    const api = controlledApi();
    const { container } = renderList();
    await screen.findByText(/How Great Thou Art/);

    fireEvent.change(container.querySelector("#filter"), {
      target: { value: "Amazing" },
    });
    await waitFor(() =>
      expect(screen.queryByText(/How Great Thou Art/)).not.toBeInTheDocument()
    );

    await api.respond([...apiSongs, newSong]);

    // Still the search result...
    expect(screen.getByText(/Amazing Grace/)).toBeInTheDocument();
    expect(screen.queryByText(/Brand New Song/)).not.toBeInTheDocument();
    expect(screen.queryByText(/How Great Thou Art/)).not.toBeInTheDocument();

    // ...and the next search already uses the new list.
    fireEvent.change(container.querySelector("#filter"), {
      target: { value: "Brand" },
    });
    expect(await screen.findByText(/Brand New Song/)).toBeInTheDocument();
  });
});
