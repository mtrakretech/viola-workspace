import { useEffect, useState } from 'react';

const prompts = [
  'What can I help you with?',
  'Bring your ideas to life.',
  'Create something with Viola Ai',
  'Creative Viola',
];

type Frame = { index: number; length: number; deleting: boolean };
export function nextTypewriterFrame(frame: Frame, texts: readonly string[]): Frame {
  if (frame.deleting) return frame.length > 0
    ? { ...frame, length: frame.length - 1 }
    : { index: (frame.index + 1) % texts.length, length: 0, deleting: false };
  return frame.length < texts[frame.index].length
    ? { ...frame, length: frame.length + 1 }
    : { ...frame, deleting: true };
}

export function TypewriterText() {
  const [frame, setFrame] = useState<Frame>({ index: 0, length: 0, deleting: false });
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(preference.matches);
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const full = frame.length === prompts[frame.index].length;
    const delay = frame.deleting ? 35 : full ? 2200 : frame.length === 0 ? 300 : 75;
    const timer = window.setTimeout(() => setFrame(current => nextTypewriterFrame(current, prompts)), delay);
    return () => window.clearTimeout(timer);
  }, [frame, reducedMotion]);

  return <h2 className="ai-typewriter-heading" aria-label={prompts[0]}>
    <span className="ai-typewriter-layout" aria-hidden="true">
      {prompts.map(text => <span key={text} className="ai-typewriter-reserve">{text}<span className="ai-typewriter-cursor">|</span></span>)}
      <span className="ai-typewriter-visible">{reducedMotion ? prompts[0] : prompts[frame.index].slice(0, frame.length)}{!reducedMotion && <span className="ai-typewriter-cursor">|</span>}</span>
    </span>
  </h2>;
}
