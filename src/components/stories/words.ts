/** How the words on a story look and where they stand. Saved as 20 characters in the story's "background" field. */
export type Words = { font: number; fill: number; align: number; color: string; x: number; y: number; size: number; turn: number; back: number };
export const FONTS: { name: string; style: React.CSSProperties }[] = [
  { name: 'Classic', style: { '--st-font': '"Viola Eng","Viola Krd",sans-serif', fontWeight: 600 } as React.CSSProperties },
  { name: 'Strong', style: { '--st-font': '"Viola Eng","Viola Krd",sans-serif', fontWeight: 900 } as React.CSSProperties },
  { name: 'Modern', style: { '--st-font': '"Viola Eng","Viola Krd",sans-serif', fontWeight: 300 } as React.CSSProperties },
  { name: 'Typewriter', style: { '--st-font': '"Courier New",Courier,"Viola Krd",monospace', fontWeight: 700 } as React.CSSProperties },
  { name: 'Elegant', style: { '--st-font': 'Georgia,"Times New Roman","Viola Krd",serif', fontWeight: 400, fontStyle: 'italic' } as React.CSSProperties },
  { name: 'Neon', style: { '--st-font': '"Viola Eng","Viola Krd",sans-serif', fontWeight: 500 } as React.CSSProperties },
];
export const INKS = ['#ffffff', '#000000', '#3897f0', '#70c050', '#fdcb5c', '#fd8d32', '#ed4956', '#d10869', '#a307ba', '#ffc6d0', '#8a5a3c', '#7d7d7d'];
export const BACKS = ['#7c3aed,#db2777', '#0ea5e9,#4f46e5', '#059669,#0f766e', '#ea580c,#e11d48', '#ca8a04,#9a3412', '#334155,#0f172a', '#be185d,#4c1d95', '#111827,#111827'];
export const ALIGN = ['center', 'left', 'right'] as const;
export const START: Words = { font: 0, fill: 0, align: 0, color: '#ffffff', x: 50, y: 50, size: 28, turn: 0, back: 0 };

const pad = (value: number, length: number) => String(Math.round(value)).padStart(length, '0');
export const limit = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const packWords = (w: Words) => `T${w.font}${w.fill}${w.align}${w.color.slice(1)}${pad(limit(w.x, 0, 99), 2)}${pad(limit(w.y, 0, 99), 2)}${pad(limit(w.size, 10, 99), 2)}${pad(((Math.round(w.turn) % 360) + 360) % 360, 3)}${w.back}`;
export function readWords(value?: string | null): Words | null {
  const m = /^T(\d)(\d)(\d)([0-9a-f]{6})(\d\d)(\d\d)(\d\d)(\d{3})(\d)$/i.exec(value ?? '');
  return m && { font: Math.min(+m[1], FONTS.length - 1), fill: +m[2], align: Math.min(+m[3], 2), color: '#' + m[4], x: +m[5], y: +m[6], size: +m[7], turn: +m[8], back: Math.min(+m[9], BACKS.length - 1) };
}

const bright = (hex: string) => { const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)); return r * .299 + g * .587 + b * .114 > 150; };
/** The fill is drawn as a spread shadow: it hugs every line and never moves the text while typing. */
export function inkStyle(w: Words): React.CSSProperties {
  const back = w.fill === 1 ? w.color : w.fill === 2 ? '#000000a6' : 'transparent';
  return { color: w.fill === 1 ? (bright(w.color) ? '#000' : '#fff') : w.color, background: back, boxShadow: w.fill === 1 ? [.2, .19, .18, .1].map(size => `0 0 0 ${size}em ${back}`).join() : `0 0 0 .2em ${back}`,
    textShadow: w.font === 5 ? `0 0 .15em #fff, 0 0 .45em ${w.color}, 0 0 .9em ${w.color}` : w.fill ? 'none' : '0 .03em .12em #0006' };
}
export const letterStyle = (w: Words): React.CSSProperties => ({ ...FONTS[w.font].style, fontSize: `${w.size / 4}cqw`, textAlign: ALIGN[w.align] });
