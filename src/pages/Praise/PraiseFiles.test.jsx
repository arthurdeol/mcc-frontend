import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Praise from ".";
import { songDetail } from "../../testUtils/fakeApi";

// Files on demand: the song comes without the file contents and each file of the open
// tab is fetched on its own (getSongFile: from the device, or the API).
// (Plain functions, not jest.fn: CRA resets jest.fn mocks before every test.)
jest.mock("../../services/songCache", () => {
  const store = { songs: {}, fileRequests: [], failFiles: false };
  return {
    __store: store,
    loadSong: async (id) => store.songs[id] || null,
    saveSong: async (id, song) => {
      store.songs[id] = song;
    },
    prefetchSongs: async () => {},
    getSongFile: async (songId, file) => {
      store.fileRequests.push(`${songId}/${file.songBookMapFilesId}`);
      if (store.failFiles) throw new TypeError("Failed to fetch");
      return new Blob([`<svg>${file.songBookMapFilesId}</svg>`], { type: "image/svg+xml" });
    },
  };
});
const cache = jest.requireMock("../../services/songCache").__store;

const fileMeta = (id, fileType, order) => ({
  songBookMapFilesId: id,
  songBookMapId: "song-1",
  fileName: `Amazing Grace - ${fileType}${order}`,
  fileType,
  order,
  document: null,
});

// Chords as image (flagChords false) with two pages, plus sheet music.
const songWithFiles = {
  ...songDetail("song-1"),
  flagChords: false,
  chordsPdf: [fileMeta("chords-1", "Chords", 1), fileMeta("chords-2", "Chords", 2)],
  sheetMusicPdf: [fileMeta("sheet-1", "SheetMusic", 1)],
};

function renderPraise(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/praise/:id/:file" element={<Praise />} />
      </Routes>
    </MemoryRouter>
  );
}

const images = () => screen.queryAllByAltText("praiseImg").map((img) => img.getAttribute("src"));

beforeEach(() => {
  cache.songs = {};
  cache.fileRequests = [];
  cache.failFiles = false;
  global.fetch = async () => ({ ok: true, status: 200, json: async () => songWithFiles });
  let n = 0;
  URL.createObjectURL = () => `blob:test/${++n}`;
  URL.revokeObjectURL = () => {};
});

describe("Song files on demand", () => {
  test("opening the chords tab fetches only the chords files, in order", async () => {
    renderPraise("/praise/song-1/chords");

    await waitFor(() => expect(images()).toHaveLength(2));
    expect(cache.fileRequests).toEqual(["song-1/chords-1", "song-1/chords-2"]);
    expect(images().every((src) => src.startsWith("blob:"))).toBe(true);
  });

  test("the sheet music is not fetched while only the chords are shown", async () => {
    renderPraise("/praise/song-1/chords");

    await waitFor(() => expect(images()).toHaveLength(2));
    expect(cache.fileRequests).not.toContain("song-1/sheet-1");
  });

  test("songs saved by the older version (file inside the song) still show, without fetching", async () => {
    const withDocument = {
      ...fileMeta("chords-1", "Chords", 1),
      document: { contentType: "image/svg+xml", file: "PHN2Zy8+" },
    };
    const oldSong = { ...songWithFiles, chordsPdf: [withDocument] };
    cache.songs["song-1"] = oldSong;
    global.fetch = () => new Promise(() => {}); // API never answers

    renderPraise("/praise/song-1/chords");

    await waitFor(() => expect(images()).toEqual(["data:image/svg+xml;base64,PHN2Zy8+"]));
    expect(cache.fileRequests).toEqual([]);
  });

  test("offline and the file was never downloaded: shows the error message, not a blank page", async () => {
    cache.failFiles = true;
    const { container } = renderPraise("/praise/song-1/chords");

    await waitFor(() => expect(container.querySelector(".text-error-page")).not.toBeNull());
    expect(images()).toEqual([]);
  });

  test("song set to show the chords as text: the chords files are not downloaded", async () => {
    global.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ...songWithFiles, flagChords: true }),
    });

    renderPraise("/praise/song-1/chords");

    expect(await screen.findByText(/^Amazing grace$/)).toBeInTheDocument(); // chords as text
    await new Promise((r) => setTimeout(r, 50));
    expect(cache.fileRequests).toEqual([]);
    expect(images()).toEqual([]);
  });

  test("song set to show the lyrics as text: the sheet music files still come", async () => {
    global.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ...songWithFiles, flagLyrics: true, flagChords: true }),
    });

    renderPraise("/praise/song-1/musicSheet");

    await waitFor(() => expect(images()).toHaveLength(1));
    expect(cache.fileRequests).toEqual(["song-1/sheet-1"]);
  });
});
