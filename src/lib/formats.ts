import type { FileCategory, WheelSlice } from "../types/wheel";

const IMAGE_EXTS = new Set([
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
const TEXT_EXTS = new Set(["txt", "md", "log", "csv"]);

export function extOf(path: string): string {
  const m = /\.([^./\\]+)$/.exec(path);
  return m ? m[1].toLowerCase() : "";
}

export function baseName(path: string): string {
  const parts = path.replace(/\\/g, "/").split("/");
  return parts[parts.length - 1] || path;
}

export function categoryOf(path: string): FileCategory | null {
  const ext = extOf(path);
  if (IMAGE_EXTS.has(ext)) return "image";
  if (ext === "pdf") return "pdf";
  if (TEXT_EXTS.has(ext)) return "text";
  return null;
}

const slice = (label: string): WheelSlice => ({
  id: `to-${label.toLowerCase()}`,
  label,
  target: label.toLowerCase(),
});

/** Same order as the reference video: slice 0 sits at 12 o'clock, clockwise. */
const IMAGE_TARGETS = [
  "JPG",
  "PNG",
  "WEBP",
  "HEIC",
  "TIFF",
  "AVIF",
  "BMP",
  "PDF",
  "DOCX",
];

function canonicalImageExt(ext: string): string {
  if (ext === "jpeg") return "jpg";
  if (ext === "tif") return "tiff";
  if (ext === "heif") return "heic";
  return ext;
}

/** Wheel petals for a file: its own format is left out. */
export function slicesFor(path: string): WheelSlice[] {
  const category = categoryOf(path);
  if (category === "pdf") {
    return ["DOCX", "JPG", "PNG", "TXT"].map(slice);
  }
  if (category === "text") {
    return ["DOCX", "PDF"].map(slice);
  }
  if (category === "image") {
    const own = canonicalImageExt(extOf(path));
    const list = IMAGE_TARGETS.filter((t) => t.toLowerCase() !== own);
    return list.slice(0, 8).map(slice);
  }
  return [];
}

export function hubLabelFor(path: string): string {
  const ext = canonicalImageExt(extOf(path));
  return ext ? ext.toUpperCase() : "FILE";
}
