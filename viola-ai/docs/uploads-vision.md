# Uploads and Vision

## Storage

Uploads are private. They are stored outside `public/` in `private-uploads/`, served only through an authenticated `/api/uploads/:id` route, and ignored by Git.

Default per-file limit: **40 MB**. A super admin can set `1-100 MB` in **Admin > Settings**. The stored `UPLOAD_SETTINGS` value is checked by the server for every upload.

Allowed formats: JPEG, PNG, WebP, GIF, PDF, and UTF-8 text files (including common code, CSV and JSON extensions). Other binary formats such as DOCX, XLSX, ZIP and video are not supported.

## Local, Free Processing

- `sharp` validates image content, dimensions, and pixel limits.
- `tesseract.js` runs local OCR for uploaded images.
- `pdfjs-dist` extracts selectable PDF text locally, capped at 50 pages and 100,000 characters.

Images and PDFs are processed locally for text. The chat also sends original image bytes to the configured AI provider for vision; PDFs and text files send their extracted text.

Run `npm run setup:ocr` once before deployment. This downloads the Apache-2.0 `eng.traineddata` asset from the official Tesseract `tessdata_fast` repository, compresses it into `ocr-data/eng.traineddata.gz`, and prevents runtime OCR language downloads. `ocr-data/` is intentionally deployable; include it in the Hostinger archive or set `OCR_LANG_PATH` to a persistent server directory.

The application declares Node `>=20.16 <23`. Hostinger Node 20.19.4 is supported by the pinned local OCR/PDF stack.

## Local OCR For Every Model

The server sends original image bytes as an image input to the configured provider, along with any extracted text. PDFs and UTF-8 files send a bounded text transcription. Model support for image inputs varies. OCR runs asynchronously, so extracted text may not be ready immediately after upload.

OCR is best for printed text. The first five scanned-PDF pages without selectable text are rasterized locally with `@napi-rs/canvas` then OCRed. Handwriting, charts, detailed visual layout, and PDFs beyond that cap may be incomplete.

## Safety Limits

- Five attachments per message.
- Image parser pixel ceiling: 40 million pixels.
- PDF page ceiling: 50 pages.
- Image formats are checked against their declared type and decoded before storage; PDFs are parsed before storage. Stored bytes are checked against the original with SHA-256 immediately after writing. This does not guarantee against later storage failures.
- Originals never enter Markdown memory automatically.
