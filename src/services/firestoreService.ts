import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  FIELD_LIMITS,
  PATTERNS,
  toIsoDateOffset,
  type DeliveryStatus,
  type NotificationChannel,
  type PriorityLevel,
  type ProjectStatus,
  type UserProfile,
  type WorkItemStatus,
  type WorkItemType,
} from '../types/work';

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function sanitizeSelectedDates(dates?: string[]): string[] {
  if (!Array.isArray(dates)) return [];
  const valid = dates
    .filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.trim()))
    .map((d) => d.trim());
  return Array.from(new Set(valid)).sort().slice(0, FIELD_LIMITS.maxSelectedDates);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const displayName = clampString(user.displayName || user.email?.split('@')[0] || 'ผู้ใช้งาน', FIELD_LIMITS.displayName);
    const email = clampString(user.email || 'user@example.com', FIELD_LIMITS.email);

    const newProfile = {
      uid: user.uid,
      displayName,
      email,
      notifyEmail: email,
      lineTargetId: '',
      enableEmailAlerts: true,
      enableLineAlerts: false,
      remindBeforeDays: 2,
      dailyDigestTime: '08:30',
      seededDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, newProfile);
    const createdSnap = await getDoc(ref);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: {
    displayName: string;
    notifyEmail: string;
    lineTargetId: string;
    enableEmailAlerts: boolean;
    enableLineAlerts: boolean;
    remindBeforeDays: number;
    dailyDigestTime: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const safeTime = PATTERNS.timeString.test(updates.dailyDigestTime) ? updates.dailyDigestTime : '08:30';
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampString(updates.displayName || 'ผู้ใช้งาน', FIELD_LIMITS.displayName),
      notifyEmail: clampString(updates.notifyEmail, FIELD_LIMITS.notifyEmail),
      lineTargetId: clampString(updates.lineTargetId, FIELD_LIMITS.lineTargetId),
      enableEmailAlerts: Boolean(updates.enableEmailAlerts),
      enableLineAlerts: Boolean(updates.enableLineAlerts),
      remindBeforeDays: clampNumber(updates.remindBeforeDays, FIELD_LIMITS.minRemindDays, FIELD_LIMITS.maxRemindDays),
      dailyDigestTime: safeTime,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createProject(
  uid: string,
  input: {
    name: string;
    description: string;
    color: string;
    status: Exclude<ProjectStatus, 'archived'>;
    targetDate: string;
    clientOrDepartment: string;
  }
): Promise<string> {
  const path = 'projects';
  const color = PATTERNS.hexColor.test(input.color) ? input.color : '#0F766E';
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      name: clampString(input.name, FIELD_LIMITS.projectName),
      description: clampString(input.description, FIELD_LIMITS.projectDescription),
      color,
      status: input.status,
      targetDate: clampString(input.targetDate, FIELD_LIMITS.dueDate),
      clientOrDepartment: clampString(input.clientOrDepartment, FIELD_LIMITS.clientOrDepartment),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProject(
  projectId: string,
  input: {
    name: string;
    description: string;
    color: string;
    status: ProjectStatus;
    targetDate: string;
    clientOrDepartment: string;
  }
): Promise<void> {
  const path = `projects/${projectId}`;
  const color = PATTERNS.hexColor.test(input.color) ? input.color : '#0F766E';
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      name: clampString(input.name, FIELD_LIMITS.projectName),
      description: clampString(input.description, FIELD_LIMITS.projectDescription),
      color,
      status: input.status,
      targetDate: clampString(input.targetDate, FIELD_LIMITS.dueDate),
      clientOrDepartment: clampString(input.clientOrDepartment, FIELD_LIMITS.clientOrDepartment),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function archiveProject(projectId: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      status: 'archived',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectAndUnlinkItems(projectId: string, linkedItemIds: string[]): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    const batch = writeBatch(db);
    for (const itemId of linkedItemIds) {
      batch.update(doc(db, 'workItems', itemId), {
        projectId: '',
        updatedAt: serverTimestamp(),
      });
    }
    batch.delete(doc(db, 'projects', projectId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createWorkItem(
  uid: string,
  input: {
    projectId: string;
    title: string;
    description: string;
    itemType: WorkItemType;
    status: Exclude<WorkItemStatus, 'archived'>;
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
  }
): Promise<string> {
  const path = 'workItems';
  const progress = input.status === 'done' ? 100 : clampNumber(input.progress, 0, 100);
  const selectedDates = sanitizeSelectedDates(input.selectedDates);
  const dueDate = clampString(
    selectedDates.length > 0 ? selectedDates[selectedDates.length - 1] : input.dueDate || toIsoDateOffset(3),
    FIELD_LIMITS.dueDate
  );
  const startDate = clampString(
    selectedDates.length > 1 ? selectedDates[0] : input.startDate ?? '',
    FIELD_LIMITS.dueDate
  );
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      projectId: input.projectId && PATTERNS.docId.test(input.projectId) ? input.projectId : '',
      title: clampString(input.title, FIELD_LIMITS.workItemTitle),
      description: clampString(input.description, FIELD_LIMITS.workItemDescription),
      itemType: input.itemType,
      status: input.status,
      priority: input.priority,
      assignedBy: clampString(input.assignedBy, FIELD_LIMITS.assignedBy),
      assigneeName: clampString(input.assigneeName, FIELD_LIMITS.assigneeName),
      startDate: startDate.length >= 10 ? startDate : '',
      selectedDates,
      dueDate: dueDate.length >= 10 ? dueDate : toIsoDateOffset(3),
      progress,
      notifyEmail: Boolean(input.notifyEmail),
      notifyLine: Boolean(input.notifyLine),
      remindBeforeDays: clampNumber(input.remindBeforeDays, FIELD_LIMITS.minRemindDays, FIELD_LIMITS.maxRemindDays),
      lastNotifiedAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWorkItem(
  itemId: string,
  input: {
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
  }
): Promise<void> {
  const path = `workItems/${itemId}`;
  const progress = input.status === 'done' ? 100 : clampNumber(input.progress, 0, 100);
  const selectedDates = sanitizeSelectedDates(input.selectedDates);
  const dueDate = clampString(
    selectedDates.length > 0 ? selectedDates[selectedDates.length - 1] : input.dueDate || toIsoDateOffset(3),
    FIELD_LIMITS.dueDate
  );
  const startDate = clampString(
    selectedDates.length > 1 ? selectedDates[0] : input.startDate ?? '',
    FIELD_LIMITS.dueDate
  );
  try {
    await updateDoc(doc(db, 'workItems', itemId), {
      projectId: input.projectId && PATTERNS.docId.test(input.projectId) ? input.projectId : '',
      title: clampString(input.title, FIELD_LIMITS.workItemTitle),
      description: clampString(input.description, FIELD_LIMITS.workItemDescription),
      itemType: input.itemType,
      status: input.status,
      priority: input.priority,
      assignedBy: clampString(input.assignedBy, FIELD_LIMITS.assignedBy),
      assigneeName: clampString(input.assigneeName, FIELD_LIMITS.assigneeName),
      startDate: startDate.length >= 10 ? startDate : '',
      selectedDates,
      dueDate: dueDate.length >= 10 ? dueDate : toIsoDateOffset(3),
      progress,
      notifyEmail: Boolean(input.notifyEmail),
      notifyLine: Boolean(input.notifyLine),
      remindBeforeDays: clampNumber(input.remindBeforeDays, FIELD_LIMITS.minRemindDays, FIELD_LIMITS.maxRemindDays),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function quickUpdateWorkItemStatus(
  itemId: string,
  status: Exclude<WorkItemStatus, 'archived'>,
  currentProgress: number
): Promise<void> {
  const path = `workItems/${itemId}`;
  const nextProgress =
    status === 'done'
      ? 100
      : status === 'todo'
        ? 0
        : status === 'review'
          ? Math.max(currentProgress, 85)
          : Math.max(currentProgress, 35);

  try {
    await updateDoc(doc(db, 'workItems', itemId), {
      status,
      progress: clampNumber(nextProgress, 0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function archiveWorkItem(itemId: string): Promise<void> {
  const path = `workItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'workItems', itemId), {
      status: 'archived',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWorkItem(itemId: string): Promise<void> {
  const path = `workItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'workItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function markWorkItemNotified(itemId: string): Promise<void> {
  const path = `workItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'workItems', itemId), {
      lastNotifiedAt: new Date().toISOString().slice(0, 39),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createNotificationLog(
  uid: string,
  input: {
    workItemId: string;
    workItemTitle: string;
    channel: NotificationChannel;
    recipient: string;
    deliveryStatus: DeliveryStatus;
    messagePreview: string;
    detail: string;
  }
): Promise<void> {
  const path = 'notificationLogs';
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      workItemId: input.workItemId && PATTERNS.docId.test(input.workItemId) ? input.workItemId : '',
      workItemTitle: clampString(input.workItemTitle || 'แจ้งเตือนงาน', FIELD_LIMITS.workItemTitle),
      channel: input.channel,
      recipient: clampString(input.recipient || '-', FIELD_LIMITS.email),
      deliveryStatus: input.deliveryStatus,
      messagePreview: clampString(input.messagePreview || '-', FIELD_LIMITS.messagePreview),
      detail: clampString(input.detail, FIELD_LIMITS.detail),
      sentAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteNotificationLog(logId: string): Promise<void> {
  const path = `notificationLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'notificationLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * User-triggered one-time starter workspace seeding (8 documents total: 2 projects + 6 work items).
 * Guarded by profile.seededDemo so it never auto-seeds on mount or duplicates records.
 */
export async function seedDemoWorkspace(uid: string, assigneeName: string): Promise<void> {
  try {
    const projectAId = await createProject(uid, {
      name: 'ปรับปรุงเว็บไซต์องค์กร Q1',
      description: 'ออกแบบหน้าแรกใหม่ ปรับโครงสร้างข้อมูลบริการ และทดสอบความเร็วการโหลดบนมือถือ',
      color: '#0F766E',
      status: 'active',
      targetDate: toIsoDateOffset(14),
      clientOrDepartment: 'ฝ่ายการตลาดและสื่อสารองค์กร',
    });

    const projectBId = await createProject(uid, {
      name: 'จัดงานสัมมนาลูกค้าประจำปี',
      description: 'ประสานงานวิทยากร เตรียมเอกสารประกอบการบรรยาย และระบบลงทะเบียนหน้างาน',
      color: '#1D4ED8',
      status: 'active',
      targetDate: toIsoDateOffset(8),
      clientOrDepartment: 'ฝ่ายบริหารความสัมพันธ์ลูกค้า',
    });

    const starterItems: Array<{
      projectId: string;
      title: string;
      description: string;
      itemType: WorkItemType;
      status: Exclude<WorkItemStatus, 'archived'>;
      priority: PriorityLevel;
      assignedBy: string;
      assigneeName: string;
      startDate?: string;
      dueDate: string;
      progress: number;
      notifyEmail: boolean;
      notifyLine: boolean;
      remindBeforeDays: number;
    }> = [
      {
        projectId: projectAId,
        title: 'สรุปรายงานวิเคราะห์ผู้ใช้งานและส่งตรวจแผนผังหน้าเว็บ',
        description: 'รวบรวมข้อมูลพฤติกรรมผู้เข้าชม 3 เดือนล่าสุด พร้อมเสนอโครงสร้างเมนูใหม่ให้หัวหน้าฝ่ายอนุมัติ',
        itemType: 'task',
        status: 'in_progress',
        priority: 'urgent',
        assignedBy: 'คุณสุรชัย (ผู้อำนวยการฝ่าย)',
        assigneeName,
        startDate: '',
        dueDate: toIsoDateOffset(-1),
        progress: 80,
        notifyEmail: true,
        notifyLine: true,
        remindBeforeDays: 2,
      },
      {
        projectId: projectBId,
        title: 'จัดอบรมและสัมมนาลูกค้าประจำปี (งานต่อเนื่อง 3 วัน)',
        description: 'ดูแลลงทะเบียน ประสานงานวิทยากรทั้ง 4 ท่าน และสรุปผลตอบรับตลอดช่วงจัดงาน 3 วัน',
        itemType: 'activity',
        status: 'review',
        priority: 'high',
        assignedBy: 'คุณพิมพ์ชนก (ผู้จัดการโครงการ)',
        assigneeName,
        startDate: toIsoDateOffset(0),
        dueDate: toIsoDateOffset(2),
        progress: 90,
        notifyEmail: true,
        notifyLine: true,
        remindBeforeDays: 2,
      },
      {
        projectId: projectAId,
        title: 'ส่งมอบต้นแบบหน้าแดชบอร์ดและหน้าติดต่อเรา',
        description: 'ตรวจสอบการแสดงผลบนหน้าจอเดสก์ท็อปและมือถือครบทุกจุดก่อนเริ่มพัฒนาจริง',
        itemType: 'milestone',
        status: 'in_progress',
        priority: 'high',
        assignedBy: 'คุณสุรชัย (ผู้อำนวยการฝ่าย)',
        assigneeName,
        dueDate: toIsoDateOffset(2),
        progress: 60,
        notifyEmail: true,
        notifyLine: true,
        remindBeforeDays: 3,
      },
      {
        projectId: projectBId,
        title: 'จัดทำชุดของที่ระลึกและตรวจเช็กป้ายชื่อผู้เข้าร่วมงาน',
        description: 'ตรวจจำนวนชุดเอกสาร 150 ชุด และยืนยันวันจัดส่งกับโรงพิมพ์',
        itemType: 'activity',
        status: 'todo',
        priority: 'medium',
        assignedBy: 'คุณพิมพ์ชนก (ผู้จัดการโครงการ)',
        assigneeName,
        dueDate: toIsoDateOffset(5),
        progress: 15,
        notifyEmail: true,
        notifyLine: false,
        remindBeforeDays: 2,
      },
      {
        projectId: '',
        title: 'เข้าร่วมประชุมสรุปงบประมาณประจำเดือนและส่งเอกสารเบิกจ่าย',
        description: 'กิจกรรมที่ได้รับมอบหมายจากฝ่ายบัญชี เตรียมใบเสร็จและเอกสารสรุปค่าใช้จ่ายประจำเดือน',
        itemType: 'activity',
        status: 'todo',
        priority: 'high',
        assignedBy: 'ฝ่ายบัญชีและการเงิน',
        assigneeName,
        dueDate: toIsoDateOffset(1),
        progress: 20,
        notifyEmail: true,
        notifyLine: true,
        remindBeforeDays: 2,
      },
      {
        projectId: projectAId,
        title: 'สำรวจความต้องการจากทีมขายและจัดทำรายการฟีเจอร์หลัก',
        description: 'สัมภาษณ์ตัวแทนทีมขาย 5 คน และสรุปความต้องการลงเอกสารเรียบร้อยแล้ว',
        itemType: 'task',
        status: 'done',
        priority: 'medium',
        assignedBy: 'คุณสุรชัย (ผู้อำนวยการฝ่าย)',
        assigneeName,
        dueDate: toIsoDateOffset(-3),
        progress: 100,
        notifyEmail: false,
        notifyLine: false,
        remindBeforeDays: 1,
      },
    ];

    for (const item of starterItems) {
      await createWorkItem(uid, item);
    }

    await updateDoc(doc(db, 'users', uid), {
      seededDemo: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedDemoWorkspace');
  }
}
