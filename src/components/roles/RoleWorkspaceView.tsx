import React, { useState } from 'react';
import { useRole } from '../../context/RoleContext';
import { TaskItem, ShootProductionItem, EmployeeProfile } from '../../types/roles';
import { 
  ShieldCheck, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Plus, 
  Search, 
  Upload, 
  Download, 
  Eye, 
  Trash2, 
  Edit3, 
  Sparkles, 
  Users, 
  FileText, 
  Folder, 
  Camera, 
  Video, 
  Film, 
  Box, 
  Code, 
  Palette, 
  Feather, 
  Share2, 
  Check, 
  X, 
  ChevronRight, 
  Layers, 
  Briefcase, 
  ArrowRight, 
  Activity, 
  HardDrive,
  Copy,
  ExternalLink,
  Sliders,
  Send
} from 'lucide-react';

interface RoleWorkspaceViewProps {
  onOpenUDrive?: () => void;
  onOpenBrief?: () => void;
}

export const RoleWorkspaceView: React.FC<RoleWorkspaceViewProps> = ({
  onOpenUDrive,
  onOpenBrief
}) => {
  const {
    currentEmployee,
    currentPosition,
    currentRoleConfig,
    activeRoleSection,
    setActiveRoleSection,
    setIsRoleSwitcherOpen,
    tasks,
    shoots,
    employees,
    departments,
    can,
    isClientRole,
    createTask,
    updateTask,
    deleteTask,
    transitionTaskStage,
    uploadTaskVersion,
    requestTaskRevision,
    approveTask,
    updateShootStatus,
    toggleEquipmentCheck,
    toggleShotCompleted,
  } = useRole();

  // Search & Filters
  const [taskSearch, setTaskSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'urgent'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modal / Input States
  const [showCreateTaskModal, setShowCreateTaskModal] = useState(false);
  const [showBrandDrawer, setShowBrandDrawer] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [showRevisionInputForId, setShowRevisionInputForId] = useState<string | null>(null);
  const [revisionFeedback, setRevisionFeedback] = useState('');
  const [showVersionUploadForId, setShowVersionUploadForId] = useState<string | null>(null);
  const [uploadVersionLabel, setUploadVersionLabel] = useState<'V1' | 'V2' | 'V3' | 'Final'>('V2');
  const [uploadNotes, setUploadNotes] = useState('');

  // New Task Form State
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskClient, setNewTaskClient] = useState('ZOFIA COFFEE');
  const [newTaskDept, setNewTaskDept] = useState(currentEmployee.department);
  const [newTaskAssignee, setNewTaskAssignee] = useState(currentEmployee.id);
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [newTaskDeadline, setNewTaskDeadline] = useState('2026-11-10');
  const [newTaskType, setNewTaskType] = useState<'Design' | 'Reel' | 'Story' | 'Carousel' | 'Campaign'>('Design');

  // Content Writer state
  const [captionInput, setCaptionInput] = useState(
    'Discover the artisanal warmth of Ethiopian single-origin beans, roasted locally in Erbil with precision Nordic craftsmanship.'
  );
  const [captionLang, setCaptionLang] = useState<'en' | 'ar' | 'ku'>('en');

  // Filter tasks based on role boundaries
  const relevantTasks = tasks.filter((task) => {
    // Client role ONLY sees their assigned clients and client visible tasks
    if (isClientRole) {
      return currentEmployee.assignedClientIds.includes(task.clientId) && task.isClientVisible;
    }

    // Admin, Agency Manager, Supervisor see all tasks
    if (['admin', 'agency_manager', 'supervisor'].includes(currentPosition)) {
      return true;
    }

    // Team Leader sees tasks for their department
    if (currentPosition === 'team_leader') {
      return task.department === currentEmployee.department || task.assignedToId === currentEmployee.id;
    }

    // Individual employees see tasks assigned to them or within their assigned clients
    return task.assignedToId === currentEmployee.id || (task.collaboratorIds && task.collaboratorIds.includes(currentEmployee.id));
  }).filter((task) => {
    if (taskSearch.trim()) {
      const q = taskSearch.toLowerCase();
      const matchTitle = task.title.toLowerCase().includes(q);
      const matchClient = task.clientName.toLowerCase().includes(q);
      const matchDesc = task.description.toLowerCase().includes(q);
      if (!matchTitle && !matchClient && !matchDesc) return false;
    }

    if (priorityFilter !== 'all') {
      if (task.priority !== priorityFilter) return false;
    }

    if (statusFilter !== 'all') {
      if (task.status.toLowerCase() !== statusFilter.toLowerCase()) return false;
    }

    return true;
  });

  // Today's summary counts
  const overdueCount = relevantTasks.filter(t => t.status === 'In Production' || t.status === 'Revision Requested').length;
  const pendingApprovalsCount = relevantTasks.filter(t => t.status === 'Supervisor Review' || t.status === 'Client Review').length;

  const handleCreateTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    createTask({
      title: newTaskTitle,
      description: newTaskDesc,
      clientName: newTaskClient,
      clientId: newTaskClient === 'ZOFIA COFFEE' ? 'client_zofia_coffee' : 'client_smart_city',
      department: newTaskDept,
      assignedToId: newTaskAssignee,
      priority: newTaskPriority,
      deadline: newTaskDeadline,
      contentType: newTaskType,
    });

    setNewTaskTitle('');
    setNewTaskDesc('');
    setShowCreateTaskModal(false);
  };

  const handleRevisionSubmit = (taskId: string) => {
    if (!revisionFeedback.trim()) return;
    requestTaskRevision(taskId, revisionFeedback);
    setRevisionFeedback('');
    setShowRevisionInputForId(null);
  };

  const handleUploadVersionSubmit = (taskId: string) => {
    uploadTaskVersion(taskId, {
      versionLabel: uploadVersionLabel,
      previewUrl: 'https://images.unsplash.com/photo-1509785307050-d4066910ec1e?auto=format&fit=crop&w=800&q=80',
      downloadUrl: 'https://images.unsplash.com/photo-1509785307050-d4066910ec1e?auto=format&fit=crop&w=1200&q=80',
      notes: uploadNotes || `${uploadVersionLabel} uploaded with required revisions.`,
    });
    setUploadNotes('');
    setShowVersionUploadForId(null);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[var(--ui-color-bd97df11e6,#f8f8f8)] dark:bg-[var(--ui-color-0345b83006,#0A0A0B)] overflow-hidden select-none">
      
      {/* 1. TOP ROLE IDENTITY BAR & WORKSPACE CONTROLS */}
      <div className="px-4 sm:px-8 py-5 border-b border-zinc-200/90 dark:border-white/10 bg-white/95 dark:bg-[var(--ui-color-3666b5f0c6,#0d0d0d)]/95 backdrop-blur-xl shrink-0 transition-colors">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          
          {/* User Persona & Position Badge */}
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative">
              <img
                src={currentEmployee.avatar}
                alt={currentEmployee.displayName}
                className="w-12 h-12 rounded-2xl object-cover ring-2 ring-[var(--workspace-primary,#f4e8be)]/60 shadow-md"
              />
              <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[var(--ui-color-3666b5f0c6,#0d0d0d)]" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-extrabold text-base sm:text-lg text-zinc-950 dark:text-white truncate">
                  {currentEmployee.displayName}
                </h2>
                <span className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold border tracking-wider uppercase ${currentRoleConfig.badgeColor}`}>
                  {currentRoleConfig.title}
                </span>
                <span className="px-2 py-0.5 rounded-full font-mono text-[9px] bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-400">
                  {currentEmployee.department}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                {currentRoleConfig.description}
              </p>
            </div>
          </div>

          {/* Quick Switch Position Button + Metrics */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setIsRoleSwitcherOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-white/10 dark:hover:bg-white/15 border border-zinc-200 dark:border-white/10 text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-2 transition-all cursor-pointer shadow-xs"
              title="Change active role from 16 Viola positions" data-ui-title="copy-ce0ae9c76086"
            >
              <Users size={14} className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]" />
              <span data-ui-copy="copy-f9f45ca6e70a">Switch Role</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--workspace-primary,#f4e8be)]" />
            </button>

            {can('create') && (
              <button
                onClick={() => setShowCreateTaskModal(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-200 to-[var(--workspace-primary,#f4e8be)] text-zinc-950 font-bold text-xs flex items-center gap-1.5 shadow-sm hover:shadow-[var(--workspace-primary,#f4e8be)]/20 transition-all cursor-pointer active:scale-95"
              >
                <Plus size={15} strokeWidth={2.5} />
                <span data-ui-copy="copy-5bd703834ea4">New Task</span>
              </button>
            )}
          </div>
        </div>

        {/* 2. ROLE-SPECIFIC ALLOWED SECTIONS TABS */}
        <div className="max-w-7xl mx-auto mt-4 pt-3 border-t border-zinc-100 dark:border-white/5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {currentRoleConfig.allowedSections.map((section) => {
            const isActive = activeRoleSection.toLowerCase() === section.toLowerCase();
            return (
              <button
                key={section}
                onClick={() => setActiveRoleSection(section)}
                className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 shadow-xs'
                    : 'bg-zinc-100 dark:bg-white/5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-white/10'
                }`}
              >
                {section}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. MAIN WORKSPACE VIEWPORT */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-8 pb-32">
        <div className="max-w-7xl mx-auto w-full space-y-6">
          
          {/* A. WORKLOAD & STATS OVERVIEW (Manager, Supervisor, Team Leader & Admin) */}
          {(['admin', 'agency_manager', 'supervisor', 'team_leader'].includes(currentPosition) || activeRoleSection.toLowerCase() === 'workload') && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] font-bold tracking-widest uppercase text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)]" data-ui-copy="copy-58c65a5b6f51">
                    AGENCY TEAM & CAPACITY
                  </span>
                  <h3 className="font-display font-extrabold text-xl text-zinc-950 dark:text-white" data-ui-copy="copy-70cd2f01f4f0">
                    Employee Workload Matrix
                  </h3>
                </div>
                <span className="font-mono text-xs text-zinc-500">
                  {employees.length}<span data-ui-copy="copy-d5f05c75f647">Staff Members Across 11 Departments
                </span></span>
              </div>

              {/* Workload Table */}
              <div className="border border-zinc-200/90 dark:border-white/10 rounded-2xl overflow-hidden bg-white dark:bg-[var(--ui-color-8a3cd9e609,#151515)] shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-zinc-600 dark:text-zinc-300">
                    <thead className="bg-zinc-50 dark:bg-white/5 font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400 border-b border-zinc-200 dark:border-white/10">
                      <tr>
                        <th className="py-3 px-4" data-ui-copy="copy-8ba39a149a91">Employee</th>
                        <th className="py-3 px-4" data-ui-copy="copy-630c8020ef6f">Department</th>
                        <th className="py-3 px-4" data-ui-copy="copy-16c3568c385a">Active Tasks</th>
                        <th className="py-3 px-4" data-ui-copy="copy-cc82475ca64d">Overdue</th>
                        <th className="py-3 px-4" data-ui-copy="copy-da7f78309f7c">Due This Week</th>
                        <th className="py-3 px-4" data-ui-copy="copy-5f040ff278f5">Assigned Clients</th>
                        <th className="py-3 px-4" data-ui-copy="copy-479dcd48f010">Workload Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-white/5">
                      {employees.filter(e => e.position !== 'client').map((emp) => {
                        const statusColors: Record<string, string> = {
                          Available: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
                          Normal: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
                          Busy: 'bg-amber-500/15 text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)] border-amber-500/30',
                          Overloaded: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
                        };

                        return (
                          <tr key={emp.id} className="hover:bg-zinc-50/50 dark:hover:bg-white/[0.02] transition-colors">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <img src={emp.avatar} alt={emp.displayName} className="w-7 h-7 rounded-lg object-cover" />
                                <div>
                                  <span className="font-bold text-zinc-900 dark:text-white block">{emp.displayName}</span>
                                  <span className="font-mono text-[10px] text-zinc-400">{emp.positionTitle}</span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono">{emp.department}</td>
                            <td className="py-3 px-4 font-mono font-bold text-zinc-900 dark:text-white">{emp.workload.activeTasksCount}</td>
                            <td className="py-3 px-4 font-mono">
                              {emp.workload.overdueTasksCount > 0 ? (
                                <span className="text-rose-600 dark:text-rose-400 font-bold">
                                  {emp.workload.overdueTasksCount}<span data-ui-copy="copy-08f0dcc43838">overdue
                                </span></span>
                              ) : (
                                <span className="text-emerald-600 dark:text-emerald-400" data-ui-copy="copy-00990e8a754f">0</span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono">{emp.workload.dueThisWeekCount}</td>
                            <td className="py-3 px-4 font-mono">{emp.assignedClientIds.length}<span data-ui-copy="copy-a813324e5542">Clients</span></td>
                            <td className="py-3 px-4">
                              <span className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold border ${statusColors[emp.workload.status] || ''}`}>
                                {emp.workload.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* B. SPECIALIZED CONTENT WRITER DESK */}
          {(currentPosition === 'content_writer' || activeRoleSection.toLowerCase() === 'captions' || activeRoleSection.toLowerCase() === 'brand tone') && (
            <div className="p-6 rounded-3xl border border-zinc-200/90 dark:border-white/10 bg-zinc-50/50 dark:bg-[var(--ui-color-544dcf9a77,#151515)] space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                    <Feather size={18} />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-base text-zinc-950 dark:text-white" data-ui-copy="copy-2c0d87627c3d">
                      Content Writer Copy Desk
                    </h3>
                    <p className="text-xs text-zinc-500" data-ui-copy="copy-9b021a5ba411">
                      Write bilingual captions, refine tone of voice, and submit drafts directly into the design queue.
                    </p>
                  </div>
                </div>

                <div className="flex items-center bg-zinc-200/60 dark:bg-white/10 p-1 rounded-xl font-mono text-xs">
                  {(['en', 'ar', 'ku'] as const).map((lang) => (
                    <button
                      key={lang}
                      onClick={() => setCaptionLang(lang)}
                      className={`px-3 py-1 rounded-lg uppercase font-bold transition-colors ${
                        captionLang === lang ? 'bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 shadow-xs' : 'text-zinc-500'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                value={captionInput}
                onChange={(e) => setCaptionInput(e.target.value)}
                rows={3}
                placeholder="Draft post caption, hashtags, and editorial storytelling hook..."
                className="w-full p-3.5 rounded-2xl bg-white dark:bg-[var(--ui-color-1b9ed7b9bc,#1e1e1e)] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)]" data-ui-placeholder="copy-dddddbaa06da"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500">
                  <span><span data-ui-copy="copy-9ccee2ea27ab">Characters: </span>{captionInput.length}</span>
                  <span data-ui-copy="copy-9ddcbc0f988b">•</span>
                  <span><span data-ui-copy="copy-f889a68194d0">Language: </span>{captionLang.toUpperCase()}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (relevantTasks.length > 0) {
                        transitionTaskStage(relevantTasks[0].id, 'graphic_design', 'Copy approved by writer');
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <Send size={13} />
                    <span data-ui-copy="copy-c04e791b3bcb">Send to Design Queue</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* C. SPECIALIZED GRAPHIC DESIGNER QUEUE & BRAND DRAWER */}
          {(currentPosition === 'graphic_designer' || activeRoleSection.toLowerCase() === 'brand guidelines' || activeRoleSection.toLowerCase() === 'design queue') && (
            <div className="p-6 rounded-3xl border border-zinc-200/90 dark:border-white/10 bg-zinc-50/50 dark:bg-[var(--ui-color-544dcf9a77,#151515)] space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)] flex items-center justify-center font-bold">
                    <Palette size={18} />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-base text-zinc-950 dark:text-white" data-ui-copy="copy-2bff6ee5bc62">
                      Graphic Designer Creative Suite
                    </h3>
                    <p className="text-xs text-zinc-500" data-ui-copy="copy-8080a50af3c5">
                      Quick brand guidelines, dimension presets (4:5, 1:1, 9:16), logos & multi-version artwork uploads (V1-Final).
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setShowBrandDrawer(!showBrandDrawer)}
                  className="px-3.5 py-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[var(--ui-color-1b9ed7b9bc,#1e1e1e)] text-xs font-mono font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 hover:border-[var(--workspace-primary,#f4e8be)]"
                >
                  <Folder size={14} className="text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)]" />
                  <span>{showBrandDrawer ? <span data-ui-copy="copy-48d4072fc667">{"Hide Brand Kit"}</span> : <span data-ui-copy="copy-75726ff51880">{"Quick Brand Kit"}</span>}</span>
                </button>
              </div>

              {/* Brand Guidelines Quick Drawer */}
              {showBrandDrawer && (
                <div className="p-4 rounded-2xl bg-white dark:bg-[var(--ui-color-9910e5c5ec,#1c1c1c)] border border-[var(--workspace-primary,#f4e8be)]/40 space-y-3 animate-in fade-in">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)] block" data-ui-copy="copy-1673f60a86c7">
                    ACTIVE CLIENT BRAND ASSETS: ZOFIA COFFEE
                  </span>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                    <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-white/5 border border-zinc-200 dark:border-white/5">
                      <span className="text-zinc-400 block text-[10px]" data-ui-copy="copy-ef4daedfa791">Primary Font</span>
                      <span className="font-bold text-zinc-900 dark:text-white" data-ui-copy="copy-4b3d569d1c5c">Canela Fine + Plus Jakarta</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-white/5 border border-zinc-200 dark:border-white/5">
                      <span className="text-zinc-400 block text-[10px]" data-ui-copy="copy-355f243cb5bf">Brand Color</span>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="w-3.5 h-3.5 rounded-full bg-[var(--workspace-primary,#f4e8be)] border border-zinc-300 dark:border-zinc-700" />
                        <span className="font-bold text-zinc-900 dark:text-white" data-ui-copy="copy-98cb9a78b792">#F4E8BE</span>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-white/5 border border-zinc-200 dark:border-white/5">
                      <span className="text-zinc-400 block text-[10px]" data-ui-copy="copy-a17c187b8557">Feed Dimensions</span>
                      <span className="font-bold text-zinc-900 dark:text-white" data-ui-copy="copy-bdab14f3f1d1">1080 x 1350 px (4:5)</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-white/5 border border-zinc-200 dark:border-white/5">
                      <span className="text-zinc-400 block text-[10px]" data-ui-copy="copy-3f10e8f409c4">Story / Reel Size</span>
                      <span className="font-bold text-zinc-900 dark:text-white" data-ui-copy="copy-0c849a791af2">1080 x 1920 px (9:16)</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* D. SPECIALIZED COMMERCIAL SHOOTS (Photographer, Videographer, Gaffer, Production Assistant) */}
          {(['photographer', 'videographer', 'gaffer', 'production_assistant'].includes(currentPosition) || activeRoleSection.toLowerCase().includes('shoot') || activeRoleSection.toLowerCase().includes('production')) && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] font-bold tracking-widest uppercase text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)]" data-ui-copy="copy-d6c040df1946">
                    ON-SET PRODUCTION & EQUIPMENT
                  </span>
                  <h3 className="font-display font-extrabold text-xl text-zinc-950 dark:text-white" data-ui-copy="copy-cf0cc9cc5eaf">
                    Commercial Shoots & Shot Lists
                  </h3>
                </div>
                <span className="font-mono text-xs text-zinc-500">
                  {shoots.length}<span data-ui-copy="copy-a5182d7aacf7">Scheduled Commercial Sets
                </span></span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {shoots.map((shoot) => (
                  <div
                    key={shoot.id}
                    className="p-5 rounded-3xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[var(--ui-color-8a3cd9e609,#151515)] shadow-xs space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img src={shoot.clientLogo} alt={shoot.clientName} className="w-10 h-10 rounded-2xl object-cover" />
                        <div>
                          <h4 className="font-display font-bold text-sm text-zinc-950 dark:text-white">
                            {shoot.title}
                          </h4>
                          <span className="font-mono text-[10px] text-zinc-500">
                            {shoot.campaign} · {shoot.location}
                          </span>
                        </div>
                      </div>

                      <span className="px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)] border border-amber-500/30">
                        {shoot.status}
                      </span>
                    </div>

                    {/* Call Times & Dates */}
                    <div className="grid grid-cols-3 gap-2 py-2 px-3 rounded-2xl bg-zinc-50 dark:bg-white/5 font-mono text-[11px]">
                      <div>
                        <span className="text-zinc-400 block text-[9px] uppercase" data-ui-copy="copy-ead8adaeaa5f">Shoot Date</span>
                        <span className="font-bold text-zinc-900 dark:text-white">{shoot.date}</span>
                      </div>
                      <div>
                        <span className="text-zinc-400 block text-[9px] uppercase" data-ui-copy="copy-ad89a69ca781">Call Time</span>
                        <span className="font-bold text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]">{shoot.callTime}</span>
                      </div>
                      <div>
                        <span className="text-zinc-400 block text-[9px] uppercase" data-ui-copy="copy-da32b58e1606">Wrap Time</span>
                        <span className="font-bold text-zinc-700 dark:text-zinc-300">{shoot.wrapTime}</span>
                      </div>
                    </div>

                    {/* Equipment Checklist */}
                    <div className="space-y-1.5">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400 block"><span data-ui-copy="copy-1dc6f5e1708d">Equipment & Lighting Checklist (</span>{shoot.equipment.filter(e => e.isChecked).length}/{shoot.equipment.length}<span data-ui-copy="copy-cda091e7c8e5">Packed)
                      </span></span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {shoot.equipment.slice(0, 4).map((item) => (
                          <button
                            key={item.name}
                            onClick={() => toggleEquipmentCheck(shoot.id, item.name)}
                            className={`p-2 rounded-xl text-left text-[11px] font-mono flex items-center justify-between border transition-colors cursor-pointer ${
                              item.isChecked 
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold' 
                                : 'bg-zinc-50 dark:bg-white/5 border-zinc-200 dark:border-white/5 text-zinc-500'
                            }`}
                          >
                            <span className="truncate mr-2">{item.name}</span>
                            <span className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                              item.isChecked ? 'bg-emerald-500 text-white' : 'border border-zinc-300'
                            }`}>
                              {item.isChecked && <Check size={10} />}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Shot List with Checkboxes */}
                    <div className="space-y-1.5 pt-1">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400 block" data-ui-copy="copy-2ae139459d43">
                        Shot List Directives
                      </span>
                      <div className="space-y-1.5">
                        {shoot.shotList.map((shot) => (
                          <div 
                            key={shot.id}
                            onClick={() => toggleShotCompleted(shoot.id, shot.id)}
                            className="p-2.5 rounded-xl border border-zinc-200/70 dark:border-white/5 bg-zinc-50/70 dark:bg-white/[0.02] flex items-center gap-2.5 text-xs cursor-pointer hover:border-[var(--workspace-primary,#f4e8be)]/60 transition-colors"
                          >
                            <div className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 ${
                              shot.isCompleted ? 'bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 font-bold' : 'border border-zinc-300 dark:border-zinc-700'
                            }`}>
                              {shot.isCompleted && <Check size={11} strokeWidth={2.5} />}
                            </div>
                            <span className={`leading-snug ${shot.isCompleted ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'}`}>
                              #{shot.shotNumber}: {shot.description}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Status Toggle Buttons */}
                    <div className="pt-2 border-t border-zinc-100 dark:border-white/5 flex items-center justify-between">
                      <span className="font-mono text-[10px] text-zinc-400"><span data-ui-copy="copy-6a28d5239617">Director: </span>{shoot.directorName}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateShootStatus(shoot.id, 'On Set')}
                          className="px-3 py-1 rounded-full text-[11px] font-bold font-mono bg-zinc-100 dark:bg-white/10 hover:bg-zinc-200 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
                         data-ui-copy="copy-2061db43fa5c">
                          Mark On Set
                        </button>
                        <button
                          onClick={() => updateShootStatus(shoot.id, 'Files Uploaded')}
                          className="px-3 py-1 rounded-full text-[11px] font-bold font-mono bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 transition-colors cursor-pointer"
                         data-ui-copy="copy-bd71f5cde9da">
                          Files Uploaded
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* E. TASKS & WORKFLOW QUEUE */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] font-bold tracking-widest uppercase text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)]">
                  {isClientRole ? <span data-ui-copy="copy-c7c3b0b96ec3">{"CLIENT DELIVERABLES & APPROVALS"}</span> : <span data-ui-copy="copy-0e19146e3187">{"TASK QUEUE & MULTI-STAGE PIPELINES"}</span>}
                </span>
                <h3 className="font-display font-extrabold text-xl text-zinc-950 dark:text-white">
                  {isClientRole ? <span data-ui-copy="copy-8fbb309e8d68">{"Active Content Deliverables"}</span> : <span data-ui-copy="copy-e5d2418814f0">{"Department Tasks & Directives"}</span>}
                </h3>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                {can('create') && (
                  <button
                    onClick={() => setShowCreateTaskModal(true)}
                    className="px-4 py-2 rounded-full bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-transform active:scale-95 cursor-pointer"
                  >
                    <Plus size={15} strokeWidth={2.5} />
                    <span data-ui-copy="copy-13726e8c3bce">Create New Task</span>
                  </button>
                )}
              </div>
            </div>

            {/* Search & Filter Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-2xl bg-zinc-50 dark:bg-[var(--ui-color-8a3cd9e609,#151515)] border border-zinc-200/80 dark:border-white/10">
              <div className="relative w-full sm:w-72">
                <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Filter tasks by client or keyword..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white dark:bg-[var(--ui-color-1b9ed7b9bc,#1e1e1e)] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-[var(--workspace-primary,#f4e8be)]" data-ui-placeholder="copy-99f17b8286ac"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto">
                <button
                  onClick={() => setPriorityFilter('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-bold ${
                    priorityFilter === 'all' ? 'bg-[var(--workspace-primary,#f4e8be)] text-zinc-950' : 'text-zinc-500'
                  }`}
                 data-ui-copy="copy-953b0b1c1fca">
                  All Priority
                </button>
                <button
                  onClick={() => setPriorityFilter('urgent')}
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-bold ${
                    priorityFilter === 'urgent' ? 'bg-rose-500 text-white' : 'text-zinc-500'
                  }`}
                 data-ui-copy="copy-990ccb1f3adf">
                  Urgent Only
                </button>
              </div>
            </div>

            {/* Task Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {relevantTasks.map((task) => {
                const priorityStyles: Record<string, string> = {
                  urgent: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
                  high: 'bg-amber-500/15 text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)] border-amber-500/30',
                  medium: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
                  low: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30',
                };

                return (
                  <div
                    key={task.id}
                    className="p-5 rounded-3xl border border-zinc-200/90 dark:border-white/10 bg-white dark:bg-[var(--ui-color-8a3cd9e609,#151515)] shadow-xs flex flex-col justify-between space-y-4 hover:border-[var(--workspace-primary,#f4e8be)]/60 transition-all"
                  >
                    <div>
                      {/* Top Header: Client Logo + Priority + Status */}
                      <div className="flex items-start justify-between gap-3 mb-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={task.clientLogo}
                            alt={task.clientName}
                            className="w-8 h-8 rounded-xl object-cover border border-zinc-200 dark:border-white/10"
                          />
                          <div>
                            <span className="font-mono text-[10px] font-bold text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)] uppercase block">
                              {task.clientName}
                            </span>
                            <span className="font-mono text-[10px] text-zinc-400">
                              {task.department} · {task.contentType || <span data-ui-copy="copy-cc6554413ebc">{"Deliverable"}</span>}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full font-mono text-[9px] font-bold uppercase tracking-wider border ${priorityStyles[task.priority]}`}>
                            {task.priority}
                          </span>
                          <span className="px-2 py-0.5 rounded-full font-mono text-[9px] font-bold bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-zinc-300">
                            {task.status}
                          </span>
                        </div>
                      </div>

                      {/* Title & Description */}
                      <h4 className="font-display font-extrabold text-base text-zinc-950 dark:text-white tracking-tight mb-1">
                        {task.title}
                      </h4>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mb-3">
                        {task.description}
                      </p>

                      {/* Connected Multi-Stage Pipeline Progress Indicator */}
                      <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-white/5 border border-zinc-200/60 dark:border-white/5 space-y-1.5 mb-3">
                        <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500">
                          <span data-ui-copy="copy-74a163af5c3c">Workflow Stage</span>
                          <span className="font-bold text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)] uppercase">
                            {task.currentStage.replace(/_/g, ' ')}
                          </span>
                        </div>

                        {/* Progress Stepper Bar */}
                        <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-white/10 overflow-hidden flex">
                          <div 
                            className="h-full bg-gradient-to-r from-amber-400 to-[var(--workspace-primary,#f4e8be)] rounded-full transition-all duration-300" 
                            style={{
                              width: 
                                task.currentStage === 'content_writing' ? '20%' :
                                task.currentStage === 'graphic_design' ? '40%' :
                                task.currentStage === 'supervisor_review' ? '60%' :
                                task.currentStage === 'client_approval' ? '80%' : '100%'
                            }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[9px] font-mono text-zinc-400 pt-0.5">
                          <span data-ui-copy="copy-e6bfc5bdc42d">Writer</span>
                          <span data-ui-copy="copy-4ed15b8c7559">→</span>
                          <span data-ui-copy="copy-177f1fd71722">Designer</span>
                          <span data-ui-copy="copy-4ed15b8c7559">→</span>
                          <span data-ui-copy="copy-6f18c60acf51">Supervisor</span>
                          <span data-ui-copy="copy-4ed15b8c7559">→</span>
                          <span data-ui-copy="copy-ed5fd83467a8">Client</span>
                          <span data-ui-copy="copy-4ed15b8c7559">→</span>
                          <span data-ui-copy="copy-984d0e0e0975">Live</span>
                        </div>
                      </div>

                      {/* Versions & Revisions Preview */}
                      {task.versions.length > 0 && (
                        <div className="flex items-center gap-2 mb-3">
                          <span className="font-mono text-[10px] text-zinc-400" data-ui-copy="copy-08e58a402409">Assets:</span>
                          {task.versions.map((ver) => (
                            <span 
                              key={ver.id}
                              className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/10 font-mono text-[10px] font-bold text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-white/10"
                            >
                              {ver.versionLabel} ({ver.fileFormat})
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Revision Feedback Alerts if present */}
                      {task.revisions.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs mb-3 space-y-1">
                          <div className="flex items-center gap-1.5 font-bold font-mono text-[10px]">
                            <AlertCircle size={12} />
                            <span><span data-ui-copy="copy-f899c3b02a21">Revision Requested by </span>{task.revisions[0].requestedBy}</span>
                          </div>
                          <p className="text-[11px] leading-snug">{task.revisions[0].feedback}</p>
                        </div>
                      )}
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="pt-3 border-t border-zinc-100 dark:border-white/5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <img
                          src={task.assignedToAvatar}
                          alt={task.assignedToName}
                          className="w-6 h-6 rounded-full object-cover"
                        />
                        <span className="font-mono text-[10px] text-zinc-500 truncate max-w-[120px]">
                          {task.assignedToName}
                        </span>
                      </div>

                      {/* Action Buttons based on Role & Permissions */}
                      <div className="flex items-center gap-1.5">
                        
                        {/* Client Actions: Approve or Request Revision */}
                        {isClientRole ? (
                          <>
                            <button
                              onClick={() => {
                                setShowRevisionInputForId(showRevisionInputForId === task.id ? null : task.id);
                              }}
                              className="px-3 py-1 rounded-full border border-zinc-300 dark:border-zinc-700 hover:border-rose-400 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:text-rose-500 transition-colors cursor-pointer"
                             data-ui-copy="copy-d3bd0344110f">
                              Request Revision
                            </button>
                            <button
                              onClick={() => approveTask(task.id, currentEmployee.displayName)}
                              className="px-3 py-1 rounded-full bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs flex items-center gap-1 shadow-xs cursor-pointer"
                            >
                              <Check size={13} />
                              <span data-ui-copy="copy-2de1a1f4b00e">Approve</span>
                            </button>
                          </>
                        ) : (
                          <>
                            {/* Staff Actions: Upload Version */}
                            <button
                              onClick={() => setShowVersionUploadForId(showVersionUploadForId === task.id ? null : task.id)}
                              className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-white/10 hover:bg-zinc-200 text-zinc-800 dark:text-zinc-200 text-xs font-mono font-bold flex items-center gap-1 cursor-pointer"
                              title="Upload versioned artwork (V1, V2, Final)" data-ui-title="copy-9e27e248e8b8"
                            >
                              <Upload size={12} />
                              <span data-ui-copy="copy-f0f5f534115b">Upload Version</span>
                            </button>

                            {/* Supervisor / Manager: Request Revision or Approve */}
                            {(can('approve') || currentPosition === 'supervisor') && (
                              <>
                                <button
                                  onClick={() => setShowRevisionInputForId(showRevisionInputForId === task.id ? null : task.id)}
                                  className="px-2.5 py-1 rounded-lg border border-amber-500/30 text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)] hover:bg-amber-500/10 text-xs font-mono font-bold cursor-pointer"
                                 data-ui-copy="copy-03dd4215f073">
                                  Revision
                                </button>
                                <button
                                  onClick={() => {
                                    approveTask(task.id);
                                    transitionTaskStage(task.id, 'client_approval', 'Supervisor approved');
                                  }}
                                  className="px-3 py-1 rounded-lg bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                                >
                                  <Check size={12} />
                                  <span data-ui-copy="copy-4bf860357268">Sign Off</span>
                                </button>
                              </>
                            )}

                            {can('delete') && (
                              <button
                                onClick={() => deleteTask(task.id)}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                title="Delete task (Admin only)" data-ui-title="copy-9efa29cd6145"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Inline Version Upload Box */}
                    {showVersionUploadForId === task.id && (
                      <div className="mt-3 p-3 rounded-2xl bg-zinc-50 dark:bg-black/40 border border-zinc-200 dark:border-white/10 space-y-2 animate-in fade-in">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span data-ui-copy="copy-ffe114bf8eb0">Upload Artwork Version</span>
                          <div className="flex items-center gap-1 font-mono">
                            {(['V1', 'V2', 'V3', 'Final'] as const).map((lbl) => (
                              <button
                                key={lbl}
                                onClick={() => setUploadVersionLabel(lbl)}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                  uploadVersionLabel === lbl ? 'bg-[var(--workspace-primary,#f4e8be)] text-zinc-950' : 'bg-zinc-200 dark:bg-white/10 text-zinc-500'
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                        </div>
                        <input
                          type="text"
                          value={uploadNotes}
                          onChange={(e) => setUploadNotes(e.target.value)}
                          placeholder="Version notes (e.g., tightened kerning, corrected color grade)..."
                          className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-[var(--ui-color-639c2c9e3b,#1a1a1a)] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white" data-ui-placeholder="copy-b523aac56b90"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setShowVersionUploadForId(null)}
                            className="px-3 py-1 text-xs text-zinc-500 cursor-pointer"
                           data-ui-copy="copy-a1a2535e2589">
                            Cancel
                          </button>
                          <button
                            onClick={() => handleUploadVersionSubmit(task.id)}
                            className="px-3 py-1 rounded-lg bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 font-bold text-xs cursor-pointer"
                          ><span data-ui-copy="copy-88a70279902d">Save </span>{uploadVersionLabel}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Inline Revision Input Box */}
                    {showRevisionInputForId === task.id && (
                      <div className="mt-3 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-2 animate-in fade-in">
                        <span className="text-xs font-bold text-rose-700 dark:text-rose-300 block" data-ui-copy="copy-c7ad5a2a4763">
                          Provide Specific Change Request
                        </span>
                        <textarea
                          value={revisionFeedback}
                          onChange={(e) => setRevisionFeedback(e.target.value)}
                          rows={2}
                          placeholder="State exact changes required before client or internal sign-off..."
                          className="w-full p-2.5 rounded-xl bg-white dark:bg-[var(--ui-color-639c2c9e3b,#1a1a1a)] border border-zinc-200 dark:border-white/10 text-xs text-zinc-900 dark:text-white placeholder-zinc-400" data-ui-placeholder="copy-a39f49c0c466"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setShowRevisionInputForId(null)}
                            className="px-3 py-1 text-xs text-zinc-500 cursor-pointer"
                           data-ui-copy="copy-a1a2535e2589">
                            Cancel
                          </button>
                          <button
                            onClick={() => handleRevisionSubmit(task.id)}
                            className="px-3 py-1 rounded-lg bg-rose-500 text-white font-bold text-xs cursor-pointer"
                           data-ui-copy="copy-b9284a4fadde">
                            Send Revision Request
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* CREATE TASK MODAL */}
      {showCreateTaskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <form
            onSubmit={handleCreateTaskSubmit}
            className="w-full max-w-lg bg-white dark:bg-[var(--ui-color-b067b41243,#0f0f0f)] border border-zinc-200 dark:border-white/10 rounded-3xl p-6 shadow-2xl space-y-4 select-none"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-white/10 pb-3">
              <h3 className="font-display font-bold text-base text-zinc-950 dark:text-white" data-ui-copy="copy-a549461c935d">
                Create New Viola Task
              </h3>
              <button type="button" onClick={() => setShowCreateTaskModal(false)} className="cursor-pointer">
                <X size={18} className="text-zinc-400" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-mono text-[10px] text-zinc-400 block mb-1" data-ui-copy="copy-50a1463333ee">Task Title</label>
                <input
                  type="text"
                  required
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="e.g. Cold Brew Bottle Product Stills"
                  className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/5 text-zinc-900 dark:text-white" data-ui-placeholder="copy-2f4067a55331"
                />
              </div>

              <div>
                <label className="font-mono text-[10px] text-zinc-400 block mb-1" data-ui-copy="copy-6751c38eda4b">Directive / Description</label>
                <textarea
                  value={newTaskDesc}
                  onChange={(e) => setNewTaskDesc(e.target.value)}
                  rows={2}
                  placeholder="Brief creative directive and key requirements..."
                  className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/5 text-zinc-900 dark:text-white" data-ui-placeholder="copy-cbc7b499954e"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-mono text-[10px] text-zinc-400 block mb-1" data-ui-copy="copy-ed5fd83467a8">Client</label>
                  <select
                    value={newTaskClient}
                    onChange={(e) => setNewTaskClient(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/5 text-zinc-900 dark:text-white"
                  >
                    <option value="ZOFIA COFFEE" data-ui-copy="copy-0fc6a822cedc">ZOFIA COFFEE</option>
                    <option value="SMART CITY ERBIL" data-ui-copy="copy-d6efc088c480">SMART CITY ERBIL</option>
                    <option value="LAVENDER LAUNDRY" data-ui-copy="copy-97d709b2e5f1">LAVENDER LAUNDRY</option>
                    <option value="CLEAN HOME" data-ui-copy="copy-546de838c40c">CLEAN HOME</option>
                  </select>
                </div>

                <div>
                  <label className="font-mono text-[10px] text-zinc-400 block mb-1" data-ui-copy="copy-630c8020ef6f">Department</label>
                  <select
                    value={newTaskDept}
                    onChange={(e) => setNewTaskDept(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/5 text-zinc-900 dark:text-white"
                  >
                    {departments.map((d) => (
                      <option key={d.name} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-mono text-[10px] text-zinc-400 block mb-1" data-ui-copy="copy-fcff9f8df412">Assigned Employee</label>
                  <select
                    value={newTaskAssignee}
                    onChange={(e) => setNewTaskAssignee(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/5 text-zinc-900 dark:text-white"
                  >
                    {employees.filter(e => e.position !== 'client').map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.displayName} ({emp.department})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-mono text-[10px] text-zinc-400 block mb-1" data-ui-copy="copy-cee56f3edac8">Priority</label>
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/5 text-zinc-900 dark:text-white"
                  >
                    <option value="low" data-ui-copy="copy-abe60ec658e6">Low</option>
                    <option value="medium" data-ui-copy="copy-5c3b95e1193a">Medium</option>
                    <option value="high" data-ui-copy="copy-ec8e10fe9755">High</option>
                    <option value="urgent" data-ui-copy="copy-c366b467ac03">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-mono text-[10px] text-zinc-400 block mb-1" data-ui-copy="copy-d846db961cea">Deadline</label>
                <input
                  type="date"
                  value={newTaskDeadline}
                  onChange={(e) => setNewTaskDeadline(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/5 text-zinc-900 dark:text-white"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-100 dark:border-white/10 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateTaskModal(false)}
                className="px-4 py-2 text-xs font-semibold text-zinc-500 cursor-pointer"
               data-ui-copy="copy-a1a2535e2589">
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[var(--workspace-primary,#f4e8be)] hover:bg-[var(--ui-color-8c2fffc213,#faefcb)] text-zinc-950 font-bold text-xs shadow-xs cursor-pointer"
               data-ui-copy="copy-adf032d8ec1b">
                Create Task
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
