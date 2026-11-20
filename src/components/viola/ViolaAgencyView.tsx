import { MetaAdsDashboard } from './MetaAdsDashboard';
import { FeedbackRating } from './FeedbackRating';
import CardStack from '../animata/card/card-stack';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ToolMotionLayer } from './ToolMotionLayer';
import { observeArrival } from '../../lib/observeArrival';
import './workspace-tools.css';
import { TeamWorkTime } from './TeamWorkTime';
import { ActivityTracker } from './ActivityTracker';
import { workspaceAccess, type WorkspaceAccount } from '../../lib/workspace-access';
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { DndContext, MouseSensor, TouchSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, sortableKeyboardCoordinates, rectSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { 
  Sparkles, 
  Crown, 
  Star, 
  Briefcase, 
  Users, 
  Phone, 
  ChevronRight, 
  Check,
  X, 
  Send,
  Lightbulb,
  HardDrive,
  Globe,
  Type,
  BarChart3,
  MapPin,
  FileText,
  PenTool,
  CalendarRange,
  Presentation,
  Upload,
  CheckCircle2,
  HeartHandshake,
  Timer as TimerIcon,
  Activity as ActivityIcon,
  KeyRound,
  History,
  ShieldCheck,
  Settings,
  Bell,
  NotebookPen,
  LockKeyhole,
  LayoutGrid,
  CalendarPlus,
  Plus,
  GripVertical,
} from 'lucide-react';
import { ViolaHeader } from '../ViolaHeader';
import { CreativeWorkspacePanelProps } from '../workspace/CreativeWorkspacePanel';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { PortfolioDialog } from './PortfolioDialog';
import { elapsedWorkSeconds, formatWorkTimer, workTimerProgress } from './workTimer';

const PasswordManager = lazy(() => import('./PasswordManager').then(module => ({ default: module.PasswordManager })));

interface ViolaAgencyViewProps {
  account?: WorkspaceAccount | null;
  onOpenSearch?: () => void;
  onOpenNotifications: () => void;
  onOpenSocial: () => void;
  onOpenBioLink: () => void;
  unreadNotifCount?: number;
  workspaceProps: CreativeWorkspacePanelProps;
  onOpenUDrive: () => void;
  onOpenActivityLog: () => void;
  onOpenTelegram: () => void;
  onOpenUsers: () => void;
  onOpenRoles: () => void;
  onOpenCalendarSettings: () => void;
  onOpenLogoBrief: () => void;
  onOpenSocialBrief: () => void;
  onOpenGoogleMapsReview: () => void;
  onOpenBrandingPresentation: () => void;
  onOpenMonthlyReport: () => void;
  onOpenFontStudio: () => void;
  onOpenNotes: () => void;
  onOpenNotificationsDashboard: () => void;
}

type StudioToolId = 'font-name' | 'post-analysis' | 'google-maps-review' | 'social-media-brief' | 'logo-branding-brief' | 'monthly-report' | 'brand-presentation' | 'password-manager';

type StudioToolField = {
  name: string;
  label: string;
  type: 'text' | 'url' | 'number' | 'month' | 'textarea' | 'file';
  placeholder?: string;
  accept?: string;
};

type StudioTool = {
  id: StudioToolId;
  title: string;
  description: string;
  icon: React.ElementType;
  fields: StudioToolField[];
};

const STUDIO_TOOLS: StudioTool[] = [
  { id: 'font-name', title: 'Change Font Name', description: 'Rename brand fonts', icon: Type, fields: [
    { name: 'brand', label: 'Brand / client', type: 'text', placeholder: 'e.g. Maison Noir' },
    { name: 'currentFont', label: 'Current font name', type: 'text', placeholder: 'Current family name' },
    { name: 'newFont', label: 'New font name', type: 'text', placeholder: 'Updated family name' },
    { name: 'fontFile', label: 'Font file (optional)', type: 'file', accept: '.woff,.woff2,.ttf,.otf' },
  ] },
  { id: 'post-analysis', title: 'Post Analysis', description: 'Track post performance', icon: BarChart3, fields: [
    { name: 'post', label: 'Post / campaign', type: 'text', placeholder: 'Post title or campaign' },
    { name: 'platform', label: 'Platform', type: 'text', placeholder: 'Instagram, TikTok, LinkedIn…' },
    { name: 'reach', label: 'Reach', type: 'number', placeholder: '0' },
    { name: 'engagement', label: 'Engagements', type: 'number', placeholder: '0' },
    { name: 'insights', label: 'Insights', type: 'textarea', placeholder: 'What performed well? What should change?' },
  ] },
  { id: 'google-maps-review', title: 'Review Google Maps', description: 'Review Viola on Google', icon: MapPin, fields: [
    { name: 'business', label: 'Business / location', type: 'text', placeholder: 'Business name' },
    { name: 'mapsLink', label: 'Google Maps link', type: 'url', placeholder: 'https://maps.google.com/…' },
    { name: 'rating', label: 'Rating (1–5)', type: 'number', placeholder: '5' },
    { name: 'reviewNotes', label: 'Review notes', type: 'textarea', placeholder: 'Review summary and follow-up needed' },
  ] },
  { id: 'social-media-brief', title: 'Social Media Brief', description: 'Plan social campaigns', icon: FileText, fields: [
    { name: 'brand', label: 'Brand / client', type: 'text', placeholder: 'Brand name' },
    { name: 'platforms', label: 'Platforms', type: 'text', placeholder: 'Instagram, TikTok…' },
    { name: 'audience', label: 'Audience and objective', type: 'textarea', placeholder: 'Who is this for, and what should it achieve?' },
    { name: 'content', label: 'Content direction', type: 'textarea', placeholder: 'Key messages, formats, and references' },
  ] },
  { id: 'logo-branding-brief', title: 'Logo Branding Brief', description: 'Define your brand identity', icon: PenTool, fields: [
    { name: 'brand', label: 'Brand name', type: 'text', placeholder: 'Brand or company name' },
    { name: 'industry', label: 'Industry', type: 'text', placeholder: 'Industry / category' },
    { name: 'personality', label: 'Brand personality', type: 'text', placeholder: 'e.g. refined, bold, warm' },
    { name: 'requirements', label: 'Requirements and deliverables', type: 'textarea', placeholder: 'Logo usage, formats, colors, and constraints' },
  ] },
  { id: 'monthly-report', title: 'Monthly Report', description: 'Summarize client performance', icon: CalendarRange, fields: [
    { name: 'client', label: 'Client', type: 'text', placeholder: 'Client name' },
    { name: 'month', label: 'Reporting month', type: 'month' },
    { name: 'highlights', label: 'Highlights and metrics', type: 'textarea', placeholder: 'Wins, progress, and key numbers' },
    { name: 'reportFile', label: 'Report attachment (optional)', type: 'file', accept: '.pdf,.csv,.xlsx' },
  ] },
  { id: 'brand-presentation', title: 'Branding Presentation', description: 'Upload a PDF and soundtrack', icon: Presentation, fields: [
    { name: 'brand', label: 'Brand / client', type: 'text', placeholder: 'Brand name' },
    { name: 'presentationPdf', label: 'Presentation PDF', type: 'file', accept: 'application/pdf' },
    { name: 'soundtrack', label: 'Sound / music file', type: 'file', accept: 'audio/*' },
  ] },
  { id: 'password-manager', title: 'Password Manager', description: 'Manage agency and client access', icon: KeyRound, fields: [] },
];

type AttendanceToday = { state: 'ready'; seconds: number; estimated: boolean; date: string; receivedAt: number } | { state: 'unlinked'; date: string } | { state: 'missing'; date: string };
type WorkspaceCard = { id: string; title: string; description: string; count?: string; detail?: string; icon: React.ElementType; onClick?: () => void; timerSeconds?: number; timerRunning?: boolean; timerUpdatedAt?: number };

function WorkTimerTile({ card }: { card: WorkspaceCard }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!card.timerRunning) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [card.timerRunning, card.timerUpdatedAt]);
  const seconds = elapsedWorkSeconds(card.timerSeconds, Boolean(card.timerRunning), card.timerUpdatedAt ?? now, now) ?? 0;
  const { progress, overtime } = workTimerProgress(seconds);
  const time = formatWorkTimer(seconds);
  return <div className="tool-timer" data-running={Boolean(card.timerRunning)} data-overtime={overtime} title={card.description}>
    <div className="tool-timer-dial">
      <svg viewBox="0 0 120 120" role="progressbar" aria-label="8-hour workday" aria-valuemin={0} aria-valuemax={8} aria-valuenow={progress * 8} aria-valuetext={time}>
        <circle className="tool-timer-track" cx="60" cy="60" r="46" />
        <circle className="tool-timer-progress" cx="60" cy="60" r="46" pathLength="100" strokeDasharray="100" strokeDashoffset={100 * (1 - progress)} />
      </svg>
      <TimerIcon className="tool-timer-symbol" aria-hidden="true" />
    </div>
    <span className="tool-timer-value" aria-label={`Work time ${time}`}>{time}</span>
    <h3 className="tool-directory-name">Work Timer</h3>
  </div>;
}

function OverTaskModal({ onClose }: { onClose: () => void }) {
  const [clients, setClients] = useState<{ id: string; name: string; logo?: string | null }[]>([]);
  const [clientId, setClientId] = useState('');
  const [externalName, setExternalName] = useState('');
  const clientPicker = useRef<HTMLDetailsElement>(null);
  const [kind, setKind] = useState<'post' | 'reel'>('post');
  const [date, setDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [notes, setNotes] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { workspaceRequest('clients').then(data => setClients(data.clients || [])).catch(() => setStatus({ ok: false, text: 'Could not load clients.' })); }, []);
  useEffect(() => { const close = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, [onClose]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setStatus(null);
    const data = new FormData(); if (clientId) data.append('client_id', clientId); else data.append('external_name', externalName.trim()); data.append('kind', kind); data.append('date', date); data.append('notes', notes); images.forEach(image => data.append('images[]', image));
    try { await workspaceRequest('over-tasks', data); setNotes(''); setImages([]); setStatus({ ok: true, text: 'Over task added to the calendar and reports.' }); }
    catch (error) { setStatus({ ok: false, text: error instanceof Error ? error.message : 'Could not save the over task.' }); }
    finally { setBusy(false); }
  };
  const field = 'w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#1d1d1d] px-3 py-2.5 text-sm text-zinc-950 dark:text-white outline-none focus-visible:border-[var(--workspace-primary,#f4e8be)]';
  return <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4" onClick={onClose}>
    <form role="dialog" aria-modal="true" aria-labelledby="over-task-title" onSubmit={submit} onClick={e => e.stopPropagation()} className="over-task-dialog">
      <div className="over-task-header"><h3 id="over-task-title" className="flex items-center gap-2.5 text-lg font-bold text-zinc-950 dark:text-white font-display"><CalendarPlus size={20} className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]" />Over Task</h3><button type="button" aria-label="Close" onClick={onClose} className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500"><X size={16} /></button></div>
      <p className="over-task-description">Log extra work for a client or someone else.</p><label className="block space-y-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">Name (if not a client)<input type="text" maxLength={255} value={externalName} onChange={e => { setExternalName(e.target.value); if (e.target.value) setClientId(''); }} placeholder="Enter a name" className={field} /></label><div className="over-task-client-picker"><span id="over-task-client-label">Or select a client</span><details ref={clientPicker}><summary aria-labelledby="over-task-client-label over-task-client-value"><span id="over-task-client-value" className="over-task-client-row">{clients.find(client => client.id === clientId)?.logo && <img src={clients.find(client => client.id === clientId)?.logo || ''} alt="" />}<span>{clients.find(client => client.id === clientId)?.name || 'Select client'}</span></span></summary><div className="over-task-client-list" role="group" aria-labelledby="over-task-client-label">{clients.map(client => <label key={client.id} className="over-task-client-row"><input type="radio" name="over-task-client" value={client.id} checked={clientId === client.id} onChange={() => { setClientId(client.id); setExternalName(''); if (clientPicker.current) clientPicker.current.open = false; }} />{client.logo ? <img src={client.logo} alt="" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} /> : <span className="over-task-client-placeholder" aria-hidden="true">{client.name.charAt(0)}</span>}<span>{client.name}</span></label>)}</div></details></div>
      <div className="over-task-details">
      <fieldset className="space-y-1.5"><legend className="text-xs font-medium text-zinc-600 dark:text-zinc-300">Type</legend><div className="over-task-types">{(['post', 'reel'] as const).map(option => <button key={option} type="button" aria-pressed={kind === option} onClick={() => setKind(option)} className={'rounded-xl border px-3 py-2.5 text-sm font-semibold capitalize ' + (kind === option ? 'border-transparent bg-[var(--workspace-primary,#f4e8be)] text-zinc-950' : 'border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300')}>{option}</button>)}</div></fieldset>
      <label className="block space-y-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">Date<input type="date" required value={date} onChange={e => setDate(e.target.value)} className={field} /></label>
      </div>
      <label className="block space-y-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">Notes<textarea rows={3} maxLength={1000} value={notes} onChange={e => setNotes(e.target.value)} placeholder="What extra work was requested?" className={field + ' resize-none'} /></label>
      <fieldset className="over-task-images"><legend>Over task images</legend><label className="over-task-upload">Add images<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => { const selected = Array.from(e.target.files || []); if (images.length + selected.length > 10 || selected.some(file => file.size > 10 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) { setStatus({ ok: false, text: 'Choose up to 10 JPEG, PNG or WebP images, each under 10 MB.' }); } else { setImages([...images, ...selected]); setStatus(null); } e.target.value = ''; }} /></label><div className="over-task-image-grid"><AnimatePresence>{images.map((file, index) => <OverTaskImage key={imageKey(file)} file={file} onRemove={() => setImages(images.filter((_, i) => i !== index))} />)}</AnimatePresence></div></fieldset>
      {status && <p role={status.ok ? 'status' : 'alert'} className={'text-xs ' + (status.ok ? 'text-emerald-500' : 'text-rose-400')}>{status.text}</p>}
      <button type="submit" disabled={busy || (!clientId && !externalName.trim())} className="over-task-submit">{busy ? 'Saving…' : 'Add over task'}</button>
    </form>
  </div>;
}

const imageKeys = new WeakMap<File, number>();
let nextImageKey = 0;
function imageKey(file: File) { if (!imageKeys.has(file)) imageKeys.set(file, ++nextImageKey); return imageKeys.get(file); }
function OverTaskImage({ file, onRemove }: { file: File; onRemove: () => void }) {
  const reduced = useReducedMotion();
  const [url, setUrl] = useState('');
  useEffect(() => { const next = URL.createObjectURL(file); setUrl(next); return () => URL.revokeObjectURL(next); }, [file]);
  return <motion.div layout initial={reduced ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: reduced ? 0 : .15 }} className="over-task-image"><img src={url} alt="Selected over task" /><button type="button" onClick={onRemove} aria-label="Remove image">×</button></motion.div>;
}

type ToolCategory = 'daily' | 'creative' | 'agency';
function toolCategory(id: string): ToolCategory {
  if (['Inspiration', 'tool:font-name', 'tool:logo-branding-brief', 'tool:social-media-brief', 'tool:brand-presentation'].includes(id)) return 'creative';
  if (id.startsWith('shortcut:') && id !== 'shortcut:over-task' || ['Bio Link', 'tool:google-maps-review'].includes(id)) return 'agency';
  return 'daily';
}
function SortableWorkspaceCard({ card }: { card: WorkspaceCard }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: card.id, transition: { duration: 320, easing: 'cubic-bezier(.16,1,.3,1)' } });
  const reduced = useReducedMotion();
  const Icon = card.icon;
  const CardElement = card.onClick ? 'button' : 'div';
  const category = toolCategory(card.id);
  return <div ref={setNodeRef} data-category={category} data-tool={card.id} data-locked={card.count === 'Locked'} style={{ transform: CSS.Transform.toString(transform), transition: reduced ? 'none' : transition, zIndex: isDragging ? 10 : undefined }} className={`workspace-tool-card tool-directory-card ${isDragging ? 'is-dragging' : ''}`}>
    <CardElement {...(card.onClick ? { type: 'button' as const, onClick: card.onClick, 'aria-label': card.id === 'Work Timer' ? 'Work Timer, view team work time' : card.title } : { role: 'group', 'aria-label': card.title, title: card.detail })} className="tool-directory-open">
      {card.id === 'Work Timer' ? <WorkTimerTile card={card} /> : <>
        <span className="tool-directory-icon"><Icon size={26} aria-hidden="true" /></span>
        <h3 className="tool-directory-name" data-ui-label={card.title}>{card.title}</h3>
      </>}
    </CardElement>
    <button ref={setActivatorNodeRef} {...attributes} {...listeners} type="button" className="tool-directory-drag" aria-label={`Reorder ${card.title}`} title="Drag to reorder"><GripVertical size={15} /></button>
  </div>;
}

export const ViolaAgencyView: React.FC<ViolaAgencyViewProps> = ({
  account = null,
  onOpenSearch,
  onOpenNotifications,
  onOpenSocial,
  onOpenBioLink,
  unreadNotifCount = 3,
  workspaceProps,
  onOpenUDrive,
  onOpenActivityLog,
  onOpenTelegram,
  onOpenUsers,
  onOpenRoles,
  onOpenCalendarSettings,
  onOpenLogoBrief,
  onOpenSocialBrief,
  onOpenGoogleMapsReview,
  onOpenBrandingPresentation,
  onOpenMonthlyReport,
  onOpenFontStudio,
  onOpenNotes,
  onOpenNotificationsDashboard,
}) => {
  const { admin, client, restricted, can } = workspaceAccess(account);
  const [lockedTool, setLockedTool] = useState('');
  const [newSection, setNewSection] = useState('');
  const [feedbackFeed, setFeedbackFeed] = useState(false);
  const [publicFeedback, setPublicFeedback] = useState<{ rating: number; message: string; created_at: string; author_name: string; author_type: 'client' | 'user'; author_image: string | null }[]>([]);
  const [feedbackError, setFeedbackError] = useState('');
  const feedbackStackItems = React.useMemo(() => publicFeedback.map((item,index) => ({ ...item, id: String(index) })), [publicFeedback]);
  const [canViewActivityLog, setCanViewActivityLog] = useState(false);
  const [canViewUsers, setCanViewUsers] = useState(false);
  const [canViewRoles, setCanViewRoles] = useState(false);
  const [canViewSettings, setCanViewSettings] = useState(false);

  // Modal states
  const [activeModal, setActiveModal] = useState<
    'services' | 'packages' | 'feedback' | 'jobs' | 'team' | 'contact' | 'over-task' | 'portfolio' | null
  >(null);
  const [activeStudioTool, setActiveStudioTool] = useState<StudioToolId | null>(null);
  const [toolDraft, setToolDraft] = useState<Record<string, string>>({});
  const [toolFiles, setToolFiles] = useState<Record<string, File | null>>({});
  const [toolSaved, setToolSaved] = useState(false);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSent, setContactSent] = useState(false);
  const [contactError, setContactError] = useState('');

  useEffect(() => {
    if (activeModal !== 'feedback') return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setActiveModal(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [activeModal]);

  // Feedback state
  const [rating, setRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);

  // Packages billing toggle (monthly vs annual)
  const [isAnnual, setIsAnnual] = useState(false);
  const [attendance, setAttendance] = useState<AttendanceToday | null>(null);
  const [attendanceError, setAttendanceError] = useState(false);
  const [showTeamTime, setShowTeamTime] = useState(false);
  const [showActivityTracker, setShowActivityTracker] = useState(false);
  const canViewTeamTime = account?.accountType === 'super-admin' || account?.roles.includes('manager');
  const canViewAttendance = can('workspace-attendance');
  useEffect(() => {
    if (!account || !canViewAttendance) return;
    let active = true;
    let pending = false;
    const refresh = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const data = await workspaceRequest('attendance/today');
        if (!data || !['ready', 'unlinked', 'missing'].includes(data.state) || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(data.date) || (data.state === 'ready' && (!Number.isFinite(data.seconds) || data.seconds < 0 || data.seconds > 86400 || typeof data.estimated !== 'boolean'))) throw new Error('Invalid attendance response');
        if (active) { setAttendance({ ...data, receivedAt: Date.now() }); setAttendanceError(false); }
      } catch { if (active) {
        setAttendanceError(true);
        // Keep the last good API total; its estimated seconds continue to tick locally.
        const failedAt = Date.now();
        setAttendance(previous => {
          if (previous?.state !== 'ready' || previous.date !== new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())) return null;
          return { ...previous, seconds: elapsedWorkSeconds(previous.seconds, previous.estimated, previous.receivedAt, failedAt) ?? previous.seconds, receivedAt: failedAt };
        });
      } }
      finally { pending = false; }
    };
    void refresh();
    const interval = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => { active = false; window.clearInterval(interval); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('focus', refresh); };
  }, [account?.id, canViewAttendance]);
  const todayBaghdad = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const currentAttendance = attendance?.date === todayBaghdad ? attendance : null;
  const attendanceDescription = attendanceError ? 'Attendance unavailable · retrying' : !attendance ? 'Loading attendance…' : attendance.state === 'unlinked' ? 'Ask an admin to link your attendance' : attendance.state === 'missing' ? 'Employee not found · contact admin' : attendance.estimated ? 'Today · excluding breaks · estimated' : 'Today · excluding breaks';

  // Job application toast
  const [appliedJob, setAppliedJob] = useState<string | null>(null);
  const workspaceCards = [
    ...(account?.accountType === 'super-admin' ? [{ title: 'Tracker', description: 'Team website activity', count: 'Day · Week · Month', icon: ActivityIcon, onClick: () => setShowActivityTracker(true) }] : []),
    ...(canViewActivityLog ? [{ title: 'Notifications', description: 'Workspace announcements', count: 'Delivery dashboard', icon: Bell, onClick: onOpenNotificationsDashboard }] : []),
    { title: 'Notes', description: 'Capture your ideas and thoughts', icon: NotebookPen, onClick: onOpenNotes },
    { title: 'Inspiration', description: 'References and moodboards', count: `${workspaceProps.inspirationItems.length} references`, icon: Lightbulb, onClick: () => workspaceProps.onOpenInspiration?.() },
    { title: 'Bio Link', description: 'Viola links and socials', count: 'View links', icon: Globe, onClick: onOpenBioLink },
    { title: 'Client Assets', description: 'Client files and assets', count: `${workspaceProps.clientFiles.length} assets`, icon: HardDrive, onClick: onOpenUDrive },
    { title: 'Work Timer', onClick: canViewTeamTime ? () => setShowTeamTime(true) : undefined, timerRunning: currentAttendance?.state === 'ready' && currentAttendance.estimated, timerUpdatedAt: currentAttendance?.state === 'ready' ? currentAttendance.receivedAt : undefined, timerSeconds: currentAttendance?.state === 'ready' ? currentAttendance.seconds : 0, description: attendanceDescription, detail: attendanceError ? 'Last known total · attendance unavailable · retrying' : 'Asia/Baghdad · Refreshes every minute. Open sessions keep ticking between updates.', icon: TimerIcon },
  ];
  const [cardOrder, setCardOrder] = useState<string[]>([]);
  const [orderReady, setOrderReady] = useState(false);
  const [orderError, setOrderError] = useState('');
  const saveQueue = useRef(Promise.resolve());
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  useEffect(() => {
    let active = true;
    Promise.all([workspaceRequest('session'), workspaceRequest('card-order')]).then(([session, data]) => {
      if (!active) return;
      const user = session.user;
      if (!user) throw new Error('Workspace session is unavailable.');
      const isAdmin = user.accountType === 'super-admin';
      const can = (permission: string) => isAdmin || (user.accountType === 'employee' && Array.isArray(user.permissions) && user.permissions.includes(permission));
      setCanViewActivityLog(isAdmin);
      setCanViewUsers(can('view-users'));
      setCanViewRoles(can('view-roles'));
      setCanViewSettings(can('view-settings'));
      setCardOrder(Array.isArray(data.order) ? data.order : []);
      setOrderReady(true);
    }).catch(() => { if (active) setOrderError('Could not load your workspace tools. Reload to try again.'); });
    return () => { active = false; };
  }, []);
  const allCards: WorkspaceCard[] = [
    ...workspaceCards.filter(card => (card.title !== 'Work Timer' || canViewTeamTime || can('workspace-attendance')) && (!client || card.title !== 'Bio Link')).map(card => ({ ...card, id: card.title })),
    ...STUDIO_TOOLS.filter(tool => tool.id !== 'post-analysis' && (tool.id !== 'font-name' || can('workspace-fonts'))).map(tool => ({ ...tool, id: `tool:${tool.id}`, onClick: () => openStudioTool(tool.id) })),
    { id: 'shortcut:portfolio', title: 'Portfolio', description: 'Explore Viola’s work and client brands', icon: LayoutGrid, onClick: () => setActiveModal('portfolio') },
    { id: 'shortcut:services', title: 'Our Services', description: 'Services for your brand', icon: Sparkles, onClick: () => setActiveModal('services') },
    { id: 'shortcut:packages', title: 'Packages', description: 'Choose your package', icon: Crown, onClick: () => setActiveModal('packages') },
    { id: 'shortcut:jobs', title: 'Jobs', description: 'Career opportunities', icon: Briefcase, onClick: () => setActiveModal('jobs') },
    { id: 'shortcut:contact', title: 'Contact Us', description: 'Get in touch with Viola', icon: Phone, onClick: () => setActiveModal('contact') },
    { id: 'shortcut:feedback', title: 'Feedback', description: 'Browse community feedback and share your own', icon: Star, onClick: () => { setFeedbackFeed(true); setFeedbackSent(false); setFeedbackError(''); setActiveModal('feedback'); void openFeedbackFeed(); } },
    { id: 'shortcut:social', title: 'Viola Social Media', description: 'Find Viola on social media', icon: Globe, onClick: onOpenSocial },
    { id: 'shortcut:team', title: 'Meet the Team', description: 'Meet the people behind Viola', icon: Users, onClick: () => setActiveModal('team') },
    { id: 'shortcut:sponsor', title: 'Live Sponsor', description: 'Sponsorship information', icon: HeartHandshake, onClick: () => setNewSection('Live Sponsor') },
    ...(client ? [] : [{ id: 'shortcut:over-task', title: 'Over Task', description: 'Log extra posts and reels', icon: CalendarPlus, onClick: () => setActiveModal('over-task') }]),
  ];
  const protectedCards = allCards.map(card => {
    const locked = (!admin && card.id === 'Bio Link') ||
      (card.id === 'Notes' && !can('workspace-notes')) ||
      (card.id === 'Client Assets' && !can('workspace-assets-download')) ||
      (card.id === 'Inspiration' && !can('workspace-inspiration')) ||
      (card.id === 'tool:password-manager' && !can('workspace-passwords-add')) ||
      (card.id === 'tool:monthly-report' && !can('workspace-reports-view')) ||
      (restricted && ['tool:brand-presentation', 'tool:logo-branding-brief', 'tool:social-media-brief'].includes(card.id));
    return locked ? { ...card, icon: LockKeyhole, count: 'Locked', onClick: () => setLockedTool(card.title) } : card;
  });
  const positions = new Map(cardOrder.map((id, index) => [id, index]));
  const sortedCards = [...protectedCards].sort((a, b) => (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity));
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id || !orderReady) return;
    // Keep inaccessible cards in the saved list, so changing permissions doesn't erase their positions.
    const fullOrder = [...cardOrder, ...sortedCards.map(card => card.id).filter(id => !cardOrder.includes(id))];
    const from = fullOrder.indexOf(String(active.id));
    const to = fullOrder.indexOf(String(over.id));
    fullOrder.splice(to, 0, fullOrder.splice(from, 1)[0]);
    setCardOrder(fullOrder);
    setOrderError('');
    saveQueue.current = saveQueue.current.catch(() => {}).then(async () => {
      try { await workspaceRequest('card-order', { order: fullOrder }); }
      catch { setOrderError('Could not save your card order. Move a card to try again.'); }
    });
  };
  useEffect(() => observeArrival(document.body, '.tool-directory-open, .tool-directory-icon, .tool-directory-name'), []);
  const selectedStudioTool = STUDIO_TOOLS.find((tool) => tool.id === activeStudioTool);

  const openStudioTool = (toolId: StudioToolId) => {
    if (toolId === 'font-name') { onOpenFontStudio(); return; }
    if (toolId === 'monthly-report') { onOpenMonthlyReport(); return; }
    if (toolId === 'brand-presentation') { onOpenBrandingPresentation(); return; }
    if (toolId === 'google-maps-review') { onOpenGoogleMapsReview(); return; }
    if (toolId === 'logo-branding-brief') { onOpenLogoBrief(); return; }
    if (toolId === 'social-media-brief') { onOpenSocialBrief(); return; }
    setToolDraft({});
    setToolFiles({});
    setToolSaved(false);
    setActiveStudioTool(toolId);
  };

  const closeStudioTool = () => {
    setActiveStudioTool(null);
    setToolDraft({});
    setToolFiles({});
    setToolSaved(false);
  };

  const handleSendContact = (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    workspaceRequest('contact', { name: contactName, email: contactEmail, message: contactMessage })
      .then(() => setContactSent(true))
      .catch(error => setContactError(error instanceof Error ? error.message : 'Could not send your message.'));
  };

  const handleSendFeedback = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (feedbackBusy || feedbackSent || !feedbackText.trim()) return;
    setFeedbackBusy(true);
    setFeedbackError('');
    try {
      await workspaceRequest('feedback', { rating, message: feedbackText.trim(), share_publicly: true });
      setFeedbackSent(true);
      setFeedbackText('');
      await openFeedbackFeed();
    } catch (error) {
      setFeedbackError(error instanceof Error ? error.message : 'Could not submit feedback.');
    } finally {
      setFeedbackBusy(false);
    }
  };

  const openFeedbackFeed = async () => {
    setFeedbackError('');
    try { const data = await workspaceRequest('feedback'); setPublicFeedback(data.items || []); setFeedbackFeed(true); }
    catch (error) { setFeedbackError(error instanceof Error ? error.message : 'Could not load feedback.'); }
  };

  const handleApplyJob = (title: string) => {
    setAppliedJob(title);
    setTimeout(() => setAppliedJob(null), 2500);
  };

  return (
    <div className="flex flex-col h-full bg-[var(--ui-color-9a527891ad,#fafafa)] dark:bg-[var(--ui-color-3666b5f0c6,#0d0d0d)] overflow-y-auto pb-28 text-zinc-900 dark:text-white font-sans selection:bg-[var(--workspace-primary,#f4e8be)]/40 antialiased transition-colors">
      <AnimatePresence>{showTeamTime && canViewTeamTime && <ToolMotionLayer key="timer"><TeamWorkTime onClose={() => setShowTeamTime(false)} /></ToolMotionLayer>}</AnimatePresence>
      <AnimatePresence>{showActivityTracker && account?.accountType === 'super-admin' && <ToolMotionLayer key="activity-tracker"><ActivityTracker onClose={() => setShowActivityTracker(false)} /></ToolMotionLayer>}</AnimatePresence>
      {/* Main Agency Content (Responsive Web Dashboard Layout) */}
      <div className="px-[var(--workspace-gutter)] space-y-6 max-w-6xl lg:max-w-7xl mx-auto w-full pt-3 md:pt-6">
        <section aria-label="Workspace" className="tool-directory space-y-3" data-ui-aria-label="copy-66ded8295b52">
          {lockedTool && <div role="status" className="rounded-xl border border-white/10 p-3 text-sm">{lockedTool} is restricted. Ask your admin for access. <button type="button" className="ml-2 underline" onClick={() => setLockedTool('')}>Dismiss</button></div>}
          {orderError && <p role="alert" className="text-sm text-rose-500">{orderError}</p>}
          {!orderReady && !orderError && <p role="status" className="text-sm text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-c056f89f0a61">Loading workspace tools…</p>}
          {orderReady && <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={sortedCards.map(card => card.id)} strategy={rectSortingStrategy}>
              <div className="workspace-tools-grid grid grid-cols-3 gap-4">
                {sortedCards.map(card => <SortableWorkspaceCard key={card.id} card={card} />)}
              </div>
            </SortableContext>
          </DndContext>}
        </section>

      </div>

      <AnimatePresence mode="wait">{(activeStudioTool || activeModal || newSection) && <ToolMotionLayer key={`${activeStudioTool}-${activeModal}-${newSection}`}>
      {activeStudioTool === 'password-manager' && <Suspense fallback={<p className="p-6" role="status">Loading Password Manager…</p>}><PasswordManager onClose={closeStudioTool} addOnly={!can('workspace-passwords-manage')} /></Suspense>}
      {selectedStudioTool && selectedStudioTool.id !== 'password-manager' && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) closeStudioTool(); }}>
          <section style={{ maxWidth: 512 }} role="dialog" aria-modal="true" aria-labelledby="studio-tool-title" className="w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-3xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-[var(--ui-color-35023faebc,#161616)] shadow-2xl flex flex-col">
            <header className="px-5 py-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[var(--workspace-primary,#f4e8be)]/30 dark:bg-[var(--ui-color-3a093f76d3,#2D2118)] border border-[var(--workspace-primary,#f4e8be)]/50 dark:border-[var(--workspace-primary,#f4e8be)]/20 flex items-center justify-center text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)] shrink-0">
                  <selectedStudioTool.icon size={19} />
                </div>
                <div className="min-w-0">
                  <h2 id="studio-tool-title" className="text-base font-bold text-zinc-950 dark:text-white font-display">{selectedStudioTool.title}</h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{selectedStudioTool.description}</p>
                </div>
              </div>
              <button type="button" onClick={closeStudioTool} aria-label="Close tool" className="w-9 h-9 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500 dark:text-zinc-300 shrink-0" data-ui-aria-label="copy-8ce1e48c6106">
                <X size={17} />
              </button>
            </header>

            {toolSaved ? (
              <div className="p-8 sm:p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto"><CheckCircle2 size={25} /></div>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-80f40a57454f">Draft ready</h3>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">{selectedStudioTool.title}<span data-ui-copy="copy-5f170f4d074f">details and selected files are ready in this session.</span></p>
                <button type="button" onClick={closeStudioTool} className="mt-2 px-5 py-2.5 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 text-sm font-bold" data-ui-copy="copy-e50ba6476bb6">Done</button>
              </div>
            ) : (
              <form onSubmit={(event) => { event.preventDefault(); setToolSaved(true); }} className="p-5 sm:p-6 overflow-y-auto">
                {selectedStudioTool.id === 'brand-presentation' && (
                  <div className="mb-5 p-3.5 rounded-xl border border-violet-400/20 bg-violet-500/5 text-xs text-zinc-600 dark:text-zinc-300" data-ui-copy="copy-5b5b3f266f72">
                    Add a PDF presentation and an audio track. Both files will be included in this presentation draft.
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedStudioTool.fields.map((field) => (
                    <div key={field.name} className={`space-y-1.5 ${field.type === 'textarea' || field.type === 'file' ? 'sm:col-span-2' : ''}`}>
                      <label htmlFor={`studio-tool-${field.name}`} className="block text-[10px] font-mono font-bold tracking-widest text-zinc-500 dark:text-zinc-400 uppercase" data-ui-label={field.label}>{field.label}</label>
                      {field.type === 'textarea' ? (
                        <textarea
                          id={`studio-tool-${field.name}`}
                          value={toolDraft[field.name] || ''}
                          onChange={(event) => setToolDraft((draft) => ({ ...draft, [field.name]: event.target.value }))}
                          placeholder={field.placeholder}
                          rows={3}
                          required
                          className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)] resize-y"
                        />
                      ) : field.type === 'file' ? (
                        <div className="rounded-xl border border-dashed border-zinc-300 dark:border-white/20 bg-zinc-50 dark:bg-white/[0.03] p-3.5 flex items-center gap-3">
                          <Upload size={17} className="text-zinc-400 shrink-0" />
                          <input
                            id={`studio-tool-${field.name}`}
                            type="file"
                            accept={field.accept}
                            required={selectedStudioTool.id === 'brand-presentation'}
                            onChange={(event) => setToolFiles((files) => ({ ...files, [field.name]: event.target.files?.[0] || null }))}
                            className="min-w-0 w-full text-xs text-zinc-600 dark:text-zinc-300 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-zinc-200 dark:file:bg-white/10 file:text-zinc-800 dark:file:text-white file:font-semibold"
                          />
                          {toolFiles[field.name] && <span className="text-[10px] text-emerald-600 dark:text-emerald-400 truncate max-w-32">{toolFiles[field.name]?.name}</span>}
                        </div>
                      ) : (
                        <input
                          id={`studio-tool-${field.name}`}
                          type={field.type}
                          value={toolDraft[field.name] || ''}
                          onChange={(event) => setToolDraft((draft) => ({ ...draft, [field.name]: event.target.value }))}
                          placeholder={field.placeholder}
                          required
                          min={field.name === 'rating' ? 1 : undefined}
                          max={field.name === 'rating' ? 5 : undefined}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)]"
                        />
                      )}
                    </div>
                  ))}
                </div>
                <footer className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                  <button type="button" onClick={closeStudioTool} className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300 text-sm font-semibold hover:bg-zinc-100 dark:hover:bg-white/5" data-ui-copy="copy-1d6bcaa167e6">Cancel</button>
                  <button type="submit" className="px-5 py-2.5 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 text-sm font-bold" data-ui-copy="copy-b2ada29d3157">Create draft</button>
                </footer>
              </form>
            )}
          </section>
        </div>
      )}

      {/* MODAL 1: OUR SERVICES */}
      {activeModal === 'services' && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[var(--ui-color-35023faebc,#161616)] border border-zinc-200 dark:border-white/15 rounded-3xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden shadow-2xl transition-colors">
            {/* Header */}
            <div className="p-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]">
                  <Sparkles size={20} />
                </div>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-white font-display" data-ui-copy="copy-54ba1755170a">Services</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Content list */}
              <div className="p-4 overflow-y-auto space-y-3">
              {/* Brand Identity */}
              <div className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[var(--workspace-primary,#f4e8be)]/30 dark:bg-[var(--ui-color-3a093f76d3,#2D2118)] border border-[var(--workspace-primary,#f4e8be)]/40 flex items-center justify-center text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)]">
                    <Crown size={18} />
                  </div>
                  <h4 className="text-sm font-bold text-zinc-950 dark:text-white font-display" data-ui-copy="copy-a9a6629e9ea9">Brand Identity</h4>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed pl-12" data-ui-copy="copy-0864c4e8439b">
                  Crafting bespoke luxury logos, typography systems, vector guidelines, and digital brand manuals.
                </p>
              </div>

              {/* Video Production */}
              <div className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[var(--workspace-primary,#f4e8be)]/30 dark:bg-[var(--ui-color-3a093f76d3,#2D2118)] border border-[var(--workspace-primary,#f4e8be)]/40 flex items-center justify-center text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)]">
                    <Sparkles size={18} />
                  </div>
                  <h4 className="text-sm font-bold text-zinc-950 dark:text-white font-display" data-ui-copy="copy-85b4603e78d5">Video Production</h4>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed pl-12" data-ui-copy="copy-f447dac623be">
                  Premium commercial shoots, motion graphics, high-fidelity editing, sound engineering, and grading.
                </p>
              </div>

              {/* Website Re-Design */}
              <div className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[var(--workspace-primary,#f4e8be)]/30 dark:bg-[var(--ui-color-3a093f76d3,#2D2118)] border border-[var(--workspace-primary,#f4e8be)]/40 flex items-center justify-center text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)]">
                    <Check size={18} />
                  </div>
                  <h4 className="text-sm font-bold text-zinc-950 dark:text-white font-display" data-ui-copy="copy-d86258d3c49b">Website Re-Design</h4>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed pl-12" data-ui-copy="copy-9333e46f81e9">
                  Breathtaking responsive Webflow & React web interfaces engineered with motion physics.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {newSection === 'Live Sponsor' && <MetaAdsDashboard admin={Boolean(admin)} onClose={() => setNewSection('')} />}
      {newSection && newSection !== 'Live Sponsor' && <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setNewSection('')}>
        <div role="dialog" aria-modal="true" aria-labelledby="new-section-title" className="over-task-dialog" onClick={e => e.stopPropagation()}>
          <div className="over-task-header"><h3 id="new-section-title" className="text-lg font-bold">{newSection}</h3><button type="button" aria-label="Close" onClick={() => setNewSection('')} className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center"><X size={16} /></button></div>
          <p className="text-sm text-zinc-400">This section has not been configured yet.</p>
        </div>
      </div>}
      {activeModal === 'portfolio' && <PortfolioDialog onClose={() => setActiveModal(null)} canOpenClients={admin || client || can('view-clients')} />}
      {activeModal === 'over-task' && <OverTaskModal onClose={() => setActiveModal(null)} />}
      {/* MODAL 2: PACKAGES */}
      {activeModal === 'packages' && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[var(--ui-color-35023faebc,#161616)] border border-zinc-200 dark:border-white/15 rounded-3xl w-full max-w-md max-h-[88vh] flex flex-col overflow-hidden shadow-2xl transition-colors">
            {/* Header */}
            <div className="p-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]">
                  <Crown size={20} />
                </div>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-white font-display" data-ui-copy="copy-15b15bda6041">Packages</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Annual toggle */}
            <div className="p-4 border-b border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-bc9853273d9d">Annual Billing Saver</h4>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-b813463e9e6b">Save up to 15% on long-term partnerships</p>
              </div>
              <button
                onClick={() => setIsAnnual(!isAnnual)}
                className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                  isAnnual ? 'bg-[var(--workspace-primary,#f4e8be)]' : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-zinc-950 dark:bg-white transition-transform ${
                    isAnnual ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Packages list */}
            <div className="p-4 overflow-y-auto space-y-4">
              <div className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-[var(--workspace-primary,#f4e8be)]/35 rounded-2xl p-4 space-y-3">
                <span className="text-[10px] font-mono font-bold tracking-widest text-zinc-500 dark:text-zinc-400 uppercase" data-ui-copy="copy-d693ced64609">
                  VIOLA WEDDING PACKAGE
                </span>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300" data-ui-copy="copy-7532ffd81f49">
                  A custom creative and production package shaped around each couple, celebration, and event brief.
                </p>
                {admin && <button
                  onClick={() => {
                    setActiveModal('contact');
                    setContactMessage('I would like to discuss the Viola Wedding Package.');
                  }}
                  className="w-full py-2.5 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-extrabold text-xs transition-colors cursor-pointer"
                 data-ui-copy="copy-72ea1ddc421e">
                  Discuss a Wedding Package
                </button>}
              </div>

              {/* Growth Package */}
              <div className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 rounded-2xl p-4 space-y-3">
                <span className="text-[10px] font-mono font-bold tracking-widest text-zinc-500 dark:text-zinc-400 uppercase" data-ui-copy="copy-d14fb924b7e6">
                  GROWTH PACKAGE
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-black text-zinc-950 dark:text-white font-display">
                    ${isAnnual ? '4165' : '4900'}
                  </span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-f4361de22077">/mo</span>
                </div>
                <div className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                  <div className="flex items-center gap-2">
                    <Check size={14} className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]" />
                    <span data-ui-copy="copy-64b42035d5e2">Brand Guidelines</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check size={14} className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]" />
                    <span data-ui-copy="copy-86c779a99f4b">2 Videos / mo</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check size={14} className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]" />
                    <span data-ui-copy="copy-923a59535b0c">Standard React Site</span>
                  </div>
                </div>
                {admin && <button
                  onClick={() => {
                    setActiveModal('contact');
                    setContactMessage('Inquiring about the Growth Package ($4900/mo).');
                  }}
                  className="w-full py-2.5 rounded-xl bg-zinc-200 dark:bg-white/10 hover:bg-zinc-300 dark:hover:bg-white/15 text-zinc-900 dark:text-white font-bold text-xs transition-colors cursor-pointer"
                 data-ui-copy="copy-ba7da1be5d72">
                  Initiate Pilot Account
                </button>}
              </div>

              {/* Agency Pro (Best Value) */}
              <div className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border-2 border-[var(--workspace-primary,#f4e8be)] rounded-2xl p-4 space-y-3 relative shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold tracking-widest text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)] uppercase" data-ui-copy="copy-fd93dbdf4c90">
                    AGENCY PRO
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 text-[9px] font-extrabold uppercase" data-ui-copy="copy-4e7bfb20bb81">
                    BEST VALUE
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-black text-zinc-950 dark:text-white font-display">
                    ${isAnnual ? '7225' : '8500'}
                  </span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-f4361de22077">/mo</span>
                </div>
                <div className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                  <div className="flex items-center gap-2">
                    <Check size={14} className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]" />
                    <span data-ui-copy="copy-c8b9973d010e">Complete Identity Overhaul</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check size={14} className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]" />
                    <span data-ui-copy="copy-f70cc73f9b8c">5 Videos / mo</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check size={14} className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]" />
                    <span data-ui-copy="copy-3901803b47e7">Premium Custom Portal</span>
                  </div>
                </div>
                {admin && <button
                  onClick={() => {
                    setActiveModal('contact');
                    setContactMessage('Inquiring about the Agency Pro Package ($8500/mo).');
                  }}
                  className="w-full py-2.5 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-extrabold text-xs transition-colors shadow-md cursor-pointer"
                 data-ui-copy="copy-ba7da1be5d72">
                  Initiate Pilot Account
                </button>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: FEEDBACK */}
      {activeModal === 'feedback' && (
        <div onClick={event => { if (event.target === event.currentTarget && !feedbackFeed) setActiveModal(null); }} className={`calendar-tool-overlay feedback-page-overlay fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in ${feedbackFeed ? 'is-community' : 'is-compose'}`}>
          <div className={`feedback-page-shell bg-white dark:bg-[var(--ui-color-35023faebc,#161616)] border border-zinc-200 dark:border-white/15 rounded-3xl w-full max-w-md max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl transition-colors animate-in fade-in slide-in-from-bottom-3 ${feedbackFeed ? 'is-community' : 'is-compose'}`}>
            {!feedbackFeed && <div className="p-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <h3 className="text-lg font-bold text-zinc-950 dark:text-white font-display">{feedbackFeed ? 'Community feedback' : 'Feedback'}</h3>
              </div>
              <div className="flex items-center gap-2">
                {feedbackFeed && <button type="button" aria-label="Add feedback" title="Add feedback" className="feedback-add-compact flex h-9 w-9 items-center justify-center rounded-full bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 shadow-md transition-transform hover:scale-105" onClick={() => {setFeedbackFeed(false);setFeedbackSent(false);setFeedbackError('');}}><Plus size={17} /></button>}
                <button
                  aria-label="Close feedback"
                  onClick={() => setActiveModal(null)}
                  className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
            </div>}

            {feedbackFeed ? <div className="feedback-page-content min-h-0 flex-1 overflow-y-auto p-5 sm:p-8">{feedbackError && <p role="alert" className="mb-4 text-sm text-rose-400">{feedbackError}</p>}{!publicFeedback.length && !feedbackError && <p className="py-12 text-center text-sm text-zinc-400">No shared feedback yet. Be the first to share your experience.</p>}<button type="button" aria-label="Close feedback" onClick={() => setActiveModal(null)} className="feedback-page-close"><X size={19} /></button>{feedbackStackItems.length > 1 && <section className="feedback-spotlight" aria-label="Featured feedback"><CardStack items={feedbackStackItems} depth={3}><CardStack.Viewport className="feedback-stack-viewport"><CardStack.List<typeof feedbackStackItems[number]>>{(item,index,layer) => <CardStack.Card key={item.id} layer={layer} stackIndex={index} className="feedback-stack-card"><header className="flex items-center gap-3 mb-4"><div className={`feedback-author-avatar ${item.author_type === 'client' ? 'is-client' : ''}`}>{item.author_image ? <img src={item.author_image} alt="" /> : item.author_name.slice(0,1)}</div><div><p className="font-semibold">{item.author_name}</p><small>{item.author_type === 'client' ? 'Client' : 'Workspace member'}</small></div></header><div className="flex gap-1 mb-3" style={{color:'var(--workspace-primary,#f4e8be)'}}>{Array.from({length:item.rating},(_,i)=><Star key={i} size={15} fill="currentColor" />)}</div><p className="text-sm leading-relaxed">{item.message}</p>{index === 0 && <CardStack.Trigger aria-label="Show next feedback" className="feedback-stack-next">Next feedback <ChevronRight size={16} /></CardStack.Trigger>}</CardStack.Card>}</CardStack.List></CardStack.Viewport></CardStack></section>}<div className="feedback-section-heading feedback-all-heading"><span>Community feedback</span><div className="flex items-center gap-3"><button type="button" aria-label="Add feedback" title="Add feedback" className="feedback-add-compact flex h-9 w-9 items-center justify-center rounded-full bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 shadow-md transition-transform hover:scale-105" onClick={() => {setFeedbackFeed(false);setFeedbackSent(false);setFeedbackError('');}}><Plus size={17} /></button></div></div><div className="feedback-community-grid">{publicFeedback.map((item,index) => <article key={index} className="feedback-community-card rounded-2xl border border-white/10 bg-white/[.03] p-5 animate-in fade-in slide-in-from-bottom-2"><header className="mb-4 flex items-center gap-3"><div className={`feedback-author-avatar ${item.author_type === 'client' ? 'is-client' : ''}`}>{item.author_image ? <img src={item.author_image} alt="" /> : <span>{item.author_name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</span>}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-zinc-100">{item.author_name}</p><p className="text-[10px] text-zinc-500">{item.author_type === 'client' ? 'Client' : 'Workspace member'}</p></div><time className="shrink-0 text-[10px] text-zinc-500">{new Date(item.created_at).toLocaleDateString()}</time></header><div className="mb-3 flex gap-1 text-amber-300" aria-label={`${item.rating} out of 5 stars`}>{Array.from({length:item.rating},(_,i)=><Star key={i} size={14} fill="currentColor" />)}</div><p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-200">{item.message}</p></article>)}</div></div> : <form onSubmit={handleSendFeedback} className="p-5 space-y-4 overflow-y-auto">
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed text-center max-w-xs mx-auto" data-ui-copy="copy-9d4402cf38bb">
                Your continuous feedback fuels our pursuit of perfection. How would you rate your agency interface today?
              </p>

              <div className="flex justify-center"><FeedbackRating value={rating} onChange={setRating} disabled={feedbackBusy} /></div>

              {/* Commentary */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono font-bold tracking-widest text-zinc-500 dark:text-zinc-400 uppercase" data-ui-copy="copy-afcf4a791cff">
                  COMMENTARY
                </label>
                <textarea
                  rows={3}
                  value={feedbackText}
                  required
                  maxLength={2000}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="Tell us what you liked, or where we can polish further..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)] resize-none" data-ui-placeholder="copy-e46c38ff5d90"
                />
              </div>

              {feedbackError && <p role="alert" className="text-xs text-rose-400">{feedbackError}</p>}{feedbackSent && <p role="status" className="text-xs text-emerald-400">Feedback submitted.</p>}
              <button
                type="submit"
                disabled={feedbackSent || feedbackBusy || !feedbackText.trim()}
                className="w-full py-3 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
              >
                <span>{feedbackBusy ? "Submitting…" : feedbackSent ? <span data-ui-copy="copy-379b4cdea87d">{"Submitted! Thank You"}</span> : <span>Share Feedback</span>}</span>
              </button>
            </form>}
          </div>
        </div>
      )}

      {/* MODAL 4: JOBS */}
      {activeModal === 'jobs' && (
        <div className="calendar-tool-overlay fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[var(--ui-color-35023faebc,#161616)] border border-zinc-200 dark:border-white/15 rounded-3xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden shadow-2xl transition-colors">
            {/* Header */}
            <div className="p-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]">
                  <Briefcase size={20} />
                </div>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-white font-display" data-ui-copy="copy-c51dc702dee3">Jobs</h3>
              </div>
              <button
                aria-label="Close jobs"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed text-center px-2" data-ui-copy="copy-26682e0a067e">
                We are always scanning the horizon for extraordinary minds to shape the future of visual engineering.
              </p>

              {/* Job 1 */}
              <div className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono font-bold tracking-widest text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)] uppercase" data-ui-copy="copy-ea5adb5d28c4">
                    PRODUCTION
                  </span>
                  <h4 className="text-sm font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-262ae061f41d">Senior Motion Designer</h4>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-66821e4670b7">Full-time / Remote</p>
                </div>
                <button
                  onClick={() => handleApplyJob('Senior Motion Designer')}
                  className="px-4 py-2 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs transition-colors shrink-0 cursor-pointer"
                >
                  {appliedJob === 'Senior Motion Designer' ? <span data-ui-copy="copy-3299b6c842dd">{"APPLIED"}</span> : <span data-ui-copy="copy-8b8811d1bce9">{"APPLY"}</span>}
                </button>
              </div>

              {/* Job 2 */}
              <div className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono font-bold tracking-widest text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)] uppercase" data-ui-copy="copy-654671e92f21">
                    CREATIVE
                  </span>
                  <h4 className="text-sm font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-f962c70dd29c">Creative UI/UX Designer</h4>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-cb9dfad223ab">Full-time / Hybrid</p>
                </div>
                <button
                  onClick={() => handleApplyJob('Creative UI/UX Designer')}
                  className="px-4 py-2 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs transition-colors shrink-0 cursor-pointer"
                >
                  {appliedJob === 'Creative UI/UX Designer' ? <span data-ui-copy="copy-3299b6c842dd">{"APPLIED"}</span> : <span data-ui-copy="copy-8b8811d1bce9">{"APPLY"}</span>}
                </button>
              </div>
              <div className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div><span className="text-[10px] font-mono font-bold tracking-widest text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)] uppercase">DEVELOPMENT</span><h4 className="text-sm font-bold text-zinc-950 dark:text-white">Full-Stack React Engineer</h4><p className="text-[11px] text-zinc-500 dark:text-zinc-400">Contract / Remote</p></div>
                <button onClick={() => handleApplyJob('Full-Stack React Engineer')} className="px-4 py-2 rounded-xl bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 font-bold text-xs shrink-0">{appliedJob === 'Full-Stack React Engineer' ? 'APPLIED' : 'APPLY'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: MEET THE TEAM */}
      {activeModal === 'team' && (
        <div className="calendar-tool-overlay fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[var(--ui-color-35023faebc,#161616)] border border-zinc-200 dark:border-white/15 rounded-3xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden shadow-2xl transition-colors">
            {/* Header */}
            <div className="p-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]">
                  <Users size={20} />
                </div>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-white font-display" data-ui-copy="copy-e9f8f868762b">Team</h3>
              </div>
              <button
                aria-label="Close team"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              {[
                ['Marcus Vance','Founder & CEO','Former lead strategist at luxury media houses, steering Viola design directions.','photo-1500648767791-00dcc994a43e'],
                ['Sarah Jenkins','Head of Production','Bespoke cinematic specialist, translating blueprints into pixel-perfect audio/video feeds.','photo-1534528741775-53994a69daeb'],
                ['Michael Torres','Lead Brand Architect','Minimalist designer who believes white space is the ultimate luxury asset.','photo-1506794778202-cad84cf45f1d'],
                ['Alex River','Director of Technology','React & WebGL performance optimizer. Crafting portals with zero-latency storage hydration.','photo-1507003211169-0a1dd7228f2d'],
              ].map(([name,role,bio,photo]) => <article key={name} className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 rounded-2xl p-4 flex items-center gap-4"><img src={'https://images.unsplash.com/' + photo + '?auto=format&fit=crop&w=160&h=160&q=80'} alt="" className="w-16 h-16 rounded-full object-cover border border-[var(--workspace-primary,#f4e8be)]/60 shrink-0"/><div className="min-w-0"><div className="flex items-start gap-2 flex-wrap"><h4 className="text-sm font-bold text-zinc-950 dark:text-white">{name}</h4><span className="text-[10px] font-mono font-bold text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)]">{role}</span></div><p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300 leading-snug">{bio}</p></div></article>)}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 6: CONTACT US */}
      {activeModal === 'contact' && (
        <div className="calendar-tool-overlay fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[var(--ui-color-35023faebc,#161616)] border border-zinc-200 dark:border-white/15 rounded-3xl w-full max-w-md max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl transition-colors animate-in fade-in slide-in-from-bottom-3">
            {/* Header */}
            <div className="p-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]">
                  <Phone size={20} />
                </div>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-white font-display" data-ui-copy="copy-75c3c6395bc9">Contact Us</h3>
              </div>
              <button
                aria-label="Close contact"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSendContact} className="p-5 space-y-4 overflow-y-auto">
              {/* Full Name */}
              <div className="space-y-1">
                <label className="block text-[10px] font-mono font-bold tracking-widest text-zinc-500 dark:text-zinc-400 uppercase" data-ui-copy="copy-c051b794e72c">
                  FULL NAME
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)]"
                  required
                />
              </div>

              {/* Email Address */}
              <div className="space-y-1">
                <label className="block text-[10px] font-mono font-bold tracking-widest text-zinc-500 dark:text-zinc-400 uppercase" data-ui-copy="copy-d6a317652b31">
                  EMAIL ADDRESS
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)]"
                  required
                />
              </div>

              {/* Message / Request */}
              <div className="space-y-1">
                <label className="block text-[10px] font-mono font-bold tracking-widest text-zinc-500 dark:text-zinc-400 uppercase" data-ui-copy="copy-8a06b4d51f59">
                  MESSAGE / REQUEST
                </label>
                <textarea
                  rows={4}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)] resize-none"
                  required
                />
              </div>

              {/* Submit button */}
              <button
                type="submit"
                disabled={contactSent}
                className="w-full py-3 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
              >
                <Send size={15} />
                <span>{contactSent ? <span data-ui-copy="copy-f41dfe1fc7e9">{"Dispatched to Directors!"}</span> : <span data-ui-copy="copy-676615267903">{"Deploy Agent Message"}</span>}</span>
              </button>
              {contactError && <p role="alert" className="text-xs text-rose-400">{contactError}</p>}
              {contactSent && <p role="status" className="text-xs text-emerald-400">Message sent.</p>}
            </form>
          </div>
        </div>
      )}
      </ToolMotionLayer>}</AnimatePresence>
    </div>
  );
};
