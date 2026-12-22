import { onLive } from '../../lib/live';
import { useEffect, useState, type FormEvent } from 'react';
import { ChevronRight, Headphones, Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { ToolBackButton } from '../common/ToolHeader';
import { workspaceRequest } from '../../lib/workspace-request';

type Thread = { id: string; topic: string; approved: boolean; language: Language };
type Message = { id: number; name: string; body: string };
type Directory = { roles: { slug: string; name: string }[]; users: { id: number; name: string }[] };
type Inbox = { threads: Thread[]; manager: boolean; phone?: string; email?: string };
type Language = 'ckb' | 'ar' | 'en';

const copy = {
  ckb: { topic: 'پرسیارەکەت دەربارەی چییە؟', message: 'پەیامەکەت', send: 'ناردن', topics: ['پۆست و دیزاین', 'ڤیدیۆ و ڕیل', 'سپۆنسەر', 'ناوەڕۆک', 'بابەتێکی تر'] },
  ar: { topic: 'ما موضوع سؤالك؟', message: 'رسالتك', send: 'إرسال', topics: ['منشور وتصميم', 'فيديو أو ريل', 'إعلان ممول', 'المحتوى', 'موضوع آخر'] },
  en: { topic: 'What is your question about?', message: 'Your message', send: 'Send', topics: ['Post or design', 'Video or reel', 'Sponsorship', 'Content', 'Something else'] },
};
const topics = ['post', 'video', 'sponsor', 'content', 'other'];
const topicLabel = (topic: string) => copy.en.topics[topics.indexOf(topic)] ?? 'Direct conversation';

export function ContactTeamPanel({ onClose, client, threadId }: { onClose: () => void; client: boolean; threadId: string | null }) {
  const [chat, setChat] = useState(Boolean(threadId));
  const [selected, setSelected] = useState(threadId);
  const [inbox, setInbox] = useState<Inbox>();
  const [detail, setDetail] = useState<{ thread: Thread; messages: Message[] }>();
  const [directory, setDirectory] = useState<Directory>();
  const [language, setLanguage] = useState<Language>('ckb');
  const [topic, setTopic] = useState('post');
  const [body, setBody] = useState('');
  const [roles, setRoles] = useState<string[]>([]);
  const [users, setUsers] = useState<number[]>([]);
  const [custom, setCustom] = useState(false);
  const [newChat, setNewChat] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const t = copy[language];
  const manager = Boolean(inbox?.manager);
  const current = detail?.thread.id === selected ? detail : undefined;

  useEffect(() => {
    setSelected(threadId);
    if (threadId) setChat(true);
  }, [threadId]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const data = await workspaceRequest(selected ? 'support/' + encodeURIComponent(selected) : 'support');
        if (active) {
          if (selected) setDetail(data);
          else setInbox(data);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load support.');
      }
    };
    void refresh();
    if (selected) void workspaceRequest('support').then(data => { if (active) setInbox(data); }).catch(() => {});
    const timer = chat ? window.setInterval(() => { if (!document.hidden) void refresh(); }, 8000) : undefined;
    const stopLive = onLive(['support'], () => { void refresh(); });
    return () => { active = false; stopLive(); window.clearInterval(timer); };
  }, [selected, chat, revision]);

  useEffect(() => {
    if (!manager || !(custom || newChat)) return;
    let active = true;
    void workspaceRequest('support/directory').then(data => { if (active) setDirectory(data); })
      .catch(cause => { if (active) setError(cause.message); });
    return () => { active = false; };
  }, [manager, custom, newChat]);

  function open(id: string | null) {
    setSelected(id);
    setCustom(false);
    setNewChat(false);
    setBody('');
    setRoles([]);
    setUsers([]);
    setError('');
  }

  async function submit(event: FormEvent, approve = false) {
    event.preventDefault();
    if (busy || (!approve && !body.trim())) return;
    setBusy(true);
    setError('');
    try {
      if (approve && selected) await workspaceRequest('support/' + selected + '/approve', custom ? { roles, users } : {});
      else if (selected) await workspaceRequest('support/' + selected + '/reply', { body: body.trim() });
      else {
        const data = await workspaceRequest('support', { body: body.trim(), language, topic: manager ? 'direct' : topic, roles, users });
        open(data.id);
      }
      setBody('');
      setRevision(value => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send.');
    } finally { setBusy(false); }
  }

  const recipients = <div className="workspace-support-recipients">
    <details><summary>Roles {roles.length ? '(' + roles.length + ')' : ''}</summary>
      {directory?.roles.filter(role => newChat || role.slug !== 'client').map(role => <label key={role.slug}>
        <input type="checkbox" checked={roles.includes(role.slug)} onChange={event => setRoles(items => event.target.checked ? [...items, role.slug] : items.filter(item => item !== role.slug))} /> {role.name}
      </label>)}
    </details>
    <details><summary>People {users.length ? '(' + users.length + ')' : ''}</summary>
      {directory?.users.map(user => <label key={user.id}>
        <input type="checkbox" checked={users.includes(user.id)} onChange={event => setUsers(items => event.target.checked ? [...items, user.id] : items.filter(item => item !== user.id))} /> {user.name}
      </label>)}
    </details>
  </div>;
  const phone = inbox?.phone?.replace(/[\s()-]/g, '');
  const canCall = phone && /^\+?\d{6,15}$/.test(phone);
  const email = inbox?.email;
  const canEmail = email && /^[^\s@?:]+@[^\s@?:]+\.[^\s@?:]+$/.test(email);
  return <section className="workspace-focused-page workspace-support-page" aria-label="Viola support">
    <div className="workspace-focused-heading">
      <ToolBackButton label="Back" onClick={() => selected || newChat ? open(null) : chat ? setChat(false) : onClose()} />
      <h1>{selected ? 'Conversation' : chat ? 'Support chat' : 'Support'}</h1>
    </div>
    {error && <p role="alert" className="text-rose-300">{error}</p>}
    {!chat ? <div className="workspace-support-home">
      <div className="workspace-support-intro">
        <span className="workspace-support-emblem"><Headphones size={30} strokeWidth={1.5} /></span>
        <span className="workspace-support-eyebrow">VIOLA SUPPORT</span>
        <h2>Let’s talk.</h2>
        <p>Questions, feedback, or a little guidance.<br />Your Viola team is here to help.</p>
      </div>
      <div className="workspace-support-options">
        <button className="workspace-support-option workspace-support-option-primary" type="button" onClick={() => setChat(true)}>
          <span className="workspace-support-option-icon"><MessageCircle size={24} strokeWidth={1.6} /></span>
          <span className="workspace-support-option-copy"><strong>Chat with Viola</strong><span>Start a conversation with our team</span></span>
          <ChevronRight className="workspace-support-chevron" size={20} />
        </button>
        {canCall ? <a className="workspace-support-option" href={'tel:' + phone}>
          <span className="workspace-support-option-icon"><Phone size={22} strokeWidth={1.6} /></span>
          <span className="workspace-support-option-copy"><strong>Call Viola</strong><span>Speak with the team</span></span><ChevronRight className="workspace-support-chevron" size={20} />
        </a> : <div className="workspace-support-option" aria-disabled="true">
          <span className="workspace-support-option-icon"><Phone size={22} strokeWidth={1.6} /></span>
          <span className="workspace-support-option-copy"><strong>Call Viola</strong><span>Phone support is not available yet</span></span><small>Unavailable</small>
        </div>}
        {canEmail ? <a className="workspace-support-option" href={'mailto:' + email}>
          <span className="workspace-support-option-icon"><Mail size={22} strokeWidth={1.6} /></span>
          <span className="workspace-support-option-copy"><strong>Email Viola</strong><span>Send us an email</span></span><ChevronRight className="workspace-support-chevron" size={20} />
        </a> : <div className="workspace-support-option" aria-disabled="true">
          <span className="workspace-support-option-icon"><Mail size={22} strokeWidth={1.6} /></span>
          <span className="workspace-support-option-copy"><strong>Email Viola</strong><span>Email support is not available yet</span></span><small>Unavailable</small>
        </div>}
      </div>
      <p className="workspace-support-note">For the best support, include a few details about what you need.</p>
    </div> : selected ? current && <>
      <p role="status" className="text-sm text-zinc-400">{current.thread.approved ? topicLabel(current.thread.topic) : 'Waiting for manager approval'}</p>
      <ol className="workspace-support-messages">
        {current.messages.map(message => <li key={message.id}><strong>{message.name}</strong><p dir="auto">{message.body}</p></li>)}
      </ol>
      {manager && !current.thread.approved && <form className="workspace-support-form" onSubmit={event => void submit(event, true)}>
        <label><input type="checkbox" checked={custom} onChange={event => setCustom(event.target.checked)} /> Choose recipients instead of using the topic routing</label>
        {custom && recipients}
        <button className="workspace-support-send" type="submit" disabled={busy || (custom && !directory)}>Accept request</button>
      </form>}
      {current.thread.approved && <form className="workspace-support-form" onSubmit={submit}>
        <label>Reply<textarea dir="auto" value={body} maxLength={4000} onChange={event => setBody(event.target.value)} required /></label>
        <button className="workspace-support-send" type="submit" disabled={busy || !body.trim()}><Send size={16} /> Send reply</button>
      </form>}
    </> : <>
      {!!inbox?.threads.length && <div className="workspace-support-card">{inbox.threads.map(thread =>
        <button key={thread.id} type="button" onClick={() => open(thread.id)}><MessageCircle size={20} /> {topicLabel(thread.topic)} {!thread.approved && <small>Pending</small>} <ChevronRight size={18} /></button>
      )}</div>}
      {manager && !newChat && <button type="button" className="workspace-support-send" onClick={() => setNewChat(true)}>New conversation</button>}
      {(client || newChat) && <form className="workspace-support-form" onSubmit={submit}>
        {!manager && <><div className="workspace-support-languages" aria-label="Language">
          {([['ckb', 'کوردی'], ['ar', 'العربية'], ['en', 'English']] as const).map(([id, label]) => <button key={id} type="button" lang={id} aria-pressed={id === language} onClick={() => setLanguage(id)}>{label}</button>)}
        </div><label lang={language} dir={language === 'en' ? 'ltr' : 'rtl'}>{t.topic}<select value={topic} onChange={event => setTopic(event.target.value)}>
          {topics.map((value, index) => <option key={value} value={value}>{t.topics[index]}</option>)}
        </select></label></>}
        {manager && recipients}
        <label lang={manager ? 'en' : language} dir={manager || language === 'en' ? 'ltr' : 'rtl'}>{manager ? 'Message' : t.message}<textarea dir="auto" value={body} maxLength={4000} required onChange={event => setBody(event.target.value)} /></label>
        <button className="workspace-support-send" type="submit" disabled={busy || !body.trim() || (manager && !roles.length && !users.length)}><Send size={16} /> {manager ? 'Send' : t.send}</button>
      </form>}
      {!client && !manager && inbox && !inbox.threads.length && <p className="text-zinc-400">No assigned conversations.</p>}
    </>}
  </section>;
}
