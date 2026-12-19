import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import DisplaySentServiceList from ".";
import { songDetail } from "../../testUtils/fakeApi";

// (Plain functions, not jest.fn: CRA resets jest.fn mocks before every test.)
jest.mock("../../services/api", () => {
  const state = { answer: null };
  return {
    __state: state,
    get: () =>
      new Promise((resolve, reject) => {
        state.answer = {
          with: (data) => resolve({ data }),
          fail: () => reject(new Error("Network Error")),
        };
      }),
  };
});
jest.mock("../../services/sharedListCache", () => {
  const store = { lists: {}, readDelayMs: 0 };
  return {
    __store: store,
    loadSharedList: async (id) => {
      if (store.readDelayMs)
        await new Promise((r) => setTimeout(r, store.readDelayMs));
      return store.lists[id] || null;
    },
    saveSharedList: async (id, list) => {
      store.lists[id] = list;
    },
  };
});
jest.mock("../../services/songCache", () => ({ prefetchSongs: async () => {} }));

const api = jest.requireMock("../../services/api").__state;
const cache = jest.requireMock("../../services/sharedListCache").__store;

const sharedList = {
  songBookMapListId: "list-1",
  church: "Sarnia",
  listDate: "2026-12-27T00:00:00",
  userName: "Tester",
  comment: null,
  songs: [{ order: 1, song: songDetail("song-1") }],
};

function renderList() {
  return render(
    <MemoryRouter initialEntries={["/shared-praises-list/list-1"]}>
      <Routes>
        <Route path="/shared-praises-list/:id" element={<DisplaySentServiceList />} />
      </Routes>
    </MemoryRouter>
  );
}

const errorShown = (container) => container.querySelector(".text-error-page");

beforeEach(() => {
  cache.lists = {};
  cache.readDelayMs = 0;
});

describe("Shared list page device cache", () => {
  test("first open: shows the list from the API and saves it on the device", async () => {
    renderList();
    await act(async () => api.answer.with(sharedList));

    expect(await screen.findByText(/Amazing Grace/)).toBeInTheDocument();
    expect(screen.getByText(/Sarnia/)).toBeInTheDocument();
    expect(cache.lists["list-1"]).toEqual(sharedList);
  });

  test("next open: shows the saved list right away, before the API answers", async () => {
    cache.lists["list-1"] = sharedList;
    renderList(); // API never answers

    expect(await screen.findByText(/Amazing Grace/)).toBeInTheDocument();
  });

  test("without internet, shows the saved list even if the API fails before it is read", async () => {
    cache.lists["list-1"] = sharedList;
    cache.readDelayMs = 50;
    const { container } = renderList();

    await act(async () => api.answer.fail());

    expect(await screen.findByText(/Amazing Grace/)).toBeInTheDocument();
    expect(errorShown(container)).toBeNull();
  });

  test("without internet and nothing saved, shows the error message instead of a blank page", async () => {
    const { container } = renderList();

    await act(async () => api.answer.fail());

    await waitFor(() => expect(errorShown(container)).not.toBeNull());
  });
});
