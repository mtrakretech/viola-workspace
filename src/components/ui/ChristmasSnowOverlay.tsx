import { useMemo, type CSSProperties } from 'react';
import './christmas-snow.css';

import { useSnowMode } from './snow-mode';

/** Without graphics acceleration the processor paints every snow frame, so it gets half as many. */
function snowFrameRate() {
  try {
    const gl = document.createElement('canvas').getContext('webgl', { failIfMajorPerformanceCaveat: true });
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl ? 60 : 30;
  } catch { return 30; }
}
let frameRate: number | undefined;

export function ChristmasSnowOverlay({ density = 28 }: { density?: number }) {
  const enabled = useSnowMode();
  const count = Number.isFinite(density) ? Math.max(0, Math.min(80, Math.floor(density))) : 28;
  // Every flake moves on the same shared tick: all durations and delays are whole ticks.
  // One moving flake repaints the full screen, so flakes moving at different moments made
  // the browser repaint at the display's full refresh rate (up to 240 times a second).
  const particles = useMemo(() => Array.from({ length: enabled ? count : 0 }, () => {
    const fps = frameRate ??= snowFrameRate();
    const steps = Math.round((11 + Math.random() * 18) * fps / 2);
    return {
    left: Math.random() * 100,
    size: 1.5 + Math.pow(Math.random(), 2) * 9,
    snowflake: Math.random() < 0.22,
    rotation: Math.random() * 60,
    glow: 3 + Math.random() * 7,
    opacity: 0.18 + Math.random() * 0.65,
    steps,
    duration: steps * 2 / fps,
    delay: -Math.round(Math.random() * 30 * fps) / fps,
    drift: -35 + Math.random() * 70,
  }; }), [count, enabled]);
  if (!enabled) return null;
  return <><div className="christmas-snow-overlay" aria-hidden="true">
    {particles.map((particle, index) => <span
      key={index}
      className={particle.snowflake ? 'christmas-snowflake' : 'christmas-particle'}
      style={{
        left: `${particle.left}%`,
        '--size': `${particle.snowflake ? 8 + particle.size * 1.5 : particle.size}px`,
        '--opacity': particle.opacity,
        '--rotation': `${particle.rotation}deg`,
        '--glow': `${particle.glow}px`,
        '--steps': particle.steps,
        '--duration': `${particle.duration}s`,
        '--delay': `${particle.delay}s`,
        '--drift': `${particle.drift}px`,
      } as CSSProperties}
    >{particle.snowflake ? '❄' : null}</span>)}
  </div><div className="winter-landscape" aria-hidden="true" /></>;
}
