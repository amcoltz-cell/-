import React, { useEffect, useMemo, useState } from 'react';
import { Check, Mail, MessageSquare, Save, Send, Trash2 } from 'lucide-react';
import {
  FIELD_LIMITS,
  formatThaiTimestamp,
  type ChannelStatusResponse,
  type NotificationChannel,
  type NotificationLog,
  type UserProfile,
} from '../types/work';

interface NotificationsViewProps {
  profile: UserProfile | null;
  channelStatus: ChannelStatusResponse | null;
  logs: NotificationLog[];
  savingPrefs: boolean;
  testingChannel: NotificationChannel | null;
  lastTestPreview: { channel: NotificationChannel; preview: string; detail: string } | null;
  onSavePreferences: (values: {
    displayName: string;
    notifyEmail: string;
    lineTargetId: string;
    enableEmailAlerts: boolean;
    enableLineAlerts: boolean;
    remindBeforeDays: number;
    dailyDigestTime: string;
  }) => Promise<void>;
  onSendTest: (channel: NotificationChannel, recipient: string) => Promise<void>;
  onDeleteLog: (logId: string) => void;
}

export function NotificationsView({
  profile,
  channelStatus,
  logs,
  savingPrefs,
  testingChannel,
  lastTestPreview,
  onSavePreferences,
  onSendTest,
  onDeleteLog,
}: NotificationsViewProps) {
  const [displayName, setDisplayName] = useState('');
  const [notifyEmail, setNotifyEmail] = useState('');
  const [lineTargetId, setLineTargetId] = useState('');
  const [enableEmailAlerts, setEnableEmailAlerts] = useState(true);
  const [enableLineAlerts, setEnableLineAlerts] = useState(false);
  const [remindBeforeDays, setRemindBeforeDays] = useState(2);
  const [dailyDigestTime, setDailyDigestTime] = useState('08:30');
  const [channelFilter, setChannelFilter] = useState<'all' | NotificationChannel>('all');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setNotifyEmail(profile.notifyEmail);
    setLineTargetId(profile.lineTargetId);
    setEnableEmailAlerts(profile.enableEmailAlerts);
    setEnableLineAlerts(profile.enableLineAlerts);
    setRemindBeforeDays(profile.remindBeforeDays);
    setDailyDigestTime(profile.dailyDigestTime || '08:30');
  }, [profile]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => (channelFilter === 'all' ? true : log.channel === channelFilter));
  }, [logs, channelFilter]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSavePreferences({
      displayName: displayName.trim() || profile?.displayName || 'ผู้ใช้งาน',
      notifyEmail: notifyEmail.trim(),
      lineTargetId: lineTargetId.trim(),
      enableEmailAlerts,
      enableLineAlerts,
      remindBeforeDays,
      dailyDigestTime,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div className="space-y-8">
      {/* Top 2-column grid: Settings Form + Live Test & Delivery Readiness */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={(e) => void handleSave(e)}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              ตั้งค่าช่องทางรับแจ้งเตือนกำหนดส่ง
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              กำหนดอีเมลปลายทาง รหัสผู้รับ LINE และระยะเวลาแจ้งเตือนล่วงหน้าสำหรับงานและกิจกรรมของคุณ
            </p>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pref-name" className="block text-xs font-medium text-slate-600 mb-1.5">
                  ชื่อผู้ใช้งาน (ค่าเริ่มต้นผู้รับผิดชอบ)
                </label>
                <input
                  id="pref-name"
                  type="text"
                  maxLength={FIELD_LIMITS.displayName}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pref-days" className="block text-xs font-medium text-slate-600 mb-1.5">
                    เตือนล่วงหน้า (วัน)
                  </label>
                  <input
                    id="pref-days"
                    type="number"
                    min={FIELD_LIMITS.minRemindDays}
                    max={FIELD_LIMITS.maxRemindDays}
                    value={remindBeforeDays}
                    onChange={(e) => setRemindBeforeDays(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>

                <div>
                  <label htmlFor="pref-time" className="block text-xs font-medium text-slate-600 mb-1.5">
                    เวลาสรุปรายวัน
                  </label>
                  <input
                    id="pref-time"
                    type="time"
                    value={dailyDigestTime}
                    onChange={(e) => setDailyDigestTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
            </div>

            {/* Email channel */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-slate-600" />
                  <span className="text-sm font-semibold text-slate-900">แจ้งเตือนผ่านอีเมล (Email)</span>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableEmailAlerts}
                    onChange={(e) => setEnableEmailAlerts(e.target.checked)}
                    className="w-4 h-4 accent-teal-700 rounded"
                  />
                  เปิดใช้งาน
                </label>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="pref-email"
                  type="email"
                  maxLength={FIELD_LIMITS.notifyEmail}
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="flex-1 px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
                <button
                  type="button"
                  onClick={() => void onSendTest('email', notifyEmail.trim())}
                  disabled={testingChannel !== null || !notifyEmail.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {testingChannel === 'email' ? 'กำลังส่ง...' : 'ทดสอบส่งอีเมล'}
                </button>
              </div>
            </div>

            {/* LINE channel */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#06C755]" />
                  <span className="text-sm font-semibold text-slate-900">แจ้งเตือนผ่าน LINE (Messaging API)</span>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableLineAlerts}
                    onChange={(e) => setEnableLineAlerts(e.target.checked)}
                    className="w-4 h-4 accent-teal-700 rounded"
                  />
                  เปิดใช้งาน
                </label>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="pref-line"
                  type="text"
                  maxLength={FIELD_LIMITS.lineTargetId}
                  value={lineTargetId}
                  onChange={(e) => setLineTargetId(e.target.value)}
                  placeholder="ระบุ LINE User ID (เช่น U4af4980629...) หรือ Group ID"
                  className="flex-1 px-3.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                />
                <button
                  type="button"
                  onClick={() => void onSendTest('line', lineTargetId.trim())}
                  disabled={testingChannel !== null || !lineTargetId.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {testingChannel === 'line' ? 'กำลังส่ง...' : 'ทดสอบส่ง LINE'}
                </button>
              </div>
              <p className="text-xs text-slate-500">
                สามารถคัดลอก User ID หรือ Group ID จาก LINE Official Account ที่เชื่อมต่อไว้ในเซิร์ฟเวอร์
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <span className="text-xs text-emerald-700 font-medium">
              {savedNotice ? (
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  บันทึกการตั้งค่าเรียบร้อยแล้ว
                </span>
              ) : (
                ''
              )}
            </span>
            <button
              type="submit"
              disabled={savingPrefs}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingPrefs ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
            </button>
          </div>
        </form>

        {/* Right column: Server Delivery Readiness + Message Preview */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              สถานะการเชื่อมต่อช่องทางส่งจริง
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              คีย์ลับทั้งหมดถูกจัดเก็บและเรียกใช้งานเฉพาะฝั่งเซิร์ฟเวอร์อย่างปลอดภัย
            </p>
          </div>

          <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
            <div className="py-3.5 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900">บริการส่งอีเมล</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  รองรับ Resend API หรือ SMTP Server (Nodemailer)
                </p>
              </div>
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  channelStatus?.emailConfigured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {channelStatus?.emailConfigured
                  ? `พร้อมส่งจริง (${channelStatus.emailProvider.toUpperCase()})`
                  : 'โหมดจำลองการส่ง'}
              </span>
            </div>

            <div className="py-3.5 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900">LINE Messaging API</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  ส่งข้อความแบบ Flex Card เข้าแชต LINE ส่วนตัวหรือกลุ่มงาน
                </p>
              </div>
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  channelStatus?.lineConfigured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {channelStatus?.lineConfigured ? 'พร้อมส่งจริง' : 'โหมดจำลองการส่ง'}
              </span>
            </div>
          </div>

          <div className="text-xs text-slate-600 space-y-2 leading-relaxed">
            <p className="font-semibold text-slate-800">
              ตัวแปรสภาพแวดล้อม (Secrets) สำหรับเปิดส่งแจ้งเตือนจริง:
            </p>
            <p>
              <span className="font-mono text-slate-900">RESEND_API_KEY</span> หรือ{' '}
              <span className="font-mono text-slate-900">SMTP_HOST / SMTP_USER / SMTP_PASS</span>{' '}
              สำหรับการส่งอีเมลจริง
            </p>
            <p>
              <span className="font-mono text-slate-900">LINE_CHANNEL_ACCESS_TOKEN</span>{' '}
              สำหรับการส่ง Push Message เข้า LINE จริง
            </p>
          </div>

          {lastTestPreview && (
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <p className="text-xs font-semibold text-slate-800">
                ตัวอย่างข้อความที่ส่งล่าสุด ({lastTestPreview.channel === 'email' ? 'อีเมล' : 'LINE'})
              </p>
              <pre className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-700 whitespace-pre-wrap leading-relaxed">
                {lastTestPreview.preview}
              </pre>
              <p className="text-xs text-slate-500">{lastTestPreview.detail}</p>
            </div>
          )}
        </div>
      </section>

      {/* Notification History Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              ประวัติการส่งแจ้งเตือน
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              บันทึกทุกรายการที่ส่งผ่านอีเมลและ LINE พร้อมตรวจสอบข้อความย้อนหลังได้
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'email', label: 'อีเมล' },
                { id: 'line', label: 'LINE' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setChannelFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  channelFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">ยังไม่มีประวัติการส่งแจ้งเตือน</p>
            <p className="text-xs text-slate-500 mt-1">
              ลองกดปุ่ม "ทดสอบส่งอีเมล" หรือ "ทดสอบส่ง LINE" ด้านบน หรือส่งแจ้งเตือนจากรายการงาน
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6 whitespace-nowrap">เวลาที่ส่ง</th>
                  <th className="py-3 px-4 whitespace-nowrap">ช่องทาง</th>
                  <th className="py-3 px-4">รายการและผู้รับ</th>
                  <th className="py-3 px-4 whitespace-nowrap">สถานะ</th>
                  <th className="py-3 px-6 text-right whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredLogs.map((log) => (
                  <React.Fragment key={log.id}>
                    <tr className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-6 whitespace-nowrap text-xs font-mono tabular-nums text-slate-500">
                        {formatThaiTimestamp(log.sentAt)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-slate-800">
                        {log.channel === 'email' ? 'อีเมล' : 'LINE'}
                      </td>
                      <td className="py-3 px-4 max-w-md">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedLogId((prev) => (prev === log.id ? null : log.id))
                          }
                          className="font-medium text-slate-900 hover:text-teal-700 text-left line-clamp-1 cursor-pointer"
                        >
                          {log.workItemTitle}
                        </button>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          ผู้รับ: {log.recipient}
                          {log.detail ? ` · ${log.detail}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-medium">
                        <span
                          className={
                            log.deliveryStatus === 'sent'
                              ? 'text-emerald-700'
                              : log.deliveryStatus === 'failed'
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }
                        >
                          {log.deliveryStatus === 'sent'
                            ? 'ส่งจริงแล้ว'
                            : log.deliveryStatus === 'failed'
                              ? 'ส่งไม่สำเร็จ'
                              : 'จำลองการส่ง'}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteLog(log.id)}
                          aria-label="ลบประวัตินี้"
                          className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                    {expandedLogId === log.id && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={5} className="px-6 py-4">
                          <p className="text-xs font-medium text-slate-600 mb-2">
                            เนื้อหาข้อความแจ้งเตือน:
                          </p>
                          <pre className="text-xs font-mono text-slate-700 whitespace-pre-wrap leading-relaxed">
                            {log.messagePreview}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
