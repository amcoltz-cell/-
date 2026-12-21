import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  FIELD_LIMITS,
  PROJECT_COLORS,
  toIsoDateOffset,
  type Project,
  type ProjectStatus,
} from '../types/work';

export interface ProjectFormValues {
  name: string;
  description: string;
  color: string;
  status: Exclude<ProjectStatus, 'archived'>;
  targetDate: string;
  clientOrDepartment: string;
}

interface ProjectModalProps {
  open: boolean;
  editingProject: Project | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (values: ProjectFormValues) => Promise<void>;
}

export function ProjectModal({
  open,
  editingProject,
  submitting,
  onClose,
  onSubmit,
}: ProjectModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<string>(PROJECT_COLORS[0]);
  const [status, setStatus] = useState<Exclude<ProjectStatus, 'archived'>>('active');
  const [targetDate, setTargetDate] = useState(toIsoDateOffset(21));
  const [clientOrDepartment, setClientOrDepartment] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValidationError(null);
    if (editingProject) {
      setName(editingProject.name);
      setDescription(editingProject.description);
      setColor(editingProject.color || PROJECT_COLORS[0]);
      setStatus(editingProject.status === 'archived' ? 'completed' : editingProject.status);
      setTargetDate(editingProject.targetDate.slice(0, 10));
      setClientOrDepartment(editingProject.clientOrDepartment);
    } else {
      setName('');
      setDescription('');
      setColor(PROJECT_COLORS[0]);
      setStatus('active');
      setTargetDate(toIsoDateOffset(21));
      setClientOrDepartment('');
    }
  }, [open, editingProject]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setValidationError('กรุณาระบุชื่อโปรเจกต์');
      return;
    }
    setValidationError(null);
    await onSubmit({
      name: trimmedName,
      description: description.trim(),
      color,
      status,
      targetDate,
      clientOrDepartment: clientOrDepartment.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="project-modal-title" className="text-base font-semibold text-slate-900">
            {editingProject ? 'แก้ไขข้อมูลโปรเจกต์' : 'สร้างโปรเจกต์ใหม่'}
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

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          {validationError && (
            <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {validationError}
            </div>
          )}

          <div>
            <label htmlFor="project-name" className="block text-xs font-medium text-slate-600 mb-1.5">
              ชื่อโปรเจกต์ <span className="text-red-600">*</span>
            </label>
            <input
              id="project-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.projectName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น โครงการพัฒนาระบบจัดซื้อออนไลน์"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="project-dept" className="block text-xs font-medium text-slate-600 mb-1.5">
                หน่วยงาน / เจ้าของโครงการ
              </label>
              <input
                id="project-dept"
                type="text"
                maxLength={FIELD_LIMITS.clientOrDepartment}
                value={clientOrDepartment}
                onChange={(e) => setClientOrDepartment(e.target.value)}
                placeholder="เช่น ฝ่ายปฏิบัติการ, ลูกค้า A"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label htmlFor="project-target" className="block text-xs font-medium text-slate-600 mb-1.5">
                วันกำหนดส่งเป้าหมาย
              </label>
              <input
                id="project-target"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="project-status" className="block text-xs font-medium text-slate-600 mb-1.5">
                สถานะโปรเจกต์
              </label>
              <select
                id="project-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as Exclude<ProjectStatus, 'archived'>)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              >
                <option value="active">กำลังดำเนินการ</option>
                <option value="on_hold">พักชั่วคราว</option>
                <option value="completed">ปิดโปรเจกต์แล้ว</option>
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-600 mb-2">
                สีประจำโปรเจกต์
              </span>
              <div className="flex items-center gap-2.5 pt-1">
                {PROJECT_COLORS.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setColor(swatch)}
                    aria-label={`เลือกสี ${swatch}`}
                    className={`w-6 h-6 rounded-md transition-transform cursor-pointer ${
                      color === swatch ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : ''
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="project-desc" className="block text-xs font-medium text-slate-600 mb-1.5">
              รายละเอียด / เป้าหมายโครงการ
            </label>
            <textarea
              id="project-desc"
              rows={3}
              maxLength={FIELD_LIMITS.projectDescription}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="สรุปขอบเขตโครงการ ผลลัพธ์ที่คาดหวัง และผู้เกี่ยวข้อง"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
            />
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
              {submitting ? 'กำลังบันทึก...' : editingProject ? 'บันทึกการแก้ไข' : 'สร้างโปรเจกต์'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
