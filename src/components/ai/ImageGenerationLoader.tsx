import React, { useEffect, useId, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { logoFillLevel, logoPoints } from './image-generation-progress';
import { ViolaBotGeometry } from './WelcomeBot';

const initialParticles = [
  { x: 24, y: 65, dx: 99, dy: 62, delay: -.1 },
  { x: 58, y: 24, dx: 84, dy: 66, delay: -.6 },
  { x: 126, y: 18, dx: 28, dy: 81, delay: -.3 },
  { x: 200, y: 22, dx: -24, dy: 77, delay: -.8 },
  { x: 272, y: 42, dx: -75, dy: 83, delay: -.45 },
  { x: 304, y: 98, dx: -90, dy: 38, delay: -.95 },
  { x: 299, y: 178, dx: -92, dy: -35, delay: -.2 },
  { x: 264, y: 224, dx: -78, dy: -64, delay: -.75 },
  { x: 206, y: 242, dx: -38, dy: -67, delay: -.5 },
  { x: 125, y: 240, dx: 30, dy: -63, delay: -1 },
  { x: 58, y: 214, dx: 78, dy: -58, delay: -.35 },
  { x: 16, y: 158, dx: 92, dy: -21, delay: -.85 },
];

export function ImageGenerationLoader({ complete = false }: { complete?: boolean }) {
  const id = useId();
  const reducedMotion = useReducedMotion();

  const [estimate, setEstimate] = useState(0);
  useEffect(() => {
    if (complete) return;
    const started = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - started;
      setEstimate(Math.min(94, Math.floor(95 * (1 - Math.exp(-elapsed / 35000)))));
    }, 250);
    return () => window.clearInterval(timer);
  }, [complete]);
  const progress = complete ? 100 : estimate;
  const mark = id + '-mark';
  const ink = id + '-ink';
  const clip = id + '-clip';
  const wave = id + '-wave';
  const dots = id + '-dots';
  const bot = id + '-bot';
  return <div className="ai-generation-loader" data-complete={complete} aria-hidden="true">
    <svg viewBox="0 0 320 260" className="ai-generation-loader-art" focusable="false">
      <defs>
        <ViolaBotGeometry id={bot}/>
        <linearGradient id={ink} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#a3a3a3"/><stop offset="1" stopColor="#858585"/>
        </linearGradient>
        <pattern id={dots} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="9" cy="9" r="4" fill="#939393"/>
        </pattern>
        <clipPath id={wave}>
          <motion.path className="ai-generation-water-level ai-generation-water-wave"
            initial={{ x: 0, y: logoFillLevel(0) }}
            animate={{ x: reducedMotion ? 0 : [0, -520], y: logoFillLevel(progress) }}
            transition={{
              x: { duration: reducedMotion ? 0 : 2.8, repeat: reducedMotion ? 0 : Infinity, ease: 'linear' },
              y: { duration: reducedMotion ? 0 : .2, ease: [.15, .55, .3, 1] },
            }}
            d="M-520 0 Q-390 -8 -260 0 T0 0 T260 0 T520 0 T780 0 T1040 0 V700 H-520Z"/>
        </clipPath>
        <g id={mark}>{logoPoints.map((points, index) => <polygon key={index} points={points}/>)}</g>
        <clipPath id={clip}>{logoPoints.map((points, index) => <polygon key={index} points={points}/>)}</clipPath>
      </defs>
      <g className="ai-generation-particles">
        {initialParticles.map(({ x, y, dx, dy, delay }, index) => <circle key={index} cx={x} cy={y} r={index % 3 === 0 ? 2.4 : 1.6} style={{ '--particle-x': dx + 'px', '--particle-y': dy + 'px', '--particle-delay': delay + 's' } as React.CSSProperties}/>)}
      </g>
      <g className="ai-generation-filling-mark" transform="translate(90 73.55) scale(.27)">
        <use href={'#' + mark} fill="none" stroke="#919191" strokeWidth="4" strokeOpacity=".65"/>
        <g clipPath={'url(#' + clip + ')'}>
          <g clipPath={'url(#' + wave + ')'}>
            <rect x="0" y="0" width="521" height="420" fill={'url(#' + ink + ')'} className="ai-generation-water-tint"/>
            <rect x="0" y="0" width="521" height="420" fill={'url(#' + dots + ')'} className="ai-generation-dot-fill"/>
          </g>
          <use href={'#' + mark} fill={'url(#' + ink + ')'} className="ai-generation-complete-fill"/>
        </g>
      </g>
      <g className="ai-generation-ready-bot" transform="translate(78.4 47.62) scale(.729)">
        <g className="ai-generation-ready-idle">
          <use href={'#' + bot}/>
          <g className="ai-generation-ready-eyes">
            <rect x="85" y="103" width="12" height="20" rx="6"/>
            <rect x="127" y="103" width="12" height="20" rx="6"/>
          </g>
          <g className="ai-generation-ready-badge">
            <circle cx="195" cy="194" r="17" fill="#161616" stroke="var(--bot-shade)" strokeWidth="1"/>
            <circle cx="195" cy="194" r="10" fill="var(--bot-primary)"/>
          </g>
        </g>
      </g>

    </svg>
    <span className="ai-generation-progress">{progress}%<small>{complete ? 'Ready' : 'Estimated'}</small></span>
  </div>;
}
