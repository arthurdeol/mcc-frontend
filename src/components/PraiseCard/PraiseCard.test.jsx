import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PraiseCard from ".";
import { summaryOf } from "../../testUtils/fakeApi";

const base = {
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
  linkPdfLyrics: null,
  linkChords: null,
};

// The lyrics and chords icons: color and link, as the user sees them.
function lyricsAndChordsIcons(praise) {
  const { container } = render(
    <MemoryRouter>
      <PraiseCard praise={praise} setLastClickedPraise={() => {}} />
    </MemoryRouter>
  );
  const links = [...container.querySelectorAll("a.icon-container")];
  const result = links.slice(-2).map((a) => ({
    href: a.getAttribute("href"),
    color: a.querySelector("svg").style.color || a.querySelector("svg").getAttribute("color"),
  }));
  container.remove();
  return result;
}

const cases = {
  "lyrics and chords as text": { ...base, flagLyrics: true, flagChords: true, lyrics: "Amazing grace...", chords: "[G]Amazing" },
  "lyrics only": { ...base, flagLyrics: true, flagChords: true, lyrics: "Amazing grace...", chords: null },
  "no texts": { ...base, flagLyrics: true, flagChords: true, lyrics: null, chords: null },
  "PDF files instead of texts": { ...base, flagLyrics: false, flagChords: false, lyrics: null, chords: null, linkPdfLyrics: "1", linkChords: "1" },
};

describe("PraiseCard lyrics and chords icons", () => {
  test.each(Object.keys(cases))(
    "%s: summary song (hasLyrics/hasChords) looks the same as the full song",
    (name) => {
      const full = cases[name];
      expect(lyricsAndChordsIcons(summaryOf(full))).toEqual(lyricsAndChordsIcons(full));
    }
  );

  test("icons are active only when there is something to open", () => {
    const [lyrics, chords] = lyricsAndChordsIcons(summaryOf(cases["lyrics only"]));
    expect(lyrics.href).toBe("/praise/song-1/lyrics");
    expect(lyrics.color).toBe("var(--color-black)");
    expect(chords.color).toBe("var(--color-gray-2)");
  });
});

describe("PraiseCard links", () => {
  test("opening a song from a list without setLastClickedPraise stays in the app (no page reload)", () => {
    // My praises list and shared lists don't pass setLastClickedPraise. Before, the click
    // threw, the in-app navigation was skipped and the browser reloaded the whole site.
    const praise = { ...base, flagLyrics: true, lyrics: "Amazing grace..." };
    const { container } = render(
      <MemoryRouter initialEntries={["/my-praises-list"]}>
        <Routes>
          <Route path="/my-praises-list" element={<PraiseCard praise={praise} />} />
          <Route path="/praise/:id/:file" element={<p>song page</p>} />
        </Routes>
      </MemoryRouter>
    );

    const lyricsLink = container.querySelector('a[href="/praise/song-1/lyrics"]');
    const notHandledByTheApp = fireEvent.click(lyricsLink); // true = browser would navigate itself

    expect(notHandledByTheApp).toBe(false);
    expect(screen.getByText("song page")).toBeInTheDocument();
  });
});
