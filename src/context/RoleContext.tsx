import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  ViolaPosition, 
  ViolaDepartment, 
  EmployeeProfile, 
  TaskItem, 
  ShootProductionItem, 
  ViolaRoleConfig, 
  WorkflowStage,
  PermissionAction,
  PermissionResource
} from '../types/roles';
import { 
  VIOLA_ROLES_CONFIG, 
  INITIAL_EMPLOYEES, 
  INITIAL_TASKS, 
  INITIAL_SHOOTS, 
  VIOLA_DEPARTMENTS 
} from '../data/rolesData';

interface RoleContextType {
  currentEmployee: EmployeeProfile;
  currentPosition: ViolaPosition;
  currentRoleConfig: ViolaRoleConfig;
  activeRoleSection: string;
  setActiveRoleSection: (section: string) => void;
  switchPosition: (position: ViolaPosition) => void;
  can: (action: PermissionAction, resource?: PermissionResource) => boolean;
  employees: EmployeeProfile[];
  tasks: TaskItem[];
  shoots: ShootProductionItem[];
  departments: typeof VIOLA_DEPARTMENTS;
  isClientRole: boolean;
  isRoleSwitcherOpen: boolean;
  setIsRoleSwitcherOpen: (open: boolean) => void;
  // Task Actions
  createTask: (task: Partial<TaskItem>) => void;
  updateTask: (taskId: string, updates: Partial<TaskItem>) => void;
  deleteTask: (taskId: string) => void;
  transitionTaskStage: (taskId: string, nextStage: WorkflowStage, note?: string) => void;
  uploadTaskVersion: (taskId: string, versionData: { versionLabel: 'V1' | 'V2' | 'V3' | 'Final'; previewUrl: string; downloadUrl: string; notes?: string }) => void;
  requestTaskRevision: (taskId: string, feedback: string) => void;
  approveTask: (taskId: string, clientOrSupervisorName?: string) => void;
  // Shoot Actions
  updateShootStatus: (shootId: string, status: ShootProductionItem['status']) => void;
  toggleEquipmentCheck: (shootId: string, equipName: string) => void;
  toggleShotCompleted: (shootId: string, shotId: string) => void;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export const RoleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [employees, setEmployees] = useState<EmployeeProfile[]>(INITIAL_EMPLOYEES);
  
  // Persisted position or default to admin
  const [currentPosition, setCurrentPosition] = useState<ViolaPosition>(() => {
    try {
      const saved = localStorage.getItem('viola_active_position') as ViolaPosition;
      if (saved && VIOLA_ROLES_CONFIG[saved]) return saved;
    } catch {
      // fallback
    }
    return 'admin';
  });

  const [currentEmployee, setCurrentEmployee] = useState<EmployeeProfile>(() => {
    const found = INITIAL_EMPLOYEES.find((e) => e.position === currentPosition);
    return found || INITIAL_EMPLOYEES[0];
  });

  const currentRoleConfig = VIOLA_ROLES_CONFIG[currentPosition] || VIOLA_ROLES_CONFIG.admin;

  const [activeRoleSection, setActiveRoleSection] = useState<string>(() => {
    return currentRoleConfig.allowedSections[0] || 'Dashboard';
  });

  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    try {
      const saved = localStorage.getItem('viola_workspace_tasks');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return INITIAL_TASKS;
  });

  const [shoots, setShoots] = useState<ShootProductionItem[]>(() => {
    try {
      const saved = localStorage.getItem('viola_workspace_shoots');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return INITIAL_SHOOTS;
  });

  const [isRoleSwitcherOpen, setIsRoleSwitcherOpen] = useState(false);

  // Sync employee when position changes
  useEffect(() => {
    const emp = employees.find((e) => e.position === currentPosition) || employees[0];
    setCurrentEmployee(emp);
    try {
      localStorage.setItem('viola_active_position', currentPosition);
    } catch {}

    const config = VIOLA_ROLES_CONFIG[currentPosition];
    if (config && (!config.allowedSections.includes(activeRoleSection) || activeRoleSection === '')) {
      setActiveRoleSection(config.allowedSections[0]);
    }
  }, [currentPosition]);

  // Persist tasks and shoots
  useEffect(() => {
    try {
      localStorage.setItem('viola_workspace_tasks', JSON.stringify(tasks));
    } catch {}
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem('viola_workspace_shoots', JSON.stringify(shoots));
    } catch {}
  }, [shoots]);

  const switchPosition = (pos: ViolaPosition) => {
    setCurrentPosition(pos);
    const config = VIOLA_ROLES_CONFIG[pos];
    if (config) {
      setActiveRoleSection(config.allowedSections[0]);
    }
    setIsRoleSwitcherOpen(false);
  };

  const isClientRole = currentPosition === 'client';

  // Permission Checker
  const can = (action: PermissionAction, resource?: PermissionResource): boolean => {
    // Admin has full control
    if (currentPosition === 'admin') return true;

    // Client role is strictly restricted
    if (currentPosition === 'client') {
      if (resource === 'financials' || resource === 'all_clients' || resource === 'workload' || resource === 'activity_log' || resource === 'team') {
        return false;
      }
      if (action === 'delete' || action === 'manage' || action === 'assign') return false;
      if (action === 'approve' || action === 'view' || action === 'download') return true;
      if (action === 'create' && resource === 'briefs') return true;
      return false;
    }

    const config = currentRoleConfig;
    if (!config) return false;

    switch (action) {
      case 'view':
        return true;
      case 'create':
        return config.permissions.canCreateTasks;
      case 'edit':
        return config.permissions.canEditAllTasks || currentEmployee.permissions.includes('edit');
      case 'delete':
        return config.permissions.canDeleteTasks;
      case 'assign':
        return config.permissions.canAssignTasks;
      case 'approve':
        return config.permissions.canApproveWork;
      case 'upload':
        return config.permissions.canUploadFiles;
      case 'download':
        return config.permissions.canDownloadFiles;
      case 'manage':
        return config.permissions.canManageUsers || config.permissions.canManageRoles;
      default:
        return false;
    }
  };

  // Task Mutations
  const createTask = (taskData: Partial<TaskItem>) => {
    const newTask: TaskItem = {
      id: `task_${Date.now()}`,
      title: taskData.title || 'Untitled Task',
      description: taskData.description || '',
      clientId: taskData.clientId || 'client_zofia_coffee',
      clientName: taskData.clientName || 'ZOFIA COFFEE',
      clientLogo: taskData.clientLogo || 'https://images.unsplash.com/photo-1509785307050-d4066910ec1e?auto=format&fit=crop&w=240&h=240&q=80',
      department: taskData.department || currentEmployee.department,
      assignedToId: taskData.assignedToId || currentEmployee.id,
      assignedToName: taskData.assignedToName || currentEmployee.displayName,
      assignedToAvatar: taskData.assignedToAvatar || currentEmployee.avatar,
      assignedToPosition: taskData.assignedToPosition || currentPosition,
      supervisorId: taskData.supervisorId || 'emp_supervisor',
      supervisorName: taskData.supervisorName || 'Zanyar Soran',
      workflowType: taskData.workflowType || 'social_media',
      currentStage: taskData.currentStage || 'content_writing',
      priority: taskData.priority || 'medium',
      startDate: taskData.startDate || new Date().toISOString().split('T')[0],
      deadline: taskData.deadline || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      status: taskData.status || 'In Production',
      contentType: taskData.contentType || 'Design',
      captionDraft: taskData.captionDraft || '',
      hashtags: taskData.hashtags || [],
      versions: [],
      revisions: [],
      isClientVisible: taskData.isClientVisible ?? true,
      notes: taskData.notes || '',
    };

    setTasks((prev) => [newTask, ...prev]);
  };

  const updateTask = (taskId: string, updates: Partial<TaskItem>) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, ...updates } : t))
    );
  };

  const deleteTask = (taskId: string) => {
    if (!can('delete')) {
      console.warn('Unauthorized delete attempt blocked');
      return;
    }
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  // Connected Multi-Stage Workflow Transition
  const transitionTaskStage = (taskId: string, nextStage: WorkflowStage, note?: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;

        let newStatus: TaskItem['status'] = t.status;
        let newDepartment = t.department;
        let newAssignedToId = t.assignedToId;
        let newAssignedToName = t.assignedToName;
        let newAssignedToPosition = t.assignedToPosition;
        let newAssignedToAvatar = t.assignedToAvatar;

        // Auto-assign and set status based on standard connected agency pipeline
        if (nextStage === 'content_writing') {
          newStatus = 'Draft';
          newDepartment = 'Content';
          const writer = employees.find((e) => e.position === 'content_writer');
          if (writer) {
            newAssignedToId = writer.id;
            newAssignedToName = writer.displayName;
            newAssignedToPosition = writer.position;
            newAssignedToAvatar = writer.avatar;
          }
        } else if (nextStage === 'graphic_design') {
          newStatus = 'In Production';
          newDepartment = 'Graphic Design';
          const designer = employees.find((e) => e.position === 'graphic_designer');
          if (designer) {
            newAssignedToId = designer.id;
            newAssignedToName = designer.displayName;
            newAssignedToPosition = designer.position;
            newAssignedToAvatar = designer.avatar;
          }
        } else if (nextStage === 'supervisor_review' || nextStage === 'video_supervisor_review') {
          newStatus = 'Supervisor Review';
          newDepartment = 'Management';
          const sup = employees.find((e) => e.position === 'supervisor');
          if (sup) {
            newAssignedToId = sup.id;
            newAssignedToName = sup.displayName;
            newAssignedToPosition = sup.position;
            newAssignedToAvatar = sup.avatar;
          }
        } else if (nextStage === 'client_approval' || nextStage === 'video_client_approval') {
          newStatus = 'Client Review';
          newDepartment = 'Client';
          const clientPartner = employees.find((e) => e.position === 'client');
          if (clientPartner) {
            newAssignedToId = clientPartner.id;
            newAssignedToName = clientPartner.displayName;
            newAssignedToPosition = clientPartner.position;
            newAssignedToAvatar = clientPartner.avatar;
          }
        } else if (nextStage === 'social_media_scheduling') {
          newStatus = 'Scheduled';
          newDepartment = 'Social Media';
          const smm = employees.find((e) => e.position === 'social_media_manager');
          if (smm) {
            newAssignedToId = smm.id;
            newAssignedToName = smm.displayName;
            newAssignedToPosition = smm.position;
            newAssignedToAvatar = smm.avatar;
          }
        } else if (nextStage === 'published' || nextStage === 'video_final_export') {
          newStatus = 'Published';
        }

        const historyItem = {
          stage: nextStage,
          transitionedAt: new Date().toISOString(),
          by: currentEmployee.displayName + (note ? ` (${note})` : ''),
        };

        return {
          ...t,
          currentStage: nextStage,
          status: newStatus,
          department: newDepartment,
          assignedToId: newAssignedToId,
          assignedToName: newAssignedToName,
          assignedToPosition: newAssignedToPosition,
          assignedToAvatar: newAssignedToAvatar,
          stageHistory: [...(t.stageHistory || []), historyItem],
        };
      })
    );
  };

  const uploadTaskVersion = (
    taskId: string,
    versionData: { versionLabel: 'V1' | 'V2' | 'V3' | 'Final'; previewUrl: string; downloadUrl: string; notes?: string }
  ) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const newVer = {
          id: `ver_${Date.now()}`,
          versionLabel: versionData.versionLabel,
          uploadedAt: new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
          uploadedBy: currentEmployee.displayName,
          authorPosition: currentEmployee.positionTitle,
          previewUrl: versionData.previewUrl,
          downloadUrl: versionData.downloadUrl,
          notes: versionData.notes,
          fileFormat: 'High-Res Asset',
          fileSize: '5.4 MB',
          status: 'under_review' as const,
        };
        return {
          ...t,
          versions: [...t.versions, newVer],
          status: 'Supervisor Review',
        };
      })
    );
  };

  const requestTaskRevision = (taskId: string, feedback: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const revItem = {
          id: `rev_${Date.now()}`,
          requestedBy: currentEmployee.displayName,
          requestedByRole: currentEmployee.positionTitle,
          requestedAt: new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
          feedback,
          isResolved: false,
        };
        return {
          ...t,
          status: 'Revision Requested',
          revisions: [...t.revisions, revItem],
        };
      })
    );
  };

  const approveTask = (taskId: string, clientOrSupervisorName?: string) => {
    const approver = clientOrSupervisorName || currentEmployee.displayName;
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        const isClient = currentPosition === 'client';
        return {
          ...t,
          status: isClient ? 'Client Approved' : 'Approved',
          notes: (t.notes ? t.notes + '\n' : '') + `✓ Approved by ${approver} on ${new Date().toLocaleDateString()}`,
        };
      })
    );
  };

  const updateShootStatus = (shootId: string, status: ShootProductionItem['status']) => {
    setShoots((prev) =>
      prev.map((s) => (s.id === shootId ? { ...s, status } : s))
    );
  };

  const toggleEquipmentCheck = (shootId: string, equipName: string) => {
    setShoots((prev) =>
      prev.map((s) => {
        if (s.id !== shootId) return s;
        return {
          ...s,
          equipment: s.equipment.map((e) =>
            e.name === equipName ? { ...e, isChecked: !e.isChecked } : e
          ),
        };
      })
    );
  };

  const toggleShotCompleted = (shootId: string, shotId: string) => {
    setShoots((prev) =>
      prev.map((s) => {
        if (s.id !== shootId) return s;
        return {
          ...s,
          shotList: s.shotList.map((shot) =>
            shot.id === shotId ? { ...shot, isCompleted: !shot.isCompleted } : shot
          ),
        };
      })
    );
  };

  return (
    <RoleContext.Provider
      value={{
        currentEmployee,
        currentPosition,
        currentRoleConfig,
        activeRoleSection,
        setActiveRoleSection,
        switchPosition,
        can,
        employees,
        tasks,
        shoots,
        departments: VIOLA_DEPARTMENTS,
        isClientRole,
        isRoleSwitcherOpen,
        setIsRoleSwitcherOpen,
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
      }}
    >
      {children}
    </RoleContext.Provider>
  );
};

export const useRole = () => {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
};
