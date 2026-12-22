export type TabType = 'notes' | 'feed' | 'viola' | 'logo-brief' | 'social-brief' | 'google-maps-review' | 'branding-presentation' | 'monthly-report' | 'bio-link' | 'font-studio' | 'ai' | 'assets' | 'profile' | 'inspiration' | 'calendar' | 'production' | 'activity-log' | 'telegram-settings' | 'users' | 'roles' | 'calendar-settings' | 'notifications-dashboard' | 'support' | 'screen-time' | 'story-settings';

export type ParticipantRole = 'Founder' | 'Creative Director' | 'Lead Designer' | 'Agency Partner' | 'Client Partner' | 'Brand Manager' | 'Strategist' | 'owner' | 'admin' | 'member';

export type CalendarContentType = 'Post' | 'Reel' | 'Story' | 'Carousel' | 'Campaign' | 'Photography' | 'Video' | 'Design' | 'Other' | 'Review' | 'Meeting' | 'meeting';
export type CalendarTaskStatus = 'Planned' | 'In Production' | 'Review Ready' | 'Client Approved' | 'Scheduled' | 'Live' | 'Draft' | 'In Progress' | 'Needs Review' | 'Approved' | 'Published';

export interface UserProfile {
  id: string;
  name: string;
  displayName: string;
  username: string;
  email: string;
  avatar: string;
  role: ParticipantRole;
  agencyName: string;
  bio?: string;
  skills?: string[];
  links?: { title: string; url: string }[];
  portfolio?: { id: string; title: string; image: string; category: string }[];
  stats?: {
    projects: number;
    hoursTracked: number;
    teamMembers: number;
    rating: number;
  };
}

export interface ViolaClient {
  id: string;
  name: string;
  legalName?: string;
  industry: string;
  avatar: string;
  logo?: string;
  coverImage?: string;
  brandColor?: string;
  color?: string;
  description?: string;
  status: 'Active' | 'Onboarding' | 'Retainer' | 'Paused';
  tier?: string;
  location?: string;
  website?: string;
  social?: string;
  accountManager?: string;
  teamMembers?: { id: string; name: string; role: string; avatar: string }[];
  assignedTeam?: { name: string; role: string; avatar: string }[];
  primaryContacts?: { name: string; email: string; phone?: string; role: string }[];
  tags?: string[];
  metrics?: {
    assetsCount: number;
    activeDeliverables: number;
    monthlyBudget?: string;
    nextMilestone?: string;
  };
  package?: {
    period?: string;
    summary?: string;
    progressPercent?: number;
    month?: string;
  };
  brandColors?: { name: string; hex: string; role?: string }[];
  fonts?: {
    id: string;
    name: string;
    category: string;
    weight: string;
    format: string;
    size: string;
    samplePreview?: string;
  }[];
  brief?: {
    about?: string;
    brandPersonality?: string[];
    positioning?: string;
    toneOfVoice?: string;
    targetAudience?: string;
    contentDirection?: string;
    restrictions?: string;
  };
  brandGuidelines?: {
    primaryColor: string;
    secondaryColor: string;
    fonts: string[];
    voice: string;
  };
}

export interface FeedItem {
  id: string;
  title?: string;
  summary?: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorRole: string;
  content: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  timestamp: string;
  likes: number;
  likeCount?: number;
  viewerLiked?: boolean;
  comments?: any[];
  commentsCount: number;
  commentCount?: number;
  sharesCount: number;
  isLiked?: boolean;
  isBookmarked?: boolean;
  tags?: string[];
}

export interface ClientFileVersion {
  version: string;
  updatedAt?: string;
  date?: string;
  author: string;
  note?: string;
  size?: string;
}

export interface ClientFile {
  id: string;
  clientId: string;
  clientName: string;
  folderName: string;
  folder?: string;
  name: string;
  size: string;
  format: string;
  type?: string;
  updatedAt: string;
  updatedBy: string;
  author?: string;
  downloadUrl: string;
  previewUrl?: string;
  thumbnailUrl?: string;
  version: string;
  versions?: ClientFileVersion[];
  isArchived?: boolean;
  archived?: boolean;
  tags?: string[];
}

export interface ClientFontAsset {
  id: string;
  name: string;
  family: string;
  weight: string;
  preview: string;
}

export interface CalendarEvent {
  id: string;
  clientId?: string;
  clientName: string;
  clientLogo?: string;
  clientColor?: string;
  title: string;
  type: CalendarContentType;
  contentType?: string;
  status: CalendarTaskStatus;
  scheduledTime?: string;
  startTime?: string;
  endTime?: string;
  dateStr?: string;
  date?: string;
  platform?: string;
  assignee?: any;
  assignedTo?: any;
  notes?: string;
  note?: string;
  description?: string;
  caption?: string;
  mediaCount?: number;
  mediaPreview?: string;
  tags?: string[];
  thumbnail?: string;
}

export interface ClientBriefData {
  id?: string;
  projectName: string;
  clientName: string;
  companyName?: string;
  deliverables: string[];
  requiredServices?: string[];
  deadline: string;
  targetAudience: string;
  creativeTone: string[];
  keyObjectives: string;
  objectives?: string;
  businessModel?: string;
  brandIdentity?: string;
  brandVoice?: string;
  socialMedia?: string;
  competitors?: string;
  additionalNotes?: string;
  budget?: string;
  isSubmitted?: boolean;
  lastSavedAt?: string;
}

export interface ViolaNotification {
  isReminder?: boolean;
  clientLogoUrl?: string | null;
  id: string;
  title: string;
  body: string;
  description?: string;
  createdAt: string;
  readAt?: string | null;
  sound?: import('./notifications/sounds').NotificationSound;
  kind: 'message' | 'approval' | 'calendar' | 'file' | 'system';
  isRead?: boolean;
  actionUrl?: string;
}

export type InspirationCategory = 'All' | 'Editorial' | 'Branding' | 'Packaging' | 'Typography' | 'Motion' | 'Digital' | 'Architecture';

export interface InspirationItem {
  id: string;
  title: string;
  clientName?: string;
  clientId?: string;
  industryType?: string;
  industryName?: string;
  imageUrl?: string;
  images?: string[];
  category: InspirationCategory | string;
  tags?: string[];
  savedCount?: number;
  likeCount?: number;
  likes?: number;
  isPinned?: boolean;
  viewerLiked?: boolean;
  creator?: string;
  author?: any;
  note?: string;
  sourceUrl?: string;
  sourceDomain?: string;
  linkPreview?: boolean;
  aspectRatio?: 'portrait' | 'landscape' | 'square';
  postLayout?: string;
  colorPalette?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface IndustryPlaylist {
  id: string;
  name: string;
  industry: string;
  clientId?: string;
  clientName?: string;
  itemCount: number;
  coverImage: string;
  icon?: string;
  description?: string;
}

export interface ContactItem {
  id: string;
  displayName: string;
  username: string;
  avatar: string;
  role: string;
  email?: string;
  phone?: string;
  bio?: string;
  isVerified?: boolean;
  isOnline?: boolean;
  status?: string;
}
