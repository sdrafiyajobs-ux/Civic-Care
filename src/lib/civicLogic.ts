import {
  BLUEPRINT_LIMITS,
  CATEGORY_DEFAULT_PRIORITY,
  CATEGORY_TO_DEPARTMENT,
  Complaint,
  ComplaintPriority,
  ComplaintStatus,
  DEPARTMENTS,
  IssueCategory,
  MunicipalDepartment,
} from '../types/civic';
import { distanceMeters } from './imageUtils';

export interface ComplaintDraftInput {
  title: string;
  category: IssueCategory;
  description: string;
  location: string;
  area: string;
  latitude: number;
  longitude: number;
  photoDataUrls?: string[];
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

const VALID_CATEGORIES = new Set<IssueCategory>([
  'garbage',
  'roads',
  'drainage',
  'water',
  'streetlight',
  'cleanliness',
  'toilets',
  'other',
]);

const SAFE_LOCAL_ASSET_REGEX = /^\/src\/assets\/images\/[a-zA-Z0-9_.-]+\.(jpg|jpeg|png|webp)$/;
const SAFE_MEDIA_REF_REGEX = /^media:[a-zA-Z0-9_-]{1,128}$/;
const SAFE_DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/**
 * Validates and sanitizes an image URL or media reference to prevent XSS,
 * SVG script injection, or unsafe URL schemes (e.g. javascript:, data:text/html).
 */
export function sanitizeImageUrl(url: string): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (SAFE_LOCAL_ASSET_REGEX.test(trimmed)) return trimmed;
  if (SAFE_MEDIA_REF_REGEX.test(trimmed)) return trimmed;
  if (
    SAFE_DATA_IMAGE_REGEX.test(trimmed) &&
    trimmed.length <= BLUEPRINT_LIMITS.MEDIA_DATA_URL_MAX
  ) {
    return trimmed;
  }

  return null;
}

/**
 * Validates a new civic complaint submission against firebase-blueprint.json bounds.
 */
export function validateComplaintDraft(input: ComplaintDraftInput): ValidationResult {
  const errors: Record<string, string> = {};
  const title = input.title?.trim() || '';
  const description = input.description?.trim() || '';
  const location = input.location?.trim() || '';
  const area = input.area?.trim() || '';

  if (!VALID_CATEGORIES.has(input.category)) {
    errors.category = 'Please select a valid civic issue category.';
  }
  if (title.length < BLUEPRINT_LIMITS.TITLE_MIN || title.length > BLUEPRINT_LIMITS.TITLE_MAX) {
    errors.title = `Summary must be between ${BLUEPRINT_LIMITS.TITLE_MIN} and ${BLUEPRINT_LIMITS.TITLE_MAX} characters.`;
  }
  if (
    description.length < BLUEPRINT_LIMITS.DESCRIPTION_MIN ||
    description.length > BLUEPRINT_LIMITS.DESCRIPTION_MAX
  ) {
    errors.description = `Description must be between ${BLUEPRINT_LIMITS.DESCRIPTION_MIN} and ${BLUEPRINT_LIMITS.DESCRIPTION_MAX} characters.`;
  }
  if (location.length < BLUEPRINT_LIMITS.LOCATION_MIN || location.length > BLUEPRINT_LIMITS.LOCATION_MAX) {
    errors.location = `Address must be between ${BLUEPRINT_LIMITS.LOCATION_MIN} and ${BLUEPRINT_LIMITS.LOCATION_MAX} characters.`;
  }
  if (area.length < BLUEPRINT_LIMITS.AREA_MIN || area.length > BLUEPRINT_LIMITS.AREA_MAX) {
    errors.area = `Ward / neighborhood must be between ${BLUEPRINT_LIMITS.AREA_MIN} and ${BLUEPRINT_LIMITS.AREA_MAX} characters.`;
  }
  if (
    typeof input.latitude !== 'number' ||
    Number.isNaN(input.latitude) ||
    input.latitude < -90 ||
    input.latitude > 90
  ) {
    errors.latitude = 'Latitude must be between -90 and 90.';
  }
  if (
    typeof input.longitude !== 'number' ||
    Number.isNaN(input.longitude) ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    errors.longitude = 'Longitude must be between -180 and 180.';
  }

  const photos = input.photoDataUrls || [];
  if (photos.length > BLUEPRINT_LIMITS.IMAGE_LIST_MAX) {
    errors.photos = `At most ${BLUEPRINT_LIMITS.IMAGE_LIST_MAX} photos may be attached.`;
  } else if (photos.some((p) => sanitizeImageUrl(p) === null)) {
    errors.photos = 'One or more attached images use an unsupported or invalid format.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Checks whether an open complaint is past its SLA due timestamp.
 */
export function isComplaintOverdue(complaint: Complaint, nowMs = Date.now()): boolean {
  return (
    complaint.dueAtMs > 0 &&
    complaint.dueAtMs < nowMs &&
    complaint.status !== 'resolved' &&
    complaint.status !== 'verified_closed'
  );
}

/**
 * Finds an open nearby complaint in the same category within thresholdMeters (default 250m)
 * to support automatic duplicate flagging for municipal staff.
 */
export function findNearbyDuplicate(
  existingComplaints: Complaint[],
  category: IssueCategory,
  coords: { lat: number; lng: number },
  thresholdMeters = 250
): Complaint | undefined {
  return existingComplaints.find(
    (item) =>
      item.category === category &&
      item.status !== 'verified_closed' &&
      distanceMeters({ lat: item.latitude, lng: item.longitude }, coords) <= thresholdMeters
  );
}

/**
 * Auto-routes a civic issue category to its responsible department, default priority, and SLA window.
 */
export function resolveCategoryRouting(category: IssueCategory, nowMs = Date.now()): {
  department: MunicipalDepartment;
  priority: ComplaintPriority;
  dueAtMs: number;
} {
  const department = CATEGORY_TO_DEPARTMENT[category];
  const priority = CATEGORY_DEFAULT_PRIORITY[category];
  const dueHours = priority === 'urgent' ? 24 : priority === 'high' ? 48 : 72;
  return {
    department,
    priority,
    dueAtMs: nowMs + dueHours * 3600 * 1000,
  };
}

/**
 * Validates that marking a complaint as Resolved satisfies Verified Closure rules
 * (either an after-resolution photo or a detailed resolution note >= 10 chars).
 */
export function hasValidResolutionProof(params: {
  existingImages: string[];
  newImages?: string[];
  description: string;
}): boolean {
  const hasPhoto = params.existingImages.length > 0 || (params.newImages?.length || 0) > 0;
  const hasDetailedNote = params.description.trim().length >= 10;
  return hasPhoto || hasDetailedNote;
}

export interface StaffKpiSummary {
  total: number;
  newlySubmitted: number;
  pending: number;
  inProgress: number;
  resolved: number;
  overdue: number;
}

/**
 * Computes centralized operational KPIs for the Municipal Staff Dashboard.
 */
export function computeStaffKpis(complaints: Complaint[], nowMs = Date.now()): StaffKpiSummary {
  let newlySubmitted = 0;
  let pending = 0;
  let inProgress = 0;
  let resolved = 0;
  let overdue = 0;

  for (const c of complaints) {
    if (c.status === 'submitted') newlySubmitted += 1;
    if (
      c.status === 'submitted' ||
      c.status === 'under_review' ||
      c.status === 'assigned' ||
      c.status === 'reopened'
    ) {
      pending += 1;
    }
    if (c.status === 'in_progress') inProgress += 1;
    if (c.status === 'resolved' || c.status === 'verified_closed') resolved += 1;
    if (isComplaintOverdue(c, nowMs)) overdue += 1;
  }

  return {
    total: complaints.length,
    newlySubmitted,
    pending,
    inProgress,
    resolved,
    overdue,
  };
}

export type DateRangeFilter = 'all' | '24h' | '7d' | '30d';

export interface ComplaintFilterCriteria {
  search?: string;
  category?: 'all' | IssueCategory;
  status?: 'all' | ComplaintStatus;
  priority?: 'all' | ComplaintPriority;
  dateRange?: DateRangeFilter;
  onlyOverdue?: boolean;
  onlyDuplicates?: boolean;
}

/**
 * Filters civic complaints across category, status, priority, date range, overdue, duplicate, and text search.
 */
export function filterComplaints(
  complaints: Complaint[],
  criteria: ComplaintFilterCriteria,
  nowMs = Date.now()
): Complaint[] {
  const q = criteria.search?.trim().toLowerCase() || '';
  const rangeWindowMs: Record<DateRangeFilter, number> = {
    all: Infinity,
    '24h': 24 * 3600 * 1000,
    '7d': 7 * 24 * 3600 * 1000,
    '30d': 30 * 24 * 3600 * 1000,
  };
  const maxAgeMs = rangeWindowMs[criteria.dateRange || 'all'];

  return complaints.filter((c) => {
    if (criteria.category && criteria.category !== 'all' && c.category !== criteria.category) {
      return false;
    }
    if (criteria.status && criteria.status !== 'all' && c.status !== criteria.status) {
      return false;
    }
    if (criteria.priority && criteria.priority !== 'all' && c.priority !== criteria.priority) {
      return false;
    }
    if (maxAgeMs !== Infinity && nowMs - c.createdAtMs > maxAgeMs) {
      return false;
    }
    if (criteria.onlyOverdue && !isComplaintOverdue(c, nowMs)) {
      return false;
    }
    if (criteria.onlyDuplicates && !c.duplicateFlag) {
      return false;
    }
    if (q) {
      return (
        c.complaintId.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q) ||
        c.area.toLowerCase().includes(q) ||
        c.assignedWorker.toLowerCase().includes(q) ||
        c.assignedDepartment.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

/**
 * Computes department-wise workload stats for Staff and Admin portals.
 */
export function computeDepartmentStats(complaints: Complaint[], nowMs = Date.now()) {
  return DEPARTMENTS.map((dept) => {
    const items = complaints.filter((c) => c.assignedDepartment === dept);
    const pending = items.filter((c) => !['resolved', 'verified_closed'].includes(c.status)).length;
    const overdue = items.filter((c) => isComplaintOverdue(c, nowMs)).length;
    const resolved = items.filter((c) => ['resolved', 'verified_closed'].includes(c.status)).length;
    return {
      dept,
      shortName: dept.split(' ')[0],
      total: items.length,
      pending,
      overdue,
      resolved,
    };
  });
}

/**
 * Escapes CSV cell values and defends against spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: string | number | boolean): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serializes civic complaints into a safe CSV string for municipal reporting exports.
 */
export function serializeComplaintsToCsv(complaints: Complaint[]): string {
  const headers = [
    'Complaint ID',
    'Category',
    'Title',
    'Area',
    'Location',
    'Priority',
    'Status',
    'Department',
    'Assigned Worker',
    'Verification',
    'Citizen Rating',
    'Created ISO',
  ];

  const rows = complaints.map((c) =>
    [
      c.complaintId,
      c.category,
      c.title,
      c.area,
      c.location,
      c.priority,
      c.status,
      c.assignedDepartment,
      c.assignedWorker || 'Unassigned',
      c.verificationStatus,
      c.citizenRating || '',
      new Date(c.createdAtMs).toISOString(),
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
