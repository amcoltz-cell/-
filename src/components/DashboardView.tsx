import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  Bell,
  Database,
  Plus,
  Send,
} from 'lucide-react';
import {
  formatRelativeDeadline,
  formatScheduleRange,
  formatThaiDate,
  getDaysRemaining,
  isItemDueForAlert,
  ITEM_TYPE_LABEL,
  PRIORITY_LABEL,
  STATUS_LABEL,
  type Project,
  type UserProfile,
  type WorkItem,
} from '../types/work';

interface DashboardViewProps {
  profile: UserProfile | null;
  projects: Project[];
  workItems: WorkItem[];
  loading: boolean;
  sendingItemId: string | null;
  sendingBatch: boolean;
  seedingDemo: boolean;
  onOpenNewItem: () => void;
  onEditItem: (item: WorkItem) => void;
  onSelectProject: (projectId: string) => void;
  onSendReminder: (item: WorkItem) => void;
  onDispatchAllDue: (dueItems: WorkItem[]) => void;
  onSeedDemo: () => void;
  onNavigateNotifications: () => void;
}

export function DashboardView({
  profile,
  projects,
  workItems,
  loading,
  sendingItemId,
  sendingBatch,
  seedingDemo,
  onOpenNewItem,
  onEditItem,
  onSelectProject,
  onSendReminder,
  onDispatchAllDue,
  onSeedDemo,
  onNavigateNotifications,
}: DashboardViewProps) {
  const activeItems = useMemo(
    () => workItems.filter((w) => w.status !== 'archived'),
    [workItems]
  );

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status !== 'archived'),
    [projects]
  );

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) {
      map.set(p.id, p);
    }
    return map;
  }, [projects]);

  const metrics = useMemo(() => {
    const total = activeItems.length;
    const done = activeItems.filter((w) => w.status === 'done').length;
    const inProgress = activeItems.filter(
      (w) => w.status === 'in_progress' || w.status === 'review'
    ).length;
    const todo = activeItems.filter((w) => w.status === 'todo').length;
    const overdue = activeItems.filter((w) => {
      if (w.status === 'done') return false;
      const d = getDaysRemaining(w.dueDate);
      return d !== null && d < 0;
    }).length;
    const dueSoon = activeItems.filter((w) => {
      if (w.status === 'done') return false;
      const d = getDaysRemaining(w.dueDate);
      return d !== null && d >= 0 && d <= (profile?.remindBeforeDays ?? 2);
    }).length;
    const activityCount = activeItems.filter((w) => w.itemType === 'activity').length;
    const taskCount = activeItems.filter((w) => w.itemType === 'task').length;
    const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

    return {
      total,
      done,
      inProgress,
      todo,
      overdue,
      dueSoon,
      activityCount,
      taskCount,
      completionRate,
    };
  }, [activeItems, profile?.remindBeforeDays]);

  const chartData = useMemo(() => {
    const types: Array<{ key: WorkItem['itemType']; name: string }> = [
      { key: 'task', name: 'งานทั่วไป' },
      { key: 'activity', name: 'กิจกรรมที่ได้รับมอบหมาย' },
      { key: 'milestone', name: 'เป้าหมายสำคัญ' },
    ];
    return types.map((t) => {
      const subset = activeItems.filter((w) => w.itemType === t.key);
      return {
        name: t.name,
        รอดำเนินการ: subset.filter((w) => w.status === 'todo').length,
        กำลังทำ: subset.filter((w) => w.status === 'in_progress' || w.status === 'review').length,
        เสร็จสิ้น: subset.filter((w) => w.status === 'done').length,
      };
    });
  }, [activeItems]);

  const projectProgressList = useMemo(() => {
    return activeProjects.map((project) => {
      const items = activeItems.filter((w) => w.projectId === project.id);
      const total = items.length;
      const done = items.filter((w) => w.status === 'done').length;
      const avgProgress =
        total > 0
          ? Math.round(items.reduce((sum, item) => sum + item.progress, 0) / total)
          : 0;
      const overdueCount = items.filter((w) => {
        if (w.status === 'done') return false;
        const d = getDaysRemaining(w.dueDate);
        return d !== null && d < 0;
      }).length;

      return {
        project,
        total,
        done,
        avgProgress,
        overdueCount,
      };
    });
  }, [activeProjects, activeItems]);

  const dueQueue = useMemo(() => {
    const leadDays = profile?.remindBeforeDays ?? 2;
    return activeItems
      .filter((w) => isItemDueForAlert(w, leadDays))
      .sort((a, b) => (getDaysRemaining(a.dueDate) ?? 999) - (getDaysRemaining(b.dueDate) ?? 999));
  }, [activeItems, profile?.remindBeforeDays]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
          <div className="lg:col-span-5 h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (activeItems.length === 0 && activeProjects.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 max-w-2xl">
        <p className="text-xs font-medium text-teal-700 mb-2">เริ่มต้นใช้งาน</p>
        <h2 className="text-2xl font-bold text-slate-900 mb-3">
          ยังไม่มีงาน กิจกรรม หรือโปรเจกต์ในพื้นที่ทำงานของคุณ
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          เริ่มสร้างรายการงานแรกของคุณเพื่อดูแดชบอร์ดสรุปสถานะและตั้งค่าการแจ้งเตือนกำหนดส่งผ่านอีเมลและ LINE
          หรือโหลดชุดข้อมูลตัวอย่างเพื่อทดลองใช้งานฟีเจอร์ทั้งหมดได้ทันที
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onOpenNewItem}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            เพิ่มงานแรก
          </button>
          {!profile?.seededDemo && (
            <button
              type="button"
              onClick={onSeedDemo}
              disabled={seedingDemo}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Database className="w-4 h-4" />
              {seedingDemo ? 'กำลังสร้างข้อมูลตัวอย่าง...' : 'โหลดข้อมูลตัวอย่าง (2 โปรเจกต์ · 6 รายการ)'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* 4-column flat hairline KPI strip */}
      <section aria-label="สรุปตัวชี้วัดหลัก">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">งานและกิจกรรมทั้งหมด</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
              {metrics.total}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              งาน {metrics.taskCount} · กิจกรรม {metrics.activityCount} · รอทำ {metrics.todo}
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">กำลังดำเนินการ / รอตรวจ</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
              {metrics.inProgress}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              โปรเจกต์ที่เปิดใช้งาน {activeProjects.filter((p) => p.status === 'active').length} โครงการ
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">เร่งด่วน · ใกล้ครบกำหนด</p>
            <p
              className={`mt-2 text-3xl font-bold tracking-tight font-mono tabular-nums ${
                metrics.overdue > 0
                  ? 'text-red-700'
                  : metrics.dueSoon > 0
                    ? 'text-amber-700'
                    : 'text-slate-900'
              }`}
            >
              {metrics.overdue + metrics.dueSoon}
            </p>
            <p className="mt-2 text-xs text-slate-600">
              <span className={metrics.overdue > 0 ? 'text-red-700 font-medium' : ''}>
                เลยกำหนด {metrics.overdue}
              </span>
              <span aria-hidden="true"> · </span>
              <span className={metrics.dueSoon > 0 ? 'text-amber-700 font-medium' : ''}>
                ภายใน {profile?.remindBeforeDays ?? 2} วัน {metrics.dueSoon}
              </span>
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">อัตราความสำเร็จรวม</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-emerald-700 font-mono tabular-nums">
              {metrics.completionRate}%
            </p>
            <p className="mt-2 text-xs text-slate-500">
              เสร็จสิ้นแล้ว {metrics.done} จาก {metrics.total} รายการ
            </p>
          </div>
        </div>
      </section>

      {/* 2-column Analytics: Chart + Project Progress */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                สัดส่วนสถานะแยกตามประเภทงาน
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                เปรียบเทียบปริมาณงานทั่วไป กิจกรรมที่ได้รับมอบหมาย และเป้าหมายสำคัญ
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-4 text-xs text-slate-500 shrink-0">
              <span>รอดำเนินการ</span>
              <span aria-hidden="true">·</span>
              <span className="text-teal-700 font-medium">กำลังทำ</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-medium">เสร็จสิ้น</span>
            </div>
          </div>

          <div className="h-64 w-full mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                    boxShadow: 'none',
                  }}
                />
                <Bar dataKey="รอดำเนินการ" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Bar dataKey="กำลังทำ" fill="#0F766E" radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Bar dataKey="เสร็จสิ้น" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                ความคืบหน้ารายโปรเจกต์
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                คลิกที่โปรเจกต์เพื่อดูรายการงานทั้งหมดภายในโครงการ
              </p>
            </div>
          </div>

          {projectProgressList.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <p className="text-sm text-slate-500">ยังไม่มีโปรเจกต์ที่กำลังดำเนินการ</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 flex-1">
              {projectProgressList.slice(0, 5).map(({ project, total, done, avgProgress, overdueCount }) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onSelectProject(project.id)}
                  className="w-full py-3.5 first:pt-0 last:pb-0 text-left group hover:bg-slate-50/80 transition-colors rounded-md px-1 -mx-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-slate-900 group-hover:text-teal-700 truncate">
                      {project.name}
                    </span>
                    <span className="text-xs font-mono tabular-nums font-semibold text-slate-700 shrink-0">
                      {avgProgress}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-transform duration-200"
                      style={{
                        width: `${avgProgress}%`,
                        backgroundColor: project.color || '#0F766E',
                      }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                    <span className="truncate">
                      เสร็จ {done}/{total} รายการ
                      {project.targetDate ? ` · เป้าหมาย ${formatThaiDate(project.targetDate)}` : ''}
                    </span>
                    {overdueCount > 0 && (
                      <span className="text-red-700 font-medium shrink-0">
                        เลยกำหนด {overdueCount}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Due & Overdue Deadline Notification Queue */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              คิวแจ้งเตือนกำหนดส่ง (เลยกำหนดและใกล้ครบกำหนด)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              แสดงงานและกิจกรรมที่อยู่ในเกณฑ์แจ้งเตือนล่วงหน้า · ช่องทางที่เปิดใช้งาน:{' '}
              {profile?.enableEmailAlerts ? 'อีเมล' : 'ปิดอีเมล'} /{' '}
              {profile?.enableLineAlerts ? 'LINE' : 'ปิด LINE'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onNavigateNotifications}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              ตั้งค่าอีเมลและ LINE
            </button>
            {dueQueue.length > 0 && (
              <button
                type="button"
                onClick={() => onDispatchAllDue(dueQueue)}
                disabled={sendingBatch}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingBatch
                  ? 'กำลังส่งแจ้งเตือน...'
                  : `ส่งแจ้งเตือนทั้งหมด (${dueQueue.length})`}
              </button>
            )}
          </div>
        </div>

        {dueQueue.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              ไม่มีงานที่เลยกำหนดหรือใกล้ครบกำหนดในขณะนี้
            </p>
            <p className="text-xs text-slate-500 mt-1">
              งานทั้งหมดยังอยู่ในกรอบเวลาที่ปลอดภัย ระบบจะแสดงรายการที่นี่เมื่อเข้าใกล้กำหนดส่ง
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">ชื่องาน / กิจกรรม</th>
                  <th className="py-3 px-4 whitespace-nowrap">สถานะ · ความสำคัญ</th>
                  <th className="py-3 px-4 whitespace-nowrap">ช่องทางแจ้งเตือน</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">กำหนดส่ง</th>
                  <th className="py-3 px-6 text-right whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {dueQueue.map((item) => {
                  const deadline = formatRelativeDeadline(
                    item.dueDate,
                    item.status,
                    item.startDate,
                    item.selectedDates
                  );
                  const schedule = formatScheduleRange(
                    item.startDate,
                    item.dueDate,
                    item.selectedDates
                  );
                  const project = item.projectId ? projectMap.get(item.projectId) : null;
                  const channels = [
                    item.notifyEmail ? 'อีเมล' : null,
                    item.notifyLine ? 'LINE' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-6 max-w-md">
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          className="font-medium text-slate-900 hover:text-teal-700 text-left line-clamp-1 cursor-pointer"
                        >
                          {item.title}
                        </button>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {ITEM_TYPE_LABEL[item.itemType]}
                          {project ? ` · ${project.name}` : ' · งานอิสระ'}
                          {item.assignedBy ? ` · มอบหมายโดย ${item.assignedBy}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600">
                        <span>{STATUS_LABEL[item.status]}</span>
                        <span aria-hidden="true"> · </span>
                        <span
                          className={
                            item.priority === 'urgent'
                              ? 'text-red-700 font-semibold'
                              : item.priority === 'high'
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-600'
                          }
                        >
                          {PRIORITY_LABEL[item.priority]}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600">
                        {channels || 'ปิดแจ้งเตือน'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span
                          className={`text-xs font-mono tabular-nums font-medium ${
                            deadline.tone === 'overdue'
                              ? 'text-red-700'
                              : deadline.tone === 'soon'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }`}
                        >
                          {deadline.label}
                        </span>
                        <p
                          title={schedule.fullDatesLabel}
                          className="text-[11px] font-mono tabular-nums text-slate-400"
                        >
                          {schedule.rangeLabel}
                        </p>
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSendReminder(item)}
                            disabled={sendingItemId === item.id || (!item.notifyEmail && !item.notifyLine)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 border border-teal-200 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            {sendingItemId === item.id ? 'กำลังส่ง...' : 'ส่งแจ้งเตือน'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditItem(item)}
                            aria-label={`แก้ไข ${item.title}`}
                            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md transition-colors cursor-pointer"
                          >
                            <ArrowUpRight className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
