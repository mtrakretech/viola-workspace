// Preserve all non-name tables byte-for-byte; reject containers we cannot safely rebuild.
export function renameFont(input: ArrayBuffer, names: Record<number, string>): ArrayBuffer {
  const source = new Uint8Array(input), view = new DataView(input);
  if (source.length < 12 || ![0x00010000, 0x4f54544f, 0x74727565].includes(view.getUint32(0))) throw new Error('Unsupported font container. Original remains unchanged.');
  const count = view.getUint16(4);
  if (!count || count > 200 || 12 + count * 16 > source.length) throw new Error('Invalid font directory.');
  const tables: { tag: string; bytes: Uint8Array }[] = [];
  for (let i = 0; i < count; i++) {
    const p = 12 + i * 16, offset = view.getUint32(p + 8), length = view.getUint32(p + 12);
    if (offset > source.length || length > source.length - offset) throw new Error('Invalid font table bounds.');
    tables.push({ tag: String.fromCharCode(...source.slice(p, p + 4)), bytes: source.slice(offset, offset + length) });
  }
  const table = tables.find(t => t.tag === 'name');
  const signature = tables.find(t => t.tag === 'DSIG');
  if (signature && (signature.bytes.length !== 8 || new DataView(signature.bytes.buffer).getUint16(4) !== 0)) throw new Error('Digitally signed fonts cannot be edited without invalidating their signature.');
  if (!table || table.bytes.length < 6) throw new Error('Missing name table.');
  const n = new DataView(table.bytes.buffer), format = n.getUint16(0), records = n.getUint16(2), storage = n.getUint16(4);
  if (format !== 0 || 6 + records * 12 > table.bytes.length || storage > table.bytes.length) throw new Error('Unsupported name table format.');
  const parts: Uint8Array[] = [], header = table.bytes.slice(0, 6 + records * 12), h = new DataView(header.buffer);
  h.setUint16(4, header.length); let size = 0;
  for (let i = 0; i < records; i++) {
    const p = 6 + i * 12, platform = n.getUint16(p), id = n.getUint16(p + 6), len = n.getUint16(p + 8), off = n.getUint16(p + 10);
    if (storage + off + len > table.bytes.length) throw new Error('Invalid name record.');
    let data = table.bytes.slice(storage + off, storage + off + len);
    if (names[id] !== undefined) {
      if (platform === 0 || platform === 3) { const text = names[id]; data = new Uint8Array(text.length * 2); const d = new DataView(data.buffer); for (let j = 0; j < text.length; j++) d.setUint16(j * 2, text.charCodeAt(j)); }
      else if (platform === 1 && /^[\x20-\x7e]*$/.test(names[id])) data = new TextEncoder().encode(names[id]);
      else throw new Error('Cannot safely encode this localized name record.');
    }
    if (data.length > 65535 || size + data.length > 65535) throw new Error('Name table is too large.');
    h.setUint16(p + 8, data.length); h.setUint16(p + 10, size); parts.push(data); size += data.length;
  }
  for (const id of Object.keys(names).map(Number)) {
    let found = false;
    for (let i = 0; i < records; i++) if (n.getUint16(6 + i * 12 + 6) === id) found = true;
    if (!found) throw new Error(`Name ID ${id} is missing; this font was not changed.`);
  }
  table.bytes = new Uint8Array(header.length + size); table.bytes.set(header); let cursor = header.length;
  for (const part of parts) { table.bytes.set(part, cursor); cursor += part.length; }
  const head = tables.find(t => t.tag === 'head'); if (!head || head.bytes.length < 12) throw new Error('Missing head table.');
  new DataView(head.bytes.buffer).setUint32(8, 0);
  const length = 12 + count * 16 + tables.reduce((sum, t) => sum + ((t.bytes.length + 3) & ~3), 0);
  const output = new Uint8Array(length), out = new DataView(output.buffer); output.set(source.slice(0, 12));
  const checksum = (bytes: Uint8Array) => { let sum = 0; for (let i = 0; i < bytes.length; i += 4) sum = (sum + (((bytes[i] || 0) * 0x1000000 + ((bytes[i + 1] || 0) << 16) + ((bytes[i + 2] || 0) << 8) + (bytes[i + 3] || 0)) >>> 0)) >>> 0; return sum; };
  let offset = 12 + count * 16, headOffset = 0;
  tables.forEach((t, i) => { const p = 12 + i * 16; for (let j = 0; j < 4; j++) output[p + j] = t.tag.charCodeAt(j); out.setUint32(p + 4, checksum(t.bytes)); out.setUint32(p + 8, offset); out.setUint32(p + 12, t.bytes.length); output.set(t.bytes, offset); if (t.tag === 'head') headOffset = offset; offset += (t.bytes.length + 3) & ~3; });
  out.setUint32(headOffset + 8, (0xb1b0afba - checksum(output)) >>> 0);
  return output.buffer;
}
