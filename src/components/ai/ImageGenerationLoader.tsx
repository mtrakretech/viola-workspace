import React, { useId } from 'react';
import './image-generation-loader.css';

// The original Viola mark, independent of the welcome screen's bot actors.
const markOutline = 'M520.04 43.31v208.34L261.06 418.21 0 251.65V43.31l123.41 81.01v71.3l137.65 89.8 136.54-89.8v-71.3Z';
const markCrown = '397.6,.02 397.6,124.32 261.06,214.68 123.41,124.32 123.41,0 261.06,86.62';
const particles = [
  { x: 34, y: 82, dx: 84, dy: 46, delay: -0.2 },
  { x: 68, y: 36, dx: 72, dy: 64, delay: -1.6 },
  { x: 196, y: 28, dx: -25, dy: 67, delay: -0.8 },
  { x: 288, y: 74, dx: -86, dy: 53, delay: -2.3 },
  { x: 298, y: 180, dx: -84, dy: -14, delay: -1.1 },
  { x: 248, y: 224, dx: -60, dy: -45, delay: -2.7 },
  { x: 60, y: 214, dx: 76, dy: -44, delay: -1.9 },
  { x: 22, y: 162, dx: 82, dy: -14, delay: -0.5 },
];

export function ImageGenerationLoader({ complete = false }: { complete?: boolean }) {
  const id = useId();
  const mark = id + '-mark';
  const ink = id + '-ink';
  const glow = id + '-glow';
  const clip = id + '-clip';
  const wave = id + '-wave';
  const dots = id + '-dots';
  return <div className="ai-generation-loader" data-complete={complete} aria-hidden="true">
    <svg viewBox="0 0 320 260" className="ai-generation-loader-art" focusable="false">
      <defs>
        <linearGradient id={ink} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#f8f2d8"/><stop offset=".52" stopColor="#dfd2a3"/><stop offset="1" stopColor="#a8996b"/>
        </linearGradient>
        <radialGradient id={glow}>
          <stop stopColor="#e5d6a5" stopOpacity=".14"/><stop offset="1" stopColor="#e5d6a5" stopOpacity="0"/>
        </radialGradient>
        <pattern id={dots} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="9" cy="9" r="4" fill="#eee2b8"/>
        </pattern>
        <clipPath id={wave}>
          <g className="ai-generation-water-level">
            <path className="ai-generation-water-wave" d="M-520 0 Q-390 -28 -260 0 T0 0 T260 0 T520 0 T780 0 T1040 0 V700 H-520Z"/>
          </g>
        </clipPath>
        <g id={mark}><path d={markOutline}/><polygon points={markCrown}/></g>
        <clipPath id={clip}><use href={'#' + mark}/></clipPath>
      </defs>
      <ellipse cx="160" cy="136" rx="138" ry="116" fill={'url(#' + glow + ')'} className="ai-generation-aura"/>
      <g className="ai-generation-particles">
        {particles.map(({ x, y, dx, dy, delay }, index) => <circle key={index} cx={x} cy={y} r={index % 3 === 0 ? 2.4 : 1.6} style={{ '--particle-x': dx + 'px', '--particle-y': dy + 'px', '--particle-delay': delay + 's' } as React.CSSProperties}/>)}
      </g>
      <g transform="translate(90 70) scale(.27)">
        <use href={'#' + mark} fill="none" stroke="#e8ddba" strokeWidth="4" strokeOpacity=".65"/>
        <g clipPath={'url(#' + clip + ')'}>
          <g clipPath={'url(#' + wave + ')'}>
            <rect x="0" y="0" width="521" height="420" fill={'url(#' + ink + ')'} className="ai-generation-water-tint"/>
            <rect x="0" y="0" width="521" height="420" fill={'url(#' + dots + ')'} className="ai-generation-dot-fill"/>
          </g>
          <use href={'#' + mark} fill={'url(#' + ink + ')'} className="ai-generation-complete-fill"/>
        </g>
      </g>
      <g className="ai-generation-wait-dots">
        {[0, 1, 2].map(index => <circle key={index} cx={148 + index * 12} cy="218" r="2.5" style={{ animationDelay: index * 180 + 'ms' }}/>) }
      </g>
    </svg>
  </div>;
}
