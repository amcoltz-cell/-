import type { User } from 'firebase/auth';
import {
  getDaysRemaining,
  type ChannelStatusResponse,
  type DeliveryStatus,
  type NotificationChannel,
  type PriorityLevel,
  type WorkItem,
  type WorkItemType,
} from '../types/work';
import { createNotificationLog, markWorkItemNotified } from './firestoreService';

export interface SendAlertResult {
  ok: boolean;
  channel: NotificationChannel;
  recipient: string;
  deliveryStatus: DeliveryStatus;
  messagePreview: string;
  detail: string;
}

export async function fetchChannelStatus(user: User): Promise<ChannelStatusResponse> {
  const token = await user.getIdToken();
  const res = await fetch('/api/notifications/status', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    throw new Error('ไม่สามารถตรวจสอบสถานะช่องทางแจ้งเตือนได้');
  }
  return (await res.json()) as ChannelStatusResponse;
}

export async function sendNotificationAndLog(params: {
  user: User;
  channel: NotificationChannel;
  recipient: string;
  workItem?: WorkItem;
  projectName?: string;
  overrideTitle?: string;
  overrideItemType?: WorkItemType | 'test';
  overridePriority?: PriorityLevel;
  overrideDueDate?: string;
  note?: string;
}): Promise<SendAlertResult> {
  const token = await params.user.getIdToken();
  const title = params.overrideTitle ?? params.workItem?.title ?? 'ทดสอบการแจ้งเตือน';
  const startDate = params.workItem?.startDate ?? '';
  const selectedDates = params.workItem?.selectedDates ?? [];
  const dueDate = params.overrideDueDate ?? params.workItem?.dueDate ?? '';
  const daysRemaining = dueDate ? getDaysRemaining(dueDate) : null;

  const res = await fetch('/api/notifications/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      channel: params.channel,
      recipient: params.recipient,
      workItemTitle: title,
      projectName: params.projectName ?? '',
      itemType: params.overrideItemType ?? params.workItem?.itemType ?? 'task',
      priority: params.overridePriority ?? params.workItem?.priority ?? 'medium',
      startDate,
      selectedDates,
      dueDate,
      daysRemaining,
      assignedBy: params.workItem?.assignedBy ?? '',
      note: params.note ?? params.workItem?.description?.slice(0, 240) ?? '',
    }),
  });

  const data = (await res.json()) as Partial<SendAlertResult> & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'เกิดข้อผิดพลาดระหว่างส่งการแจ้งเตือน');
  }

  const result: SendAlertResult = {
    ok: Boolean(data.ok),
    channel: params.channel,
    recipient: data.recipient ?? params.recipient,
    deliveryStatus: data.deliveryStatus ?? 'simulated',
    messagePreview: data.messagePreview ?? title,
    detail: data.detail ?? '',
  };

  await createNotificationLog(params.user.uid, {
    workItemId: params.workItem?.id ?? '',
    workItemTitle: title,
    channel: params.channel,
    recipient: result.recipient,
    deliveryStatus: result.deliveryStatus,
    messagePreview: result.messagePreview,
    detail: result.detail,
  });

  if (params.workItem && params.workItem.status !== 'archived' && result.deliveryStatus !== 'failed') {
    await markWorkItemNotified(params.workItem.id);
  }

  return result;
}
