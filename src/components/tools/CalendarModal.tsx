import React, { useState, useMemo } from 'react';
import { CalendarEvent, CalendarContentType, CalendarTaskStatus } from '../../types';
import { VIOLA_CLIENTS, CURRENT_USER } from '../../data/mockData';
import { SatisfyingDeleteButton } from '../common/SatisfyingDeleteButton';
import { 
  ArrowLeft,
  X, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown,
  Plus, 
  Check, 
  Clock, 
  Calendar as CalendarIcon,
  Play, 
  Layers, 
  FileText, 
  Copy, 
  CheckCircle2, 
  Trash2, 
  User, 
  Filter,
  Sparkles,
  AlertTriangle,
  Send,
  Video,
  ExternalLink
} from 'lucide-react';

interface CalendarModalProps {
  events: CalendarEvent[];
  onClose?: () => void;
  onAddEvent: (newEvent: CalendarEvent) => void;
  onDeleteEvent: (eventId: string) => void;
  isInline?: boolean;
}

// Dashboard reference date used by the studio's seeded calendar content.
const REFERENCE_TODAY = '2026-11-05';

const TEAM_MEMBERS = [
  { id: 'user_me', name: 'Shahad (Lead Partner)', role: 'Owner', avatar: CURRENT_USER.avatar },
  { id: 'u_sarah', name: 'Sarah Jenkins', role: 'Video Lead', avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=120&h=120&q=80' },
  { id: 'u_arman', name: 'armanezaat🎬', role: 'Senior Director', avatar: 'https://images.unsplash.com/photo-1527980965255-d3b416303d12?auto=format&fit=crop&w=120&h=120&q=80' },
  { id: 'u_elena', name: 'Elena Rostova', role: 'Lead Photographer', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&h=120&q=80' },
  { id: 'u_marcus', name: 'Marcus Vance', role: 'Brand Strategist', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=120&h=120&q=80' },
  { id: 'u_jomaa', name: 'Jomaa Akreyi', role: 'Production Lead', avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&h=120&q=80' }
];

const CONTENT_TYPES: CalendarContentType[] = [
  'Post',
  'Reel',
  'Story',
  'Carousel',
  'Campaign',
  'Photography',
  'Video',
  'Design',
  'Other'
];

const STATUS_OPTIONS: CalendarTaskStatus[] = [
  'Planned',
  'Draft',
  'In Production',
  'Review Ready',
  'Client Approved',
  'Live',
  'In Progress',
  'Needs Review',
  'Approved',
  'Scheduled',
  'Published'
];

export const CalendarModal: React.FC<CalendarModalProps> = ({
  events,
  onClose,
  onAddEvent,
  onDeleteEvent,
  isInline = false,
}) => {
  // Navigation & Date State
  const [selectedDateStr, setSelectedDateStr] = useState<string>(REFERENCE_TODAY);
  const [monthViewDate, setMonthViewDate] = useState<Date>(new Date(`${REFERENCE_TODAY}T12:00:00`));

  // Selection & Detail View
  const [selectedEventId, setSelectedEventId] = useState<string | null>('ev_bsmiley_1');
  const [activeDetailEvent, setActiveDetailEvent] = useState<CalendarEvent | null>(null);

  // Filters
  const [clientFilter, setClientFilter] = useState<string>('all');
  const [employeeFilter, setEmployeeFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showFilterDrawer, setShowFilterDrawer] = useState<boolean>(false);

  // Add Task Modal State
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState<boolean>(false);
  const [isFormDirty, setIsFormDirty] = useState<boolean>(false);

  // Add Task Form Fields
  const [newClientName, setNewClientName] = useState<string>(VIOLA_CLIENTS[0].name);
  const [newContentType, setNewContentType] = useState<CalendarContentType>('Post');
  const [newTaskTitle, setNewTaskTitle] = useState<string>('');
  const [newTaskDate, setNewTaskDate] = useState<string>(selectedDateStr);
  const [newTaskTime, setNewTaskTime] = useState<string>('10:00 AM');
  const [newTaskStatus, setNewTaskStatus] = useState<CalendarTaskStatus>('Planned');
  const [newTaskNote, setNewTaskNote] = useState<string>('');
  const [newTaskCaption, setNewTaskCaption] = useState<string>('');
  const [newAssignedName, setNewAssignedName] = useState<string>(TEAM_MEMBERS[0].name);
  const [newMediaPreview, setNewMediaPreview] = useState<string>('');

  // Toast / notification
  const [copiedCaption, setCopiedCaption] = useState<boolean>(false);

  // Selected Date Display
  const parsedSelectedDate = useMemo(() => {
    const [y, m, d] = selectedDateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return {
      monthName: monthNames[dateObj.getMonth()],
      dayNumber: dateObj.getDate(),
      year: dateObj.getFullYear(),
      dayName: dayNames[dateObj.getDay()],
      formatted: `${monthNames[dateObj.getMonth()]} ${dateObj.getDate()}, ${dateObj.getFullYear()}`
    };
  }, [selectedDateStr]);

  const isSelectedDateToday = selectedDateStr === REFERENCE_TODAY;

  // Month grid calculation for the Month Calendar on the top of the section
  const monthGrid = useMemo(() => {
    const year = monthViewDate.getFullYear();
    const month = monthViewDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay(); // Sunday is 0
    const startOffset = firstDayIndex;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: {
      dayNumber: number;
      isCurrentMonth: boolean;
      dateStr: string;
      monthOffset: -1 | 0 | 1;
      hasEvents?: boolean;
      isSelected?: boolean;
      isToday?: boolean;
    }[] = [];

    // Previous month padding, with valid dates so users can navigate by selecting one.
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i--) {
      const dayNumber = prevMonthDays - i;
      const date = new Date(year, month - 1, dayNumber);
      cells.push({
        dayNumber,
        isCurrentMonth: false,
        dateStr: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`,
        monthOffset: -1,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const monthStr = String(month + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      const fullDateStr = `${year}-${monthStr}-${dayStr}`;
      const hasEvents = events.some(e => (e.date || e.dateStr) === fullDateStr);
      cells.push({
        dayNumber: d,
        isCurrentMonth: true,
        dateStr: fullDateStr,
        monthOffset: 0,
        hasEvents,
        isToday: fullDateStr === REFERENCE_TODAY,
        isSelected: fullDateStr === selectedDateStr
      });
    }

    // Remaining padding to complete 7-day rows
    const totalCells = Math.ceil(cells.length / 7) * 7;
    let nextDay = 1;
    while (cells.length < totalCells) {
      cells.push({
        dayNumber: nextDay,
        isCurrentMonth: false,
        dateStr: `${new Date(year, month + 1, nextDay).getFullYear()}-${String(new Date(year, month + 1, nextDay).getMonth() + 1).padStart(2, '0')}-${String(nextDay++).padStart(2, '0')}`,
        monthOffset: 1,
      });
    }

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    return {
      title: `${monthNames[month]} ${year}`,
      monthNumber: String(month + 1).padStart(2, '0'),
      cells
    };
  }, [monthViewDate, events, selectedDateStr]);

  const handleSelectDateFromCalendar = (dateStr: string) => {
    if (!dateStr) return;
    setSelectedDateStr(dateStr);
    
    const [y, m, d] = dateStr.split('-').map(Number);
    setMonthViewDate(new Date(y, m - 1, 1));
  };

  // Jump to Today
  const handleJumpToToday = () => {
    setSelectedDateStr(REFERENCE_TODAY);
    setMonthViewDate(new Date(2026, 10, 1));
  };

  // Back Button / Exit handling
  const handleRequestExit = () => {
    if (showAddModal && isFormDirty) {
      setShowDiscardConfirm(true);
    } else if (onClose) {
      onClose();
    }
  };

  const handleConfirmDiscard = () => {
    setIsFormDirty(false);
    setShowDiscardConfirm(false);
    setShowAddModal(false);
    resetForm();
  };

  const resetForm = () => {
    setNewTaskTitle('');
    setNewTaskNote('');
    setNewTaskCaption('');
    setNewMediaPreview('');
    setIsFormDirty(false);
  };

  // Open Add Task Modal
  const handleOpenAddModal = () => {
    setNewTaskDate(selectedDateStr);
    setShowAddModal(true);
  };

  // Submit New Task
  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const matchedClient = VIOLA_CLIENTS.find(c => c.name === newClientName) || VIOLA_CLIENTS[0];
    const matchedMember = TEAM_MEMBERS.find(m => m.name === newAssignedName) || TEAM_MEMBERS[0];

    const newTask: CalendarEvent = {
      id: `ev_${Date.now()}`,
      clientId: matchedClient.id,
      title: newTaskTitle.trim(),
      clientName: matchedClient.name,
      type: newContentType.toLowerCase() as any,
      contentType: newContentType,
      status: newTaskStatus,
      date: newTaskDate,
      startTime: newTaskTime,
      endTime: newTaskTime,
      clientLogo: matchedClient.logo,
      clientColor: matchedClient.color,
      note: newTaskNote.trim() || undefined,
      caption: newTaskCaption.trim() || undefined,
      mediaPreview: newMediaPreview.trim() || undefined,
      assignedTo: {
        name: matchedMember.name,
        avatar: matchedMember.avatar,
        role: matchedMember.role
      }
    };

    onAddEvent(newTask);
    setSelectedEventId(newTask.id);
    resetForm();
    setShowAddModal(false);
  };

  // Tasks for selected date filtered
  const dayEvents = useMemo(() => {
    return events
      .filter((ev) => ev.date === selectedDateStr)
      .filter((ev) => {
        if (clientFilter !== 'all' && ev.clientName !== clientFilter) return false;
        if (typeFilter !== 'all' && (ev.contentType || ev.type) !== typeFilter) return false;
        if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
  }, [events, selectedDateStr, clientFilter, typeFilter, statusFilter]);

  const monthEvents = useMemo(() => events.filter((event) => {
    const eventDate = event.date || event.dateStr || '';
    const eventEmployee = typeof event.assignedTo === 'string'
      ? event.assignedTo
      : event.assignedTo?.name || (typeof event.assignee === 'string' ? event.assignee : event.assignee?.name);
    const inMonth = eventDate.startsWith(`${monthViewDate.getFullYear()}-${String(monthViewDate.getMonth() + 1).padStart(2, '0')}-`);
    return inMonth &&
      (clientFilter === 'all' || event.clientName === clientFilter) &&
      (employeeFilter === 'all' || eventEmployee === employeeFilter) &&
      (typeFilter === 'all' || (event.contentType || event.type) === typeFilter) &&
      (statusFilter === 'all' || event.status === statusFilter);
  }), [events, monthViewDate, clientFilter, employeeFilter, typeFilter, statusFilter]);

  // Helper to find client info
  const getClientInfo = (clientName: string) => {
    return VIOLA_CLIENTS.find(c => c.name.toLowerCase() === clientName.toLowerCase()) || {
      name: clientName,
      logo: '',
      color: '#7026ED',
      industry: 'Agency Client'
    };
  };

  // Helper badge color for content types
  const getContentTypeBadge = (type?: string) => {
    switch ((type || '').toLowerCase()) {
      case 'reel':
        return 'bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300 border-purple-200/60 dark:border-purple-800/40';
      case 'post':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200/60 dark:border-amber-800/40';
      case 'carousel':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200/60 dark:border-blue-800/40';
      case 'story':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200/60 dark:border-rose-800/40';
      case 'campaign':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800/40';
      default:
        return 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200 border-zinc-200/60 dark:border-zinc-700/60';
    }
  };

  // Helper for status badge
  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'Scheduled':
        return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
      case 'In Progress':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
      case 'Approved':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
      case 'Published':
        return 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20';
      case 'Needs Review':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20';
      default:
        return 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/20';
    }
  };

  // Copy caption utility
  const handleCopyCaption = (captionText?: string) => {
    if (!captionText) return;
    navigator.clipboard.writeText(captionText);
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 2200);
  };

  return (
    <div className={isInline 
      ? "flex-1 w-full h-full overflow-y-auto pb-28 sm:pb-32 bg-[var(--ui-color-b1b2e18351,#080a0e)] flex flex-col items-center justify-start p-2 sm:p-4 lg:p-5 select-none"
      : "fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
    }>
      {/* Viola Agency Calendar Container matching layout */}
      <div 
        id="viola_calendar_container"
        className={`bg-[var(--ui-color-14425092b4,#07142b)] text-slate-100 w-full ${
          isInline
            ? 'max-w-none min-h-[780px] rounded-3xl sm:rounded-[36px] shadow-lg border border-blue-300/15'
            : 'max-w-[1400px] h-[100dvh] sm:h-[90vh] sm:max-h-[1000px] sm:rounded-[36px] shadow-2xl border-0 sm:border border-blue-300/15'
        } overflow-hidden flex flex-col relative font-sans antialiased`}
      >
        
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 lg:p-7 pb-28">
          <section className="rounded-[28px] border border-blue-300/15 bg-gradient-to-br from-[var(--ui-color-851efcc73f,#10264a)] via-[var(--ui-color-48a436a387,#081a37)] to-[var(--ui-color-14425092b4,#07142b)] p-4 sm:p-6 lg:p-8 shadow-[0_18px_60px_rgba(0,0,0,0.25)]">
            <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-5">
              <div className="flex min-w-0 items-center gap-2 sm:gap-4">
                <button
                  type="button"
                  onClick={() => setMonthViewDate((date) => new Date(date.getFullYear(), date.getMonth() - 1, 1))}
                  aria-label="Previous month"
                  className="h-9 w-9 shrink-0 rounded-xl sm:h-11 sm:w-11 sm:rounded-2xl border border-amber-300/10 bg-white/[0.04] text-amber-400 flex items-center justify-center hover:bg-white/[0.08] transition-colors" data-ui-aria-label="copy-96f1448ca0d0"
                >
                  <ChevronLeft size={23} />
                </button>
                <h1 className="flex min-w-0 flex-1 items-baseline justify-center gap-1.5 whitespace-nowrap font-display font-extrabold tracking-tight sm:flex-none sm:gap-3">
                  <span className="text-2xl sm:text-5xl text-amber-400">{monthGrid.monthNumber}</span>
                  <span className="text-xl min-[360px]:text-2xl sm:text-5xl text-white">{monthGrid.title.split(' ')[0]}</span>
                  <span className="text-base min-[360px]:text-lg sm:text-4xl text-slate-400 font-semibold">{monthViewDate.getFullYear()}</span>
                </h1>
                <button
                  type="button"
                  onClick={() => setMonthViewDate((date) => new Date(date.getFullYear(), date.getMonth() + 1, 1))}
                  aria-label="Next month"
                  className="h-9 w-9 shrink-0 rounded-xl sm:h-11 sm:w-11 sm:rounded-2xl border border-amber-300/10 bg-white/[0.04] text-amber-400 flex items-center justify-center hover:bg-white/[0.08] transition-colors" data-ui-aria-label="copy-3b5ec19ea8a0"
                >
                  <ChevronRight size={23} />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-3 rounded-2xl border border-amber-400/15 bg-white/[0.06] text-slate-300 font-semibold hover:bg-white/10 transition-colors"
                 data-ui-copy="copy-c81ec26970f6">Print</button>
                <button
                  type="button"
                  disabled
                  title="PDF calendar import is not connected yet"
                  className="px-5 py-3 rounded-2xl border border-amber-400/15 bg-white/[0.06] text-slate-400/70 font-semibold cursor-not-allowed"
                 data-ui-copy="copy-fcac8e3b51b8" data-ui-title="copy-0f8f2ba644ee">Import PDF</button>
                <button
                  id="calendar_add_task"
                  type="button"
                  onClick={handleOpenAddModal}
                  className="px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center gap-2 transition-colors"
                >
                  <Plus size={18} /><span data-ui-copy="copy-fabc9e3adc83">Add Task
                </span></button>
                {!isInline && onClose && (
                  <button
                    type="button"
                    onClick={handleRequestExit}
                    aria-label="Close calendar"
                    className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 text-slate-300 hover:bg-white/10" data-ui-aria-label="copy-bb4ec9bfba89"
                  >
                    <X size={20} />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <label className="block min-w-0">
                <span className="block mb-2 text-sm font-semibold text-slate-300" data-ui-copy="copy-b65e364127b7">Client preview</span>
                <span className="relative block">
                  <select value={clientFilter} onChange={(event) => setClientFilter(event.target.value)} className="w-full h-12 appearance-none rounded-xl border border-slate-500/50 bg-[var(--ui-color-773abd8807,#122443)] px-4 pr-10 text-sm text-slate-100 outline-none focus:border-amber-400/60">
                    <option value="all" data-ui-copy="copy-3c124de43ef7">Client Preview</option>
                    {VIOLA_CLIENTS.map((client) => <option key={client.id} value={client.name}>{client.name}</option>)}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                </span>
              </label>
              <label className="block min-w-0">
                <span className="block mb-2 text-sm font-semibold text-slate-300" data-ui-copy="copy-45d0df390133">Employee</span>
                <span className="relative block">
                  <select value={employeeFilter} onChange={(event) => setEmployeeFilter(event.target.value)} className="w-full h-12 appearance-none rounded-xl border border-slate-500/50 bg-[var(--ui-color-773abd8807,#122443)] px-4 pr-10 text-sm text-slate-100 outline-none focus:border-amber-400/60">
                    <option value="all" data-ui-copy="copy-63e950f8d80a">All Employees</option>
                    {TEAM_MEMBERS.map((member) => <option key={member.id} value={member.name}>{member.name}</option>)}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                </span>
              </label>
            </div>
          </section>

          <section aria-label={`${monthGrid.title} calendar`} className="mt-5 pb-2">
            <div>
              <div className="grid grid-cols-7 gap-1.5 sm:gap-3 mb-2">
                {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((day) => (
                  <div key={day} className="h-9 sm:h-12 rounded-xl sm:rounded-2xl bg-[var(--ui-color-554d6ae057,#0b1424)] flex items-center justify-center text-amber-400 text-[9px] sm:text-sm font-bold tracking-[0.08em] sm:tracking-[0.18em]">
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
                {monthGrid.cells.map((cell, index) => {
                  const cellEvents = monthEvents.filter((event) => (event.date || event.dateStr) === cell.dateStr);
                  const selected = selectedDateStr === cell.dateStr;
                  return (
                    <button
                      type="button"
                      key={`${cell.dateStr}-${index}`}
                      onClick={() => {
                        setSelectedDateStr(cell.dateStr);
                        if (cell.monthOffset !== 0) setMonthViewDate((date) => new Date(date.getFullYear(), date.getMonth() + cell.monthOffset, 1));
                      }}
                      className={`min-h-[68px] sm:min-h-[178px] rounded-xl sm:rounded-[24px] border p-1.5 sm:p-4 text-left flex flex-col transition-colors ${
                        selected
                          ? 'border-amber-400/50 bg-[var(--ui-color-064f558a8e,#091a36)]'
                          : cell.isCurrentMonth
                            ? 'border-slate-700/60 bg-[var(--ui-color-01883c13dc,#07162f)] hover:border-slate-500/80'
                            : 'border-slate-800/50 bg-[var(--ui-color-660b2a7d14,#07142a)]/70 text-slate-500'
                      }`}
                    >
                      <span className={`w-7 h-7 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-xs sm:text-base font-bold ${cell.isCurrentMonth ? 'bg-[var(--ui-color-4e7cda6533,#182e4d)] text-white' : 'bg-[var(--ui-color-e72e6f5f07,#142642)] text-slate-500'}`}>
                        {cell.dayNumber}
                      </span>
                      <div className="mt-auto w-full space-y-1.5">
                        {cellEvents.length ? cellEvents.slice(0, 3).map((event) => (
                          <span
                            key={event.id}
                            role="button"
                            tabIndex={0}
                            onClick={(clickEvent) => {
                              clickEvent.stopPropagation();
                              setSelectedEventId(event.id);
                              setActiveDetailEvent(event);
                            }}
                            onKeyDown={(keyEvent) => {
                              if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
                                keyEvent.stopPropagation();
                                setSelectedEventId(event.id);
                                setActiveDetailEvent(event);
                              }
                            }}
                            className="block truncate rounded-md sm:rounded-lg bg-amber-400/10 px-1 sm:px-2 py-1 text-[8px] sm:text-xs text-amber-200"
                          >
                            {event.clientName}: {event.title}
                          </span>
                        )) : (
                          <span className={`sr-only sm:not-sr-only sm:text-sm ${cell.isCurrentMonth ? 'text-slate-400' : 'text-slate-600'}`}>
                            {cell.isCurrentMonth ? <span data-ui-copy="copy-b48c20d20270">{"No activity"}</span> : <span data-ui-copy="copy-1ae0aec0be66">{"Overflow day"}</span>}
                          </span>
                        )}
                        {cellEvents.length > 3 && <span className="block text-[10px] text-slate-400">+{cellEvents.length - 3}<span data-ui-copy="copy-1b6f03cfdf68">more</span></span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* ============================================================ */}
        {/* TASK DETAIL VIEW SHEET (Card Click Details) */}
        {/* ============================================================ */}
        {activeDetailEvent && (
          <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-xs flex flex-col justify-end">
            <div className="bg-white dark:bg-[var(--ui-color-60f740b9f2,#14121B)] rounded-t-[32px] max-h-[85%] overflow-y-auto border-t border-zinc-200 dark:border-white/10 p-6 space-y-5 shadow-2xl animate-in slide-in-from-bottom duration-200">
              
              {/* Header with Close */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {activeDetailEvent.clientLogo ? (
                    <img
                      src={activeDetailEvent.clientLogo}
                      alt={activeDetailEvent.clientName}
                      className="w-9 h-9 rounded-xl object-cover border border-zinc-200 dark:border-white/10"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-xl bg-[var(--ui-color-38078b1381,#7026ED)] text-white flex items-center justify-center font-bold">
                      {activeDetailEvent.clientName.charAt(0)}
                    </div>
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                      {activeDetailEvent.clientName}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {activeDetailEvent.date} • {activeDetailEvent.startTime}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setActiveDetailEvent(null)}
                  className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Badges */}
              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold tracking-wider uppercase px-2.5 py-1 rounded-md border ${getContentTypeBadge(activeDetailEvent.contentType || activeDetailEvent.type)}`}>
                  {activeDetailEvent.contentType || activeDetailEvent.type}
                </span>

                {/* Status Dropdown / Badge */}
                <select aria-label="Task status" value={activeDetailEvent.status} onChange={e => {
                  const updated = {...activeDetailEvent, status: e.target.value as CalendarTaskStatus};
                  onAddEvent(updated); setActiveDetailEvent(updated);
                }} className="rounded-lg border border-zinc-300 dark:border-white/10 bg-white dark:bg-zinc-900 px-3 py-2 text-sm" data-ui-aria-label="copy-de19e605131d">
                  {STATUS_OPTIONS.map(status => <option key={status} value={status}>{status}</option>)}
                </select>
              </div>

              {/* Task Title */}
              <div>
                <h2 className="text-xl font-extrabold text-zinc-900 dark:text-white">
                  {activeDetailEvent.title}
                </h2>
              </div>

              {/* Content Preview (Artwork, Reel, Carousel) */}
              {activeDetailEvent.mediaPreview && (
                <div className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 relative group">
                  <img
                    src={activeDetailEvent.mediaPreview}
                    alt="Content Artwork Preview"
                    className="w-full h-48 object-cover"
                  />
                  {activeDetailEvent.contentType === 'Reel' && (
                    <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-white/90 text-[var(--ui-color-38078b1381,#7026ED)] flex items-center justify-center shadow-lg">
                        <Play size={22} className="ml-1 fill-[var(--ui-color-38078b1381,#7026ED)]" />
                      </div>
                    </div>
                  )}
                  {activeDetailEvent.mediaCount && (
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/70 text-white text-[11px] font-bold backdrop-blur-md">
                      {activeDetailEvent.mediaCount}<span data-ui-copy="copy-9a0c5b16a35f">slides
                    </span></span>
                  )}
                </div>
              )}

              {/* Creative Brief / Notes */}
              {activeDetailEvent.note && (
                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-100 dark:border-white/5 space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400" data-ui-copy="copy-e19db3fb2867">
                    Production Notes
                  </span>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    {activeDetailEvent.note}
                  </p>
                </div>
              )}

              {/* Caption Section with 1-Click Copy */}
              {activeDetailEvent.caption && (
                <div className="p-4 rounded-2xl bg-purple-500/5 dark:bg-[var(--ui-color-38078b1381,#7026ED)]/10 border border-[var(--ui-color-38078b1381,#7026ED)]/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ui-color-38078b1381,#7026ED)] dark:text-[var(--ui-color-13969980f5,#A78BFA)]" data-ui-copy="copy-53a0ef94723f">
                      Social Caption
                    </span>
                    <button
                      onClick={() => handleCopyCaption(activeDetailEvent.caption)}
                      className="text-xs font-bold text-[var(--ui-color-38078b1381,#7026ED)] dark:text-[var(--ui-color-13969980f5,#A78BFA)] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      {copiedCaption ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedCaption ? <span data-ui-copy="copy-27ac6496d039">{"Copied"}</span> : <span data-ui-copy="copy-0b5d0a43f254">{"Copy"}</span>}</span>
                    </button>
                  </div>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed font-sans whitespace-pre-line">
                    {activeDetailEvent.caption}
                  </p>
                </div>
              )}

              {/* Assigned Team Member */}
              {activeDetailEvent.assignedTo && (
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-100 dark:border-white/5">
                  <div className="flex items-center gap-3">
                    <img
                      src={activeDetailEvent.assignedTo.avatar}
                      alt={activeDetailEvent.assignedTo.name}
                      className="w-10 h-10 rounded-full object-cover border border-white dark:border-zinc-800"
                    />
                    <div>
                      <span className="text-[11px] text-zinc-400" data-ui-copy="copy-518b171f1731">Assigned Lead</span>
                      <p className="text-xs font-bold text-zinc-900 dark:text-white">
                        {activeDetailEvent.assignedTo.name}
                      </p>
                    </div>
                  </div>

                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-zinc-200/60 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-medium">
                    {activeDetailEvent.assignedTo.role || <span data-ui-copy="copy-61bbd2a0dbcb">{"Partner"}</span>}
                  </span>
                </div>
              )}

              {/* Actions with Satisfying Delete Animation */}
              <div className="pt-3 flex items-center justify-between gap-3">
                <SatisfyingDeleteButton
                  size="md"
                  label="Delete"
                  onDelete={async () => {
                    onDeleteEvent(activeDetailEvent.id);
                    setActiveDetailEvent(null);
                  }}
                />

                <button
                  onClick={() => setActiveDetailEvent(null)}
                  className="flex-1 py-3 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-bold text-xs hover:opacity-90 transition-opacity text-center"
                 data-ui-copy="copy-936a8190603d">
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* ADD CALENDAR TASK MODAL */}
        {/* ============================================================ */}
        {showAddModal && (
          <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex flex-col justify-end sm:items-center sm:justify-center p-0 sm:p-4">
            <div className="bg-white dark:bg-[var(--ui-color-9ffdb1158f,#15131C)] w-full max-w-[420px] rounded-t-[32px] sm:rounded-[28px] max-h-[90vh] overflow-y-auto border border-zinc-200 dark:border-white/10 p-6 space-y-5 shadow-2xl animate-in slide-in-from-bottom duration-200">
              
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[var(--ui-color-38078b1381,#7026ED)]/10 text-[var(--ui-color-38078b1381,#7026ED)] flex items-center justify-center">
                    <Plus size={18} strokeWidth={2.5} />
                  </div>
                  <h3 className="text-lg font-extrabold text-zinc-900 dark:text-white" data-ui-copy="copy-bbedbb979b50">
                    Add Calendar Task
                  </h3>
                </div>

                <button
                  onClick={() => {
                    if (isFormDirty) {
                      setShowDiscardConfirm(true);
                    } else {
                      setShowAddModal(false);
                    }
                  }}
                  className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateTask} className="space-y-4 text-xs">
                
                {/* Client Picker */}
                <div className="space-y-1.5">
                  <label className="font-bold text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-0a87af133efa">
                    Client
                  </label>
                  <select
                    value={newClientName}
                    onChange={(e) => {
                      setNewClientName(e.target.value);
                      setIsFormDirty(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ui-color-38078b1381,#7026ED)]"
                  >
                    {VIOLA_CLIENTS.map((client) => (
                      <option key={client.id} value={client.name}>
                        {client.name} ({client.industry})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Content Type Picker Pills */}
                <div className="space-y-1.5">
                  <label className="font-bold text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-18d5888841e0">
                    Content Type
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {CONTENT_TYPES.map((type) => (
                      <button
                        type="button"
                        key={type}
                        onClick={() => {
                          setNewContentType(type);
                          setIsFormDirty(true);
                        }}
                        className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                          newContentType === type
                            ? 'bg-[var(--ui-color-38078b1381,#7026ED)] text-white shadow-xs'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Task Name */}
                <div className="space-y-1.5">
                  <label className="font-bold text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-857bf4cab53a">
                    Task Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Summer Product Reel"
                    value={newTaskTitle}
                    onChange={(e) => {
                      setNewTaskTitle(e.target.value);
                      setIsFormDirty(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[var(--ui-color-38078b1381,#7026ED)]" data-ui-placeholder="copy-a6d750c103d6"
                  />
                </div>

                {/* Date and Time Row */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="font-bold text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-592e07589f7e">
                      Date
                    </label>
                    <input
                      type="date"
                      value={newTaskDate}
                      onChange={(e) => {
                        setNewTaskDate(e.target.value);
                        setIsFormDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ui-color-38078b1381,#7026ED)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-03e5c907d113">
                      Time
                    </label>
                    <input
                      type="text"
                      placeholder="10:30 AM"
                      value={newTaskTime}
                      onChange={(e) => {
                        setNewTaskTime(e.target.value);
                        setIsFormDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ui-color-38078b1381,#7026ED)]" data-ui-placeholder="copy-bdcb623b6ecd"
                    />
                  </div>
                </div>

                {/* Status & Assigned To Row */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="font-bold text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-493c0d9a15b9">
                      Status
                    </label>
                    <select
                      value={newTaskStatus}
                      onChange={(e) => {
                        setNewTaskStatus(e.target.value as CalendarTaskStatus);
                        setIsFormDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ui-color-38078b1381,#7026ED)]"
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-d693cca5bd1c">
                      Assigned To
                    </label>
                    <select
                      value={newAssignedName}
                      onChange={(e) => {
                        setNewAssignedName(e.target.value);
                        setIsFormDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-[var(--ui-color-38078b1381,#7026ED)]"
                    >
                      {TEAM_MEMBERS.map((member) => (
                        <option key={member.id} value={member.name}>
                          {member.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Production Notes / Brief */}
                <div className="space-y-1.5">
                  <label className="font-bold text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-6c996a186224">
                    Production Note / Brief
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Key visual focus, props, location..."
                    value={newTaskNote}
                    onChange={(e) => {
                      setNewTaskNote(e.target.value);
                      setIsFormDirty(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[var(--ui-color-38078b1381,#7026ED)]" data-ui-placeholder="copy-b5c540c47ec3"
                  />
                </div>

                {/* Social Caption */}
                <div className="space-y-1.5">
                  <label className="font-bold text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-3b2e3cf00db7">
                    Social Caption (optional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Write caption and hashtags..."
                    value={newTaskCaption}
                    onChange={(e) => {
                      setNewTaskCaption(e.target.value);
                      setIsFormDirty(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[var(--ui-color-38078b1381,#7026ED)]" data-ui-placeholder="copy-0bb43ba3382c"
                  />
                </div>

                {/* Media Image URL */}
                <div className="space-y-1.5">
                  <label className="font-bold text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-3fa9e012ccd4">
                    Media / Artwork URL (optional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://images.unsplash.com/..."
                    value={newMediaPreview}
                    onChange={(e) => {
                      setNewMediaPreview(e.target.value);
                      setIsFormDirty(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[var(--ui-color-38078b1381,#7026ED)]" data-ui-placeholder="copy-5520f1485437"
                  />
                </div>

                {/* Submit button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[var(--ui-color-38078b1381,#7026ED)] hover:bg-[var(--ui-color-0d6c96644d,#5E1ECD)] text-white font-bold text-sm shadow-md transition-all active:scale-98 cursor-pointer"
                   data-ui-copy="copy-6cace9db0ff9">
                    Create Task
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* DISCARD CHANGES CONFIRMATION DIALOG */}
        {/* ============================================================ */}
        {showDiscardConfirm && (
          <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-6">
            <div className="bg-white dark:bg-[var(--ui-color-878259411b,#181520)] rounded-2xl max-w-[320px] w-full p-5 border border-zinc-200 dark:border-white/10 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150 text-center">
              <div className="w-11 h-11 rounded-full bg-amber-500/10 text-amber-600 mx-auto flex items-center justify-center">
                <AlertTriangle size={22} />
              </div>

              <div className="space-y-1">
                <h4 className="text-base font-bold text-zinc-900 dark:text-white" data-ui-copy="copy-9d83e775d414">
                  Discard changes?
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed" data-ui-copy="copy-6d52cf2fc914">
                  Your unsaved changes will be lost.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={() => setShowDiscardConfirm(false)}
                  className="py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                 data-ui-copy="copy-f4964e5e60f9">
                  Stay
                </button>

                <button
                  onClick={handleConfirmDiscard}
                  className="py-2.5 rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 transition-colors shadow-sm"
                 data-ui-copy="copy-768f81168dd5">
                  Discard
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
