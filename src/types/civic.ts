export type LanguageCode = 'en' | 'te' | 'hi' | 'ta' | 'kn';

export type UserRole = 'citizen' | 'staff' | 'admin';

export type IssueCategory =
  | 'garbage'
  | 'roads'
  | 'drainage'
  | 'water'
  | 'streetlight'
  | 'cleanliness'
  | 'toilets'
  | 'other';

export type ComplaintPriority = 'low' | 'medium' | 'high' | 'urgent';

export type ComplaintStatus =
  | 'submitted'
  | 'under_review'
  | 'assigned'
  | 'in_progress'
  | 'resolved'
  | 'verified_closed'
  | 'reopened';

export type VerificationStatus = 'pending' | 'awaiting_citizen' | 'verified' | 'reopened';

export type StaffAvailability = 'available' | 'busy' | 'on_leave';

export type NotificationType =
  | 'submitted'
  | 'assigned'
  | 'status_change'
  | 'work_started'
  | 'resolved'
  | 'verification_requested'
  | 'reopened'
  | 'overdue';

export type MunicipalDepartment =
  | 'Waste Management'
  | 'Roads & Infrastructure'
  | 'Drainage & Sewage'
  | 'Water Supply'
  | 'Street Lighting'
  | 'Public Sanitation'
  | 'General Civic Works';

export interface UserProfile {
  userId: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  preferredLanguage: LanguageCode;
  department: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StaffMember {
  staffId: string;
  name: string;
  department: MunicipalDepartment;
  zone: string;
  availability: StaffAvailability;
  activeCount: number;
  resolvedCount: number;
  isActive: boolean;
  updatedAtMs: number;
}

export interface ComplaintUpdateEntry {
  updateId: string;
  complaintId: string;
  status: ComplaintStatus;
  note: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  createdAtMs: number;
}

export interface Complaint {
  complaintId: string;
  userId: string;
  reporterName: string;
  category: IssueCategory;
  title: string;
  description: string;
  imageUrls: string[];
  location: string;
  area: string;
  latitude: number;
  longitude: number;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  assignedDepartment: string;
  assignedWorker: string;
  assignedStaffId: string;
  resolutionImages: string[];
  resolutionDescription: string;
  resolvedBy: string;
  verificationStatus: VerificationStatus;
  citizenFeedback: string;
  citizenRating: number;
  duplicateFlag: boolean;
  isPublic: boolean;
  dueAtMs: number;
  resolvedAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
  updates?: ComplaintUpdateEntry[];
}

export interface CivicNotification {
  notificationId: string;
  userId: string;
  complaintId: string;
  type: NotificationType;
  message: string;
  isRead: boolean;
  createdAtMs: number;
}

export type AdminRequestStatus = 'pending' | 'approved' | 'rejected';

export interface AdminAccessRequest {
  requestId: string;
  userId: string;
  name: string;
  email: string;
  department: string;
  reason: string;
  status: AdminRequestStatus;
  reviewedBy: string;
  reviewNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type AppPortalView =
  | 'landing'
  | 'citizen'
  | 'staff'
  | 'admin'
  | 'track';

// Synchronized verbatim with firebase-blueprint.json constraints
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  COMPLAINT_ID_MAX: 40,
  USER_ID_MAX: 128,
  NAME_MAX: 100,
  EMAIL_MAX: 150,
  PHONE_MAX: 25,
  TITLE_MIN: 3,
  TITLE_MAX: 140,
  DESCRIPTION_MIN: 5,
  DESCRIPTION_MAX: 1200,
  LOCATION_MIN: 2,
  LOCATION_MAX: 200,
  AREA_MIN: 2,
  AREA_MAX: 80,
  NOTE_MAX: 600,
  FEEDBACK_MAX: 600,
  NOTIFICATION_MSG_MAX: 400,
  REASON_MIN: 5,
  REASON_MAX: 400,
  REVIEW_NOTE_MAX: 300,
  IMAGE_LIST_MAX: 3,
  IMAGE_URL_MAX: 200,
  MEDIA_DATA_URL_MAX: 260000,
} as const;

export const CATEGORY_TO_DEPARTMENT: Record<IssueCategory, MunicipalDepartment> = {
  garbage: 'Waste Management',
  roads: 'Roads & Infrastructure',
  drainage: 'Drainage & Sewage',
  water: 'Water Supply',
  streetlight: 'Street Lighting',
  cleanliness: 'Public Sanitation',
  toilets: 'Public Sanitation',
  other: 'General Civic Works',
};

export const CATEGORY_DEFAULT_PRIORITY: Record<IssueCategory, ComplaintPriority> = {
  garbage: 'high',
  roads: 'high',
  drainage: 'urgent',
  water: 'urgent',
  streetlight: 'medium',
  cleanliness: 'medium',
  toilets: 'medium',
  other: 'low',
};

export const DEPARTMENTS: MunicipalDepartment[] = [
  'Waste Management',
  'Roads & Infrastructure',
  'Drainage & Sewage',
  'Water Supply',
  'Street Lighting',
  'Public Sanitation',
  'General Civic Works',
];

export const TIMELINE_STAGES: ComplaintStatus[] = [
  'submitted',
  'under_review',
  'assigned',
  'in_progress',
  'resolved',
  'verified_closed',
];

export const BOOTSTRAPPED_ADMIN_EMAIL = 'syedshahid1507@gmail.com';
export const MAIN_ADMIN_EMAIL = BOOTSTRAPPED_ADMIN_EMAIL;
