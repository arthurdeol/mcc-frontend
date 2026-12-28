/**
 * A computer, whatever the size of its window. Phones and tablets are not,
 * even a large tablet or one with a mouse.
 */
export function isComputer() {
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return false;
  // An iPad says it is a Mac, but no Mac has a touch screen.
  if (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1) return false;
  return !window.matchMedia?.("(pointer: coarse)")?.matches;
}
