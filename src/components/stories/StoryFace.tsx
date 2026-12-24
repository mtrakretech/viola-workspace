import { useEffect, useRef } from 'react';
import { Eye, Heart, MoreHorizontal, Music, Send, X } from 'lucide-react';
import { Face } from './StoryShare';
import { Drawing, Stickers } from './StoryStickers';
import { StoryWords } from './StoryWords';
import { ago, gradient, mediaUrl, type Person, type Story } from './stories';
import { readWords } from './words';

/** One line for each story: watched ones are white, the one on screen is blue. */
export function StoryLines({ person, at, line }: { person: Person; at: number; line?: React.Ref<HTMLElement> }) {
  return <div className="st-glass st-lines" aria-hidden="true">{person.stories.map((item, index) => <span key={item.id} className={index === at ? 'is-on' : undefined}><i key={index === at ? `on-${item.id}` : 'off'} ref={index === at ? line : undefined} style={{ transform: `scaleX(${index < at ? 1 : 0})` }} /></span>)}</div>;
}

/** Whose story it is, and below the name how old it is and where it came from. */
export function StoryTitle({ person, story, when }: { person: Person; story: Story; when?: string }) {
  const notes = [when ?? ago(story.created_at), story.extras?.from && <>from <bdi>{story.extras.from.name}</bdi></>, story.clients && 'Clients', story.hidden && 'Hidden'].filter(Boolean);
  return <div className="st-title"><strong dir="auto">{person.mine ? 'Your story' : person.name}</strong>
    <small>{notes.map((note, index) => <span key={index}>{index > 0 && ' · '}{note}</span>)}</small></div>;
}

/** Only the name of the song; a tap opens who made it and its licence, which must stay one tap away (CC BY). */
export function StoryTune({ story, onSong }: { story: Story; onSong?: () => void }) {
  const song = story.extras?.song;
  if (!song) return null;
  const tune = <><Music size={13} /><bdi>{song.title}</bdi></>;
  return onSong ? <button type="button" className="st-glass st-tune" aria-label={`Song: ${song.title} by ${song.artist}`} onClick={onSong}>{tune}</button> : <span className="st-glass st-tune">{tune}</span>;
}

/**
 * Screens are taller than a story. The colours at the top and bottom edge of the picture go on into the rest: drawn once
 * in a few pixels and stretched, which is as soft as a blur but costs nothing while the story plays.
 */
export function StoryGlow({ source, film }: { source?: string | null; film?: React.RefObject<HTMLVideoElement | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const paint = canvas.current?.getContext('2d');
    if (!paint) return;
    const draw = (from: CanvasImageSource, width: number, height: number, strength: number) => {
      const edge = height * .06; paint.globalAlpha = strength; paint.imageSmoothingQuality = 'high';
      paint.drawImage(from, 0, 0, width, edge, 0, 0, 9, 8); paint.drawImage(from, 0, height - edge, width, edge, 0, 8, 9, 8);
    };
    let active = true; let playing = false;
    if (source) {
      const image = new Image();
      image.onload = () => { if (!active || playing) return; paint.clearRect(0, 0, 9, 16); draw(image, image.naturalWidth, image.naturalHeight, 1); };
      image.src = source;
    } else paint.clearRect(0, 0, 9, 16);
    // A video changes, so its colours follow softly: five drawings a second of these few pixels.
    const timer = film && window.setInterval(() => {
      const item = film.current;
      if (!item || item.readyState < 2 || item.paused || document.hidden) return;
      draw(item, item.videoWidth, item.videoHeight, playing ? .3 : 1); playing = true;
    }, 200);
    return () => { active = false; window.clearInterval(timer); };
  }, [source, film]);
  return <canvas ref={canvas} className="st-glow" width={9} height={16} aria-hidden="true" />;
}

/** The neighbour on the other side of the cube: the same picture as the player, without anything that runs. */
export function StoryFace({ person, story, picture, when, canReply, canReact, ref }: { person: Person; story: Story; picture?: { url?: string; fit?: 'cover' | 'contain' }; when?: string; canReply: boolean; canReact: boolean; ref: React.Ref<HTMLDivElement> }) {
  const words = readWords(story.background);
  const source = picture?.url ?? (story.status === 'ready' ? (story.kind === 'photo' ? story.media : story.poster) : null);
  const address = source && (picture?.url ?? mediaUrl(source));
  const back = story.kind === 'text' ? { background: gradient(story.background) } : undefined;
  return <div ref={ref} className="st-stage st-beside" aria-hidden="true" inert>
    <div className="st-frame" style={back}>{story.kind !== 'text' && <StoryGlow source={address} />}
      <div className="st-canvas"><div className="st-media">
        {story.kind !== 'text' && address && <img src={address} alt="" decoding="sync" draggable={false} style={{ objectFit: picture?.fit ?? 'cover' }} />}
        {words && story.caption && <StoryWords text={story.caption} words={words} tags={story.extras?.tags} />}
        <Drawing lines={story.extras?.lines} /><Stickers stickers={story.extras?.stickers} />
        {!words && story.caption && <p dir="auto" className={story.kind === 'text' ? 'st-text' : 'st-caption'}>{story.caption}</p>}
      </div></div>
      <div className="st-top"><StoryLines person={person} at={person.stories.indexOf(story)} /><span className="st-glass st-round"><X size={22} strokeWidth={1.75} /></span></div>
      <StoryTune story={story} /></div>
    <footer className="st-bar"><div className="st-glass st-who"><Face person={person} size={30} /><StoryTitle person={person} story={story} when={when} /></div>
      {person.mine ? <div className="st-glass st-acts"><span className="st-icon"><Eye size={24} strokeWidth={1.75} /></span><span className="st-icon"><MoreHorizontal size={24} /></span></div>
        : <div className="st-glass st-acts">{canReact && <span className="st-icon st-like" aria-pressed={Boolean(story.emoji)}>{story.emoji && !story.emoji.startsWith('❤') ? <span>{story.emoji}</span> : <Heart size={24} strokeWidth={1.75} />}</span>}<span className="st-icon"><Send size={22} strokeWidth={1.75} /></span>{canReply && <span className="st-blue">Reply</span>}</div>}</footer>
  </div>;
}
