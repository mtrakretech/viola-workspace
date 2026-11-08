import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { uploadRoot } from "@/lib/upload";

/**
 * Uploads must be served by this route, not by `public/`.
 *
 * Next.js copies the `public` directory into the build output at build time, so
 * a file written during a *later* request is simply not there in production —
 * it 404s even though it exists on disk. Verified against `next start`: files
 * uploaded before `next build` resolve, files uploaded after it do not.
 *
 * Streaming from disk instead means uploads work no matter when they were made
 * or where UPLOAD_DIR points.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const contentTypes: Record<string, string> = {
  svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
  jfif: "image/jpeg", webp: "image/webp", gif: "image/gif", avif: "image/avif",
  apng: "image/apng", ico: "image/x-icon", bmp: "image/bmp",
  woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf", eot: "application/vnd.ms-fontobject",
};

const buckets = new Set(["media", "fonts"]);

export async function GET(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const segments = (await params).path ?? [];

  // Exactly <bucket>/<filename>, with no traversal possible.
  if (segments.length !== 2) return notFound();
  const [bucket, filename] = segments;
  if (!buckets.has(bucket)) return notFound();
  if (!/^[A-Za-z0-9._-]+$/.test(filename) || filename === "." || filename === "..") return notFound();

  const extension = filename.split(".").pop()?.toLowerCase() ?? "";
  const type = contentTypes[extension];
  if (!type) return notFound();

  const filePath = path.join(uploadRoot(), bucket, filename);
  // Belt and braces: confirm the resolved path is still inside the upload root.
  if (!path.resolve(filePath).startsWith(path.resolve(uploadRoot()) + path.sep)) return notFound();

  let size: number;
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return notFound();
    size = info.size;
  } catch {
    return notFound();
  }

  const stream = Readable.toWeb(createReadStream(filePath)) as ReadableStream;
  return new Response(stream, {
    headers: {
      "Content-Type": type,
      "Content-Length": String(size),
      // Filenames are random UUIDs, so the bytes at a URL never change.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      ETag: `"${filename}-${size}"`,
    },
  });
}

function notFound() {
  return new Response("Not found", { status: 404 });
}
