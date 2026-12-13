import type React from 'react';
import { computeBarSlots, computeListSlots, evaluateMorphFrame, getStageMetrics } from '../../lib/servicesMorph';
import { useEffect, useId, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Video, Code2, Fingerprint, createLucideIcon, Megaphone, Palette, Printer, Store } from 'lucide-react';

import { BackIcon } from '../common/BackIcon';
const WeddingRing = createLucideIcon('WeddingRing', [
  ['path', { d: 'M9 3h6l2 3-5 5-5-5 2-3Z', key: 'diamond' }],
  ['path', { d: 'M8 10a7 7 0 1 0 8 0', key: 'band' }],
]);

const services = [
  { title: 'Brand Identity', icon: Fingerprint, items: ['Brand Identity Development', 'Logo Design & Visual Identity Systems', 'Brand Guidelines & Creative Direction'] },
  { title: 'Media Production', icon: Video, items: ['Content Production', 'Professional Videography & Photography', 'Video Production & Post-Production'] },
  { title: 'Design & Visuals', icon: Palette, items: ['Graphic Design & Marketing Visuals', 'Motion Graphics & Animation', '3D Design, CGI & Visual Effects (VFX)'] },
  { title: 'IT Technology', icon: Code2, items: ['Website Design & Development', 'Mobile Application Development', 'UI/UX Design & Digital Product Interfaces'] },
  { title: 'Business Systems', icon: Store, items: ['POS & Cashier Systems', 'Digital Menu Systems For Restaurants & Cafes'] },
  { title: 'Social Marketing', icon: Megaphone, items: ['Social Media & Campaign Management', 'Digital Advertising & Ads Management', 'Account Promotion & Sponsoring'] },
  { title: 'Professional Printing', icon: Printer, items: ['Business Cards & Stationery', 'Brochures, Flyers & Posters', 'Packaging, Labels & Custom Print Solutions'] },
  { title: 'Wedding Events', icon: WeddingRing, items: ['Wedding Photography & Videography', 'Engagement & Graduation Coverage', 'Highlight Reels & Visual Storytelling'] },
];
const heights = [68,90,54,74,43,83,59,96];
const colors = ['#bd6282','#cb6848','#5968bb','#438577','#9a732f','#9565b0','#377eaa','#ba6273'];

export function ServicesPage({ back }: { back: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const [settled, setSettled] = useState(false);
  const [press, setPress] = useState(0);
  const selectService = (index: number) => { setSelected(index); setPress(value => value + 1); };
  const [selected, setSelected] = useState<number | null>(null);
  const reduced = useReducedMotion();
  const id = useId();
  useEffect(() => {
    const root = stage.current;
    if (!root) return;
    let frame = 0;
    let started: number | null = null;
    let progress = reduced ? 1 : 0;
    let metrics = getStageMetrics(root.clientWidth, services.length);
    let list = computeListSlots(services.length, metrics);
    let bars = computeBarSlots(heights.map(height => height / 100), metrics);
    const draw = () => {
      cards.current.forEach((card, index) => {
        if (!card) return;
        const pose = evaluateMorphFrame(progress, index, services.length, list[index], bars[index], metrics.orbSize, metrics.stageWidth, metrics.stageHeight);
        Object.assign(card.style, {
          transform: `translate3d(${pose.x}px, ${pose.y}px, 0)`,
          width: `${pose.width}px`, height: `${pose.height}px`,
          borderRadius: `${pose.borderRadius}px`, zIndex: String(pose.zIndex),
        });
        card.style.setProperty('--morph-text-opacity', String(pose.textOpacity));
        card.style.setProperty('--morph-label-opacity', String(pose.barLabelOpacity));
        card.style.setProperty('--morph-icon-x', `${pose.iconTranslateX}px`);
        card.style.setProperty('--morph-icon-y', `${pose.iconTranslateY}px`);
        card.style.setProperty('--morph-icon-scale', String(pose.iconScale));
      });
    };
    const measure = () => {
      metrics = getStageMetrics(root.clientWidth, services.length);
      root.style.height = `${metrics.stageHeight}px`;
      list = computeListSlots(services.length, metrics);
      bars = computeBarSlots(heights.map(height => height / 100), metrics);
      draw();
    };
    const tick = (now: number) => {
      if (started === null) started = now;
      progress = reduced ? 1 : Math.min(1, Math.max(0, (now - started - 180) / 1900));
      draw();
      if (progress < 1) frame = requestAnimationFrame(tick);
      else setSettled(true);
    };
    setSettled(false);
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(root);
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); };
  }, [reduced]);
  return <section className="services-page mx-auto w-full max-w-4xl px-5 pb-32 pt-5">
    <header className="mb-10 flex items-center gap-3">
      <button onClick={back} aria-label="Back to Tools" className="rounded-full p-2 hover:bg-current/10"><BackIcon size={20}/></button>
      <h1 className="text-xl font-semibold tracking-tight">Services</h1>
    </header>
    <div ref={stage} className="services-morph-stage" aria-label="Choose a service">
      {services.map(({title, icon:Icon}, index) => <div key={title}
        ref={element => { cards.current[index] = element; }}
        className="services-morph-card" style={{'--service-color':colors[index]} as React.CSSProperties}>
        <motion.button key={selected === index ? press : 'idle'} type="button" aria-label={title}
          initial={selected === index && !reduced ? {height:'0%', opacity:1} : false}
          animate={{height:'100%', opacity:1}}
          transition={{duration:reduced ? 0 : .9, ease:[.16,1,.3,1]}}
          style={{position:'absolute', bottom:0, left:0, overflow:'hidden'}} aria-pressed={selected === index}
          aria-controls={selected === null ? undefined : id + '-details'} onClick={() => selectService(index)}
          className="services-morph-button" whileTap={reduced ? undefined : {filter:'brightness(1.2)'}}
          whileHover={reduced ? undefined : {filter:'brightness(1.15)'}}>
          <span className="services-morph-glyph"><Icon size={22} strokeWidth={1.6}/></span>
          <span className="services-morph-row-title">{title}</span>
          {selected === index && !reduced && <motion.span key={press} className="services-click-glow" aria-hidden="true" initial={{opacity:.6,scale:.94}} animate={{opacity:0,scale:1.12}} transition={{duration:.5}} />}
        </motion.button>
        <span className="services-morph-label" aria-hidden="true">{title}</span>
      </div>)}
    </div>
    {settled && selected === null && <motion.p
      initial={{opacity:0, y:reduced ? 0 : 5}}
      animate={{opacity:1, y:0}}
      className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400"
      role="status"
    >Tap a service to explore</motion.p>}
    {selected !== null && <motion.section id={id + '-details'} key={selected} aria-live="polite" initial={{opacity:0,y:reduced?0:12}} animate={{opacity:1,y:0}} transition={{duration:.24}} className="services-detail">
      <h2>{services[selected].title}</h2>
      <div className="services-offerings">{services[selected].items.map(item => <div key={item} className="services-offering"><span>{item}</span><ArrowUpRight size={17} aria-hidden="true"/></div>)}</div>
    </motion.section>}
  </section>;
}
