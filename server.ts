import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
}

interface VerifiedUser {
  uid: string;
  email: string;
  displayName: string;
}

interface SendNotificationBody {
  channel?: unknown;
  recipient?: unknown;
  workItemTitle?: unknown;
  projectName?: unknown;
  itemType?: unknown;
  priority?: unknown;
  startDate?: unknown;
  selectedDates?: unknown;
  dueDate?: unknown;
  daysRemaining?: unknown;
  assignedBy?: unknown;
  note?: unknown;
}

function loadFirebaseApiKey(): string {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    return typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
  } catch {
    return '';
  }
}

const FIREBASE_WEB_API_KEY = loadFirebaseApiKey();

const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  const timestamps = rateLimitMap.get(uid) ?? [];
  const recent = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitMap.set(uid, recent);
    return false;
  }
  recent.push(now);
  rateLimitMap.set(uid, recent);
  return true;
}

async function verifyFirebaseIdToken(authHeader: string | undefined): Promise<VerifiedUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096 || !FIREBASE_WEB_API_KEY) {
    return null;
  }

  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        displayName?: string;
        emailVerified?: boolean;
      }>;
    };
    const account = data.users?.[0];
    if (!account?.localId || !account.emailVerified) {
      return null;
    }
    return {
      uid: account.localId,
      email: account.email ?? '',
      displayName: account.displayName ?? '',
    };
  } catch {
    return null;
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return email.length >= 5 && email.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidLineTarget(target: string): boolean {
  return target.length >= 3 && target.length <= 128 && /^[a-zA-Z0-9_\-]+$/.test(target);
}

const ITEM_TYPE_LABELS: Record<string, string> = {
  task: 'งาน',
  activity: 'กิจกรรมที่ได้รับมอบหมาย',
  milestone: 'เป้าหมายสำคัญ',
  test: 'ทดสอบระบบแจ้งเตือน',
};

const PRIORITY_LABELS: Record<string, string> = {
  low: 'ต่ำ',
  medium: 'ปานกลาง',
  high: 'สูง',
  urgent: 'เร่งด่วน',
};

function sanitizeSelectedDates(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const cleaned = value
    .filter((v): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim()))
    .map((v) => v.trim());
  return Array.from(new Set(cleaned)).sort().slice(0, 20);
}

function formatDeadlineSummary(
  startDate: string,
  dueDate: string,
  daysRemaining: number | null,
  selectedDates: string[]
): string {
  if (selectedDates.length > 1) {
    const listed =
      selectedDates.length <= 4
        ? selectedDates.join(', ')
        : `${selectedDates.slice(0, 3).join(', ')} และอีก ${selectedDates.length - 3} วัน`;
    return `กำหนดการ ${selectedDates.length} วัน (${listed})`;
  }
  if (!dueDate) return 'ไม่ระบุกำหนดส่ง';
  const hasRange = Boolean(startDate && startDate.length >= 10 && startDate !== dueDate);
  const dateDisplay = hasRange ? `${startDate} ถึง ${dueDate}` : dueDate;
  if (daysRemaining === null) return `กำหนดการ ${dateDisplay}`;
  if (daysRemaining < 0) return `เลยกำหนดแล้ว ${Math.abs(daysRemaining)} วัน (${dateDisplay})`;
  if (daysRemaining === 0) return `ครบกำหนดวันนี้ (${dateDisplay})`;
  return `เหลืออีก ${daysRemaining} วัน (${dateDisplay})`;
}

function buildMessageText(params: {
  workItemTitle: string;
  projectName: string;
  itemType: string;
  priority: string;
  startDate: string;
  selectedDates: string[];
  dueDate: string;
  daysRemaining: number | null;
  assignedBy: string;
  note: string;
}): string {
  const typeLabel = ITEM_TYPE_LABELS[params.itemType] ?? 'งาน';
  const priorityLabel = PRIORITY_LABELS[params.priority] ?? 'ปานกลาง';
  const deadlineText = formatDeadlineSummary(
    params.startDate,
    params.dueDate,
    params.daysRemaining,
    params.selectedDates
  );

  const lines = [
    `[แจ้งเตือนกำหนดส่ง — ตามงาน]`,
    `รายการ: ${params.workItemTitle}`,
    `ประเภท: ${typeLabel} | ความสำคัญ: ${priorityLabel}`,
    `กำหนดการ: ${deadlineText}`,
  ];
  if (params.projectName) {
    lines.push(`โปรเจกต์: ${params.projectName}`);
  }
  if (params.assignedBy) {
    lines.push(`ผู้มอบหมาย: ${params.assignedBy}`);
  }
  if (params.note) {
    lines.push(`หมายเหตุ: ${params.note}`);
  }
  return lines.join('\n').slice(0, 980);
}

function buildEmailHtml(params: {
  workItemTitle: string;
  projectName: string;
  itemType: string;
  priority: string;
  startDate: string;
  selectedDates: string[];
  dueDate: string;
  daysRemaining: number | null;
  assignedBy: string;
  note: string;
}): string {
  const typeLabel = ITEM_TYPE_LABELS[params.itemType] ?? 'งาน';
  const priorityLabel = PRIORITY_LABELS[params.priority] ?? 'ปานกลาง';
  const deadlineText = formatDeadlineSummary(
    params.startDate,
    params.dueDate,
    params.daysRemaining,
    params.selectedDates
  );
  const urgencyColor =
    params.daysRemaining !== null && params.daysRemaining < 0
      ? '#B91C1C'
      : params.daysRemaining !== null && params.daysRemaining <= 2
        ? '#B45309'
        : '#0F766E';

  return `
    <div style="font-family:'IBM Plex Sans Thai',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#F8FAFC;padding:24px;color:#0F172A;">
      <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;padding:28px;">
        <p style="margin:0 0 8px 0;font-size:12px;font-weight:600;color:${urgencyColor};letter-spacing:0.02em;">
          แจ้งเตือนกำหนดส่งงาน · ตามงาน
        </p>
        <h1 style="margin:0 0 16px 0;font-size:20px;line-height:1.4;color:#0F172A;">
          ${escapeHtml(params.workItemTitle)}
        </h1>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
          <tr>
            <td style="padding:8px 0;color:#64748B;border-bottom:1px solid #F1F5F9;width:130px;">กำหนดส่ง</td>
            <td style="padding:8px 0;font-weight:600;color:${urgencyColor};border-bottom:1px solid #F1F5F9;">${escapeHtml(deadlineText)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#64748B;border-bottom:1px solid #F1F5F9;">ประเภท / ระดับ</td>
            <td style="padding:8px 0;color:#0F172A;border-bottom:1px solid #F1F5F9;">${escapeHtml(typeLabel)} · ความสำคัญ${escapeHtml(priorityLabel)}</td>
          </tr>
          ${
            params.projectName
              ? `<tr>
                  <td style="padding:8px 0;color:#64748B;border-bottom:1px solid #F1F5F9;">โปรเจกต์</td>
                  <td style="padding:8px 0;color:#0F172A;border-bottom:1px solid #F1F5F9;">${escapeHtml(params.projectName)}</td>
                </tr>`
              : ''
          }
          ${
            params.assignedBy
              ? `<tr>
                  <td style="padding:8px 0;color:#64748B;border-bottom:1px solid #F1F5F9;">ผู้มอบหมาย</td>
                  <td style="padding:8px 0;color:#0F172A;border-bottom:1px solid #F1F5F9;">${escapeHtml(params.assignedBy)}</td>
                </tr>`
              : ''
          }
        </table>
        ${
          params.note
            ? `<p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(params.note)}</p>`
            : ''
        }
        <p style="margin:20px 0 0 0;font-size:12px;color:#94A3B8;">
          ส่งจากระบบติดตามงานและโปรเจกต์ ตามงาน
        </p>
      </div>
    </div>
  `;
}

function getChannelConfigStatus() {
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  const hasSmtp = Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
  const hasLine = Boolean(process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim());

  return {
    emailConfigured: hasResend || hasSmtp,
    emailProvider: hasResend ? 'resend' : hasSmtp ? 'smtp' : 'none',
    lineConfigured: hasLine,
  };
}

async function deliverEmail(params: {
  recipient: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{ deliveryStatus: 'sent' | 'simulated' | 'failed'; detail: string }> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    try {
      const fromAddress = process.env.EMAIL_FROM?.trim() || 'TaamNgan Alerts <onboarding@resend.dev>';
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.recipient],
          subject: params.subject,
          text: params.text,
          html: params.html,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        return {
          deliveryStatus: 'failed',
          detail: `Resend ส่งอีเมลไม่สำเร็จ (HTTP ${res.status}): ${errText.slice(0, 180)}`,
        };
      }
      return {
        deliveryStatus: 'sent',
        detail: `ส่งอีเมลจริงผ่าน Resend ไปยัง ${params.recipient} เรียบร้อยแล้ว`,
      };
    } catch (err) {
      return {
        deliveryStatus: 'failed',
        detail: `เชื่อมต่อ Resend ไม่สำเร็จ: ${err instanceof Error ? err.message : 'Unknown error'}`,
      };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (smtpHost && smtpUser && smtpPass) {
    try {
      const smtpPort = Number(process.env.SMTP_PORT || '587');
      const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number.isFinite(smtpPort) ? smtpPort : 587,
        secure: smtpSecure,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      await transporter.sendMail({
        from: process.env.SMTP_FROM?.trim() || smtpUser,
        to: params.recipient,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });
      return {
        deliveryStatus: 'sent',
        detail: `ส่งอีเมลจริงผ่าน SMTP ไปยัง ${params.recipient} เรียบร้อยแล้ว`,
      };
    } catch (err) {
      return {
        deliveryStatus: 'failed',
        detail: `ส่งอีเมลผ่าน SMTP ไม่สำเร็จ: ${err instanceof Error ? err.message : 'Unknown error'}`,
      };
    }
  }

  return {
    deliveryStatus: 'simulated',
    detail:
      'บันทึกการจำลองส่งอีเมลแล้ว (ตั้งค่า RESEND_API_KEY หรือ SMTP_HOST/SMTP_USER/SMTP_PASS ใน Secrets เพื่อส่งอีเมลจริง)',
  };
}

async function deliverLineMessage(params: {
  recipient: string;
  text: string;
  workItemTitle: string;
  deadlineText: string;
  projectName: string;
  priorityLabel: string;
}): Promise<{ deliveryStatus: 'sent' | 'simulated' | 'failed'; detail: string }> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
  if (!token) {
    return {
      deliveryStatus: 'simulated',
      detail:
        'บันทึกการจำลองส่ง LINE แล้ว (ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN ใน Secrets เพื่อส่งข้อความเข้า LINE จริงผ่าน Messaging API)',
    };
  }

  try {
    const flexPayload = {
      to: params.recipient,
      messages: [
        {
          type: 'flex',
          altText: `แจ้งเตือนกำหนดส่ง: ${params.workItemTitle} (${params.deadlineText})`.slice(0, 390),
          contents: {
            type: 'bubble',
            size: 'mega',
            body: {
              type: 'box',
              layout: 'vertical',
              spacing: 'sm',
              contents: [
                {
                  type: 'text',
                  text: 'แจ้งเตือนกำหนดส่ง · ตามงาน',
                  weight: 'bold',
                  size: 'xs',
                  color: '#0F766E',
                },
                {
                  type: 'text',
                  text: params.workItemTitle,
                  weight: 'bold',
                  size: 'md',
                  wrap: true,
                  color: '#0F172A',
                },
                {
                  type: 'separator',
                  margin: 'md',
                },
                {
                  type: 'box',
                  layout: 'vertical',
                  margin: 'md',
                  spacing: 'xs',
                  contents: [
                    {
                      type: 'text',
                      text: `กำหนดส่ง: ${params.deadlineText}`,
                      size: 'sm',
                      weight: 'bold',
                      color: '#B45309',
                      wrap: true,
                    },
                    {
                      type: 'text',
                      text: `ความสำคัญ: ${params.priorityLabel}${params.projectName ? ` · ${params.projectName}` : ''}`,
                      size: 'xs',
                      color: '#475569',
                      wrap: true,
                    },
                  ],
                },
              ],
            },
          },
        },
      ],
    };

    const res = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(flexPayload),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        deliveryStatus: 'failed',
        detail: `LINE Messaging API ส่งไม่สำเร็จ (HTTP ${res.status}): ${errText.slice(0, 180)}`,
      };
    }

    return {
      deliveryStatus: 'sent',
      detail: `ส่งข้อความแจ้งเตือนเข้า LINE (${params.recipient}) จริงเรียบร้อยแล้ว`,
    };
  } catch (err) {
    return {
      deliveryStatus: 'failed',
      detail: `เชื่อมต่อ LINE Messaging API ไม่สำเร็จ: ${err instanceof Error ? err.message : 'Unknown error'}`,
    };
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/notifications/status', async (req, res) => {
    const user = await verifyFirebaseIdToken(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนตรวจสอบสถานะการเชื่อมต่อ' });
      return;
    }
    res.json(getChannelConfigStatus());
  });

  app.post('/api/notifications/send', async (req, res) => {
    const user = await verifyFirebaseIdToken(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: 'กรุณาเข้าสู่ระบบด้วยบัญชีที่ยืนยันอีเมลแล้ว' });
      return;
    }
    if (!checkRateLimit(user.uid)) {
      res.status(429).json({ error: 'ส่งแจ้งเตือนถี่เกินกำหนด กรุณารอสักครู่แล้วลองใหม่อีกครั้ง' });
      return;
    }

    const body = (req.body ?? {}) as SendNotificationBody;
    const channel = body.channel === 'email' || body.channel === 'line' ? body.channel : null;
    if (!channel) {
      res.status(400).json({ error: 'ช่องทางการแจ้งเตือนต้องเป็น email หรือ line เท่านั้น' });
      return;
    }

    const recipient = sanitizeText(body.recipient, 200);
    if (channel === 'email' && !isValidEmail(recipient)) {
      res.status(400).json({ error: 'รูปแบบอีเมลผู้รับไม่ถูกต้อง' });
      return;
    }
    if (channel === 'line' && !isValidLineTarget(recipient)) {
      res.status(400).json({ error: 'กรุณาระบุ LINE User ID หรือ Group ID ที่ถูกต้อง (ตัวอักษรภาษาอังกฤษหรือตัวเลข)' });
      return;
    }

    const workItemTitle = sanitizeText(body.workItemTitle, 160);
    if (!workItemTitle) {
      res.status(400).json({ error: 'กรุณาระบุชื่องานหรือกิจกรรม' });
      return;
    }

    const projectName = sanitizeText(body.projectName, 120);
    const rawType = sanitizeText(body.itemType, 20);
    const itemType = rawType in ITEM_TYPE_LABELS ? rawType : 'task';
    const rawPriority = sanitizeText(body.priority, 20);
    const priority = rawPriority in PRIORITY_LABELS ? rawPriority : 'medium';
    const startDate = sanitizeText(body.startDate, 32);
    const selectedDates = sanitizeSelectedDates(body.selectedDates);
    const dueDate = sanitizeText(body.dueDate, 32);
    const daysRemaining =
      typeof body.daysRemaining === 'number' && Number.isFinite(body.daysRemaining)
        ? Math.trunc(body.daysRemaining)
        : null;
    const assignedBy = sanitizeText(body.assignedBy, 120);
    const note = sanitizeText(body.note, 500);

    const messagePreview = buildMessageText({
      workItemTitle,
      projectName,
      itemType,
      priority,
      startDate,
      selectedDates,
      dueDate,
      daysRemaining,
      assignedBy,
      note,
    });

    if (channel === 'email') {
      const subject = `[ตามงาน] แจ้งเตือนกำหนดส่ง: ${workItemTitle}`;
      const html = buildEmailHtml({
        workItemTitle,
        projectName,
        itemType,
        priority,
        startDate,
        selectedDates,
        dueDate,
        daysRemaining,
        assignedBy,
        note,
      });
      const result = await deliverEmail({
        recipient,
        subject,
        text: messagePreview,
        html,
      });
      res.json({
        ok: result.deliveryStatus !== 'failed',
        channel,
        recipient,
        deliveryStatus: result.deliveryStatus,
        messagePreview,
        detail: result.detail.slice(0, 480),
      });
      return;
    }

    const deadlineText = formatDeadlineSummary(startDate, dueDate, daysRemaining, selectedDates);
    const priorityLabel = PRIORITY_LABELS[priority] ?? 'ปานกลาง';
    const result = await deliverLineMessage({
      recipient,
      text: messagePreview,
      workItemTitle,
      deadlineText,
      projectName,
      priorityLabel,
    });
    res.json({
      ok: result.deliveryStatus !== 'failed',
      channel,
      recipient,
      deliveryStatus: result.deliveryStatus,
      messagePreview,
      detail: result.detail.slice(0, 480),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`TaamNgan server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
