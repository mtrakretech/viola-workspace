import { GlassButton } from "../ui/glass-button";
import { ToolHeader } from '../common/ToolHeader';
import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Send } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { type NotificationSound } from '../../notifications/sounds';
import { DailyNotificationTemplates } from './DailyNotificationTemplates';

type Audience = 'everyone' | 'employees' | 'clients' | 'task-update' | 'attendance-request';
type Campaign = { id: string | number; title: string; message?: string; body?: string; audience: Audience; sound?: NotificationSound; createdAt: string; recipient_count?: number; status?: 'Draft' | 'Sent' };

const audienceLabels: Record<Audience, string> = { everyone: 'All workspace users', employees: 'Employees', clients: 'Clients', 'task-update': 'Automatic / task / reminder', 'attendance-request': 'Attendance request' };

export function NotificationsDashboard({ onExit }: { onExit: () => void }) {
  const [nextBefore,setNextBefore]=useState<number|null>(null);
  const [loadingMore,setLoadingMore]=useState(false);
  const [historyError,setHistoryError]=useState('');
  const [deliveryHealth,setDeliveryHealth]=useState<any>(null);
  const [healthError,setHealthError]=useState('');
  useEffect(()=>{let active=true;workspaceRequest('notifications/delivery-health').then(data=>{if(active)setDeliveryHealth(data);}).catch(()=>{if(active)setHealthError('زانیاریی گەیاندن بار نەکرا.');});return()=>{active=false;};},[]);
  const [reminderSettings, setReminderSettings] = useState({ title: 'بیرخستنەوە 🔔', message: '{client} · {note}', sound: 'chime', push: true });
  const [reminderSettingsReady, setReminderSettingsReady] = useState(false);
  const [reminderStatus, setReminderStatus] = useState('');
  const [savingReminderSettings, setSavingReminderSettings] = useState(false);
  useEffect(() => { let active = true; workspaceRequest('notifications/reminder-settings').then(data => { if (active) { setReminderSettings(data); setReminderSettingsReady(true); } }).catch(error => { if (active) setReminderStatus(error.message); }); return () => { active = false; }; }, []);
  const [audience, setAudience] = useState<Audience>('everyone');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const sound: NotificationSound = 'chime';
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
      setNextBefore(data.nextBefore ?? null);
      const sent = data.items.map((item: any) => ({ id: item.id, title: item.title, message: item.body, audience: item.audience, sound: item.sound, createdAt: item.created_at, recipient_count: item.recipient_count, status: 'Sent' as const }));
      setCampaigns(previous => [...previous.filter(item => item.status !== 'Sent' && !sent.some((campaign: Campaign) => campaign.title === item.title && campaign.message === item.message)), ...sent].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setReady(true);
    }).catch(error => {
      if (active) { setFailed(true); setSavedMessage(error instanceof Error ? error.message : 'Could not load announcements.'); }
    });
    return () => { active = false; };
  }, []);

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

  const canCompose = Boolean(title.trim() && message.trim() && !sending);
  const sentCount = campaigns.filter(item => item.status === 'Sent').length;
  const draftCount = campaigns.length - sentCount;
  const panel = 'workspace-announcement-panel rounded-2xl border border-white/10';
  const field = 'mt-1.5 block w-full min-w-0 rounded-xl border border-white/15 px-3 py-2.5 text-sm';
  const label = 'block min-w-0 text-sm font-medium';
  const secondaryButton = 'rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium disabled:opacity-40';
  const primaryButton = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--workspace-primary,#f4e8be)] px-4 py-2.5 text-sm font-semibold text-zinc-950 disabled:opacity-50';
  const disclosure = 'flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-5 [&::-webkit-details-marker]:hidden';

  return <div className="calendar-notification-dashboard workspace-dashboard-spacing flex-1 min-h-0 overflow-y-auto">
    <ToolHeader title="Notifications" onBack={onExit} />
    <div className="mx-auto w-full max-w-3xl space-y-3">
      <section className={`${panel} space-y-4 p-4 sm:p-5`}>
        <h2 className="text-base font-semibold">Create announcement</h2>
        <label className={label}>
          Send to
          <select className={field} value={audience} onChange={event => setAudience(event.target.value as Audience)}>
            {Object.entries(audienceLabels).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
        </label>
        <label className={label}>
          Title
          <input dir="auto" className={`${field} text-start`} value={title} onChange={event => { setTitle(event.target.value); setSavedMessage(''); }} maxLength={120} />
        </label>
        <div>
          <label className={label} htmlFor="notice-message">Message</label>
          <textarea id="notice-message" dir="auto" className={`${field} resize-y text-start`} value={message} onChange={event => { setMessage(event.target.value); setSavedMessage(''); }} maxLength={2000} rows={4} />
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <GlassButton type="button" onClick={sendAnnouncement} disabled={!ready || !canCompose} className="announcement-submit"><span className="inline-flex items-center gap-2"><Send size={15} aria-hidden="true" />{sending ? 'Sending…' : 'Send announcement'}</span></GlassButton>
        </div>
        {savedMessage && <p role={failed ? 'alert' : 'status'} className={`text-sm ${failed ? 'text-rose-400' : 'text-emerald-400'}`}>{savedMessage}</p>}
      </section>

      <section className={panel}>
        <details className="group">
          <summary className={disclosure}>
            <span className="text-sm font-semibold">Notification history</span>
            <span className="flex shrink-0 items-center gap-2 text-xs text-zinc-400">
              {ready && `${sentCount} sent`}{ready && draftCount > 0 && ' · '}{draftCount > 0 && `${draftCount} drafts`}
              <ChevronDown size={17} aria-hidden="true" className="group-open:rotate-180" />
            </span>
          </summary>
          <div className="border-t border-white/10 px-4 sm:px-5">
            {campaigns.length ? <div className="divide-y divide-white/10">{campaigns.map(item => <article key={item.id} className="space-y-1 py-3">
              <h3 dir="auto" className="text-start text-sm font-medium">{item.title}</h3>
              <p dir="auto" className="whitespace-pre-wrap [unicode-bidi:plaintext] text-start text-sm text-zinc-300">{item.message || item.body}</p>
              <p className="text-xs text-zinc-400">{audienceLabels[item.audience] || item.audience} · {new Date(item.createdAt).toLocaleString()} · {item.status || 'Draft'}{item.recipient_count ? ` · ${item.recipient_count} users` : ''}</p>
              {item.status === 'Sent' && <NotificationHistoryDetails id={item.id} />}
            </article>)}</div> : <p className="py-3 text-sm text-zinc-400">{ready ? 'No announcements yet.' : failed ? 'Could not load announcements.' : 'Loading announcements…'}</p>}
            {historyError && <p role="alert">{historyError}</p>}
            {nextBefore && <button type="button" disabled={loadingMore} className="my-3 rounded-xl border border-white/15 px-4 py-2 text-sm" onClick={async()=>{setLoadingMore(true);setHistoryError('');try{const data=await workspaceRequest('notifications/campaigns?before='+nextBefore);setCampaigns(previous=>[...previous,...data.items.map((item:any)=>({...item,message:item.body,createdAt:item.created_at,status:'Sent' as const}))]);setNextBefore(data.nextBefore??null);}catch{setHistoryError('Could not load older notifications. Try again.');}finally{setLoadingMore(false);}}}>{loadingMore?'Loading…':'Load older notifications'}</button>}
          </div>
        </details>
      </section>

      <section className={panel}>
        <details className="group">
          <summary className={disclosure}>
            <span className="text-sm font-semibold">Reminder settings</span>
            <ChevronDown size={17} aria-hidden="true" className="shrink-0 text-zinc-400 group-open:rotate-180" />
          </summary>
          <div className="space-y-4 border-t border-white/10 p-4 sm:p-5">
            <div>
              <label className={label}>Notification title<input dir="auto" className={`${field} text-start`} maxLength={120} value={reminderSettings.title} onChange={event => setReminderSettings(settings => ({ ...settings, title: event.target.value }))} /></label>
            </div>
            <div>
              <label className={label} htmlFor="notice-reminder-message">Message template</label>
              <textarea id="notice-reminder-message" dir="auto" className={`${field} text-start`} maxLength={1000} rows={2} value={reminderSettings.message} onChange={event => setReminderSettings(settings => ({ ...settings, message: event.target.value }))} />
            </div>
            <p className="text-xs text-zinc-400">خانەکانی نامە {'{client}, {note}, {employee}, {name}, {date}, {time}'}</p>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reminderSettings.push} onChange={event => setReminderSettings(settings => ({ ...settings, push: event.target.checked }))} /> Send device alerts to the assigned user</label>
            <button type="button" disabled={!reminderSettingsReady || savingReminderSettings} className={secondaryButton} onClick={async () => {
              setSavingReminderSettings(true);
              setReminderStatus('');
              try {
                setReminderSettings(await workspaceRequest('notifications/reminder-settings', reminderSettings));
                setReminderStatus('Reminder settings saved.');
              } catch (error) {
                setReminderStatus(error instanceof Error ? error.message : 'Could not save settings.');
              } finally {
                setSavingReminderSettings(false);
              }
            }}>{savingReminderSettings ? 'Saving…' : 'Save reminder settings'}</button>
            {reminderStatus && <p role="status" className="text-xs text-zinc-300">{reminderStatus}</p>}
          </div>
        </details>
        <p className="px-4 pb-4 text-sm text-zinc-400">Automatic messages pause on Fridays (Baghdad time). Manual announcements remain available.</p>
      </section>
      <DailyNotificationTemplates />
      <section className={panel} dir="rtl"><details><summary className={disclosure}>دۆخی گەیاندنی ئاگادارکردنەوە</summary><div className="space-y-2 p-4 text-sm">
        {healthError && <p role="alert">{healthError}</p>}
        {deliveryHealth && <><p>ئامێرە تۆمارکراوەکان: ئاپڵ {deliveryHealth.devices.apple||0} · ئەندرۆید {deliveryHealth.devices.android||0} · وێب {deliveryHealth.devices.web||0}</p><p>لە ڕیزدا: {deliveryHealth.queued} · سەرنەکەوتوو: {deliveryHealth.failed}</p>{deliveryHealth.recent.map((row:any)=><p key={row.platform+row.status}>{row.platform} · {row.status==='accepted'?'لەلایەن خزمەتگوزارییەکەوە وەرگیراوە':'هەوڵی سەرنەکەوتوو'}: {row.total}</p>)}</>}
        <p className="text-xs text-zinc-400">وەرگرتنی نامە لەلایەن ئاپڵ یان گووگڵەوە بە مانای دەرکەوتنی لەسەر شاشە نییە. کاتی گەیشتن بەستراوەتەوە بە تۆڕ و ڕێکخستنەکانی ئامێر.</p>
      </div></details></section>
    </div>
  </div>;
}

function NotificationHistoryDetails({id}:{id:string|number}) {
 const [data,setData]=useState<any>(null);const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 async function load(){if(busy)return;setBusy(true);setError('');try{setData(await workspaceRequest('notifications/campaigns?id='+id));}catch{setError('Could not load delivery details.');}finally{setBusy(false);}}
 return <details className="rounded-xl border border-white/10 p-3" onToggle={e=>{if(e.currentTarget.open&&!data)void load();}}><summary className="cursor-pointer text-xs">Recipients & delivery details</summary>
 {busy&&<p role="status">Loading…</p>}{error&&<button type="button" onClick={()=>void load()}>{error} Retry</button>}
 {data&&<div className="space-y-3 pt-3 text-xs"><p className="text-zinc-400">Provider acceptance does not confirm that an alert appeared on the device. Older deliveries may have no retained logs.</p>{data.deliveries.map((d:any)=><p key={d.platform+d.status}>{d.platform} · {d.status} · {d.total} attempts</p>)}{!data.deliveries.length&&<p>No recorded push attempts.</p>}{data.recipients.map((r:any)=><div key={r.id} className="border-t border-white/10 pt-2"><strong>{r.name}</strong><span className="ml-2 text-zinc-400">{r.readAt?'Read':'Unread'}</span><p dir="auto" className="mt-1 whitespace-pre-wrap [unicode-bidi:plaintext]">{r.message}</p></div>)}</div>}
 </details>;
}
