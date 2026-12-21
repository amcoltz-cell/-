import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  FIELD_LIMITS,
  formatScheduleRange,
  toIsoDateOffset,
  type PriorityLevel,
  type Project,
  type WorkItem,
  type WorkItemStatus,
  type WorkItemType,
} from '../types/work';
import { MultiDatePicker } from './MultiDatePicker';

type ScheduleMode = 'single' | 'range' | 'custom';

export interface WorkItemFormValues {
  projectId: string;
  title: string;
  description: string;
  itemType: WorkItemType;
  status: Exclude<WorkItemStatus, 'archived'>;
  priority: PriorityLevel;
  assignedBy: string;
  assigneeName: string;
  startDate: string;
  selectedDates: string[];
  dueDate: string;
  progress: number;
  notifyEmail: boolean;
  notifyLine: boolean;
  remindBeforeDays: number;
}

interface WorkItemModalProps {
  open: boolean;
  editingItem: WorkItem | null;
  projects: Project[];
  defaultProjectId?: string;
  defaultAssigneeName: string;
  defaultLeadDays: number;
  defaultEnableEmail: boolean;
  defaultEnableLine: boolean;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (values: WorkItemFormValues) => Promise<void>;
}

export function WorkItemModal({
  open,
  editingItem,
  projects,
  defaultProjectId = '',
  defaultAssigneeName,
  defaultLeadDays,
  defaultEnableEmail,
  defaultEnableLine,
  submitting,
  onClose,
  onSubmit,
}: WorkItemModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [itemType, setItemType] = useState<WorkItemType>('task');
  const [status, setStatus] = useState<Exclude<WorkItemStatus, 'archived'>>('todo');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [assignedBy, setAssignedBy] = useState('');
  const [assigneeName, setAssigneeName] = useState('');
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('single');
  const [startDate, setStartDate] = useState(toIsoDateOffset(1));
  const [dueDate, setDueDate] = useState(toIsoDateOffset(3));
  const [selectedDates, setSelectedDates] = useState<string[]>([toIsoDateOffset(2)]);
  const [progress, setProgress] = useState(0);
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifyLine, setNotifyLine] = useState(false);
  const [remindBeforeDays, setRemindBeforeDays] = useState(2);
  const [validationError, setValidationError] = useState<string | null>(null);

  const selectableProjects = projects.filter((p) => p.status !== 'archived');

  useEffect(() => {
    if (!open) return;
    setValidationError(null);
    if (editingItem) {
      setTitle(editingItem.title);
      setDescription(editingItem.description);
      setProjectId(editingItem.projectId);
      setItemType(editingItem.itemType);
      setStatus(editingItem.status === 'archived' ? 'done' : editingItem.status);
      setPriority(editingItem.priority);
      setAssignedBy(editingItem.assignedBy);
      setAssigneeName(editingItem.assigneeName);
      const editStart = editingItem.startDate?.slice(0, 10) ?? '';
      const editEnd = editingItem.dueDate.slice(0, 10);
      const editSelected = Array.isArray(editingItem.selectedDates)
        ? editingItem.selectedDates.filter((d) => d.length === 10).sort()
        : [];
      if (editSelected.length > 1) {
        setScheduleMode('custom');
        setSelectedDates(editSelected);
        setStartDate(editSelected[0]);
        setDueDate(editSelected[editSelected.length - 1]);
      } else if (editStart && editStart !== editEnd) {
        setScheduleMode('range');
        setStartDate(editStart);
        setDueDate(editEnd);
        setSelectedDates([editStart, editEnd]);
      } else {
        setScheduleMode('single');
        setStartDate(editEnd);
        setDueDate(editEnd);
        setSelectedDates([editEnd]);
      }
      setProgress(editingItem.progress);
      setNotifyEmail(editingItem.notifyEmail);
      setNotifyLine(editingItem.notifyLine);
      setRemindBeforeDays(editingItem.remindBeforeDays);
    } else {
      setTitle('');
      setDescription('');
      setProjectId(defaultProjectId);
      setItemType('task');
      setStatus('todo');
      setPriority('medium');
      setAssignedBy('');
      setAssigneeName(defaultAssigneeName);
      const defaultDue = toIsoDateOffset(3);
      setScheduleMode('single');
      setStartDate(toIsoDateOffset(1));
      setDueDate(defaultDue);
      setSelectedDates([defaultDue]);
      setProgress(0);
      setNotifyEmail(defaultEnableEmail);
      setNotifyLine(defaultEnableLine);
      setRemindBeforeDays(defaultLeadDays);
    }
  }, [
    open,
    editingItem,
    defaultProjectId,
    defaultAssigneeName,
    defaultLeadDays,
    defaultEnableEmail,
    defaultEnableLine,
  ]);

  if (!open) return null;

  const rangePreview =
    scheduleMode === 'range' ? formatScheduleRange(startDate, dueDate) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setValidationError('กรุณาระบุชื่องานหรือกิจกรรม');
      return;
    }

    let finalStartDate = '';
    let finalDueDate = dueDate;
    let finalSelectedDates: string[] = [];

    if (scheduleMode === 'custom') {
      const sorted = Array.from(new Set(selectedDates)).sort();
      if (sorted.length === 0) {
        setValidationError('กรุณาเลือกอย่างน้อย 1 วันที่บนปฏิทิน');
        return;
      }
      finalSelectedDates = sorted;
      finalStartDate = sorted.length > 1 ? sorted[0] : '';
      finalDueDate = sorted[sorted.length - 1];
    } else if (scheduleMode === 'range') {
      if (!startDate || startDate.length < 10) {
        setValidationError('กรุณาระบุวันเริ่มต้นของกำหนดการ');
        return;
      }
      if (!dueDate || dueDate.length < 10) {
        setValidationError('กรุณาระบุวันสิ้นสุดของกำหนดการ');
        return;
      }
      if (startDate > dueDate) {
        setValidationError('วันเริ่มต้นต้องไม่เกินวันสิ้นสุดของกำหนดการ');
        return;
      }
      finalStartDate = startDate;
      finalDueDate = dueDate;
    } else {
      if (!dueDate || dueDate.length < 10) {
        setValidationError('กรุณาระบุวันกำหนดส่ง');
        return;
      }
      finalStartDate = '';
      finalDueDate = dueDate;
    }

    setValidationError(null);
    await onSubmit({
      projectId,
      title: trimmedTitle,
      description: description.trim(),
      itemType,
      status,
      priority,
      assignedBy: assignedBy.trim(),
      assigneeName: assigneeName.trim(),
      startDate: finalStartDate,
      selectedDates: finalSelectedDates,
      dueDate: finalDueDate,
      progress: status === 'done' ? 100 : progress,
      notifyEmail,
      notifyLine,
      remindBeforeDays,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="work-item-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="work-item-modal-title" className="text-base font-semibold text-slate-900">
            {editingItem ? 'แก้ไขรายละเอียดงาน / กิจกรรม' : 'เพิ่มงานหรือกิจกรรมใหม่'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-5 overflow-y-auto">
          {validationError && (
            <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {validationError}
            </div>
          )}

          {/* Type segmented selector */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              ประเภทรายการ
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'task', label: 'งานทั่วไป' },
                  { id: 'activity', label: 'กิจกรรมที่ได้รับมอบหมาย' },
                  { id: 'milestone', label: 'เป้าหมายสำคัญ' },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setItemType(option.id)}
                  className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                    itemType === option.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="work-title" className="block text-xs font-medium text-slate-600 mb-1.5">
              ชื่องาน / กิจกรรม <span className="text-red-600">*</span>
            </label>
            <input
              id="work-title"
              type="text"
              required
              maxLength={FIELD_LIMITS.workItemTitle}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น สรุปรายงานประจำเดือนและส่งให้ฝ่ายบริหาร"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700 focus:ring-1 focus:ring-teal-700"
            />
          </div>

          <div>
            <label htmlFor="work-project" className="block text-xs font-medium text-slate-600 mb-1.5">
              โปรเจกต์ที่เกี่ยวข้อง
            </label>
            <select
              id="work-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            >
              <option value="">ไม่มีโปรเจกต์ (งาน / กิจกรรมอิสระ)</option>
              {selectableProjects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>

          {/* Schedule Section: Single-day, Continuous range, or Custom Multi-Date Calendar */}
          <div className="p-4 bg-slate-50/80 border border-slate-200 rounded-lg space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">รูปแบบกำหนดการ</span>
              <div className="inline-flex flex-wrap items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
                <button
                  type="button"
                  onClick={() => setScheduleMode('single')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    scheduleMode === 'single'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  วันเดียว
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScheduleMode('range');
                    if (!startDate || startDate > dueDate) {
                      setStartDate(dueDate);
                    }
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    scheduleMode === 'range'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ช่วงต่อเนื่อง
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScheduleMode('custom');
                    if (selectedDates.length === 0 && dueDate) {
                      setSelectedDates([dueDate]);
                    }
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    scheduleMode === 'custom'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เลือกหลายวันที่ต้องการ
                </button>
              </div>
            </div>

            {scheduleMode === 'custom' ? (
              <MultiDatePicker
                selectedDates={selectedDates}
                onChange={(nextDates) => {
                  setSelectedDates(nextDates);
                  if (nextDates.length > 0) {
                    setStartDate(nextDates[0]);
                    setDueDate(nextDates[nextDates.length - 1]);
                  }
                }}
              />
            ) : (
              <>
                <div className={`grid grid-cols-1 ${scheduleMode === 'range' ? 'sm:grid-cols-2' : ''} gap-4`}>
                  {scheduleMode === 'range' && (
                    <div>
                      <label htmlFor="work-start" className="block text-xs font-medium text-slate-600 mb-1.5">
                        วันเริ่มต้น <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="work-start"
                        type="date"
                        required
                        value={startDate}
                        onChange={(e) => {
                          const nextStart = e.target.value;
                          setStartDate(nextStart);
                          if (nextStart && dueDate && nextStart > dueDate) {
                            setDueDate(nextStart);
                          }
                        }}
                        className="w-full px-3.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="work-due" className="block text-xs font-medium text-slate-600 mb-1.5">
                      {scheduleMode === 'range' ? 'วันสิ้นสุด / กำหนดส่งสุดท้าย' : 'วันกำหนดส่ง'}{' '}
                      <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="work-due"
                      type="date"
                      required
                      min={scheduleMode === 'range' ? startDate : undefined}
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>

                {scheduleMode === 'range' && rangePreview && (
                  <p className="text-xs text-teal-800 font-medium">
                    สรุปช่วงกำหนดการ: <span className="font-mono tabular-nums">{rangePreview.rangeLabel}</span>
                    {' · '}ระบบจะแจ้งเตือนทั้งก่อนวันเริ่มต้นและก่อนวันสิ้นสุด
                  </p>
                )}
              </>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="work-status" className="block text-xs font-medium text-slate-600 mb-1.5">
                สถานะการทำงาน
              </label>
              <select
                id="work-status"
                value={status}
                onChange={(e) => {
                  const next = e.target.value as Exclude<WorkItemStatus, 'archived'>;
                  setStatus(next);
                  if (next === 'done') setProgress(100);
                  if (next === 'todo' && progress === 100) setProgress(0);
                }}
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              >
                <option value="todo">รอดำเนินการ</option>
                <option value="in_progress">กำลังทำ</option>
                <option value="review">รอตรวจ</option>
                <option value="done">เสร็จสิ้น</option>
              </select>
            </div>

            <div>
              <label htmlFor="work-priority" className="block text-xs font-medium text-slate-600 mb-1.5">
                ระดับความสำคัญ
              </label>
              <select
                id="work-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              >
                <option value="low">ต่ำ</option>
                <option value="medium">ปานกลาง</option>
                <option value="high">สูง</option>
                <option value="urgent">เร่งด่วน</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="work-assigned-by" className="block text-xs font-medium text-slate-600 mb-1.5">
                ผู้มอบหมายงาน / หน่วยงาน
              </label>
              <input
                id="work-assigned-by"
                type="text"
                maxLength={FIELD_LIMITS.assignedBy}
                value={assignedBy}
                onChange={(e) => setAssignedBy(e.target.value)}
                placeholder="เช่น หัวหน้าฝ่าย, ฝ่ายบริหารโครงการ"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label htmlFor="work-assignee" className="block text-xs font-medium text-slate-600 mb-1.5">
                ผู้รับผิดชอบ
              </label>
              <input
                id="work-assignee"
                type="text"
                maxLength={FIELD_LIMITS.assigneeName}
                value={assigneeName}
                onChange={(e) => setAssigneeName(e.target.value)}
                placeholder="ชื่อผู้รับผิดชอบ"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="work-progress" className="text-xs font-medium text-slate-600">
                ความคืบหน้า
              </label>
              <span className="text-xs font-mono tabular-nums font-semibold text-teal-700">
                {status === 'done' ? 100 : progress}%
              </span>
            </div>
            <input
              id="work-progress"
              type="range"
              min={0}
              max={100}
              step={5}
              value={status === 'done' ? 100 : progress}
              disabled={status === 'done'}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full accent-teal-700"
            />
          </div>

          <div>
            <label htmlFor="work-desc" className="block text-xs font-medium text-slate-600 mb-1.5">
              รายละเอียดเพิ่มเติม / ขอบเขตงาน
            </label>
            <textarea
              id="work-desc"
              rows={3}
              maxLength={FIELD_LIMITS.workItemDescription}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ระบุรายละเอียด ขั้นตอนสำคัญ หรือไฟล์ที่ต้องส่งมอบ"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          {/* Notification Preferences for this Work Item */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <p className="text-xs font-semibold text-slate-800">
              การแจ้งเตือนกำหนดส่งสำหรับรายการนี้
            </p>
            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.checked)}
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                แจ้งเตือนผ่านอีเมล
              </label>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyLine}
                  onChange={(e) => setNotifyLine(e.target.checked)}
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                แจ้งเตือนผ่าน LINE
              </label>

              <div className="inline-flex items-center gap-2 text-sm text-slate-700">
                <label htmlFor="work-lead-days" className="text-xs text-slate-600">
                  แจ้งเตือนล่วงหน้า
                </label>
                <input
                  id="work-lead-days"
                  type="number"
                  min={FIELD_LIMITS.minRemindDays}
                  max={FIELD_LIMITS.maxRemindDays}
                  value={remindBeforeDays}
                  onChange={(e) => setRemindBeforeDays(Number(e.target.value))}
                  className="w-16 px-2 py-1 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
                <span className="text-xs text-slate-600">วัน</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'กำลังบันทึก...' : editingItem ? 'บันทึกการแก้ไข' : 'สร้างรายการ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
