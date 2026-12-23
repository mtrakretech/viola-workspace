import { Camera, Eye, Heart, MoreHorizontal, Music, X } from 'lucide-react';
import { Face } from './StoryShare';
import { Drawing, Stickers } from './StoryStickers';
import { StoryWords } from './StoryWords';
import { ago, gradient, mediaUrl, type Person, type Story } from './stories';
import { readWords } from './words';

/** The name with the time right after it; where it came from and its song stand below. */
export function StoryTitle({ person, story, when, onSong }: { person: Person; story: Story; when?: string; onSong?: () => void }) {
  const notes = [story.extras?.from && <>from <bdi>{story.extras.from.name}</bdi></>, story.clients && 'Clients', story.hidden && 'Hidden'].filter(Boolean);
  const song = story.extras?.song;
  const tune = song && <><Music size={12} /><bdi>{song.title}</bdi><span>· <bdi>{song.artist}</bdi></span></>;
  return <div>
    <div className="st-name"><strong dir="auto">{person.mine ? 'Your story' : person.name}</strong><small>{when ?? ago(story.created_at)}</small></div>
    {notes.length > 0 && <small>{notes.map((note, index) => <span key={index}>{index > 0 && ' · '}{note}</span>)}</small>}
    {song && (onSong ? <button type="button" className="st-tune" aria-label={`Song: ${song.title} by ${song.artist}`} onClick={onSong}>{tune}</button> : <span className="st-tune">{tune}</span>)}
  </div>;
}

/** The neighbour on the other side of the cube: the same picture as the player, without anything that runs. */
export function StoryFace({ person, story, picture, when, canReply, ref }: { person: Person; story: Story; picture?: { url?: string; fit?: 'cover' | 'contain' }; when?: string; canReply: boolean; ref: React.Ref<HTMLDivElement> }) {
  const words = readWords(story.background);
  const source = picture?.url ?? (story.status === 'ready' ? (story.kind === 'photo' ? story.media : story.poster) : null);
  const at = person.stories.indexOf(story);
  return <div ref={ref} className="st-stage st-beside" aria-hidden="true" inert>
    <div className="st-frame"><div className="st-media" style={story.kind === 'text' ? { background: gradient(story.background) } : undefined}>
      {story.kind !== 'text' && source && <img src={picture?.url ?? mediaUrl(source)} alt="" decoding="sync" draggable={false} style={{ objectFit: picture?.fit ?? 'cover' }} />}
      {words && story.caption && <StoryWords text={story.caption} words={words} tags={story.extras?.tags} />}
      <Drawing lines={story.extras?.lines} /><Stickers stickers={story.extras?.stickers} />
      {!words && story.caption && <p dir="auto" className={story.kind === 'text' ? 'st-text' : 'st-caption'}>{story.caption}</p>}
    </div>
      <div className="st-top"><div className="st-lines">{person.stories.map((item, index) => <span key={item.id}><i style={{ transform: `scaleX(${index < at ? 1 : 0})` }} /></span>)}</div>
        <div className="st-person"><Face person={person} size={36} /><StoryTitle person={person} story={story} when={when} /><span className="st-icon"><X size={28} strokeWidth={1.75} /></span></div></div></div>
    <footer className="st-bar">{person.mine ? <><span className="st-action"><Eye size={24} />Activity</span><span className="st-space" />{!when && <span className="st-action"><Camera size={24} />Add</span>}<span className="st-action"><MoreHorizontal size={24} />More</span></>
      : canReply && <><span className="st-reply"><span>Comment on story…</span></span><span className="st-icon st-like" aria-pressed={Boolean(story.emoji)}>{story.emoji && story.emoji !== '❤️' ? <span>{story.emoji}</span> : <Heart size={28} strokeWidth={1.75} />}</span></>}</footer>
  </div>;
}
