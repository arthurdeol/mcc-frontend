const toBlob = (canvas, type) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, 0.9));

/** What is drawn on a canvas, as the picture (Blob) of a slide. */
export async function pictureOfCanvas(canvas) {
  const picture = await toBlob(canvas, "image/webp");
  // Safari cannot make WebP and answers with a PNG, several times larger.
  return picture?.type === "image/webp" ? picture : toBlob(canvas, "image/jpeg");
}
