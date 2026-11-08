import { DOMParser, XMLSerializer, type Element as SvgElement } from "@xmldom/xmldom";
import { NextResponse } from "next/server";
import path from "node:path";
import { adminAuthorized, publicUploadUrl, uploadName, writeUpload } from "@/lib/upload";

export const runtime = "nodejs";
const maxSize = 10 * 1024 * 1024;
const svgNamespace = "http://www.w3.org/2000/svg";
const imageExtensions = new Set(["svg", "png", "jpg", "jpeg", "jfif", "webp", "gif", "avif", "ico", "bmp", "apng"]);

const allowedTags = new Set(["svg", "g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse", "defs", "linearGradient", "radialGradient", "stop", "clipPath", "mask", "title", "desc", "text", "tspan", "use", "symbol", "marker", "pattern", "image", "style"]);
const allowedAttributes = new Set(["xmlns", "xmlns:xlink", "viewBox", "width", "height", "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-opacity", "d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "x2", "y1", "y2", "fx", "fy", "points", "transform", "gradientUnits", "gradientTransform", "spreadMethod", "offset", "stop-color", "stop-opacity", "id", "opacity", "clip-path", "clipPathUnits", "mask", "maskUnits", "maskContentUnits", "preserveAspectRatio", "href", "xlink:href", "class", "style", "font-family", "font-size", "font-weight", "text-anchor", "letter-spacing", "dominant-baseline", "viewBox"]);

function sanitizeSvg(source: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error("SVG document types and entities are not allowed.");
  const parseErrors: string[] = [];
  const document = new DOMParser({ onError: (level, message) => { if (level !== "warning") parseErrors.push(message); } }).parseFromString(source, "image/svg+xml");
  const root = document.documentElement;
  if (parseErrors.length || !root || !root.localName || root.localName.toLowerCase() !== "svg") throw new Error("This SVG file is invalid.");

  const clean = (element: SvgElement) => {
    for (const child of Array.from(element.childNodes)) {
      if (child.nodeType === child.ELEMENT_NODE) {
        const nested = child as SvgElement;
        if (!nested.localName || !allowedTags.has(nested.localName)) element.removeChild(child);
        else clean(nested);
      } else if (child.nodeType !== child.TEXT_NODE && child.nodeType !== child.CDATA_SECTION_NODE) element.removeChild(child);
    }
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name;
      const lowerName = name.toLowerCase();
      const value = attribute.value.trim();
      const safeReference = /^url\(\s*#[a-zA-Z0-9_.:-]+\s*\)$/i.test(value) || /^#[a-zA-Z0-9_.:-]+$/.test(value);
      if (!allowedAttributes.has(name) || lowerName.startsWith("on") || (/url\s*\(/i.test(value) && !safeReference) || (lowerName === "href" || lowerName === "xlink:href") && !value.startsWith("#")) element.removeAttribute(name);
    }
  };

  clean(root);
  root.setAttribute("xmlns", svgNamespace);
  return new XMLSerializer().serializeToString(document);
}

/**
 * The extension alone is not trusted: a renamed .exe would still be written
 * into a directory that is served as static content. Each format is confirmed
 * against its magic bytes before it is persisted.
 */
function hasValidSignature(bytes: Buffer, extension: string) {
  if (extension === "svg") return /^\s*(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(bytes.toString("utf8", 0, Math.min(bytes.length, 4096)).replace(/^\uFEFF/, ""));
  if (extension === "png" || extension === "apng") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (extension === "jpg" || extension === "jpeg" || extension === "jfif") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (extension === "gif") return ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString("ascii"));
  if (extension === "webp") return bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  if (extension === "avif") return bytes.subarray(4, 8).toString("ascii") === "ftyp" && /^(avif|avis)$/.test(bytes.subarray(8, 12).toString("ascii"));
  if (extension === "ico") return bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0;
  if (extension === "bmp") return bytes.subarray(0, 2).toString("ascii") === "BM";
  return false;
}

export async function POST(request: Request) {
  if (!await adminAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ error: "Upload a valid image or SVG file." }, { status: 400 }); }

  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image or SVG file." }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: "That file is empty." }, { status: 413 });
  if (file.size > maxSize) return NextResponse.json({ error: "Images must be 10 MB or smaller." }, { status: 413 });

  const extension = path.extname(file.name).slice(1).toLowerCase();
  if (!imageExtensions.has(extension)) {
    return NextResponse.json({ error: "Supported files: SVG, PNG, JPG, JFIF, WEBP, GIF, AVIF, APNG, ICO, and BMP." }, { status: 415 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!hasValidSignature(bytes, extension)) {
    return NextResponse.json({ error: "That file's contents do not match its extension." }, { status: 415 });
  }

  let out = bytes;
  if (extension === "svg") {
    let sanitized: string;
    try { sanitized = sanitizeSvg(bytes.toString("utf8")); }
    catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "This SVG file is invalid." }, { status: 415 }); }
    out = Buffer.from(sanitized, "utf8");
  }

  const filename = uploadName(extension);
  try { await writeUpload("media", filename, out); }
  catch (error) {
    const message = error instanceof Error && (error as NodeJS.ErrnoException).code === "EACCES"
      ? "The upload directory is not writable. Set UPLOAD_DIR to a writable path."
      : "Could not save the file. Check the upload directory permissions.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  return NextResponse.json({ src: publicUploadUrl("media", filename), format: extension, size: out.length }, { status: 201 });
}
