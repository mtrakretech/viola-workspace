import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { haptic } from '../../lib/navigationHaptics';
import { workspaceRequest } from '../../lib/workspace-request';
import { StoryComposer } from './StoryComposer';
import { StoryViewer } from './StoryViewer';
import { message, uuid, type Draft, type Feed } from './stories';
import './stories.css';

export type StoryRequest = { mode: 'view' | 'add'; feed: Feed; person?: number; box?: { x: number; y: number; width: number; height: number }; frame: Window; key: number };

const PART = 6 * 1024 * 1024;

async function publish(draft: Draft, progress: (value: number) => void) {
  let upload: string | undefined;
  if (draft.file) {
    upload = uuid();
    const size = draft.file.size;
    for (let offset = 0; offset < size; offset += PART) {
      const form = new FormData();
      const part = draft.file.slice(offset, offset + PART);
      form.set('upload', upload); form.set('kind', draft.kind); form.set('offset', String(offset)); form.set('size', String(size)); form.set('file', part, 'part');
      // A part can be sent again safely, so one lost connection does not lose the whole upload.
      for (let attempt = 0; ; attempt++) {
        try { await workspaceRequest('stories/upload', form); break; } catch (error) {
          const status = (error as { status?: number }).status;
          if (attempt >= 3 || (status && status < 500)) throw error;
          await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
        }
      }
      progress(Math.min(.95, (offset + part.size) / size));
    }
  }
  await workspaceRequest('stories', { kind: draft.kind, upload, caption: draft.caption, background: draft.kind === 'text' || draft.caption ? draft.background : undefined, extras: draft.extras, hours: draft.hours, audience: draft.audience });
}

/** Lives in the shell, above the menu. Home sends the feed and hears back what changed. */
export function StoryLayer({ request, onIdle }: { request: StoryRequest; onIdle: () => void }) {
  const [mode, setMode] = useState<'view' | 'add' | null>(request.mode);
  const [failed, setFailed] = useState<{ draft: Draft; error: string } | null>(null);
  const busy = useRef(false);
  const tell = useCallback((data: object) => { try { request.frame.postMessage(data, window.location.origin); } catch { /* Home was reloaded. */ } }, [request.frame]);
  useEffect(() => { setMode(request.mode); if (request.mode === 'view') setFailed(null); }, [request.key, request.mode]);

  const done = () => { setMode(null); if (!busy.current) onIdle(); };
  const post = async (draft: Draft) => {
    if (busy.current) return;
    busy.current = true;
    setMode(null); setFailed(null);
    tell({ type: 'viola:story-progress', value: 0 });
    try {
      await publish(draft, value => tell({ type: 'viola:story-progress', value }));
      haptic('success');
      if (draft.url) URL.revokeObjectURL(draft.url);
      busy.current = false;
      onIdle();
    } catch (error) {
      busy.current = false;
      setFailed({ draft, error: message(error) });
      setMode('add');
    } finally {
      tell({ type: 'viola:story-progress', value: null });
      tell({ type: 'viola:stories-changed' });
    }
  };

  if (!mode) return null;
  return createPortal(mode === 'view'
    ? <StoryViewer key={request.key} request={request} tell={tell} onClose={done} onAdd={() => setMode('add')} />
    : <StoryComposer key={`${request.key}-${failed ? 'retry' : 'new'}`} feed={request.feed} draft={failed?.draft} error={failed?.error} onPost={post} onClose={done} />, document.body);
}
