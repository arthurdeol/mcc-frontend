import { songsToRemove } from "./songCache";

const MB = 1024 * 1024;
const song = (id, sizeMb, usedAt) => ({ id, size: sizeMb * MB, usedAt });

describe("songsToRemove (device song cache size limit)", () => {
  test("removes nothing while under the limit", () => {
    const saved = [song("a", 30, 1), song("b", 30, 2)];
    expect(songsToRemove(saved, new Set(), 100 * MB)).toEqual([]);
  });

  test("removes the songs used longest ago until it fits", () => {
    const saved = [
      song("newest", 40, 300),
      song("oldest", 40, 100),
      song("middle", 40, 200),
    ];
    // 120 MB > 100 MB: removing the oldest (40 MB) is enough.
    expect(songsToRemove(saved, new Set(), 100 * MB)).toEqual(["oldest"]);
    // 120 MB > 50 MB: oldest and then middle.
    expect(songsToRemove(saved, new Set(), 50 * MB)).toEqual(["oldest", "middle"]);
  });

  test("never removes songs of the service list, even the oldest", () => {
    const saved = [
      song("in-service", 60, 1),
      song("old", 30, 2),
      song("recent", 30, 3),
    ];
    expect(songsToRemove(saved, new Set(["in-service"]), 100 * MB)).toEqual(["old"]);
  });

  test("if only service list songs are left, keeps them all", () => {
    const saved = [song("a", 80, 1), song("b", 80, 2)];
    expect(songsToRemove(saved, new Set(["a", "b"]), 100 * MB)).toEqual([]);
  });
});
