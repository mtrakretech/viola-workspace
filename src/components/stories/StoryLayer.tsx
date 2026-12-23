import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { haptic } from '../../lib/navigationHaptics';
import { workspaceRequest } from '../../lib/workspace-request';
import { StoryComposer } from './StoryComposer';
import { StoryViewer } from './StoryViewer';
import { message, uuid, type Draft, type Feed } from './stories';
import './stories.css';

export type StoryRequest = { mode: 'view' | 'add'; archive?: boolean; feed: Feed; person?: number; story?: number; box?: { x: number; y: number; width: number; height: number }; frame: Window; key: number };

const PART = 6 * 1024 * 1024;

async function publish(draft: Draft, progress: (value: number) => void) {
  const total = (draft.file?.size ?? 0) + (draft.sound?.file?.size ?? 0); let sent = 0;
  const send = async (file: Blob, kind: string) => {
    const upload = uuid();
    for (let offset = 0; offset < file.size; offset += PART) {
      const form = new FormData();
      const part = file.slice(offset, offset + PART);
      form.set('upload', upload); form.set('kind', kind); form.set('offset', String(offset)); form.set('size', String(file.size)); form.set('file', part, 'part');
      // A part can be sent again safely, so one lost connection does not lose the whole upload.
      for (let attempt = 0; ; attempt++) {
        try { await workspaceRequest('stories/upload', form); break; } catch (error) {
          const status = (error as { status?: number }).status;
          if (attempt >= 3 || (status && status < 500)) throw error;
          await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
        }
      }
      progress(Math.min(.95, (sent += part.size) / total));
    }
    return upload;
  };
  const upload = draft.file && await send(draft.file, draft.kind);
  const sound = draft.sound && { ...(draft.sound.track ? { track: draft.sound.track.id } : { upload: await send(draft.sound.file!, 'audio') }), ...(draft.sound.plays ? { seconds: draft.sound.plays } : {}), start: draft.sound.start, volume: draft.sound.volume, original: draft.sound.original };
  await workspaceRequest('stories', { kind: draft.kind, upload, caption: draft.caption, background: draft.kind === 'text' || draft.caption ? draft.background : undefined, extras: draft.extras, sound, hours: draft.hours, audience: draft.audience });
}

/** Lives in the shell, above the menu. Home sends the feed and hears back what changed. */
export function StoryLayer({ request, onIdle }: { request: StoryRequest; onIdle: () => void }) {
  const [mode, setMode] = useState<'view' | 'add' | null>(request.mode);
  const [failed, setFailed] = useState<{ draft: Draft; rest: Draft[]; error: string } | null>(null);
  const busy = useRef(false);
  const [open, setOpen] = useState(true); // false once it starts to go away, so Home is there again
  const tell = useCallback((data: object) => { try { request.frame.postMessage(data, window.location.origin); } catch { /* Home was reloaded. */ } }, [request.frame]);
  useEffect(() => { setOpen(true); setMode(request.mode); if (request.mode === 'view') setFailed(null); }, [request.key, request.mode]);

  const done = () => { setMode(null); if (!busy.current) onIdle(); };
  const post = async (first: Draft, more: Draft[] = failed?.rest ?? []) => {
    if (busy.current) return;
    busy.current = true;
    const queue = [first, ...more]; let at = 0;
    setMode(null); setFailed(null);
    tell({ type: 'viola:story-progress', value: 0 });
    try {
      for (; at < queue.length; at++) {
        const draft = queue[at];
        await publish(draft, value => tell({ type: 'viola:story-progress', value: (at + value) / queue.length }));
        if (draft.url) URL.revokeObjectURL(draft.url);
        if (draft.sound) URL.revokeObjectURL(draft.sound.url);
      }
      haptic('success');
      busy.current = false;
      onIdle();
    } catch (error) {
      busy.current = false;
      // The one that failed opens again; the ones after it follow when it is posted.
      setFailed({ draft: queue[at], rest: queue.slice(at + 1), error: message(error) });
      setOpen(true); setMode('add');
    } finally {
      tell({ type: 'viola:story-progress', value: null });
      tell({ type: 'viola:stories-changed' });
    }
  };

  // Home under the story does not have to be laid out again for every step of the keyboard, nor its snow drawn.
  const root = open && mode ? 1 : 0;
  useEffect(() => {
    const shell = document.getElementById('root');
    if (!root || !shell || !CSS.supports('content-visibility', 'hidden')) return;
    const timer = window.setTimeout(() => { shell.style.height = `${shell.offsetHeight}px`; shell.style.contentVisibility = 'hidden'; }, 420);
    return () => { window.clearTimeout(timer); shell.style.contentVisibility = shell.style.height = ''; };
  }, [root]);
  if (!mode) return null;
  return createPortal(mode === 'view'
    ? <StoryViewer key={request.key} request={request} tell={tell} onLeave={() => setOpen(false)} onClose={done} onAdd={() => setMode('add')} />
    : <StoryComposer key={`${request.key}-${failed ? 'retry' : 'new'}`} feed={request.feed} draft={failed?.draft} error={failed?.error} onLeave={() => setOpen(false)} onPost={post} onClose={done} />, document.body);
}
