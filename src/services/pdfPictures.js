// Turns a PDF (a PowerPoint saved as PDF) into pictures, one per page, for the special slides
// of a song. Done in the admin, once: what is projected is only pictures, which any browser
// shows at once, with or without internet.
//
// The PDF library is large and only the admin needs it: import this file with import(), and
// see service-worker.js, which leaves it out of what every device keeps.

import { pdfjs } from "react-pdf";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

const WIDTH = 1920;
const HEIGHT = 1080;

const toBlob = (canvas, type) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, 0.9));

async function pictureOf(page) {
  const { width, height } = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(WIDTH / width, HEIGHT / height) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
  const picture = await toBlob(canvas, "image/webp");
  // Safari cannot make WebP and answers with a PNG, several times larger.
  return picture?.type === "image/webp" ? picture : toBlob(canvas, "image/jpeg");
}

/** The pages as pictures (Blob), in order. onProgress(done, total). Throws if it is not a PDF. */
export async function picturesOfPdf(file, onProgress = () => {}) {
  const loading = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await loading.promise;
    const pictures = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      onProgress(number - 1, pdf.numPages);
      const picture = await pictureOf(await pdf.getPage(number));
      if (!picture) throw new Error("empty page");
      pictures.push(picture);
    }
    return pictures;
  } finally {
    loading.destroy();
  }
}
