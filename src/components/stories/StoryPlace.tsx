import { useEffect, useRef, useState } from 'react';
import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import type { Map as LeafletMap } from 'leaflet';
import { haptic } from '../../lib/navigationHaptics';
import { workspaceRequest } from '../../lib/workspace-request';
import type { Sticker } from './extras';
import { message } from './stories';

type Place = { name: string; about: string; lat: number; lng: number };
const LAST = 'viola.story-place';
const ERBIL = { lat: 36.1911, lng: 44.0092, zoom: 13 };
/** Free map pictures; the credit on the map must stay. https://operations.osmfoundation.org/policies/tiles/ */
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/** The map library is loaded only when a map is opened. */
function useMap(start: { lat: number; lng: number; zoom: number }, still: boolean, onMove?: () => void) {
  const box = useRef<HTMLDivElement>(null); const map = useRef<LeafletMap | null>(null);
  const [failed, setFailed] = useState(false);
  const moved = useRef(onMove); moved.current = onMove;
  useEffect(() => {
    let gone = false; let watch: ResizeObserver | undefined;
    void Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]).then(([library]) => {
      if (gone || !box.current) return;
      const L = library.default ?? library;
      const made = L.map(box.current, { zoomControl: false, center: [start.lat, start.lng], zoom: start.zoom, maxZoom: 19, ...(still ? { dragging: false, scrollWheelZoom: 'center', touchZoom: 'center', doubleClickZoom: 'center' } : {}) });
      made.attributionControl.setPrefix(false);
      L.tileLayer(TILES, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' }).addTo(made);
      made.on('dragend', () => moved.current?.());
      map.current = made;
      watch = new ResizeObserver(() => made.invalidateSize({ pan: false })); watch.observe(box.current);
    }).catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; watch?.disconnect(); map.current?.remove(); map.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { box, map, failed };
}

/** Move the map under the pin, or search. The name on the story can be anything. */
export function PlaceForm({ start, onPick }: { start?: Sticker; onPick: (name: string, lat: number, lng: number) => void }) {
  const [first] = useState(() => {
    if (start?.lat !== undefined && start.lng !== undefined) return { lat: start.lat, lng: start.lng, zoom: 16 };
    try { const last = JSON.parse(localStorage.getItem(LAST) ?? ''); if (Number.isFinite(last.lat) && Number.isFinite(last.lng)) return { lat: last.lat, lng: last.lng, zoom: 14 }; } catch { /* No place yet. */ }
    return ERBIL;
  });
  const [query, setQuery] = useState(''); const [found, setFound] = useState<Place[] | null>(null);
  const [name, setName] = useState(start?.type === 'place' ? start.text : ''); const typed = useRef(Boolean(start?.type === 'place'));
  const [busy, setBusy] = useState<'' | 'search' | 'locate' | 'name'>(''); const [error, setError] = useState('');
  const alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // A name from the search belongs to that point only.
  const { box, map, failed } = useMap(first, false, () => { if (!typed.current) setName(''); });
  const run = async (what: 'search' | 'locate' | 'name', work: () => Promise<void>) => { if (busy) return; setBusy(what); setError(''); try { await work(); } catch (reason) { if (alive.current) setError(message(reason)); } finally { if (alive.current) setBusy(''); } };
  const search = () => { const words = query.trim(); if (words.length > 1) void run('search', async () => { const { places } = await workspaceRequest(`stories/places?q=${encodeURIComponent(words)}`); if (alive.current) setFound(places); }); };
  const choose = (place: Place) => { haptic(); setFound(null); typed.current = false; setName(place.name); map.current?.setView([place.lat, place.lng], 16); };
  const locate = () => void run('locate', async () => {
    if (!navigator.geolocation) throw new Error('This browser cannot find your position.');
    const spot = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error('Your position is not available. Allow location, or move the map.')), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }));
    haptic(); if (!typed.current) setName(''); map.current?.setView([spot.coords.latitude, spot.coords.longitude], 17);
  });
  const done = () => void run('name', async () => {
    const middle = map.current?.getCenter().wrap();
    if (!middle) throw new Error('The map is still loading.');
    let label = name.trim();
    if (!label) { const { places } = await workspaceRequest(`stories/places?lat=${middle.lat.toFixed(5)}&lng=${middle.lng.toFixed(5)}`); label = places[0]?.name ?? ''; }
    if (!alive.current) return;
    if (!label) throw new Error('This point has no name. Type one.');
    localStorage.setItem(LAST, JSON.stringify({ lat: middle.lat, lng: middle.lng }));
    onPick(label.slice(0, 60), Number(middle.lat.toFixed(5)), Number(middle.lng.toFixed(5)));
  });
  return <>
    <form className="st-find" role="search" onSubmit={event => { event.preventDefault(); search(); }}><Search size={18} aria-hidden="true" /><input type="search" dir="auto" value={query} maxLength={120} placeholder="Search for a place" aria-label="Search for a place" enterKeyHint="search" onChange={event => setQuery(event.target.value)} /><button type="submit" disabled={query.trim().length < 2 || Boolean(busy)}>{busy === 'search' ? '…' : 'Search'}</button></form>
    {found && <div className="st-found">{found.map((place, index) => <button key={index} type="button" onClick={() => choose(place)}><span dir="auto">{place.name}</span><small dir="auto">{place.about}</small></button>)}{!found.length && <p className="st-hint">Nothing found. Try another name, or move the map.</p>}</div>}
    <div className="st-map"><div ref={box} aria-label="Map" />{!failed && <MapPin aria-hidden="true" strokeWidth={1.5} />}<button type="button" aria-label="My position" disabled={Boolean(busy)} onClick={locate}><LocateFixed size={22} /></button></div>
    {failed && <p className="st-error" role="alert">The map could not be loaded. Check your connection and try again.</p>}
    <div className="st-form"><input dir="auto" value={name} maxLength={60} placeholder="Name on the story (or leave empty)" aria-label="Place name" onChange={event => { typed.current = Boolean(event.target.value); setName(event.target.value); }} />
      {error && <p className="st-error" role="alert">{error}</p>}
      <button type="button" className="st-primary" disabled={Boolean(busy) || failed} onClick={done}>{busy === 'name' ? 'Finding the name…' : busy === 'locate' ? 'Finding you…' : 'Add this place'}</button></div>
  </>;
}

/** What opens when somebody taps the place on a story. */
export function PlaceSheet({ place, onClose }: { place: Sticker; onClose: () => void }) {
  const { box, failed } = useMap({ lat: place.lat!, lng: place.lng!, zoom: 15 }, true);
  return <><button type="button" className="st-shade" aria-label="Close map" onClick={onClose} /><div className="st-sheet"><header className="st-head"><h2 dir="auto">{place.text}</h2><button type="button" className="st-icon" aria-label="Close panel" onClick={onClose}><X size={20} /></button></header><div className="st-sheet-body">
    {!failed && <div className="st-map"><div ref={box} aria-label={`Map of ${place.text}`} /><MapPin aria-hidden="true" strokeWidth={1.5} /></div>}
    <a className="st-primary" href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`} target="_blank" rel="noopener noreferrer">Open in Google Maps</a></div></div></>;
}
