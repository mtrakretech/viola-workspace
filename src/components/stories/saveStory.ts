import { workspaceRequest } from '../../lib/workspace-request';
import { mediaUrl, type Story } from './stories';

const WIDTH = 1080; const HEIGHT = 1920;
const dataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result as string); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob); });

/** The Viola fonts as text: a picture made from a page cannot load files. */
async function fonts(): Promise<string> {
  const rules: { text: string; base: string }[] = [];
  for (const sheet of document.styleSheets) { try { for (const rule of sheet.cssRules) if (rule instanceof CSSFontFaceRule && /Viola (Eng|Krd)/.test(rule.style.getPropertyValue('font-family'))) rules.push({ text: rule.cssText, base: sheet.href ?? location.href }); } catch { /* A sheet from elsewhere. */ } }
  return (await Promise.all(rules.map(async ({ text, base }) => {
    const source = /url\(["']?([^"')]+)["']?\)/.exec(text)?.[1];
    if (!source || source.startsWith('data:')) return text;
    try { const response = await fetch(new URL(source, base)); return response.ok ? text.replace(/src:[^;}]+/, `src:url(${await dataUrl(await response.blob())})`) : ''; } catch { return ''; }
  }))).join('');
}

/** Words, stickers and drawing exactly as they lie on the screen, made larger without losing sharpness. */
async function overlay(media: HTMLElement): Promise<HTMLImageElement | null> {
  const parts = [...media.children].filter(item => !item.matches('img,video,.st-status'));
  if (!parts.length) return null;
  const area = media.getBoundingClientRect(); const width = media.offsetWidth; const height = media.offsetHeight;
  if (!area.width) return null;
  const copy = document.createElement('div'); copy.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  copy.style.cssText = `position:relative;display:grid;place-items:center;width:${width}px;height:${height}px;overflow:hidden`;
  for (const part of parts) {
    const clone = part.cloneNode(true) as HTMLElement; const from = [part, ...part.querySelectorAll('*')]; const to = [clone, ...clone.querySelectorAll('*')];
    from.forEach((item, index) => {
      const look = getComputedStyle(item); const target = to[index] as HTMLElement;
      target.style.cssText = [...look].map(name => `${name}:${look.getPropertyValue(name)}`).join(';');
      target.style.animation = target.style.transition = 'none';
      if (item.classList.contains('st-move') || item.classList.contains('st-land')) target.style.transform = 'none';
      target.removeAttribute('class');
    });
    copy.append(clone);
  }
  const style = document.createElement('style'); style.textContent = await fonts(); copy.prepend(style);
  const page = new XMLSerializer().serializeToString(copy);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${width} ${height}"><foreignObject width="${width}" height="${height}">${page}</foreignObject></svg>`)}`;
  await image.decode();
  // Safari reports the picture ready before the fonts and emojis inside it are.
  if (/AppleWebKit/.test(navigator.userAgent) && !/Chrome|Android/.test(navigator.userAgent)) { document.createElement('canvas').getContext('2d')!.drawImage(image, 0, 0, 1, 1); await new Promise(resolve => setTimeout(resolve, 250)); }
  return image;
}

async function picture(kind: Story['kind'], address: string | null, stage: HTMLElement): Promise<Blob> {
  const canvas = document.createElement('canvas'); canvas.width = WIDTH; canvas.height = HEIGHT;
  const context = canvas.getContext('2d')!;
  const media = stage.querySelector<HTMLElement>('.st-media')!;
  if (kind === 'text') {
    const [from, to] = [...getComputedStyle(stage.querySelector('.st-frame')!).backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map(match => match[0]);
    // The same slanted gradient as on screen (145 degrees).
    const angle = 145 * Math.PI / 180; const x = Math.sin(angle); const y = -Math.cos(angle); const reach = (Math.abs(WIDTH * x) + Math.abs(HEIGHT * y)) / 2;
    const paint = context.createLinearGradient(WIDTH / 2 - x * reach, HEIGHT / 2 - y * reach, WIDTH / 2 + x * reach, HEIGHT / 2 + y * reach);
    paint.addColorStop(0, from ?? '#111'); paint.addColorStop(1, to ?? from ?? '#111'); context.fillStyle = paint;
  } else context.fillStyle = '#18181b';
  context.fillRect(0, 0, WIDTH, HEIGHT);
  if (kind === 'photo') {
    const response = await fetch(address!);
    if (!response.ok) throw new Error('The photo could not be loaded. Please try again.');
    const url = URL.createObjectURL(await response.blob());
    try {
      const photo = new Image(); photo.src = url; await photo.decode();
      const { naturalWidth: w, naturalHeight: h } = photo; const scale = (w / h < .8 ? Math.max : Math.min)(WIDTH / w, HEIGHT / h);
      context.drawImage(photo, (WIDTH - w * scale) / 2, (HEIGHT - h * scale) / 2, w * scale, h * scale);
    } finally { URL.revokeObjectURL(url); }
  }
  const top = await overlay(media);
  if (top) context.drawImage(top, 0, 0, WIDTH, HEIGHT);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .93));
  if (!blob) throw new Error('The picture could not be saved. Please try again.');
  return blob;
}

/** The words, stickers and drawing of a video on a see-through picture; the server lays it over the video. */
async function film(story: Story, stage: HTMLElement, wanted: () => boolean): Promise<Blob | null> {
  const top = await overlay(stage.querySelector<HTMLElement>('.st-media')!);
  if (!top) return whole(await fetch(mediaUrl(story.media!)));
  const canvas = document.createElement('canvas'); canvas.width = WIDTH; canvas.height = HEIGHT;
  canvas.getContext('2d')!.drawImage(top, 0, 0, WIDTH, HEIGHT);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The video could not be made. Please try again.');
  const form = new FormData(); form.set('overlay', blob, 'overlay.png');
  await workspaceRequest(`stories/${story.id}/film`, form);
  for (const end = Date.now() + 240000; Date.now() < end;) {
    await new Promise(resolve => setTimeout(resolve, 1500));
    if (!wanted()) return null;
    const response = await fetch(mediaUrl(`stories/${story.id}/film`), { headers: { Accept: 'application/json' } }).catch(() => null);
    if (!response || response.status === 202 || response.status >= 502) continue; // Still working, or the connection was lost for a moment.
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.message || 'The video could not be made. Please try again.');
    return response.blob();
  }
  throw new Error('The video takes too long. Please try again later.');
}
async function whole(response: Response) { if (!response.ok) throw new Error('The video could not be loaded. Please try again.'); return response.blob(); }

/** The story as it looks, with its words and stickers: a picture, or a video. */
export async function storyFile(story: Story, stage: HTMLElement | null, wanted: () => boolean): Promise<File | null> {
  if (!stage) return null;
  const video = story.kind === 'video';
  const blob = video ? await film(story, stage, wanted) : await picture(story.kind, story.media && mediaUrl(story.media), stage);
  return blob && new File([blob], `story-${story.created_at.slice(0, 10)}-${story.id}.${video ? 'mp4' : 'jpg'}`, { type: video ? 'video/mp4' : 'image/jpeg' });
}

/** A photo or text story before it is posted. */
export async function draftFile(kind: 'photo' | 'text', address: string | null, stage: HTMLElement) {
  return new File([await picture(kind, address, stage)], 'story.jpg', { type: 'image/jpeg' });
}

/** iPhones put a file into Photos only through the share window, and open it only right after a touch ("touch"). */
export async function giveFile(file: File): Promise<'saved' | 'left' | 'touch'> {
  const apple = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (apple && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'saved'; } catch (error) {
      const { name } = error as Error;
      if (name === 'AbortError') return 'left';
      if (name === 'NotAllowedError') return 'touch';
    }
  }
  const url = URL.createObjectURL(file); const link = document.createElement('a');
  link.href = url; link.download = file.name; document.body.append(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'saved';
}
