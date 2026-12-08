import { useMemo, type CSSProperties } from 'react';
import './christmas-snow.css';

import { useSnowMode } from './snow-mode';

export function ChristmasSnowOverlay({ density = 28 }: { density?: number }) {
  const enabled = useSnowMode();
  const count = Number.isFinite(density) ? Math.max(0, Math.min(80, Math.floor(density))) : 28;
  const particles = useMemo(() => Array.from({ length: count }, () => ({
    left: Math.random() * 100,
    size: 1.5 + Math.pow(Math.random(), 2) * 9,
    snowflake: Math.random() < 0.22,
    rotation: Math.random() * 60,
    glow: 3 + Math.random() * 7,
    opacity: 0.18 + Math.random() * 0.65,
    duration: 11 + Math.random() * 18,
    delay: -Math.random() * 30,
    drift: -35 + Math.random() * 70,
  })), [count]);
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
        '--duration': `${particle.duration}s`,
        '--delay': `${particle.delay}s`,
        '--drift': `${particle.drift}px`,
      } as CSSProperties}
    >{particle.snowflake ? '❄' : null}</span>)}
  </div><div className="winter-landscape" aria-hidden="true" /></>;
}
