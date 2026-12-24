import { useEffect, useRef } from 'react';
import { haptic } from '../../lib/navigationHaptics';

/** A row of round colour samples: camera and photo looks, or backgrounds for a text story. */
export function Looks({ options, chosen, onChoose }: { options: { name: string; swatch: string }[]; chosen: number; onChoose: (index: number) => void }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => { const line = row.current; const item = line?.children[chosen] as HTMLElement | undefined; if (line && item) line.scrollTo({ left: item.offsetLeft + item.offsetWidth / 2 - line.clientWidth / 2, behavior: 'smooth' }); }, [chosen]);
  return <div ref={row} className="st-glass st-looks" role="group" aria-label="Effects">{options.map((item, index) => <button key={item.name} type="button" aria-pressed={index === chosen} onClick={() => { if (index !== chosen) { haptic(); onChoose(index); } }}><i style={{ background: item.swatch }} /><span>{item.name}</span></button>)}</div>;
}
