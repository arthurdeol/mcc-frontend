import { listDateLabel } from "./listDate";

// Written to pass in any time zone: what SendList sends (toJSON) and the API gives back.
const asTheApiGives = (date) => date.toJSON().slice(0, 19);

test("shows the day chosen by the person, at any hour", () => {
  for (const hour of [0, 9, 12, 19, 20, 23]) {
    const chosen = new Date(2026, 11, 19, hour, 30);
    expect(listDateLabel(asTheApiGives(chosen))).toBe("2026/12/19");
  }
});

test("a date that already says its zone", () => {
  expect(listDateLabel(new Date(2026, 0, 5, 23, 0).toJSON())).toBe("2026/01/05");
});

test("no date, or an unreadable one", () => {
  expect(listDateLabel(undefined)).toBe("");
  expect(listDateLabel("nope")).toBe("");
});
