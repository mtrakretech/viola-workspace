export type ViolaPosition =
  | 'admin'
  | 'agency_manager'
  | 'supervisor'
  | 'team_leader'
  | 'account_manager'
  | 'social_media_manager'
  | 'content_writer'
  | 'graphic_designer'
  | 'photographer'
  | 'videographer'
  | 'video_editor'
  | 'cgi_vfx_artist'
  | 'it_developer'
  | 'production_assistant'
  | 'gaffer'
  | 'client';

export type ViolaDepartment =
  | 'Management'
  | 'Social Media'
  | 'Content'
  | 'Graphic Design'
  | 'Photography'
  | 'Videography'
  | 'Video Editing'
  | 'CGI / VFX'
  | 'Production'
  | 'Technology / IT'
  | 'Administration'
  | 'Client';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'assign'
  | 'approve'
  | 'upload'
  | 'download'
  | 'export'
  | 'manage';

export type PermissionResource =
  | 'dashboard'
  | 'tasks'
  | 'all_tasks'
  | 'clients'
  | 'all_clients'
  | 'team'
  | 'users'
  | 'roles'
  | 'workload'
  | 'production'
  | 'shoots'
  | 'equipment'
  | 'calendar'
  | 'content_planner'
  | 'design_queue'
  | 'editing_queue'
  | 'cgi_vfx'
  | 'development'
  | 'client_assets'
  | 'approvals'
  | 'reports'
  | 'financials'
  | 'activity_log'
  | 'briefs';

export type WorkloadStatus = 'Available' | 'Normal' | 'Busy' | 'Overloaded';

export interface EmployeeProfile {
  id: string;
  name: string;
  displayName: string;
  username: string;
  email: string;
  avatar: string;
  position: ViolaPosition;
  positionTitle: string;
  department: ViolaDepartment;
  secondaryDepartment?: ViolaDepartment;
  assignedClientIds: string[];
  permissions: PermissionAction[];
  workload: {
    status: WorkloadStatus;
    activeTasksCount: number;
    overdueTasksCount: number;
    dueThisWeekCount: number;
    hoursCapacityWeekly: number;
    hoursAllocatedWeekly: number;
  };
  phone?: string;
  location?: string;
  skills?: string[];
}

export type WorkflowType = 'social_media' | 'video_production' | 'branding_identity' | 'software_development' | 'general';

export type WorkflowStage =
  // Social Media
  | 'content_writing'
  | 'graphic_design'
  | 'supervisor_review'
  | 'client_approval'
  | 'social_media_scheduling'
  | 'published'
  // Video
  | 'video_concept'
  | 'shooting'
  | 'video_editing'
  | 'vfx_color'
  | 'video_supervisor_review'
  | 'video_client_approval'
  | 'video_final_export'
  // Branding
  | 'brand_strategy'
  | 'logo_exploration'
  | 'design_review'
  | 'client_presentation'
  | 'revision_cycle'
  | 'final_approval'
  | 'assets_delivered'
  // Development / IT
  | 'backlog'
  | 'planned'
  | 'development'
  | 'testing'
  | 'review'
  | 'deployed'
  // General
  | 'general';

export interface TaskVersion {
  id: string;
  versionLabel: 'V1' | 'V2' | 'V3' | 'Final';
  uploadedAt: string;
  uploadedBy: string;
  authorPosition: string;
  previewUrl: string;
  downloadUrl: string;
  notes?: string;
  fileFormat?: string;
  fileSize?: string;
  status: 'draft' | 'under_review' | 'revision_requested' | 'approved';
}

export interface TaskRevisionRequest {
  id: string;
  requestedBy: string;
  requestedByRole: string;
  requestedAt: string;
  feedback: string;
  isResolved: boolean;
  resolvedAt?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  clientId: string;
  clientName: string;
  clientLogo?: string;
  department: ViolaDepartment;
  assignedToId: string;
  assignedToName: string;
  assignedToAvatar: string;
  assignedToPosition: ViolaPosition;
  supervisorId?: string;
  supervisorName?: string;
  collaboratorIds?: string[];
  workflowType: WorkflowType;
  currentStage: WorkflowStage;
  stageHistory?: { stage: WorkflowStage; transitionedAt: string; by: string }[];
  priority: 'low' | 'medium' | 'high' | 'urgent';
  startDate: string;
  deadline: string;
  status:
    | 'Backlog'
    | 'Planned'
    | 'In Production'
    | 'Draft'
    | 'Ready for Review'
    | 'Supervisor Review'
    | 'Revision Requested'
    | 'Client Review'
    | 'Client Approved'
    | 'Approved'
    | 'Scheduled'
    | 'Published'
    | 'Deployed'
    | 'Completed';
  // Specific role metadata
  contentType?: 'Post' | 'Design' | 'Reel' | 'Story' | 'Carousel' | 'Campaign' | 'Shoot' | 'Dev' | '3D_Render';
  captionDraft?: string;
  hashtags?: string[];
  dimensions?: string;
  aspectRatio?: string;
  equipmentRequired?: string[];
  location?: string;
  callTime?: string;
  shotList?: string[];
  storyboardUrl?: string;
  rawFootageUrl?: string;
  musicAudioUrl?: string;
  voiceoverUrl?: string;
  devTaskType?: 'Website' | 'Application' | 'API' | 'Bug Fix' | 'Feature' | 'Maintenance' | 'Integration' | 'Internal Tool';
  versions: TaskVersion[];
  revisions: TaskRevisionRequest[];
  notes?: string;
  references?: { title: string; url: string; previewImage?: string }[];
  isClientVisible: boolean;
  clientFeedback?: string;
}

export interface ShootProductionItem {
  id: string;
  title: string;
  clientId: string;
  clientName: string;
  clientLogo?: string;
  date: string;
  callTime: string;
  wrapTime: string;
  location: string;
  campaign: string;
  status: 'Planned' | 'Scheduled' | 'On Set' | 'Completed' | 'Files Uploaded';
  directorName: string;
  photographerName?: string;
  videographerName?: string;
  gafferName?: string;
  productionAssistantName?: string;
  assignedCrew: { name: string; position: ViolaPosition; avatar: string }[];
  equipment: { name: string; isChecked: boolean; category: 'Camera' | 'Lighting' | 'Audio' | 'Grip' }[];
  shotList: { id: string; shotNumber: number; description: string; referenceUrl?: string; isCompleted: boolean }[];
  lightingNotes?: string;
  transportationNotes?: string;
  filesUploadedUrl?: string;
}

export interface RoleSectionConfig {
  id: string;
  name: string;
  iconName: string;
  description: string;
  isClientVisible?: boolean;
}

export interface ViolaRoleConfig {
  position: ViolaPosition;
  title: string;
  department: ViolaDepartment;
  badgeColor: string;
  description: string;
  allowedSections: string[];
  permissions: {
    canViewAllClients: boolean;
    canViewAllTasks: boolean;
    canCreateTasks: boolean;
    canEditAllTasks: boolean;
    canDeleteTasks: boolean;
    canAssignTasks: boolean;
    canApproveWork: boolean;
    canUploadFiles: boolean;
    canDownloadFiles: boolean;
    canManageUsers: boolean;
    canManageRoles: boolean;
    canViewWorkload: boolean;
    canViewActivityLog: boolean;
    canViewFinancials: boolean;
    canAccessSettings: boolean;
  };
}
