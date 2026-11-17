import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { calendarPanel } from '../ai/calendarMotion';
import { useEffect, useRef, useState } from 'react';
import { PenLine, Highlighter, Eraser, Minus, ArrowUpRight, Square, Circle, ChevronDown } from 'lucide-react';

export function NoteSketch({ image, active, onSave, onExtend, onImageHeight, onBeforeStroke }: { image?: string; active: boolean; onSave: (image: string) => void; onExtend: () => void; onImageHeight: (height: number) => void; onBeforeStroke: (image: string) => void }) {
  const reduced = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const origin = useRef<{x: number; y: number} | null>(null);
  const history = useRef<ImageData[]>([]);
  const pixelRatio = useRef(1);
  const lastSaved = useRef<string | undefined>(image);
  const [color, setColor] = useState('#f4e8be');
  const [width, setWidth] = useState(4);
  const [tool, setTool] = useState('Pen');
  const [toolMenu, setToolMenu] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);
  const drawingTools = [{name:'Pen', icon:PenLine}, {name:'Marker', icon:Highlighter}, {name:'Eraser', icon:Eraser}, {name:'Line', icon:Minus}, {name:'Arrow', icon:ArrowUpRight}, {name:'Rectangle', icon:Square}, {name:'Ellipse', icon:Circle}];
  const ToolIcon = drawingTools.find(item => item.name === tool)?.icon ?? PenLine;
  const [ready, setReady] = useState(!image);
  useEffect(() => { if (active) setControlsOpen(true); }, [active]);
  useEffect(() => {
    const element = canvas.current;
    const host = element?.parentElement;
    if (!element || !host) return;
    const resize = () => {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * ratio));
      const height = Math.max(1, Math.round(rect.height * ratio));
      if (element.width === width && element.height === height) return;
      const previous = document.createElement('canvas');
      previous.width = element.width;
      previous.height = element.height;
      previous.getContext('2d')?.drawImage(element, 0, 0);
      element.width = width;
      element.height = height;
      // Preserve canvas coordinates when extending the board; never stretch strokes vertically.
      element.getContext('2d')?.drawImage(previous, 0, 0, width, Math.round(previous.height * width / previous.width));
      pixelRatio.current = ratio;
      history.current = [];
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (image === lastSaved.current && ready) return;
    origin.current = null;
    history.current = [];
    if (!image) {
      const element = canvas.current;
      if (element) {
        const context = element.getContext('2d');
        context?.clearRect(0, 0, element.width, element.height);
        onImageHeight(0);
        lastSaved.current = undefined;
      }
      setReady(true);
      return;
    }
    setReady(false);
    const previous = new Image();
    previous.onload = () => {
      const element = canvas.current;
      if (element) {
        const scaledHeight = Math.ceil(previous.height * element.width / previous.width);
        if (scaledHeight > element.height) element.height = scaledHeight;
        const context = element.getContext('2d');
        context?.clearRect(0, 0, element.width, element.height);
        context?.drawImage(previous, 0, 0, element.width, scaledHeight);
        onImageHeight(scaledHeight / pixelRatio.current);
      }
      setReady(true);
    };
    previous.onerror = () => setReady(true);
    previous.src = image;
    return () => { previous.onload = null; previous.onerror = null; };
  }, [image]);
  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * event.currentTarget.width / rect.width, y: (event.clientY - rect.top) * event.currentTarget.height / rect.height };
  }
  function saveCanvas() {
    if (!canvas.current || !ready) return;
    const next = canvas.current.toDataURL('image/png');
    lastSaved.current = next;
    onSave(next);
  }
  function clearCanvas() {
    const element = canvas.current;
    if (!element) return;
    onBeforeStroke(element.toDataURL('image/png'));
    element.getContext('2d')?.clearRect(0, 0, element.width, element.height);
    origin.current = null;
    saveCanvas();
  }
  return <div className="absolute inset-0 pointer-events-none">
    {active && !controlsOpen && <button type="button" aria-label={`Drawing with ${tool}, ${width} pixels. Open drawing settings`} onPointerDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); setControlsOpen(true); }} className="pointer-events-auto sticky top-2 z-10 mx-auto flex w-fit items-center gap-2 rounded-full border border-white/10 bg-[#222327]/95 px-3 py-2 text-xs text-zinc-100 shadow-lg backdrop-blur"><ToolIcon size={15}/><span>{tool}</span><span className="size-3.5 rounded-full border border-white/30" style={{ backgroundColor: color }} /><span>{width} px</span><ChevronDown size={13}/></button>}
    {active && controlsOpen && <div onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} className="pointer-events-auto sticky top-0 z-10 mx-auto flex w-fit max-w-[calc(100vw-1rem)] flex-nowrap items-center gap-1 overflow-visible rounded-xl border border-white/10 bg-[#222327] p-1.5 text-xs sm:max-w-full sm:gap-2 sm:rounded-2xl sm:p-2 sm:text-sm">
      <div className="relative">
        <button type="button" aria-label="Drawing tool" aria-haspopup="menu" aria-expanded={toolMenu} onClick={() => setToolMenu(value => !value)} className="flex shrink-0 items-center gap-1 rounded-lg bg-[#333438] px-2 py-2 sm:gap-2 sm:px-3"><ToolIcon size={15}/><span>{tool}</span><ChevronDown size={13}/></button>
        <AnimatePresence initial={false}>{toolMenu && <motion.div {...(reduced ? {} : calendarPanel)} role="menu" className="absolute left-0 top-full z-50 mt-2 min-w-40 rounded-xl border border-white/10 bg-[#292a2e] p-1 shadow-xl">{drawingTools.map(({name, icon: Icon}) => <button key={name} role="menuitemradio" aria-checked={tool === name} type="button" onClick={() => { setTool(name); setToolMenu(false); saveCanvas(); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-white/10"><Icon size={17}/><span className="flex-1">{name}</span>{tool === name && <span aria-hidden="true" className="ml-auto size-1.5 rounded-full bg-[#f4e8be]"/>}</button>)}</motion.div>}</AnimatePresence>
      </div>
      <input type="color" aria-label="Drawing color" value={color} onChange={e => { setColor(e.target.value); saveCanvas(); }} className="size-7 shrink-0 cursor-pointer overflow-hidden rounded-full border border-white/25 bg-transparent p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0" />
      <label className="relative block h-8 w-[85px] shrink-0">
        <select aria-label="Stroke width" value={width} onChange={e => { setWidth(+e.target.value); saveCanvas(); }} className="h-8 w-[85px] appearance-none rounded-lg bg-[#333438] px-2 pr-7">
          {[2, 4, 8, 16, 24].map(size => <option key={size} value={size}>{size} px</option>)}
        </select><ChevronDown aria-hidden="true" size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
      </label>
      <button type="button" aria-label="Clear drawing" title="Clear drawing" onClick={clearCanvas} className="shrink-0 rounded-lg bg-[#333438] px-2 py-2 hover:bg-white/10">Clear</button>
    </div>}
    <canvas ref={canvas} aria-label="Sketch canvas" width={960} height={600} className={`absolute inset-0 w-full h-full ${active ? "pointer-events-auto touch-none" : "pointer-events-none"}`}
      onPointerDown={e => {
        if (!ready || origin.current || e.button !== 0) return;
        setControlsOpen(false);
        if (e.nativeEvent.pointerType === 'mouse' && e.button !== 0) return;
        const ctx = e.currentTarget.getContext('2d'); if (!ctx) return;
        onBeforeStroke(e.currentTarget.toDataURL('image/png'));
        e.currentTarget.setPointerCapture(e.pointerId);
        origin.current = point(e);
        history.current.push(ctx.getImageData(0, 0, e.currentTarget.width, e.currentTarget.height));
        if (history.current.length > 5) history.current.shift();
        if (['Pen', 'Marker'].includes(tool)) {
          ctx.save();
          ctx.globalAlpha = tool === 'Marker' ? .35 : 1;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(origin.current.x, origin.current.y, Math.max(1, width * pixelRatio.current * (tool === 'Marker' ? 1.5 : .5)), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }}
      onPointerMove={e => {
        if (!origin.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const ctx = e.currentTarget.getContext('2d'); if (!ctx) return;
        const a = origin.current, b = point(e);
        const free = ['Pen', 'Marker', 'Eraser'].includes(tool);
        if (!free) ctx.putImageData(history.current[history.current.length - 1], 0, 0);
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = (tool === 'Marker' ? width * 3 : tool === 'Eraser' ? width * 4 : width) * pixelRatio.current;
        ctx.globalAlpha = tool === 'Marker' ? .35 : 1;
        ctx.globalCompositeOperation = tool === 'Eraser' ? 'destination-out' : 'source-over';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        if (tool === 'Rectangle') ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
        else if (tool === 'Ellipse') ctx.ellipse((a.x+b.x)/2, (a.y+b.y)/2, Math.abs(a.x-b.x)/2, Math.abs(a.y-b.y)/2, 0, 0, Math.PI*2);
        else {
          ctx.moveTo(a.x, a.y);
          if (free && tool !== 'Eraser') {
            const samples = e.nativeEvent.getCoalescedEvents?.() ?? [];
            let from = a;
            for (const sample of samples.length ? samples : [e.nativeEvent]) {
              const rect = e.currentTarget.getBoundingClientRect();
              const end = { x: (sample.clientX - rect.left) * e.currentTarget.width / rect.width, y: (sample.clientY - rect.top) * e.currentTarget.height / rect.height };
              const midpoint = { x: (from.x + end.x) / 2, y: (from.y + end.y) / 2 };
              ctx.quadraticCurveTo(from.x, from.y, midpoint.x, midpoint.y);
              from = midpoint;
            }
            origin.current = from;
          } else ctx.lineTo(b.x, b.y);
          if (tool === 'Arrow') {
            const angle = Math.atan2(b.y-a.y,b.x-a.x);
            for (const offset of [-.55,.55]) {
              const tipX = Math.max(0, Math.min(e.currentTarget.width, b.x - 20*pixelRatio.current*Math.cos(angle+offset)));
              const tipY = Math.max(0, Math.min(e.currentTarget.height, b.y - 20*pixelRatio.current*Math.sin(angle+offset)));
              ctx.moveTo(b.x,b.y); ctx.lineTo(tipX,tipY);
            }
          }
        }
        ctx.stroke(); ctx.restore();
        if (free && tool === 'Eraser') origin.current = b;
      }}
      onPointerUp={e => {
        if (origin.current && ['Pen', 'Marker', 'Eraser'].includes(tool)) {
          const ctx = e.currentTarget.getContext('2d');
          if (ctx) {
            const end = point(e);
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = (tool === 'Marker' ? width * 3 : tool === 'Eraser' ? width * 4 : width) * pixelRatio.current;
            ctx.globalAlpha = tool === 'Marker' ? .35 : 1;
            ctx.globalCompositeOperation = tool === 'Eraser' ? 'destination-out' : 'source-over';
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath(); ctx.moveTo(origin.current.x, origin.current.y); ctx.lineTo(end.x, end.y); ctx.stroke(); ctx.restore();
          }
        }
        const nearBottom = point(e).y >= e.currentTarget.height - 160 * pixelRatio.current;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        origin.current = null;
        saveCanvas();
        if (nearBottom) onExtend();
      }}
      onPointerCancel={() => { origin.current = null; }}
      onLostPointerCapture={() => { origin.current = null; }}
    />
  </div>;
}
