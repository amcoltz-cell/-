import { useMemo, useState } from 'react';
import {
  Archive,
  Columns3,
  List,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import {
  formatRelativeDeadline,
  formatScheduleRange,
  getDaysRemaining,
  ITEM_TYPE_LABEL,
  PRIORITY_LABEL,
  STATUS_LABEL,
  type Project,
  type WorkItem,
  type WorkItemStatus,
  type WorkItemType,
} from '../types/work';

interface WorkItemsViewProps {
  projects: Project[];
  workItems: WorkItem[];
  selectedProjectFilter: string;
  sendingItemId: string | null;
  onChangeProjectFilter: (projectId: string) => void;
  onOpenNewItem: (defaultProjectId?: string) => void;
  onEditItem: (item: WorkItem) => void;
  onQuickStatusChange: (item: WorkItem, nextStatus: Exclude<WorkItemStatus, 'archived'>) => void;
  onSendReminder: (item: WorkItem) => void;
  onArchiveItem: (item: WorkItem) => void;
  onDeleteItem: (item: WorkItem) => void;
}

const BOARD_COLUMNS: Array<{ status: Exclude<WorkItemStatus, 'archived'>; title: string }> = [
  { status: 'todo', title: 'รอดำเนินการ' },
  { status: 'in_progress', title: 'กำลังทำ' },
  { status: 'review', title: 'รอตรวจ' },
  { status: 'done', title: 'เสร็จสิ้น' },
];

export function WorkItemsView({
  projects,
  workItems,
  selectedProjectFilter,
  sendingItemId,
  onChangeProjectFilter,
  onOpenNewItem,
  onEditItem,
  onQuickStatusChange,
  onSendReminder,
  onArchiveItem,
  onDeleteItem,
}: WorkItemsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | WorkItemType>('all');
  const [statusFilter, setStatusFilter] = useState<'active_all' | WorkItemStatus>('active_all');
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workItems
      .filter((item) => {
        if (statusFilter === 'active_all') {
          if (item.status === 'archived') return false;
        } else if (item.status !== statusFilter) {
          return false;
        }
        if (typeFilter !== 'all' && item.itemType !== typeFilter) return false;
        if (selectedProjectFilter === '__standalone__' && item.projectId !== '') return false;
        if (
          selectedProjectFilter &&
          selectedProjectFilter !== '__standalone__' &&
          item.projectId !== selectedProjectFilter
        ) {
          return false;
        }
        if (q) {
          const hay = [
            item.title,
            item.description,
            item.assignedBy,
            item.assigneeName,
            projectMap.get(item.projectId)?.name ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'done' && b.status !== 'done') return 1;
        if (a.status !== 'done' && b.status === 'done') return -1;
        return (getDaysRemaining(a.dueDate) ?? 999) - (getDaysRemaining(b.dueDate) ?? 999);
      });
  }, [workItems, statusFilter, typeFilter, selectedProjectFilter, searchQuery, projectMap]);

  return (
    <div className="space-y-6">
      {/* Toolbar: Search, Segmented Type Filter, Project & Status Dropdowns, View Toggle */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่องาน ผู้มอบหมาย หรือชื่อโปรเจกต์..."
              className="w-full pl-9 pr-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="กรองตามโปรเจกต์"
              value={selectedProjectFilter}
              onChange={(e) => onChangeProjectFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            >
              <option value="">ทุกโปรเจกต์</option>
              <option value="__standalone__">งานอิสระ (ไม่สังกัดโปรเจกต์)</option>
              {projects
                .filter((p) => p.status !== 'archived')
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>

            <select
              aria-label="กรองตามสถานะ"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'active_all' | WorkItemStatus)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            >
              <option value="active_all">ทุกสถานะที่ใช้งาน</option>
              <option value="todo">รอดำเนินการ</option>
              <option value="in_progress">กำลังทำ</option>
              <option value="review">รอตรวจ</option>
              <option value="done">เสร็จสิ้น</option>
              <option value="archived">เก็บเข้าคลังแล้ว</option>
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                ตาราง
              </button>
              <button
                type="button"
                onClick={() => setViewMode('board')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'board'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                บอร์ด
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'task', label: 'งานทั่วไป' },
                { id: 'activity', label: 'กิจกรรมที่ได้รับมอบหมาย' },
                { id: 'milestone', label: 'เป้าหมายสำคัญ' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <p className="text-xs font-mono tabular-nums text-slate-500">
            แสดง {filteredItems.length} รายการ
          </p>
        </div>
      </div>

      {/* Empty state */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-800">ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา</p>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            ลองปรับตัวกรอง หรือสร้างรายการงานและกิจกรรมใหม่เข้าสู่ระบบ
          </p>
          <button
            type="button"
            onClick={() =>
              onOpenNewItem(
                selectedProjectFilter && selectedProjectFilter !== '__standalone__'
                  ? selectedProjectFilter
                  : ''
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            เพิ่มงาน / กิจกรรมใหม่
          </button>
        </div>
      ) : viewMode === 'table' ? (
        /* High-density Data Grid Table */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">งาน / กิจกรรม</th>
                  <th className="py-3 px-4 whitespace-nowrap">สถานะ</th>
                  <th className="py-3 px-4 whitespace-nowrap">ความสำคัญ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ความคืบหน้า</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">กำหนดส่ง</th>
                  <th className="py-3 px-5 text-right whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => {
                  const project = item.projectId ? projectMap.get(item.projectId) : null;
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
                  const isArchived = item.status === 'archived';
                  const channelText = [
                    item.notifyEmail ? 'อีเมล' : null,
                    item.notifyLine ? 'LINE' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-5 max-w-md">
                        <div className="font-medium text-slate-900 line-clamp-1">{item.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          <span>{ITEM_TYPE_LABEL[item.itemType]}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{project ? project.name : 'งานอิสระ'}</span>
                          {item.assignedBy && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>มอบหมายโดย {item.assignedBy}</span>
                            </>
                          )}
                          {channelText && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>แจ้งเตือน: {channelText}</span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {isArchived ? (
                          <span className="text-xs text-slate-400">เก็บเข้าคลังแล้ว</span>
                        ) : (
                          <select
                            aria-label={`เปลี่ยนสถานะของ ${item.title}`}
                            value={item.status}
                            onChange={(e) =>
                              onQuickStatusChange(
                                item,
                                e.target.value as Exclude<WorkItemStatus, 'archived'>
                              )
                            }
                            className={`text-xs font-medium bg-transparent border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:border-teal-700 cursor-pointer ${
                              item.status === 'done'
                                ? 'text-emerald-700'
                                : item.status === 'review'
                                  ? 'text-amber-700'
                                  : item.status === 'in_progress'
                                    ? 'text-teal-700'
                                    : 'text-slate-700'
                            }`}
                          >
                            <option value="todo">รอดำเนินการ</option>
                            <option value="in_progress">กำลังทำ</option>
                            <option value="review">รอตรวจ</option>
                            <option value="done">เสร็จสิ้น</option>
                          </select>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-xs">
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

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden hidden sm:block">
                            <div
                              className={`h-full rounded-full ${
                                item.progress === 100 ? 'bg-emerald-600' : 'bg-teal-700'
                              }`}
                              style={{ width: `${item.progress}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono tabular-nums text-slate-700 w-9 text-right">
                            {item.progress}%
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div
                          className={`text-xs font-mono tabular-nums font-medium ${
                            deadline.tone === 'overdue'
                              ? 'text-red-700'
                              : deadline.tone === 'soon'
                                ? 'text-amber-700'
                                : deadline.tone === 'done'
                                  ? 'text-slate-400'
                                  : 'text-slate-700'
                          }`}
                        >
                          {deadline.label}
                        </div>
                        <div
                          title={schedule.fullDatesLabel}
                          className="text-[11px] font-mono tabular-nums text-slate-400"
                        >
                          {schedule.rangeLabel}
                        </div>
                      </td>

                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {confirmDeleteId === item.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteItem(item);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                            >
                              ยืนยันลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            {!isArchived && (item.notifyEmail || item.notifyLine) && (
                              <button
                                type="button"
                                onClick={() => onSendReminder(item)}
                                disabled={sendingItemId === item.id}
                                title="ส่งแจ้งเตือนกำหนดส่งผ่านอีเมล/LINE"
                                className="p-1.5 text-teal-700 hover:bg-teal-50 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                              >
                                <Send className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!isArchived && (
                              <button
                                type="button"
                                onClick={() => onEditItem(item)}
                                title="แก้ไขรายการ"
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!isArchived && item.status === 'done' && (
                              <button
                                type="button"
                                onClick={() => onArchiveItem(item)}
                                title="เก็บเข้าคลัง (ล็อกสถานะถาวร)"
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              title="ลบรายการ"
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Kanban Board View */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {BOARD_COLUMNS.map((col) => {
            const colItems = filteredItems.filter((item) => item.status === col.status);
            return (
              <div
                key={col.status}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
                  <h3 className="text-xs font-semibold text-slate-800">{col.title}</h3>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {colItems.length}
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  {colItems.length === 0 ? (
                    <p className="p-5 text-xs text-slate-400 text-center">ไม่มีรายการในสถานะนี้</p>
                  ) : (
                    colItems.map((item) => {
                      const project = item.projectId ? projectMap.get(item.projectId) : null;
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
                      return (
                        <div key={item.id} className="p-4 hover:bg-slate-50/60 transition-colors">
                          <div className="text-xs text-slate-500 mb-1 truncate">
                            {ITEM_TYPE_LABEL[item.itemType]}
                            <span aria-hidden="true"> · </span>
                            <span
                              className={
                                item.priority === 'urgent'
                                  ? 'text-red-700 font-semibold'
                                  : item.priority === 'high'
                                    ? 'text-amber-700 font-medium'
                                    : ''
                              }
                            >
                              {PRIORITY_LABEL[item.priority]}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onEditItem(item)}
                            className="text-sm font-medium text-slate-900 hover:text-teal-700 text-left leading-snug cursor-pointer"
                          >
                            {item.title}
                          </button>
                          <p className="text-xs text-slate-500 mt-1.5 truncate">
                            {project ? project.name : 'งานอิสระ'}
                            {item.assignedBy ? ` · ${item.assignedBy}` : ''}
                          </p>
                          <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <span
                                className={`font-mono tabular-nums block truncate ${
                                  deadline.tone === 'overdue'
                                    ? 'text-red-700 font-medium'
                                    : deadline.tone === 'soon'
                                      ? 'text-amber-700 font-medium'
                                      : 'text-slate-500'
                                }`}
                              >
                                {deadline.label}
                              </span>
                              {schedule.isMultiDay && (
                                <span className="text-[11px] font-mono tabular-nums text-slate-400 block truncate">
                                  {schedule.rangeLabel}
                                </span>
                              )}
                            </div>
                            <span className="font-mono tabular-nums text-slate-600 shrink-0">
                              {item.progress}%
                            </span>
                          </div>
                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                            <select
                              aria-label={`ย้ายสถานะ ${item.title}`}
                              value={item.status}
                              onChange={(e) =>
                                onQuickStatusChange(
                                  item,
                                  e.target.value as Exclude<WorkItemStatus, 'archived'>
                                )
                              }
                              className="text-xs text-slate-700 border border-slate-200 rounded px-2 py-1 bg-white cursor-pointer"
                            >
                              <option value="todo">{STATUS_LABEL.todo}</option>
                              <option value="in_progress">{STATUS_LABEL.in_progress}</option>
                              <option value="review">{STATUS_LABEL.review}</option>
                              <option value="done">{STATUS_LABEL.done}</option>
                            </select>
                            {(item.notifyEmail || item.notifyLine) && (
                              <button
                                type="button"
                                onClick={() => onSendReminder(item)}
                                disabled={sendingItemId === item.id}
                                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                                แจ้งเตือน
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
