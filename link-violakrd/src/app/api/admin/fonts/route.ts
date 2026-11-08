import { NextResponse } from "next/server";
import path from "node:path";
import { adminAuthorized, publicUploadUrl, uploadName, writeUpload } from "@/lib/upload";

export const runtime = "nodejs";
const maxSize = 10 * 1024 * 1024;
const formats = new Set(["woff2", "woff", "ttf", "otf", "eot"]);

function validFont(bytes: Buffer, format: string) {
  const signature = bytes.subarray(0, 4).toString("latin1");
  if (format === "woff2") return signature === "wOF2";
  if (format === "woff") return signature === "wOFF";
  if (format === "otf") return signature === "OTTO";
  if (format === "eot") return bytes.length > 8 && bytes.subarray(0, 2).toString("latin1") === "\u0000\u0001";
  return signature === "\u0000\u0001\u0000\u0000" || signature === "true";
}

export async function POST(request: Request) {
  if (!await adminAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ error: "Upload a valid font file." }, { status: 400 }); }

  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a WOFF2, WOFF, TTF, OTF, or EOT font file." }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: "That font file is empty." }, { status: 413 });
  if (file.size > maxSize) return NextResponse.json({ error: "Font files must be 10 MB or smaller." }, { status: 413 });

  const format = path.extname(file.name).slice(1).toLowerCase();
  if (!formats.has(format)) return NextResponse.json({ error: "Supported font files: WOFF2, WOFF, TTF, OTF, and EOT." }, { status: 415 });

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!validFont(bytes, format)) return NextResponse.json({ error: "That file is not a valid font of the selected type." }, { status: 415 });

  const filename = uploadName(format);
  try { await writeUpload("fonts", filename, bytes); }
  catch (error) {
    const message = error instanceof Error && (error as NodeJS.ErrnoException).code === "EACCES"
      ? "The upload directory is not writable. Set UPLOAD_DIR to a writable path."
      : "Could not save the font file. Check the upload directory permissions.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  // EOT is legacy and has no reliable @font-face format() keyword, so it is
  // reported as TTF and simply will not load in modern browsers.
  return NextResponse.json({ src: publicUploadUrl("fonts", filename), format: format === "eot" ? "ttf" : format }, { status: 201 });
}
