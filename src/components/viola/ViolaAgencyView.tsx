import React, { useEffect, useRef, useState } from 'react';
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
  KeyRound,
  History,
  ShieldCheck,
  Settings,
  Bell,
} from 'lucide-react';
import { ViolaHeader } from '../ViolaHeader';
import { CreativeWorkspacePanelProps } from '../workspace/CreativeWorkspacePanel';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { PasswordManager } from './PasswordManager';
import { elapsedWorkSeconds, formatWorkTimer, workTimerProgress } from './workTimer';

interface ViolaAgencyViewProps {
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

function WorkTimerDisplay({ card }: { card: WorkspaceCard }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!card.timerRunning) return;
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [card.timerRunning, card.timerUpdatedAt]);
  const value = elapsedWorkSeconds(card.timerSeconds, Boolean(card.timerRunning), card.timerUpdatedAt ?? now, now);
  const { progress, overtime } = workTimerProgress(value);
  const time = formatWorkTimer(value ?? 0);
  const timerLabel = value === undefined ? time + ' · Attendance unavailable; no recorded time loaded' : time;
  return <div className="work-timer-layout">
    <div className="work-timer-copy">
      <h3 className="work-timer-title">Work Timer</h3>
      <span className="work-timer-value" aria-label={timerLabel} title={timerLabel}>{time}</span>
    </div>
    <div className="work-timer-dial" data-overtime={overtime}>
      <svg viewBox="0 0 120 120" role="progressbar" aria-label="8-hour workday" aria-valuemin={0} aria-valuemax={8} aria-valuenow={progress * 8} aria-valuetext={value === undefined ? 'Attendance unavailable' : formatWorkTimer(value) + (overtime ? ' · overtime' : '')}><circle className="work-timer-track" cx="60" cy="60" r="46" /><circle className="work-timer-arc" cx="60" cy="60" r="46" pathLength="100" strokeDasharray="100 100" strokeDashoffset={100 * (1 - progress)} style={{ opacity: progress === 0 ? 0 : 1 }} /></svg>
      <span className="work-timer-pause"><TimerIcon size={26} aria-hidden="true" /></span>
    </div>
  </div>;
}

function SortableWorkspaceCard({ card }: { card: WorkspaceCard }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: card.id });
  const Icon = card.icon;
  const CardElement = card.onClick ? 'button' : 'div';
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined }} className={`workspace-tool-card relative rounded-2xl ${isDragging ? 'opacity-70 shadow-xl' : ''}`}>
      <CardElement ref={setActivatorNodeRef} {...attributes} {...listeners} {...(card.onClick ? { type: 'button' as const, onClick: card.onClick, 'aria-label': card.title } : { role: 'group', 'aria-label': card.title, title: card.detail })}
        className={'w-full h-full bg-white dark:bg-[var(--ui-color-33ca933de9,#1a1a1a)] border border-zinc-200/80 dark:border-white/10 rounded-2xl p-4 text-left transition-colors group flex flex-col justify-between min-h-[140px] shadow-xs ' + (card.onClick ? 'hover:bg-zinc-50 dark:hover:bg-[var(--ui-color-4daa8717e6,#222222)] cursor-pointer' : 'cursor-default')}>
        {card.id === 'Work Timer' ? <WorkTimerDisplay card={card} /> : <>
        <div className="w-10 h-10 rounded-xl bg-[var(--workspace-primary,#f4e8be)]/30 dark:bg-[var(--ui-color-3a093f76d3,#2D2118)] border border-[var(--workspace-primary,#f4e8be)]/50 dark:border-[var(--workspace-primary,#f4e8be)]/20 flex items-center justify-center text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)]"><Icon size={19} /></div>
        <div className="w-full"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-bold text-zinc-950 dark:text-white font-display" data-ui-label={card.title}>{card.title}</h3>{card.onClick && <ChevronRight size={15} className="text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors shrink-0" />}</div>
          <div className={'flex justify-between gap-2 mt-0.5 ' + (card.id === 'Work Timer' ? 'items-end flex-wrap' : 'items-center')}><p className={'text-[11px] text-zinc-500 dark:text-zinc-400 ' + (card.id === 'Work Timer' ? 'min-w-0 flex-1 basis-36' : 'truncate')} data-ui-label={card.description}>{card.description}</p>{card.count && <span className={card.id === 'Work Timer' ? 'ml-auto shrink-0 text-2xl sm:text-[28px] leading-none font-semibold tabular-nums tracking-tight text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)]' : 'text-[10px] font-mono text-zinc-400 shrink-0'}>{card.count}</span>}</div></div>
        </>}
      </CardElement>

    </div>
  );
}

export const ViolaAgencyView: React.FC<ViolaAgencyViewProps> = ({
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
  onOpenNotificationsDashboard,
}) => {
  const [canViewActivityLog, setCanViewActivityLog] = useState(false);
  const [canViewUsers, setCanViewUsers] = useState(false);
  const [canViewRoles, setCanViewRoles] = useState(false);
  const [canViewSettings, setCanViewSettings] = useState(false);

  // Modal states
  const [activeModal, setActiveModal] = useState<
    'services' | 'packages' | 'feedback' | 'jobs' | 'team' | 'contact' | null
  >(null);
  const [activeStudioTool, setActiveStudioTool] = useState<StudioToolId | null>(null);
  const [toolDraft, setToolDraft] = useState<Record<string, string>>({});
  const [toolFiles, setToolFiles] = useState<Record<string, File | null>>({});
  const [toolSaved, setToolSaved] = useState(false);

  // Contact form state
  const [contactName, setContactName] = useState('Ahmed');
  const [contactEmail, setContactEmail] = useState('ahmed@client.com');
  const [contactMessage, setContactMessage] = useState('How can we elevate your digital footprints?');
  const [contactSent, setContactSent] = useState(false);

  // Feedback state
  const [rating, setRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  // Packages billing toggle (monthly vs annual)
  const [isAnnual, setIsAnnual] = useState(false);
  const [attendance, setAttendance] = useState<AttendanceToday | null>(null);
  const [attendanceError, setAttendanceError] = useState(false);
  useEffect(() => {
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
        // Retain today's last known total, frozen while the machine/service is unavailable.
        setAttendance(previous => previous?.state === 'ready' && previous.date === new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
          ? { ...previous, seconds: elapsedWorkSeconds(previous.seconds, previous.estimated, previous.receivedAt, Date.now()) ?? previous.seconds, estimated: false, receivedAt: Date.now() }
          : null);
      } }
      finally { pending = false; }
    };
    void refresh();
    const interval = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => { active = false; window.clearInterval(interval); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('focus', refresh); };
  }, []);
  const attendanceDescription = attendanceError ? 'Attendance unavailable · retrying' : !attendance ? 'Loading attendance…' : attendance.state === 'unlinked' ? 'Ask an admin to link your attendance' : attendance.state === 'missing' ? 'Employee not found · contact admin' : attendance.estimated ? 'Today · excluding breaks · estimated' : 'Today · excluding breaks';

  // Job application toast
  const [appliedJob, setAppliedJob] = useState<string | null>(null);
  const workspaceCards = [
    ...(canViewActivityLog ? [{ title: 'Notifications', description: 'Workspace announcements', count: 'Delivery dashboard', icon: Bell, onClick: onOpenNotificationsDashboard }] : []),
    { title: 'Inspiration', description: 'References and moodboards', count: `${workspaceProps.inspirationItems.length} references`, icon: Lightbulb, onClick: () => workspaceProps.onOpenInspiration?.() },
    { title: 'Bio Link', description: 'Viola links and socials', count: 'View links', icon: Globe, onClick: onOpenBioLink },
    { title: 'Client Assets', description: 'Client files and assets', count: `${workspaceProps.clientFiles.length} assets`, icon: HardDrive, onClick: onOpenUDrive },
    { title: 'Work Timer', timerRunning: !attendanceError && attendance?.state === 'ready' && attendance.estimated, timerUpdatedAt: attendance?.state === 'ready' ? attendance.receivedAt : undefined, timerSeconds: attendance?.state === 'ready' ? attendance.seconds : undefined, description: attendanceDescription, detail: attendanceError ? 'Last known total · attendance unavailable · retrying' : 'Asia/Baghdad · Refreshes every minute. Device sync may lag about 10 minutes. Open shifts are estimates, not proof of presence.', icon: TimerIcon },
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
    ...workspaceCards.map(card => ({ ...card, id: card.title })),
    ...STUDIO_TOOLS.filter(tool => tool.id !== 'post-analysis').map(tool => ({ ...tool, id: `tool:${tool.id}`, onClick: () => openStudioTool(tool.id) })),
    { id: 'shortcut:services', title: 'Our Services', description: 'Services for your brand', icon: Sparkles, onClick: () => setActiveModal('services') },
    { id: 'shortcut:packages', title: 'Packages', description: 'Choose your package', icon: Crown, onClick: () => setActiveModal('packages') },
  ];
  const positions = new Map(cardOrder.map((id, index) => [id, index]));
  const sortedCards = [...allCards].sort((a, b) => (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity));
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
    setContactSent(true);
    setTimeout(() => {
      setContactSent(false);
      setActiveModal(null);
    }, 1600);
  };

  const handleSendFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackSent(true);
    setTimeout(() => {
      setFeedbackSent(false);
      setActiveModal(null);
      setFeedbackText('');
    }, 1600);
  };

  const handleApplyJob = (title: string) => {
    setAppliedJob(title);
    setTimeout(() => setAppliedJob(null), 2500);
  };

  return (
    <div className="flex flex-col h-full bg-[var(--ui-color-9a527891ad,#fafafa)] dark:bg-[var(--ui-color-3666b5f0c6,#0d0d0d)] overflow-y-auto pb-28 text-zinc-900 dark:text-white font-sans selection:bg-[var(--workspace-primary,#f4e8be)]/40 antialiased transition-colors">
      {/* Main Agency Content (Responsive Web Dashboard Layout) */}
      <div className="px-4 sm:px-8 space-y-6 max-w-6xl lg:max-w-7xl mx-auto w-full pt-3 md:pt-6">
        <section aria-label="Workspace" className="space-y-3" data-ui-aria-label="copy-66ded8295b52">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="text-base font-bold text-zinc-950 dark:text-white font-display" data-ui-copy="copy-f606742f863e">Workspace</h2>

          </div>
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

      {activeStudioTool === 'password-manager' && <PasswordManager onClose={closeStudioTool} />}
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
                <button
                  onClick={() => {
                    setActiveModal('contact');
                    setContactMessage('I would like to discuss the Viola Wedding Package.');
                  }}
                  className="w-full py-2.5 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-extrabold text-xs transition-colors cursor-pointer"
                 data-ui-copy="copy-72ea1ddc421e">
                  Discuss a Wedding Package
                </button>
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
                <button
                  onClick={() => {
                    setActiveModal('contact');
                    setContactMessage('Inquiring about the Growth Package ($4900/mo).');
                  }}
                  className="w-full py-2.5 rounded-xl bg-zinc-200 dark:bg-white/10 hover:bg-zinc-300 dark:hover:bg-white/15 text-zinc-900 dark:text-white font-bold text-xs transition-colors cursor-pointer"
                 data-ui-copy="copy-ba7da1be5d72">
                  Initiate Pilot Account
                </button>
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
                <button
                  onClick={() => {
                    setActiveModal('contact');
                    setContactMessage('Inquiring about the Agency Pro Package ($8500/mo).');
                  }}
                  className="w-full py-2.5 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-extrabold text-xs transition-colors shadow-md cursor-pointer"
                 data-ui-copy="copy-ba7da1be5d72">
                  Initiate Pilot Account
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: FEEDBACK */}
      {activeModal === 'feedback' && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[var(--ui-color-35023faebc,#161616)] border border-zinc-200 dark:border-white/15 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl transition-colors">
            {/* Header */}
            <div className="p-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]">
                  <Star size={20} />
                </div>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-white font-display" data-ui-copy="copy-068c9b670029">Feedback</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSendFeedback} className="p-5 space-y-4">
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed text-center max-w-xs mx-auto" data-ui-copy="copy-9d4402cf38bb">
                Your continuous feedback fuels our pursuit of perfection. How would you rate your agency interface today?
              </p>

              {/* Star Rating */}
              <div className="flex items-center justify-center gap-2 py-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    type="button"
                    key={star}
                    onClick={() => setRating(star)}
                    className="text-amber-500 dark:text-[var(--workspace-primary,#f4e8be)] hover:scale-110 transition-transform cursor-pointer"
                  >
                    <Star
                      size={28}
                      fill={star <= rating ? '#f4e8be' : 'none'}
                      stroke="currentColor"
                    />
                  </button>
                ))}
              </div>

              {/* Commentary */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-mono font-bold tracking-widest text-zinc-500 dark:text-zinc-400 uppercase" data-ui-copy="copy-afcf4a791cff">
                  COMMENTARY
                </label>
                <textarea
                  rows={3}
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="Tell us what you liked, or where we can polish further..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)] resize-none" data-ui-placeholder="copy-e46c38ff5d90"
                />
              </div>

              <button
                type="submit"
                disabled={feedbackSent}
                className="w-full py-3 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
              >
                <Send size={15} />
                <span>{feedbackSent ? <span data-ui-copy="copy-379b4cdea87d">{"Submitted! Thank You"}</span> : <span data-ui-copy="copy-49a434736204">{"Submit Experience Log"}</span>}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: JOBS */}
      {activeModal === 'jobs' && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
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
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: MEET THE TEAM */}
      {activeModal === 'team' && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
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
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              {/* Member 1 */}
              <div className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 rounded-2xl p-3.5 flex items-center gap-3">
                <img
                  src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&h=160&q=80"
                  alt="Shahad"
                  className="w-13 h-13 rounded-full object-cover border border-[var(--workspace-primary,#f4e8be)]/60 shrink-0"
                />
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-4e423e5f5b04">Shahad</h4>
                    <span className="text-[10px] font-mono font-bold text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)] uppercase" data-ui-copy="copy-32fa9b9cb223">Founder & Creative Director</span>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-snug" data-ui-copy="copy-d2d060a71f78">
                    Architect of Viola Studio. Directing high-stakes agency partnerships and visual identity standards.
                  </p>
                </div>
              </div>

              {/* Member 2 */}
              <div className="bg-zinc-50 dark:bg-[var(--ui-color-d374542c56,#1d1d1d)] border border-zinc-200 dark:border-white/10 rounded-2xl p-3.5 flex items-center gap-3">
                <img
                  src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&h=160&q=80"
                  alt="Bejar"
                  className="w-13 h-13 rounded-full object-cover border border-[var(--workspace-primary,#f4e8be)]/60 shrink-0"
                />
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-1ac6f30a0dd8">Bejar</h4>
                    <span className="text-[10px] font-mono font-bold text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)] uppercase" data-ui-copy="copy-83ca5eb535de">Head of Production</span>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-snug" data-ui-copy="copy-4dbcbe18f03a">
                    Bespoke cinematic specialist, translating blueprints into pixel-perfect audio/video feeds.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 6: CONTACT US */}
      {activeModal === 'contact' && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
          <div className="bg-white dark:bg-[var(--ui-color-35023faebc,#161616)] border border-zinc-200 dark:border-white/15 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl transition-colors">
            {/* Header */}
            <div className="p-4 border-b border-zinc-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]">
                  <Phone size={20} />
                </div>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-white font-display" data-ui-copy="copy-75c3c6395bc9">Contact</h3>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-white/5 hover:bg-zinc-200 dark:hover:bg-white/10 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSendContact} className="p-5 space-y-4">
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
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
