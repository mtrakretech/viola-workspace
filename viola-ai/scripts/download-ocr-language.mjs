import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { createGzip } from 'node:zlib';

const directory = path.join(process.cwd(), 'ocr-data');
const target = path.join(directory, 'eng.traineddata.gz');
const source = 'https://github.com/tesseract-ocr/tessdata_fast/raw/main/eng.traineddata';

await mkdir(directory, { recursive: true });
const response = await fetch(source);
if (!response.ok || !response.body) throw new Error(`OCR language download failed: ${response.status}`);
await pipeline(Readable.fromWeb(response.body), createGzip(), createWriteStream(target));
console.log(`Saved local OCR language data to ${target}`);
