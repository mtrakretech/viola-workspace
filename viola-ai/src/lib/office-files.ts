import mammoth from "mammoth";
import writeXlsx from "write-excel-file/node";
import readXlsx from "read-excel-file/node";
import { unzipSync } from "fflate";
import { Document, Packer, Paragraph } from "docx";

export async function renderOffice(name: string, content: string): Promise<Buffer> {
  if (name.endsWith(".docx")) return Packer.toBuffer(new Document({ sections: [{ children: content.split("\n").map(text => new Paragraph(text)) }] }));
  const data = JSON.parse(content);
  if (!data || !Array.isArray(data.rows) || data.rows.length > 2000 || data.rows.some((row: unknown) => !Array.isArray(row) || row.length > 50 || row.some((cell: unknown) => !["string", "number", "boolean"].includes(typeof cell) && cell !== null))) throw new Error("Spreadsheet requires JSON rows with up to 2000 rows and 50 columns.");
  return writeXlsx(data.rows.map((row: unknown[]) => row.map(value => ({ value, type: typeof value === "number" ? Number : typeof value === "boolean" ? Boolean : String })))).toBuffer();
}

export async function readOffice(buffer: Buffer, name: string): Promise<string> {
  if (buffer.length > 10 * 1024 * 1024) throw new Error("Office uploads are limited to 10 MB.");
  let expanded = 0;
  let entries = 0;
  const files = unzipSync(buffer, { filter(entry) {
    expanded += entry.originalSize;
    if (++entries > 1000 || expanded > 30 * 1024 * 1024 || /vbaProject|\.bin$|\.\.\//i.test(entry.name)) throw new Error("Office archive exceeds safety limits or contains embedded content.");
    return false;
  } });
  void files;
  if (!entries) throw new Error("Invalid Office archive.");
  const text = name.endsWith(".docx") ? (await mammoth.extractRawText({ buffer })).value : (await readXlsx(buffer)).slice(0, 20).map(sheet => sheet.sheet + "\n" + sheet.data.slice(0, 2000).map(row => row.slice(0, 50).join("\t")).join("\n")).join("\n");
  if (text.length > 100000) throw new Error("Document contains too much text. Upload a smaller document.");
  return text;
}
