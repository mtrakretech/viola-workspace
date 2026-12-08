import { WorkspaceFrame } from '../common/WorkspaceFrame';
import React, { useEffect, useRef, useState } from 'react';

const sections: Record<string, string> = {
  calendar: 'calendar', spaces: 'spaces', dashboard: 'dashboard', production: 'production-team',
  reports: 'reports', clients: 'clients', 'activity-log': 'activity-logs', 'telegram-settings': 'settings/telegram', users: 'users', roles: 'roles', 'calendar-settings': 'settings',
};

export function ClientsCalendarIntegration({ section = 'calendar', toolTitle, onBack, active = true }: { active?: boolean; section?: string; toolTitle?: string; onBack?: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (section !== 'dashboard') return;
    function onReady(event: MessageEvent) {
      if (event.origin === window.location.origin && event.source === container.current?.querySelector('iframe')?.contentWindow && event.data?.type === 'viola:dashboard-ready') setReady(true);
    }
    window.addEventListener('message', onReady);
    return () => window.removeEventListener('message', onReady);
  }, [section]);
  useEffect(() => {
    if (section !== 'dashboard' || ready) return;
    const timer = window.setTimeout(() => setSlow(true), 10000);
    return () => window.clearTimeout(timer);
  }, [section, ready, attempt]);
  const editorObserver = useRef<MutationObserver | null>(null);
  useEffect(() => () => editorObserver.current?.disconnect(), []);
  const syncSpaceEditor = (frame: HTMLIFrameElement) => {
    editorObserver.current?.disconnect();
    try {
      const doc = frame.contentDocument;
      if (!doc?.body) return;
      const update = () => {
        frame.dataset.spaceEditorOpen = String(!!doc.querySelector('.space-shell'));
      };
      update();
      editorObserver.current = new MutationObserver(update);
      editorObserver.current.observe(doc.body, { childList: true, subtree: true });
    } catch { /* Cross-origin frames keep their own navigation. */ }
  };
  const syncActivity = () => {
    const frame = container.current?.querySelector('iframe');
    try {
      const doc = frame?.contentDocument;
      if (!doc) return;
      const previous = doc.documentElement.dataset.workspaceActive;
      doc.documentElement.dataset.workspaceActive = String(active);
      if (active && previous === 'false') doc.defaultView?.dispatchEvent(new Event('workspace:resume'));
    } catch { /* Cross-origin frames manage their own activity. */ }
  };
  useEffect(syncActivity, [active]);
  const lastSection = useRef(section);
  const initialPath = useRef<string | null>(null);
  if (lastSection.current !== section) { lastSection.current = section; initialPath.current = null; }
  if (initialPath.current === null) {
    const prefix = '/clients-calendar/' + (sections[section] || 'calendar');
    try {
      const path = sessionStorage.getItem('viola_calendar_current_path');
      initialPath.current = path && (path === prefix || path.startsWith(prefix + '/') || path.startsWith(prefix + '?') || path.startsWith(prefix + '#')) ? path : prefix;
    } catch { initialPath.current = prefix; }
  }
  return <div ref={container} className="relative flex min-h-0 min-w-0 flex-1 flex-col">
    {section === 'dashboard' && !ready && <div className="pointer-events-none absolute inset-x-0 top-1/3 z-10 flex flex-col items-center gap-3 px-4 text-center text-zinc-300">
      <p role="status">{slow ? 'The dashboard is taking longer than usual.' : 'Loading dashboard…'}</p>
      {slow && <button className="pointer-events-auto rounded-full border border-white/30 bg-zinc-900 px-4 py-2" type="button" onClick={() => { setSlow(false); setAttempt(value => value + 1); }}>Retry dashboard</button>}
    </div>}
    <WorkspaceFrame onLoad={event => { syncActivity(); syncSpaceEditor(event.currentTarget); if (section === 'dashboard' && event.currentTarget.contentDocument?.querySelector('.workspace-dashboard')) setReady(true); try { const win = event.currentTarget.contentWindow; if (win && win.location.origin === window.location.origin && win.location.pathname.startsWith('/clients-calendar/')) sessionStorage.setItem('viola_calendar_current_path', win.location.pathname + win.location.search + win.location.hash); } catch {} }} key={section + ':' + attempt} title={toolTitle || "Clients Calendar"} onBack={onBack} src={(() => { const url = new URL(initialPath.current!, window.location.origin); url.searchParams.set('workspace_embed', '1'); return url.pathname + url.search + url.hash; })()}
    className="h-full min-h-0 w-full flex-1 border-0 bg-[#0c0c0c]" data-ui-title="copy-0ab6c6ee0cc0" /></div>;
}
