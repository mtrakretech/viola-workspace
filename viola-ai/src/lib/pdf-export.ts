import PDFDocument from 'pdfkit';
import path from 'node:path';

export async function renderPdf(content: string, title: string): Promise<Buffer> {
  const document = new PDFDocument({ size: 'A4', margin: 48, info: { Title: title, Creator: 'Viola AI' } });
  const chunks: Buffer[] = [];
  const result = new Promise<Buffer>((resolve, reject) => {
    document.on('data', chunk => chunks.push(chunk));
    document.on('end', () => resolve(Buffer.concat(chunks)));
    document.on('error', reject);
  });
  document.font(path.join(process.cwd(), 'public/fonts/ViolaEng-Regular.ttf')).fontSize(11);
  document.text(content, { lineGap: 5 });
  document.end();
  return result;
}
