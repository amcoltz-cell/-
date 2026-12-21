import type { Timestamp } from 'firebase/firestore';

export type ProjectStatus = 'active' | 'on_hold' | 'completed' | 'archived';
export type WorkItemType = 'task' | 'activity' | 'milestone';
export type WorkItemStatus = 'todo' | 'in_progress' | 'review' | 'done' | 'archived';
export type PriorityLevel = 'low' | 'medium' | 'high' | 'urgent';
export type NotificationChannel = 'email' | 'line';
export type DeliveryStatus = 'sent' | 'simulated' | 'failed';

// Verbatim limits synchronized with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  displayName: 100,
  email: 200,
  notifyEmail: 200,
  lineTargetId: 128,
  projectName: 120,
  projectDescription: 1000,
  clientOrDepartment: 120,
  workItemTitle: 160,
  workItemDescription: 2000,
  assignedBy: 120,
  assigneeName: 120,
  dueDate: 32,
  messagePreview: 1000,
  detail: 500,
  minRemindDays: 0,
  maxRemindDays: 14,
  maxSelectedDates: 20,
} as const;

export const PATTERNS = {
  hexColor: /^#[0-9a-fA-F]{6}$/,
  timeString: /^[0-2][0-9]:[0-5][0-9]$/,
  docId: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  notifyEmail: string;
  lineTargetId: string;
  enableEmailAlerts: boolean;
  enableLineAlerts: boolean;
  remindBeforeDays: number;
  dailyDigestTime: string;
  seededDemo: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  color: string;
  status: ProjectStatus;
  targetDate: string;
  clientOrDepartment: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkItem {
  id: string;
  ownerId: string;
  projectId: string;
  title: string;
  description: string;
  itemType: WorkItemType;
  status: WorkItemStatus;
  priority: PriorityLevel;
  assignedBy: string;
  assigneeName: string;
  startDate?: string;
  selectedDates?: string[];
  dueDate: string;
  progress: number;
  notifyEmail: boolean;
  notifyLine: boolean;
  remindBeforeDays: number;
  lastNotifiedAt: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationLog {
  id: string;
  ownerId: string;
  workItemId: string;
  workItemTitle: string;
  channel: NotificationChannel;
  recipient: string;
  deliveryStatus: DeliveryStatus;
  messagePreview: string;
  detail: string;
  sentAt?: Timestamp;
}

export interface ChannelStatusResponse {
  emailConfigured: boolean;
  emailProvider: 'resend' | 'smtp' | 'none';
  lineConfigured: boolean;
}

export const ITEM_TYPE_LABEL: Record<WorkItemType, string> = {
  task: 'งาน',
  activity: 'กิจกรรมที่ได้รับมอบหมาย',
  milestone: 'เป้าหมายสำคัญ',
};

export const STATUS_LABEL: Record<WorkItemStatus, string> = {
  todo: 'รอดำเนินการ',
  in_progress: 'กำลังทำ',
  review: 'รอตรวจ',
  done: 'เสร็จสิ้น',
  archived: 'เก็บเข้าคลัง',
};

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  active: 'กำลังดำเนินการ',
  on_hold: 'พักชั่วคราว',
  completed: 'ปิดโปรเจกต์แล้ว',
  archived: 'เก็บเข้าคลัง',
};

export const PRIORITY_LABEL: Record<PriorityLevel, string> = {
  low: 'ต่ำ',
  medium: 'ปานกลาง',
  high: 'สูง',
  urgent: 'เร่งด่วน',
};

export const PROJECT_COLORS = [
  '#0F766E',
  '#1D4ED8',
  '#4338CA',
  '#B45309',
  '#BE123C',
  '#334155',
] as const;

export function getDaysRemaining(dueDate: string): number | null {
  if (!dueDate) return null;
  const datePart = dueDate.slice(0, 10);
  const parts = datePart.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;

  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const dueUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.round((dueUtc - todayUtc) / 86_400_000);
}

export function formatThaiDate(dateStr: string): string {
  if (!dateStr) return 'ไม่ระบุ';
  const datePart = dateStr.slice(0, 10);
  const parts = datePart.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  }).format(dt);
}

export function formatThaiTimestamp(ts?: Timestamp): string {
  if (!ts || typeof ts.toDate !== 'function') return 'เมื่อสักครู่';
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ts.toDate());
}

export function getScheduleDurationDays(startDate?: string, dueDate?: string): number | null {
  if (!startDate || !dueDate) return null;
  const startParts = startDate.slice(0, 10).split('-').map(Number);
  const endParts = dueDate.slice(0, 10).split('-').map(Number);
  if (
    startParts.length !== 3 ||
    endParts.length !== 3 ||
    startParts.some((n) => Number.isNaN(n)) ||
    endParts.some((n) => Number.isNaN(n))
  ) {
    return null;
  }
  const startUtc = Date.UTC(startParts[0], startParts[1] - 1, startParts[2]);
  const endUtc = Date.UTC(endParts[0], endParts[1] - 1, endParts[2]);
  if (endUtc < startUtc) return null;
  return Math.round((endUtc - startUtc) / 86_400_000) + 1;
}

export function formatScheduleRange(
  startDate?: string,
  dueDate?: string,
  selectedDates?: string[]
): {
  rangeLabel: string;
  fullDatesLabel: string;
  durationDays: number | null;
  isMultiDay: boolean;
} {
  const customDates = Array.isArray(selectedDates)
    ? Array.from(new Set(selectedDates.map((d) => d.slice(0, 10)).filter((d) => d.length === 10))).sort()
    : [];

  if (customDates.length > 1) {
    const formattedAll = customDates.map((d) => formatThaiDate(d));
    const shortList =
      formattedAll.length <= 3
        ? formattedAll.join(', ')
        : `${formattedAll.slice(0, 2).join(', ')} +อีก ${formattedAll.length - 2} วัน`;
    return {
      rangeLabel: `${shortList} (${customDates.length} วัน)`,
      fullDatesLabel: formattedAll.join(', '),
      durationDays: customDates.length,
      isMultiDay: true,
    };
  }

  const cleanStart = startDate?.slice(0, 10) ?? '';
  const cleanEnd = dueDate?.slice(0, 10) ?? '';
  const durationDays = getScheduleDurationDays(cleanStart, cleanEnd);
  const isMultiDay = Boolean(
    cleanStart && cleanEnd && cleanStart !== cleanEnd && durationDays && durationDays > 1
  );
  if (isMultiDay && durationDays) {
    const label = `${formatThaiDate(cleanStart)} – ${formatThaiDate(cleanEnd)} (${durationDays} วัน)`;
    return {
      rangeLabel: label,
      fullDatesLabel: label,
      durationDays,
      isMultiDay: true,
    };
  }
  const singleLabel = formatThaiDate(cleanEnd);
  return {
    rangeLabel: singleLabel,
    fullDatesLabel: singleLabel,
    durationDays: cleanEnd ? 1 : null,
    isMultiDay: false,
  };
}

export function formatRelativeDeadline(
  dueDate: string,
  status: WorkItemStatus,
  startDate?: string,
  selectedDates?: string[]
): {
  label: string;
  tone: 'overdue' | 'soon' | 'normal' | 'done';
} {
  if (status === 'done' || status === 'archived') {
    return { label: formatThaiDate(dueDate), tone: 'done' };
  }

  const customDates = Array.isArray(selectedDates)
    ? Array.from(new Set(selectedDates.map((d) => d.slice(0, 10)).filter((d) => d.length === 10))).sort()
    : [];

  if (customDates.length > 1) {
    const withDays = customDates
      .map((d, idx) => ({ date: d, idx: idx + 1, days: getDaysRemaining(d) }))
      .filter((x): x is { date: string; idx: number; days: number } => x.days !== null);

    const todayMatch = withDays.find((x) => x.days === 0);
    if (todayMatch) {
      return {
        label: `วันนี้ (วันที่ ${todayMatch.idx}/${customDates.length})`,
        tone: 'soon',
      };
    }

    const nextUpcoming = withDays.find((x) => x.days > 0);
    if (nextUpcoming) {
      if (nextUpcoming.days === 1) {
        return { label: `พรุ่งนี้ (${formatThaiDate(nextUpcoming.date)})`, tone: 'soon' };
      }
      if (nextUpcoming.days <= 3) {
        return { label: `ถัดไปอีก ${nextUpcoming.days} วัน`, tone: 'soon' };
      }
      return { label: `ถัดไป ${formatThaiDate(nextUpcoming.date)}`, tone: 'normal' };
    }

    const lastDate = withDays[withDays.length - 1];
    if (lastDate && lastDate.days < 0) {
      return { label: `เลยกำหนด ${Math.abs(lastDate.days)} วัน`, tone: 'overdue' };
    }
  }

  const endDays = getDaysRemaining(dueDate);
  const startDays = startDate ? getDaysRemaining(startDate) : null;
  const isMultiDay = Boolean(
    startDate && startDate.slice(0, 10) !== dueDate.slice(0, 10) && startDays !== null
  );

  if (endDays === null) {
    return { label: 'ไม่ระบุ', tone: 'normal' };
  }
  if (endDays < 0) {
    return { label: `เลยกำหนด ${Math.abs(endDays)} วัน`, tone: 'overdue' };
  }
  if (isMultiDay && startDays !== null) {
    if (startDays > 0) {
      if (startDays === 1) return { label: 'เริ่มพรุ่งนี้', tone: 'soon' };
      if (startDays <= 3) return { label: `เริ่มในอีก ${startDays} วัน`, tone: 'soon' };
      return { label: `เริ่ม ${formatThaiDate(startDate!)}`, tone: 'normal' };
    }
    if (endDays === 0) {
      return { label: 'วันสุดท้ายของกำหนดการ', tone: 'soon' };
    }
    return { label: `อยู่ในช่วงงาน · เหลือ ${endDays} วัน`, tone: 'soon' };
  }

  if (endDays === 0) {
    return { label: 'ครบกำหนดวันนี้', tone: 'soon' };
  }
  if (endDays === 1) {
    return { label: 'พรุ่งนี้', tone: 'soon' };
  }
  if (endDays <= 3) {
    return { label: `อีก ${endDays} วัน`, tone: 'soon' };
  }
  return { label: formatThaiDate(dueDate), tone: 'normal' };
}

export function isItemDueForAlert(item: WorkItem, defaultLeadDays: number): boolean {
  if (item.status === 'done' || item.status === 'archived') return false;
  const threshold = Number.isFinite(item.remindBeforeDays) ? item.remindBeforeDays : defaultLeadDays;

  if (Array.isArray(item.selectedDates) && item.selectedDates.length > 0) {
    const anyDue = item.selectedDates.some((d) => {
      const days = getDaysRemaining(d);
      return days !== null && days <= threshold;
    });
    if (anyDue) return true;
  }

  const endDays = getDaysRemaining(item.dueDate);
  if (endDays === null) return false;
  if (endDays <= threshold) return true;
  if (item.startDate && item.startDate.slice(0, 10) !== item.dueDate.slice(0, 10)) {
    const startDays = getDaysRemaining(item.startDate);
    if (startDays !== null && startDays <= threshold) return true;
  }
  return false;
}

export function toIsoDateOffset(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
