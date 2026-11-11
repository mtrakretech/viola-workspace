export function pinchView(view: { x: number; y: number; zoom: number }, origin: { x: number; y: number; distance: number }, current: { x: number; y: number; distance: number }) {
    const zoom = Math.max(.01, Math.min(2, view.zoom * current.distance / Math.max(1, origin.distance)));
    return { zoom, x: current.x - (origin.x - view.x) * zoom / view.zoom, y: current.y - (origin.y - view.y) * zoom / view.zoom };
}
