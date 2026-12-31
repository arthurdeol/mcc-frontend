import { render, screen, act, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../../../AuthContext";
import api from "../../../services/api";
import PraiseSettings from ".";

// The real one needs a browser; it is tried with a real PDF outside these tests.
jest.mock("../../../services/pdfPictures", () => ({
  picturesOfPdf: async (file) => {
    if (file.name.includes("broken")) throw new Error("not a PDF");
    return [new Blob(["page 1"]), new Blob(["page 2"])];
  },
}));

jest.mock("../../../services/videoSlides", () => ({
  slidesOfVideo: async () => ({ pictures: [new Blob(["1"]), new Blob(["2"]), new Blob(["3"])], video: new Blob(["times 3"]) }),
  joinSlide: (made, i) => ({ pictures: made.pictures.filter((_, k) => k !== i - 1), video: new Blob(["times"]) }),
}));

const song = {
  songBookMapId: "s1", active: true, theme: "Worship", englishTitle: "Grace", englishSongBookNumber: "1",
  portugueseTitle: "", portugueseSongBookNumber: "", lyrics: "From the lyrics", chords: "", chordsKey: "C",
  chordsPdf: [], lyricsPdf: [], sheetMusicPdf: [], audioFile: [], gesturesFile: [],
};
const real = { put: api.put, post: api.post, delete: api.delete, fetch: window.fetch };
let calls;
beforeEach(() => {
  calls = [];
  api.put = async (url, body) => { calls.push(["PUT", url, body]); };
  api.delete = async (url) => { calls.push(["DELETE", url]); };
  api.post = async (url, body) => { calls.push(["POST", url, body]); };
});
afterEach(() => {
  Object.assign(api, { put: real.put, post: real.post, delete: real.delete });
  window.fetch = real.fetch;
});

async function openPage(fromList, fromApi) {
  window.fetch = async () => ({ ok: true, json: async () => ({ ...song, ...fromApi }) });
  const state = { praiseId: "s1", praiseData: { ...song, ...fromList } };
  await act(async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={[{ pathname: "/praise-settings", state }]}>
          <PraiseSettings />
        </MemoryRouter>
      </AuthProvider>
    );
  });
  // Who is saving, for the history (AuthProvider drops a login without a valid token).
  localStorage.setItem("user", JSON.stringify({ userName: "Tester", email: "t@example.com" }));
}
const field = () => screen.getByRole("textbox", { name: "Slides text" });
const save = () =>
  act(async () => { fireEvent.click(document.querySelector("button[type=submit]")); });
const slidesCalls = () => calls.filter(([, url]) => url.endsWith("/Slides"));

test("Save also saves the slides, once, and the history says so", async () => {
  await openPage({ slides: "Old" }, { slides: "Old" });
  fireEvent.change(field(), { target: { value: "Verse\n\nChorus" } });
  await save();
  expect(calls[0].slice(0, 2)).toEqual(["PUT", "/SongBookMap"]);
  expect(slidesCalls()).toEqual([["PUT", "/SongBookMap/s1/Slides", { slides: "Verse\n\nChorus" }]]);
  const log = calls.find(([, url]) => url === "/log")[2];
  expect(JSON.parse(log.log).change).toContain("slides");
  await save();
  expect(slidesCalls()).toHaveLength(1);
});

describe("while it saves", () => {
  const click = () => act(async () => { fireEvent.click(document.querySelector("button[type=submit]")); });
  const leave = () => window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

  test("the page says so, saves only once, and asks before it is closed", async () => {
    await openPage({}, {});
    let finish;
    api.put = (url) => { calls.push(["PUT", url]); return new Promise((resolve) => { finish = resolve; }); };
    expect(leave()).toBe(true); // nothing in the way
    await click();
    expect(screen.getByText("Saving...")).toBeInTheDocument();
    expect(leave()).toBe(false);
    await click();
    expect(calls).toHaveLength(1);
    await act(async () => finish());
    expect(screen.queryByText("Saving...")).toBeNull();
    expect(screen.getByText("Settings applied with Success")).toBeInTheDocument();
    expect(leave()).toBe(true);
  });
});

test("slides that were not changed are not sent", async () => {
  await openPage({ slides: "Old" }, { slides: "Old" });
  await save();
  expect(calls[0].slice(0, 2)).toEqual(["PUT", "/SongBookMap"]);
  expect(slidesCalls()).toEqual([]);
});

test("after a reload shows the saved slides, not the ones from when the list opened", async () => {
  await openPage({ slides: "Old" }, { slides: "Newer" });
  expect(field().value).toBe("Newer");
});

describe("special slides", () => {
  const urls = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  const realError = console.error;
  beforeEach(() => {
    URL.createObjectURL = () => "blob:page";
    URL.revokeObjectURL = () => {};
  });
  afterEach(() => { console.error = realError; });
  afterAll(() => { // only now: the page still uses them when it leaves
    URL.createObjectURL = urls.create;
    URL.revokeObjectURL = urls.revoke;
  });
  const choose = (name) =>
    act(async () => {
      fireEvent.change(screen.getByLabelText("Special slides file"), { target: { files: [new File(["x"], name)] } });
    });
  const pictureCalls = () => calls.filter(([, url]) => url.endsWith("/SlidePictures"));
  const shown = () => screen.queryByRole("list", { name: "Special slides" })?.children.length || 0;
  const saved = { slidePictures: [{ songBookMapFilesId: "f1", fileType: "SlidePicture", document: null }] };
  const press = (name) => act(async () => { fireEvent.click(screen.getByRole("button", { name })); });

  test("a PDF is shown at once and saved with the page, once", async () => {
    await openPage({}, {});
    expect(screen.queryByText(/Not projected/)).toBeNull();
    await choose("song.pdf");
    expect(shown()).toBe(2);
    expect(screen.getByText(/2 new slides.*Apply Settings/)).toBeInTheDocument();
    expect(screen.getByText(/Not projected: the special slides/)).toBeInTheDocument();
    expect(pictureCalls()).toEqual([]);
    await save();
    await save();
    expect(pictureCalls()).toHaveLength(1);
    const [method, url, form] = pictureCalls()[0];
    expect([method, url]).toEqual(["PUT", "/SongBookMap/s1/SlidePictures"]);
    expect(form.getAll("pictures").map((picture) => picture.name)).toEqual(["slide-1", "slide-2"]);
    expect(shown()).toBe(2);
    expect(JSON.parse(calls.find(([, to]) => to === "/log")[2].log).change).toContain("special slides");
  });

  test("the saved ones show, and can be removed or not", async () => {
    await openPage({}, saved);
    expect(document.querySelector("img[src$='/SongBookMapFiles/f1/Content']")).toBeInTheDocument();
    await save();
    expect(pictureCalls()).toEqual([]);
    await press("Remove special slides");
    expect(shown()).toBe(0);
    await press("Undo");
    expect(shown()).toBe(1);
    await press("Remove special slides");
    await save();
    expect(pictureCalls()).toEqual([["DELETE", "/SongBookMap/s1/SlidePictures"]]);
  });

  test("a video is saved with a picture of each slide; one that was not a slide can be joined", async () => {
    await openPage({}, {});
    await choose("song.mp4");
    expect(screen.getByText(/3 new slides, with animations.*Apply Settings/)).toBeInTheDocument();
    await press("Join slide 3 to the one before");
    expect(shown()).toBe(2);
    await save();
    const [, , form] = pictureCalls()[0];
    expect(form.getAll("pictures")).toHaveLength(2);
    expect(form.get("video").name).toBe("slides.mp4");
    expect(form.get("video").size).toBe("times".length);
    expect(screen.getByText("With animations.")).toBeInTheDocument();

    // A PDF in its place takes the video out: only the pictures go.
    await choose("song.pdf");
    expect(screen.queryByRole("button", { name: /Join/ })).toBeNull();
    await save();
    expect(pictureCalls()[1][2].get("video")).toBeNull();
  });

  test("a PowerPoint, or a PDF that cannot be read, says what to do", async () => {
    await openPage({}, saved);
    await choose("song.pptx");
    expect(screen.getByText(/not a PDF.*Save as > PDF.*Create a Video/)).toBeInTheDocument();
    console.error = () => {};
    await choose("broken.pdf");
    expect(screen.getByText(/Could not read this PDF/)).toBeInTheDocument();
    expect(shown()).toBe(1);
  });

  test("a video shows how much of it was sent; an error gives the page back", async () => {
    await openPage({}, {});
    await choose("song.mp4");
    let sent;
    let fail;
    api.put = async (url, body, options) => {
      if (!url.endsWith("/SlidePictures")) return undefined;
      sent = (loaded) => act(async () => options.onUploadProgress({ loaded, total: 200 }));
      return new Promise((_, reject) => { fail = reject; });
    };
    await act(async () => { fireEvent.click(document.querySelector("button[type=submit]")); });
    await sent(50);
    expect(screen.getByText("Sending the video: 25%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Sent" })).toHaveAttribute("aria-valuenow", "25");
    await sent(200);
    expect(screen.getByText(/Almost done/)).toBeInTheDocument();
    await act(async () => fail(new Error("offline")));
    expect(screen.queryByText(/Almost done/)).toBeNull();
    expect(screen.getByText(/Something went wrong/)).toBeInTheDocument();
    expect(screen.getByText(/3 new slides, with animations.*Apply Settings/)).toBeInTheDocument(); // to try again
  });
});
