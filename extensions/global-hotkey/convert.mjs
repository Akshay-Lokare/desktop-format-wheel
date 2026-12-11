import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));

export const IMAGE_EXTS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
  "heic",
  "heif",
  "bmp",
  "tif",
  "tiff",
  "gif",
]);

export function categoryOf(filePath) {
  const ext = extname(filePath).slice(1).toLowerCase();
  if (IMAGE_EXTS.has(ext)) return "image";
  if (ext === "pdf") return "pdf";
  if (ext === "txt" || ext === "md" || ext === "log" || ext === "csv") return "text";
  return null;
}

/** Never overwrite: "name.jpg" -> "name (1).jpg" -> "name (2).jpg" ... */
function uniqueOutputPath(dir, stem, ext) {
  let candidate = join(dir, `${stem}.${ext}`);
  let n = 1;
  while (existsSync(candidate)) {
    candidate = join(dir, `${stem} (${n}).${ext}`);
    n += 1;
  }
  return candidate;
}

/* ---------------------------------------------------------------- images */

function bmpEncode(rgba, width, height) {
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixelBytes = rowSize * height;
  const out = Buffer.alloc(54 + pixelBytes);
  out.write("BM", 0);
  out.writeUInt32LE(out.length, 2);
  out.writeUInt32LE(54, 10);
  out.writeUInt32LE(40, 14);
  out.writeInt32LE(width, 18);
  out.writeInt32LE(height, 22);
  out.writeUInt16LE(1, 26);
  out.writeUInt16LE(24, 28);
  out.writeUInt32LE(pixelBytes, 34);
  out.writeInt32LE(2835, 38);
  out.writeInt32LE(2835, 42);
  for (let y = 0; y < height; y += 1) {
    const srcRow = (height - 1 - y) * width * 4;
    let dst = 54 + y * rowSize;
    for (let x = 0; x < width; x += 1) {
      const s = srcRow + x * 4;
      out[dst++] = rgba[s + 2];
      out[dst++] = rgba[s + 1];
      out[dst++] = rgba[s];
    }
  }
  return out;
}

async function loadSharp(filePath) {
  const sharp = (await import("sharp")).default;
  const ext = extname(filePath).slice(1).toLowerCase();

  if (ext === "heic" || ext === "heif") {
    const decode = (await import("heic-decode")).default;
    const { width, height, data } = await decode({
      buffer: await readFile(filePath),
    });
    return sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), {
      raw: { width, height, channels: 4 },
    });
  }

  if (ext === "bmp") {
    const bmp = require("bmp-js");
    const decoded = bmp.decode(await readFile(filePath));
    const { width, height, data } = decoded; // ABGR
    const rgba = Buffer.alloc(width * height * 4);
    for (let i = 0; i < width * height; i += 1) {
      const s = i * 4;
      rgba[s] = data[s + 3];
      rgba[s + 1] = data[s + 2];
      rgba[s + 2] = data[s + 1];
      rgba[s + 3] = data[s] === 0 ? 255 : data[s];
    }
    return sharp(rgba, { raw: { width, height, channels: 4 } });
  }

  return sharp(filePath, { failOn: "none" }).rotate();
}

async function encodeImage(pipeline, target) {
  switch (target) {
    case "jpg":
      return pipeline
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 92 })
        .toBuffer();
    case "png":
      return pipeline.png().toBuffer();
    case "webp":
      return pipeline.webp({ quality: 90 }).toBuffer();
    case "avif":
      return pipeline.avif({ quality: 60 }).toBuffer();
    case "tiff":
      return pipeline.tiff({ compression: "lzw" }).toBuffer();
    case "bmp": {
      const { data, info } = await pipeline
        .flatten({ background: "#ffffff" })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      return bmpEncode(data, info.width, info.height);
    }
    case "heic":
      throw new Error(
        "HEIC export needs a HEVC encoder, which isn't bundled yet.",
      );
    default:
      throw new Error(`Unsupported image target: ${target}`);
  }
}

async function imageToPdf(filePath) {
  const { PDFDocument } = await import("pdf-lib");
  const png = await (await loadSharp(filePath)).png().toBuffer();
  const doc = await PDFDocument.create();
  const image = await doc.embedPng(png);
  const page = doc.addPage([image.width, image.height]);
  page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  return Buffer.from(await doc.save());
}

async function imageToDocx(filePath) {
  const docx = await import("docx");
  const png = await (await loadSharp(filePath)).png().toBuffer();
  const sharp = (await import("sharp")).default;
  const meta = await sharp(png).metadata();
  const maxW = 600;
  const scale = Math.min(1, maxW / (meta.width || maxW));
  const doc = new docx.Document({
    sections: [
      {
        children: [
          new docx.Paragraph({
            children: [
              new docx.ImageRun({
                type: "png",
                data: png,
                transformation: {
                  width: Math.round((meta.width || maxW) * scale),
                  height: Math.round((meta.height || maxW) * scale),
                },
              }),
            ],
          }),
        ],
      },
    ],
  });
  return docx.Packer.toBuffer(doc);
}

/* ------------------------------------------------------------------- pdf */

async function openPdf(filePath) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const data = new Uint8Array(await readFile(filePath));
  const fontDir = join(
    dirname(require.resolve("pdfjs-dist/package.json")),
    "standard_fonts",
  );
  const doc = await pdfjs.getDocument({
    data,
    useSystemFonts: true,
    standardFontDataUrl: pathToFileURL(fontDir).href + "/",
    verbosity: 0,
  }).promise;
  return doc;
}

async function renderPdfPages(filePath, format) {
  const { createCanvas } = await import("@napi-rs/canvas");
  const doc = await openPdf(filePath);
  const out = [];
  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 2.5 });
    const canvas = createCanvas(
      Math.ceil(viewport.width),
      Math.ceil(viewport.height),
    );
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    out.push(
      format === "jpg"
        ? canvas.toBuffer("image/jpeg", 92)
        : canvas.toBuffer("image/png"),
    );
  }
  return out;
}

async function pdfText(filePath) {
  const doc = await openPdf(filePath);
  const pages = [];
  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let text = "";
    let lastY = null;
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = item.transform?.[5];
      if (lastY !== null && y !== undefined && Math.abs(y - lastY) > 2 && !text.endsWith("\n")) {
        text += "\n";
      }
      text += item.str;
      if (item.hasEOL) text += "\n";
      if (y !== undefined) lastY = y;
    }
    pages.push(text.trim());
  }
  return pages;
}

async function textToDocx(paragraphs) {
  const docx = await import("docx");
  const doc = new docx.Document({
    sections: [
      {
        children: paragraphs.map(
          (line) =>
            new docx.Paragraph({ children: [new docx.TextRun(line)] }),
        ),
      },
    ],
  });
  return docx.Packer.toBuffer(doc);
}

async function textToPdf(text) {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = 11;
  const lineHeight = 15;
  const margin = 54;
  const pageW = 595;
  const pageH = 842;
  const maxW = pageW - margin * 2;

  const safe = (s) => s.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "?");
  const lines = [];
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    const words = safe(raw).split(" ");
    let line = "";
    for (const w of words) {
      const trial = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(trial, size) > maxW && line) {
        lines.push(line);
        line = w;
      } else {
        line = trial;
      }
    }
    lines.push(line);
  }

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;
  for (const line of lines) {
    if (y < margin) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - margin;
    }
    page.drawText(line, { x: margin, y, size, font });
    y -= lineHeight;
  }
  return Buffer.from(await doc.save());
}

/* ----------------------------------------------------------- entry point */

/**
 * Convert one file to `target` (lowercase ext, e.g. "jpg").
 * Output goes next to the source; originals are never touched.
 * @returns {Promise<string[]>} created file paths
 */
export async function convertFile(filePath, target) {
  const category = categoryOf(filePath);
  if (!category) throw new Error(`Unsupported file type: ${basename(filePath)}`);

  const dir = dirname(filePath);
  const stem = basename(filePath, extname(filePath));
  const created = [];

  const save = async (ext, buffer, suffix = "") => {
    const out = uniqueOutputPath(dir, `${stem}${suffix}`, ext);
    await writeFile(out, buffer);
    created.push(out);
  };

  if (category === "image") {
    if (target === "pdf") {
      await save("pdf", await imageToPdf(filePath));
    } else if (target === "docx") {
      await save("docx", await imageToDocx(filePath));
    } else {
      const buffer = await encodeImage(await loadSharp(filePath), target);
      await save(target === "jpeg" ? "jpg" : target, buffer);
    }
    return created;
  }

  if (category === "pdf") {
    if (target === "jpg" || target === "png") {
      const pages = await renderPdfPages(filePath, target);
      for (let i = 0; i < pages.length; i += 1) {
        await save(target, pages[i], pages.length > 1 ? ` ${i + 1}` : "");
      }
    } else if (target === "txt") {
      const pages = await pdfText(filePath);
      await save("txt", Buffer.from(pages.join("\n\n"), "utf8"));
    } else if (target === "docx") {
      const pages = await pdfText(filePath);
      const lines = pages.join("\n\n").split("\n");
      await save("docx", await textToDocx(lines));
    } else {
      throw new Error(`Can't convert PDF to ${target.toUpperCase()}`);
    }
    return created;
  }

  // plain text
  const text = await readFile(filePath, "utf8");
  if (target === "docx") {
    await save("docx", await textToDocx(text.replace(/\r\n/g, "\n").split("\n")));
  } else if (target === "pdf") {
    await save("pdf", await textToPdf(text));
  } else {
    throw new Error(`Can't convert text to ${target.toUpperCase()}`);
  }
  return created;
}

export { here as extensionDir };
