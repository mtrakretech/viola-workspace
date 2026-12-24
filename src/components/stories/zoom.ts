import { useEffect, useRef } from 'react';
import { calm, mediaSize } from './stories';

/** Where a picture lies: how large, and how far from the middle in shares of the screen's width and height. */
export type View = { zoom: number; x: number; y: number };
/** The part that stays in sight, in shares of the whole picture. */
export type Crop = { x: number; y: number; w: number; h: number };
export const PLAIN: View = { zoom: 1, x: 0, y: 0 };
const MAX = 5; const WATCH_MAX = 4;
const between = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
export const placed = (view: View) => (view.zoom === 1 ? undefined : `translate(${view.x * 100}%, ${view.y * 100}%) scale(${view.zoom})`);

/** The picture before zooming, as shares of the screen: tall ones fill it, wide ones are shown whole (see fitMedia). */
function box(ratio: number, screen: number) { return ratio < .8 ? { w: 1, h: 1 } : ratio > screen ? { w: 1, h: screen / ratio } : { w: ratio / screen, h: 1 }; }
const bound = (view: View, ratio: number, screen: number): View => {
  const { w, h } = box(ratio, screen); const zoom = between(view.zoom, 1, Math.max(MAX, 2 / h));
  const x = Math.max(0, w * zoom - 1) / 2; const y = Math.max(0, h * zoom - 1) / 2;
  return { zoom, x: between(view.x, -x, x), y: between(view.y, -y, y) };
};
/** A wide picture that nearly fills the height would be shown filling it, so it rests on one side of that range. */
function rest(view: View, ratio: number, screen: number, way: number): View {
  const { h } = box(ratio, screen); const low = Math.max(1, screen / .8 / h * .999); const high = 1 / h;
  if (ratio < .8 || view.zoom <= low || view.zoom >= high) return bound(view, ratio, screen);
  const zoom = way > 0 || !way && view.zoom - low > high - view.zoom ? high : low; const part = zoom / view.zoom;
  return bound({ zoom, x: view.x * part, y: view.y * part }, ratio, screen);
}
export function cropOf(view: View, ratio: number, screen: number): Crop | undefined {
  if (view.zoom < 1.005) return undefined;
  const { w, h } = box(ratio, screen);
  const side = (size: number, move: number) => { const long = size * view.zoom; const from = .5 - long / 2 + move; const start = Math.max(0, from); return [(start - from) / long, (Math.min(1, from + long) - start) / long]; };
  const [x, wide] = side(w, view.x); const [y, high] = side(h, view.y);
  // What a tall picture already lost at its edges to fill the screen.
  const across = ratio < .8 ? Math.min(1, screen / ratio) : 1; const down = ratio < .8 ? Math.min(1, ratio / screen) : 1;
  return { x: (1 - across) / 2 + x * across, y: (1 - down) / 2 + y * down, w: wide * across, h: high * down };
}

const middle = (points: Map<number, { x: number; y: number }>) => { const [a, b] = [...points.values()]; return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, gap: 0 }; };
/** The spot under the fingers stays under them. "at" and "to" are measured from the middle of the screen. */
const follow = (from: View, zoom: number, at: { x: number; y: number }, to: { x: number; y: number }): View => ({ zoom, x: to.x - (at.x - from.x) * zoom / from.zoom, y: to.y - (at.y - from.y) * zoom / from.zoom });
const wheel = (event: { deltaY: number; ctrlKey: boolean }) => Math.exp(-between(event.deltaY, -120, 120) * (event.ctrlKey ? .01 : .0016));

/** A pinch on a laptop's touchpad must size the picture, not the page. */
function useNoPageZoom(area: React.RefObject<HTMLElement | null>, on: unknown) {
  useEffect(() => {
    const item = area.current; if (!item) return;
    const stop = (event: WheelEvent) => { if (event.ctrlKey) event.preventDefault(); };
    item.addEventListener('wheel', stop, { passive: false }); return () => item.removeEventListener('wheel', stop);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** The editor: two fingers size and move the photo or video, one finger moves a large one, a mouse uses its wheel. */
export function usePicture({ area, picture, view, onView, on }: { area: React.RefObject<HTMLElement | null>; picture: () => HTMLImageElement | HTMLVideoElement | null; view: View; onView: (view: View) => void; on: boolean }) {
  const points = useRef(new Map<number, { x: number; y: number }>());
  const now = useRef(view); const from = useRef({ view, x: 0, y: 0, gap: 0 }); const moved = useRef(false);
  if (!points.current.size) now.current = view;
  useNoPageZoom(area, on);
  useEffect(() => { if (!on) points.current.clear(); }, [on]);
  const sizes = () => { const item = picture(); const [w, h] = item ? mediaSize(item) : [0, 0]; const place = area.current?.getBoundingClientRect(); return item && w && place?.width ? { item, place, ratio: w / h, screen: place.width / place.height } : null; };
  const spot = (point: { x: number; y: number }, place: DOMRect) => ({ x: (point.x - place.left) / place.width - .5, y: (point.y - place.top) / place.height - .5 });
  // Straight to the element while it moves; React hears of it at the end.
  const put = (next: View) => { now.current = next; const item = picture(); if (item) item.style.transform = placed(next) ?? ''; };
  const settle = (way = 0) => {
    const size = sizes(); if (!size) return;
    const before = size.item.style.transform || 'none'; put(rest(now.current, size.ratio, size.screen, way)); onView(now.current);
    if (!calm() && !way) size.item.animate([{ transform: before }, { transform: size.item.style.transform || 'none' }], { duration: 160, easing: 'ease-out' });
  };
  const mark = () => { from.current = { view: now.current, ...middle(points.current) }; };
  const up = (event: React.PointerEvent) => {
    if (!points.current.delete(event.pointerId)) return;
    if (points.current.size) { mark(); return; }
    if (!moved.current) return;
    settle();
    // The click after a movement would open the text.
    const stop = (click: MouseEvent) => click.stopPropagation(); window.addEventListener('click', stop, { capture: true, once: true }); window.setTimeout(() => window.removeEventListener('click', stop, true), 60);
  };
  return !on ? {} : {
    // The second finger may land on a sticker and still belongs to the picture.
    onPointerDownCapture: (event: React.PointerEvent) => { if (points.current.size === 1 && !points.current.has(event.pointerId)) { event.stopPropagation(); points.current.set(event.pointerId, { x: event.clientX, y: event.clientY }); moved.current = true; event.currentTarget.setPointerCapture(event.pointerId); mark(); } },
    onPointerDown: (event: React.PointerEvent) => { if (event.button || points.current.size) return; points.current.set(event.pointerId, { x: event.clientX, y: event.clientY }); moved.current = false; event.currentTarget.setPointerCapture(event.pointerId); mark(); },
    onPointerMove: (event: React.PointerEvent) => {
      if (!points.current.has(event.pointerId)) return;
      points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const size = sizes(); if (!size) return;
      const start = from.current; const here = middle(points.current);
      if (!moved.current && (start.view.zoom === 1 || Math.hypot(here.x - start.x, here.y - start.y) < 6)) return;
      moved.current = true;
      put(bound(follow(start.view, start.gap ? start.view.zoom * here.gap / start.gap : start.view.zoom, spot(start, size.place), spot(here, size.place)), size.ratio, size.screen));
    },
    onPointerUp: up, onPointerCancel: up,
    onWheel: (event: React.WheelEvent) => {
      const size = sizes(); if (!size || points.current.size) return;
      const at = spot({ x: event.clientX, y: event.clientY }, size.place);
      put(bound(follow(now.current, now.current.zoom * wheel(event), at, at), size.ratio, size.screen)); settle(-event.deltaY);
    },
  };
}

/** Watching: two fingers look closer and it springs back when one leaves; with a mouse the wheel looks closer until a click. */
export function useCloser(area: React.RefObject<HTMLElement | null>, story: unknown, onHeld: (held: boolean) => void) {
  const points = useRef(new Map<number, { x: number; y: number }>());
  const view = useRef(PLAIN); const from = useRef({ view: PLAIN, x: 0, y: 0, gap: 0 }); const moved = useRef(false);
  const item = () => area.current?.querySelector<HTMLElement>('.st-media') ?? null;
  const spot = (point: { x: number; y: number }) => { const place = area.current!.getBoundingClientRect(); return { x: (point.x - place.left) / place.width - .5, y: (point.y - place.top) / place.height - .5 }; };
  const put = (next: View) => {
    const zoom = between(next.zoom, 1, WATCH_MAX); const edge = (zoom - 1) / 2; const place = area.current!;
    view.current = { zoom, x: between(next.x, -edge, edge), y: between(next.y, -edge, edge) };
    const media = item(); if (media) media.style.transform = zoom === 1 ? '' : `translate(${view.current.x * place.offsetWidth}px, ${view.current.y * place.offsetHeight}px) scale(${zoom})`;
  };
  const back = (quick = false) => {
    points.current.clear();
    if (view.current.zoom !== 1) { const media = item(); const before = media?.style.transform; put(PLAIN); if (media && before && !quick && !calm()) media.animate([{ transform: before }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    onHeld(false);
  };
  const reset = useRef(back); reset.current = back;
  useNoPageZoom(area, story);
  useEffect(() => () => { if (view.current.zoom !== 1 || points.current.size) reset.current(true); }, [story]);
  const mark = () => { from.current = { view: view.current, ...middle(points.current) }; };
  return {
    isOn: () => points.current.size > 0 || view.current.zoom > 1,
    /** The second finger joins the first, or a mouse takes hold of a picture that is already large. */
    begin: (...fingers: { id: number; x: number; y: number }[]) => { if (points.current.size) return; fingers.forEach(({ id, x, y }) => points.current.set(id, { x, y })); moved.current = false; mark(); onHeld(true); },
    move: (event: React.PointerEvent) => {
      if (!points.current.has(event.pointerId)) return;
      points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const start = from.current; const here = middle(points.current);
      if (Math.hypot(here.x - start.x, here.y - start.y) > 4) moved.current = true;
      put(follow(start.view, start.gap ? start.view.zoom * here.gap / start.gap : start.view.zoom, spot(start), spot(here)));
    },
    end: (event: React.PointerEvent) => {
      if (!points.current.has(event.pointerId)) return;
      if (points.current.size > 1 || !moved.current) back(); else points.current.clear();
    },
    onWheel: (event: React.WheelEvent) => {
      if (points.current.size || !item()) return;
      const at = spot({ x: event.clientX, y: event.clientY }); const zoom = view.current.zoom * wheel(event);
      if (zoom <= 1.01) { if (view.current.zoom > 1) back(); return; }
      put(follow(view.current, zoom, at, at)); onHeld(true);
    },
  };
}
