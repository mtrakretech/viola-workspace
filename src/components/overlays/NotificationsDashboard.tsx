import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Bell, CheckCircle2, Clock3, Send, Users, UserRound, Building2, Volume2, X } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { notificationSounds, playNotificationSound, unlockNotificationAudio, type NotificationSound } from '../../notifications/sounds';

type Audience = 'everyone' | 'employees' | 'clients';
type Campaign = { id: string | number; title: string; message?: string; body?: string; audience: Audience; sound?: NotificationSound; createdAt: string; recipient_count?: number; status?: 'Draft' | 'Sent' };

const audienceLabels: Record<Audience, string> = { everyone: 'All workspace users', employees: 'Employees', clients: 'Clients' };

export function NotificationsDashboard({ onExit }: { onExit: () => void }) {
  const [reminderSettings, setReminderSettings] = useState({ title: 'Calendar reminder', message: '{client} · {note}', sound: 'chime', push: true });
  const [reminderSettingsReady, setReminderSettingsReady] = useState(false);
  const [reminderStatus, setReminderStatus] = useState('');
  const [savingReminderSettings, setSavingReminderSettings] = useState(false);
  useEffect(() => { let active = true; workspaceRequest('notifications/reminder-settings').then(data => { if (active) { setReminderSettings(data); setReminderSettingsReady(true); } }).catch(error => { if (active) setReminderStatus(error.message); }); return () => { active = false; }; }, []);
  const [audience, setAudience] = useState<Audience>('everyone');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sound, setSound] = useState<NotificationSound>('chime');
  const [soundError, setSoundError] = useState('');
  const [campaigns, setCampaigns] = useState<Campaign[]>(() => {
    try { const saved = localStorage.getItem('viola_notification_campaign_drafts'); return saved ? JSON.parse(saved) : []; } catch { return []; }
  });
  const [savedMessage, setSavedMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const attempt = useRef<{ content: string; id: string } | null>(null);

  useEffect(() => {
    let active = true;
    workspaceRequest('notifications/campaigns').then(data => {
      if (!active || !Array.isArray(data.items)) return;
      const sent = data.items.map((item: any) => ({ id: item.id, title: item.title, message: item.body, audience: item.audience, sound: item.sound, createdAt: item.created_at, recipient_count: item.recipient_count, status: 'Sent' as const }));
      setCampaigns(previous => [...previous.filter(item => item.status !== 'Sent' && !sent.some((campaign: Campaign) => campaign.title === item.title && campaign.message === item.message)), ...sent].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setReady(true);
    }).catch(error => {
      if (active) { setFailed(true); setSavedMessage(error instanceof Error ? error.message : 'Could not load announcements.'); }
    });
    return () => { active = false; };
  }, []);

  const previewSound = async () => {
    setSoundError('');
    try {
      await unlockNotificationAudio();
      if (!playNotificationSound(sound)) setSoundError('Your browser couldn’t play this sound.');
    } catch {
      setSoundError('Your browser couldn’t play this sound.');
    }
  };

  const saveDraft = () => {
    if (!title.trim() || !message.trim()) return;
    const next = [{ id: `draft-${Date.now()}`, title: title.trim(), message: message.trim(), audience, sound, createdAt: new Date().toISOString() }, ...campaigns];
    setCampaigns(next);
    try { localStorage.setItem('viola_notification_campaign_drafts', JSON.stringify(next.filter(item => item.status !== 'Sent'))); } catch { /* Keep this session usable if browser storage is unavailable. */ }
    setFailed(false);
    setSavedMessage('Draft saved on this device. No notification was sent.');
  };

  const sendAnnouncement = async () => {
    if (!title.trim() || !message.trim() || sending || !ready) return;
    setSending(true);
    setFailed(false);
    setSavedMessage('');
    try {
      const data = { title: title.trim(), message: message.trim(), audience, sound };
      const content = JSON.stringify(data);
      if (attempt.current?.content !== content) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 15) | 64;
        bytes[8] = (bytes[8] & 63) | 128;
        const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
        attempt.current = { content, id: [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-') };
      }
      const result = await workspaceRequest('notifications/send', { ...data, requestId: attempt.current.id });
      attempt.current = null;
      const sent: Campaign = { id: result.id, ...data, createdAt: new Date().toISOString(), recipient_count: result.recipientCount, status: 'Sent' };
      setCampaigns(previous => [sent, ...previous.filter(item => item.status === 'Sent' ? item.id !== sent.id : item.title !== sent.title || item.message !== sent.message)]);
      try {
        const drafts = JSON.parse(localStorage.getItem('viola_notification_campaign_drafts') || '[]').filter((item: Campaign) => item.title !== sent.title || item.message !== sent.message);
        localStorage.setItem('viola_notification_campaign_drafts', JSON.stringify(drafts));
      } catch { /* Sending remains successful if local draft cleanup fails. */ }
      setTitle(''); setMessage('');
      setSavedMessage(`Posted to ${result.recipientCount} workspace inboxes.${result.queuedDevices == null ? '' : ` Device alerts queued: ${result.queuedDevices}.`}`);
      window.dispatchEvent(new Event('viola:refresh-notifications'));
    } catch (error) {
      setFailed(true);
      setSavedMessage(error instanceof Error ? error.message : 'Could not send announcement.');
    } finally { setSending(false); }
  };

  return <div className="calendar-notification-dashboard flex-1 min-h-0 overflow-y-auto px-[var(--workspace-gutter)] pt-24 pb-28 space-y-5">
    <div className="flex justify-end"><button type="button" onClick={onExit} aria-label="Exit notifications" title="Exit notifications" className="grid size-10 place-items-center rounded-xl border border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10"><X size={20} /></button></div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {[
        { label: 'Audience groups', value: '3', icon: Users, detail: 'Employees · clients · everyone' },
        { label: 'Delivery channels', value: 'Web + PWA', icon: Send, detail: 'Inbox active · device alerts opt-in' },
        { label: 'Drafts', value: String(campaigns.filter(item => item.status !== 'Sent').length), icon: Clock3, detail: 'Saved in this browser' },
      ].map(item => <section key={item.label} className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-4">
        <div className="flex items-center justify-between text-zinc-500"><span className="text-xs">{item.label}</span><item.icon size={17} /></div>
        <div className="mt-2 text-2xl font-semibold">{item.value}</div><p className="mt-1 text-[11px] text-zinc-500">{item.detail}</p>
      </section>)}
    </div>

    <section className="rounded-2xl border border-rose-300/20 bg-rose-300/5 p-5 space-y-4">
      <div><h2 className="font-semibold">Reminder notifications</h2><p className="mt-1 text-xs text-zinc-400">Configure what the assigned user receives. Inbox delivery is always enabled. Device alerts require each device’s permission.</p></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="text-xs space-y-2">Notification title<input className="block w-full rounded-xl border border-white/15 bg-transparent p-3" maxLength={120} value={reminderSettings.title} onChange={e => setReminderSettings(s => ({ ...s, title: e.target.value }))} /></label>
        <label className="text-xs space-y-2">Sound<select className="block w-full rounded-xl border border-white/15 bg-zinc-900 p-3" value={reminderSettings.sound} onChange={e => setReminderSettings(s => ({ ...s, sound: e.target.value }))}>{Object.entries(notificationSounds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      </div>
      <label className="block text-xs space-y-2">Message template<textarea className="block w-full rounded-xl border border-white/15 bg-transparent p-3" maxLength={1000} rows={2} value={reminderSettings.message} onChange={e => setReminderSettings(s => ({ ...s, message: e.target.value }))} /></label>
      <p className="text-xs text-zinc-400">Available fields: {'{client}, {note}, {employee}, {date}, {time}'}. Reminders disappear five minutes after delivery.</p>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reminderSettings.push} onChange={e => setReminderSettings(s => ({ ...s, push: e.target.checked }))} /> Send to all subscribed devices belonging to the assigned user</label>
      <button type="button" disabled={!reminderSettingsReady || savingReminderSettings} className="rounded-xl bg-[var(--workspace-primary,#f4e8be)] px-4 py-2 text-sm font-semibold text-zinc-950 disabled:opacity-50" onClick={async () => { setSavingReminderSettings(true); setReminderStatus(''); try { setReminderSettings(await workspaceRequest('notifications/reminder-settings', reminderSettings)); setReminderStatus('Reminder settings saved.'); } catch (error) { setReminderStatus(error instanceof Error ? error.message : 'Could not save settings.'); } finally { setSavingReminderSettings(false); } }}>{savingReminderSettings ? 'Saving…' : 'Save reminder settings'}</button>
      {reminderStatus && <p role="status" className="text-xs text-zinc-300">{reminderStatus}</p>}
    </section>

    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,.7fr)] gap-5">
      <section className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-5"><span className="w-10 h-10 rounded-xl bg-amber-200/10 text-amber-200 flex items-center justify-center"><Bell size={19} /></span><div><h2 className="font-semibold">Create announcement</h2><p className="text-xs text-zinc-500">Prepare a message for Viola Workspace accounts</p></div></div>
        <label className="block text-xs font-medium text-zinc-500 mb-2" htmlFor="notice-audience">Send to</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-5">
          {(['everyone', 'employees', 'clients'] as Audience[]).map((option) => <button key={option} type="button" onClick={() => setAudience(option)} aria-pressed={audience === option} className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-left text-sm transition-colors ${audience === option ? 'border-amber-200/60 bg-amber-200/10 text-amber-100' : 'border-zinc-200 dark:border-white/10 hover:bg-zinc-50 dark:hover:bg-white/5'}`}><span className="text-amber-200">{option === 'everyone' ? <Users size={16}/> : option === 'employees' ? <UserRound size={16}/> : <Building2 size={16}/>}</span>{audienceLabels[option]}</button>)}
        </div>
        <label className="block text-xs font-medium text-zinc-500 mb-2" htmlFor="notice-title">Title</label>
        <input id="notice-title" value={title} onChange={e => { setTitle(e.target.value); setSavedMessage(''); }} maxLength={120} placeholder="What should users know?" className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-transparent px-3 py-3 text-sm outline-none focus:border-amber-200/60 mb-4" />
        <label className="block text-xs font-medium text-zinc-500 mb-2" htmlFor="notice-message">Message</label>
        <textarea id="notice-message" value={message} onChange={e => { setMessage(e.target.value); setSavedMessage(''); }} maxLength={2000} rows={5} placeholder="Write the announcement…" className="w-full resize-y rounded-xl border border-zinc-200 dark:border-white/10 bg-transparent px-3 py-3 text-sm outline-none focus:border-amber-200/60" />
        <div className="mt-4">
          <label className="mb-2 block text-xs font-medium text-zinc-500" htmlFor="notice-sound">Workspace sound</label>
          <div className="flex flex-wrap items-center gap-2">
            <select id="notice-sound" value={sound} onChange={e => { setSound(e.target.value as NotificationSound); setSoundError(''); }} aria-describedby="notice-sound-help" className="min-w-36 flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm dark:border-white/10 dark:bg-zinc-900">
              {Object.entries(notificationSounds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <button type="button" disabled={sound === 'silent'} onClick={() => void previewSound()} className="flex items-center gap-2 rounded-xl border border-zinc-200 px-3 py-2.5 text-sm font-semibold disabled:opacity-40 dark:border-white/15"><Volume2 size={16} /> Preview sound</button>
          </div>
          <p id="notice-sound-help" className="mt-2 text-xs text-zinc-500">Plays in an open workspace after the user interacts with it. Lock-screen alerts use the device’s sound settings.</p>
          {soundError && <p role="status" className="mt-1 text-xs text-rose-500">{soundError}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-4"><span className="text-[11px] text-zinc-500">{message.length}/2000 characters</span><div className="flex flex-wrap items-center gap-2"><button type="button" onClick={saveDraft} disabled={!title.trim() || !message.trim() || sending} className="rounded-xl border border-zinc-200 dark:border-white/15 px-4 py-2.5 text-sm font-medium disabled:opacity-40">Save draft</button><button type="button" onClick={sendAnnouncement} disabled={!ready || !title.trim() || !message.trim() || sending} className="flex items-center gap-2 rounded-xl bg-amber-200 px-4 py-2.5 text-sm font-semibold text-zinc-950 disabled:opacity-50"><Send size={15}/>{sending ? 'Sending…' : 'Send announcement'}</button></div></div>
        {savedMessage && <p role={failed ? 'alert' : 'status'} className={`mt-3 text-xs ${failed ? 'text-rose-500' : 'text-emerald-500'}`}>{savedMessage}</p>}
      </section>

      <aside className="space-y-5">
        <section className="rounded-2xl border border-amber-300/20 bg-amber-200/[0.06] p-5">
          <div className="flex gap-3"><AlertCircle size={18} className="mt-0.5 shrink-0 text-amber-200"/><div><h2 className="text-sm font-semibold">How announcements reach users</h2><p className="mt-2 text-xs leading-5 text-zinc-500 dark:text-zinc-400">Everyone in the selected audience gets the announcement in their workspace inbox. It also appears on screen when they have the workspace open.</p><p className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">Users who enable device alerts can also receive notifications on their lock screen.</p></div></div>
        </section>
        <section className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-5">
          <h2 className="font-semibold">Delivery preview</h2><p className="mt-1 text-xs text-zinc-500">This is the announcement users will receive.</p>
          <div className="mt-4 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-black/20 p-4"><div className="flex items-center gap-2 text-[11px] text-zinc-500"><Bell size={14}/> Viola Workspace <span className="ml-auto">now</span></div><h3 className="mt-3 text-sm font-semibold">{title || 'Announcement title'}</h3><p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-zinc-400">{message || 'Your message preview appears here.'}</p><div className="mt-4 border-t border-zinc-200 dark:border-white/10 pt-3 text-[11px] text-zinc-500">Audience: {audienceLabels[audience]}</div></div>
        </section>
      </aside>
    </div>

    <section className="rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-5">
      <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Recent announcements</h2><p className="mt-1 text-xs text-zinc-500">Sent announcements and local drafts.</p></div><span className="flex items-center gap-1.5 rounded-full bg-zinc-100 dark:bg-white/5 px-2.5 py-1 text-[11px] text-zinc-500"><CheckCircle2 size={13}/> {campaigns.filter(item => item.status === 'Sent').length} sent</span></div>
      {campaigns.length ? <div className="mt-4 divide-y divide-zinc-200 dark:divide-white/10">{campaigns.map(item => <article key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"><div className="min-w-0"><h3 className="truncate text-sm font-medium">{item.title}</h3><p className="mt-1 truncate text-xs text-zinc-500">{item.message || item.body}</p></div><span className="text-xs text-zinc-500">{audienceLabels[item.audience]} · {item.status || 'Draft'}{item.recipient_count ? ` · ${item.recipient_count} users` : ''} · {notificationSounds[item.sound ?? 'silent']}</span></article>)}</div> : <p className="mt-4 text-sm text-zinc-500">No announcements yet.</p>}
    </section>
  </div>;
}
