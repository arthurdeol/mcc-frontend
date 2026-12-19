// Small fake of the Mcc API for tests: no network, counts every call.

export const songs = [
  {
    songBookMapId: "song-1",
    englishSongBookNumber: "1",
    englishTitle: "Amazing Grace",
    portugueseSongBookNumber: "1",
    portugueseTitle: "Graça Maravilhosa",
    theme: "Worship",
    active: true,
    containsInCiasSongBook: false,
    linkYoutube: null,
    filesSVGFlag: false,
    lyrics: "Amazing grace...",
    chords: "[G]Amazing [C]grace",
    chordsKey: "G",
    flagLyrics: true,
    flagChords: true,
  },
  {
    songBookMapId: "song-2",
    englishSongBookNumber: "2",
    englishTitle: "How Great Thou Art",
    portugueseSongBookNumber: "2",
    portugueseTitle: "Quão Grande És Tu",
    theme: "Worship",
    active: true,
    containsInCiasSongBook: false,
    linkYoutube: null,
    filesSVGFlag: false,
    lyrics: "O Lord my God...",
    chords: "[C]O Lord my God",
    chordsKey: "C",
    flagLyrics: true,
    flagChords: true,
  },
];

/** Like GET /SongBookMap/Summary: no lyrics/chords texts, only hasLyrics/hasChords. */
export function summaryOf({ lyrics, chords, ...rest }) {
  return { ...rest, hasLyrics: Boolean(lyrics), hasChords: Boolean(chords) };
}

export function songDetail(id) {
  const song = songs.find((s) => s.songBookMapId === id);
  return {
    ...song,
    chordsPdf: [],
    lyricsPdf: [],
    sheetMusicPdf: [],
    audioFile: [],
    gesturesFile: [],
  };
}

/** Replaces window.fetch; returns the jest mock so tests can count calls per URL. */
export function installFakeFetch() {
  const mock = jest.fn(async (url) => {
    const path = new URL(url).pathname;
    let body;
    if (path === "/SongBookMap") body = songs;
    else if (path === "/SongBookMap/Summary") body = songs.map(summaryOf);
    else if (/^\/SongBookMap\/[^/]+\/(Get|Details)$/.test(path)) body = songDetail(path.split("/")[2]);
    else return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(body)) };
  });
  global.fetch = mock;
  return mock;
}

export function callsTo(fetchMock, pattern) {
  return fetchMock.mock.calls.filter(([url]) => pattern.test(new URL(url).pathname)).length;
}
