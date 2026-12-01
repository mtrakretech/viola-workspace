import { useId } from 'react';

export function WelcomeBot() {
  const geometryId = useId();
  const shape = <svg viewBox="0 0 224 224" className="viola-chevron-svg" aria-hidden="true"><use href={'#' + geometryId} /></svg>;
  return <div className="viola-bot-stage viola-bot-stage-v2" role="img" aria-label="Viola multi-agent animation" style={{ '--section-bg': 'var(--ui-color-16b4b4d046, #0e0e0e)' } as React.CSSProperties}>
    <svg width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }} aria-hidden="true"><defs>
      <ViolaBotGeometry id={geometryId}/>
    </defs></svg>
    <div className="viola-glow viola-glow-gold" />
    <div className="viola-glow viola-glow-ocean" />
    <div className="viola-grid-ring ring-tl" /><div className="viola-grid-ring ring-tr" />
    <div className="viola-grid-ring ring-bl" /><div className="viola-grid-ring ring-br" />
    <div className="viola-pill pill-1"><span>Viola Ai</span></div>
    <div className="viola-pill pill-2"><span>Viola Agency</span></div>
    <div className="viola-pill pill-3"><span>Creative Viola</span></div>
    <div className="viola-pill pill-4"><span>Viola Clients</span></div>
    {['purple', 'red', 'orange'].map(color => <div key={color} className={'viola-actor actor-' + color}>
      {shape}<div className="viola-visor-clip"><div className={'viola-eyes eyes-' + color}><i /><i /></div></div>
    </div>)}
    <div className="viola-actor actor-hero">
      <div className="viola-surface surface-gold">{shape}</div>
      <div className="viola-surface surface-working">{shape}</div>
      <div className="viola-surface surface-teal">{shape}</div>
      <div className="viola-visor-clip"><div className="viola-eyes eyes-hero"><i /><i /></div></div>
      <div className="viola-badge badge-green"><span /></div>
      <div className="viola-badge badge-wave"><div className="badge-wave-core"><b /><b /><b /></div></div>
    </div>
  </div>;
}

export function ViolaBotGeometry({ id }: { id: string }) {
  return <g id={id}>
        <path d="M56 70 112 102 168 70V120L112 154 56 120Z" fill="#121318" />
        <path d="M58 73 112 103 166 73V94L112 124 58 94Z" fill="rgba(255,255,255,0.05)" />
        <path d="M58 28 112 60 166 28V72L112 102 58 72Z" fill="var(--c-mid, #E2C896)" />
        <path d="M58 28 112 60V102L58 72Z" fill="var(--c-light, #F7E7C4)" fillOpacity="0.4" />
        <path d="M58 66 112 96 166 66V72L112 102 58 72Z" fill="var(--c-dark, #B79962)" />
        <path d="M16 52 58 78V118L112 151 166 118V78L208 52V130L112 198 16 130Z" fill="var(--c-mid, #E2C896)" />
        <path d="M16 52 58 78V118L112 151V198L16 130Z" fill="var(--c-light, #F7E7C4)" fillOpacity="0.34" />
        <path d="M16 121 112 189 208 121V130L112 198 16 130Z" fill="var(--c-dark, #B79962)" />
      </g>;
}
