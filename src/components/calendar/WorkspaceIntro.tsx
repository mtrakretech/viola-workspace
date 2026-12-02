import React, { useId, useState } from 'react';
import './workspace-intro.css';
const messages = ['Ideas start here.', 'Let’s create something bold.', 'Made with Viola.', 'Your next big idea?', 'Create. Connect. Inspire.', 'A little creative magic.'];
const welcomeMessages = [
  'Welcome to Viola Agency',
  'Meet other creative minds.',
  'Workspace for creative minds to connect',
];

// Each row contains successive drawn expressions. Only complete sprite columns are used.
const faceRows = [[25,152],[193,152],[362,158],[536,160],[708,158],
  [872,170],[1047,145],[1200,135],[1338,137],[1480,139]];
const frameColumns = [22, 179, 334, 489, 644, 799];
const expressionSequences = [
  [1,2,3,2,1],
  [1,2,3,3,2,1],
  [1,2,2,3,2,1],
  [1,2,3,2,3,2,1],
  [1,2,3,3,2,1],
  [1,2,3,2,1,2,1],
  [1,2,2,3,2,1],
  [1,2,3,2,1],
  [1,2,3,3,2,1],
  [1,2,3,2,3,2,1],
];

function CharacterAvatar({ variant, duration, delay }: { variant: number; duration: number; delay: number }) {
  const [top, height] = faceRows[variant];
  const clipId = useId().replace(/:/g, "");
  const frames = expressionSequences[variant];
  const frameStep = (0.10 + (variant % 4) * 0.012) / duration;
  const start = 0.25 + (variant % 4) * 0.08;
  const keyTimes = [...frames.map((_, index) => index === 0 ? 0 : start + (index - 1) * frameStep), 1];
  return (
    <span className={'viola-intro-avatar memoji-avatar character-' + variant} aria-hidden="true">
      <span className="viola-face-frames">
        <svg className="viola-face-sequence" viewBox={`0 ${top} 150 ${height}`}>
          <defs><clipPath id={clipId}><rect x="0" y={top} width="150" height={height} /></clipPath></defs>
          <g clipPath={`url(#${clipId})`}>
          <image href="/images/intro/happy-sequence.webp" x="-179" width="971" height="1619">
            <animate attributeName="x" values={[...frames, frames[0]].map(frame => -frameColumns[frame]).join(";")}
              keyTimes={keyTimes.join(";")}
              dur={`${duration}s`} begin={`${delay}s`}
              repeatCount="indefinite" calcMode="discrete" />
          </image>
          </g>
        </svg>
      </span>
    </span>
  );
}
export function WorkspaceIntro({ returning, loading, onContinue }: { returning: boolean; loading: boolean; onContinue: () => void }) {
  const [timings] = useState(() => Array.from({ length: 10 }, () => ({
    duration: 2.8 + Math.random() * 2.4,
    delay: -Math.random() * 6,
  })));
  return <main className="viola-intro" data-appearance-shell="authentication">
    <section className="viola-intro-conversations" aria-label="Creative conversations at Viola">
      {[0,1].map(row => <div className={'viola-intro-track row-'+row} key={row}>{[0,1].map(copy => <div className="viola-intro-group" key={copy} aria-hidden={copy === 1 || undefined}>{[...messages.slice(row*3,row*3+3), ...messages.slice(row*3,row*3+3)].map((message,index) => <div className={'viola-intro-conversation '+((index+row)%2 ? 'avatar-below' : 'avatar-above')} key={message+index}><CharacterAvatar variant={(index + row * 5) % 10} {...timings[(index + row * 5) % 10]} /><span className="viola-intro-bubble">{message}</span></div>)}</div>)}</div>)}
    </section>
    <section className="viola-intro-copy">
      <h1 className="viola-intro-brand"><img src="/images/viola-bot-mark.png" alt=""/>Viola Workspace</h1>
      {returning ? <p>A workspace for creative minds to connect.</p> : (
        <p className="viola-intro-welcome">
          <span className="sr-only">{welcomeMessages[0]}</span>
          {welcomeMessages.map(message => <span key={message} aria-hidden="true">{message}</span>)}
        </p>
      )}
      <button type="button" disabled={loading} onClick={onContinue}>
        {loading ? 'Opening Workspace…' : returning ? 'Open Workspace' : 'Create account'}
      </button>
    </section>
  </main>;
}
