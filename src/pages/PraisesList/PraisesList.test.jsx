import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PraisesList from ".";
import { installFakeFetch, callsTo } from "../../testUtils/fakeApi";

const LIST = /^\/SongBookMap\/Summary$/;
const FULL_LIST = /^\/SongBookMap$/;

function renderList() {
  return render(
    <MemoryRouter>
      <PraisesList />
    </MemoryRouter>
  );
}

function heartsOf(container) {
  // The heart icons are the only svgs inside the heart buttons of each card.
  return container.querySelectorAll(".buttons-container svg");
}

describe("PraisesList data loading", () => {
  test("shows the songs from the API", async () => {
    installFakeFetch();
    renderList();

    expect(await screen.findByText(/Amazing Grace/)).toBeInTheDocument();
    expect(screen.getByText(/How Great Thou Art/)).toBeInTheDocument();
  });

  test("loads the song list only once on open", async () => {
    const fetchMock = installFakeFetch();
    renderList();
    await screen.findByText(/Amazing Grace/);

    await waitFor(() => expect(callsTo(fetchMock, LIST)).toBe(1));
  });

  test("uses the summary list, not the full list with every lyrics and chords text", async () => {
    const fetchMock = installFakeFetch();
    renderList();
    await screen.findByText(/Amazing Grace/);

    expect(callsTo(fetchMock, LIST)).toBe(1);
    expect(callsTo(fetchMock, FULL_LIST)).toBe(0);
  });

  test("adding and removing a song from the service list does not download the list again", async () => {
    const fetchMock = installFakeFetch();
    const { container } = renderList();
    await screen.findByText(/Amazing Grace/);
    expect(callsTo(fetchMock, LIST)).toBe(1);

    // ❤️ add
    heartsOf(container)[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem("servicePraisesList"))).toHaveLength(1)
    );
    // ❤️ remove
    heartsOf(container)[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem("servicePraisesList"))).toHaveLength(0)
    );

    expect(callsTo(fetchMock, LIST)).toBe(1);
  });
});
