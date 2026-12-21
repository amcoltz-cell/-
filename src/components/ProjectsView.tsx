import { useMemo, useState } from 'react';
import { Archive, ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  formatThaiDate,
  getDaysRemaining,
  PROJECT_STATUS_LABEL,
  type Project,
  type WorkItem,
} from '../types/work';

interface ProjectsViewProps {
  projects: Project[];
  workItems: WorkItem[];
  onOpenNewProject: () => void;
  onEditProject: (project: Project) => void;
  onSelectProjectTasks: (projectId: string) => void;
  onArchiveProject: (project: Project) => void;
  onDeleteProject: (project: Project, linkedItemIds: string[]) => void;
}

export function ProjectsView({
  projects,
  workItems,
  onOpenNewProject,
  onEditProject,
  onSelectProjectTasks,
  onArchiveProject,
  onDeleteProject,
}: ProjectsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'active_all' | Project['status']>('active_all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const visibleProjects = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter === 'active_all') return p.status !== 'archived';
      return p.status === statusFilter;
    });
  }, [projects, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'active_all', label: 'โปรเจกต์ที่ใช้งาน' },
              { id: 'active', label: 'กำลังดำเนินการ' },
              { id: 'on_hold', label: 'พักชั่วคราว' },
              { id: 'completed', label: 'ปิดแล้ว' },
              { id: 'archived', label: 'เก็บเข้าคลัง' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenNewProject}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          สร้างโปรเจกต์ใหม่
        </button>
      </div>

      {visibleProjects.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-800">ยังไม่มีโปรเจกต์ในหมวดหมู่นี้</p>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            สร้างโปรเจกต์เพื่อจัดกลุ่มงาน กิจกรรม และติดตามความคืบหน้าภาพรวมได้ง่ายขึ้น
          </p>
          <button
            type="button"
            onClick={onOpenNewProject}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            สร้างโปรเจกต์แรก
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visibleProjects.map((project) => {
            const linked = workItems.filter(
              (w) => w.projectId === project.id && w.status !== 'archived'
            );
            const allLinkedIds = linked.map((w) => w.id);
            const doneCount = linked.filter((w) => w.status === 'done').length;
            const avgProgress =
              linked.length > 0
                ? Math.round(linked.reduce((acc, item) => acc + item.progress, 0) / linked.length)
                : 0;
            const overdueCount = linked.filter((w) => {
              if (w.status === 'done') return false;
              const d = getDaysRemaining(w.dueDate);
              return d !== null && d < 0;
            }).length;

            const isArchived = project.status === 'archived';

            return (
              <article
                key={project.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: project.color || '#0F766E' }}
                        aria-hidden="true"
                      />
                      <h3 className="text-base font-semibold text-slate-900 truncate">
                        {project.name}
                      </h3>
                    </div>
                    <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                      {PROJECT_STATUS_LABEL[project.status]}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 mt-2">
                    {project.clientOrDepartment || 'โครงการภายใน'}
                    {project.targetDate ? ` · เป้าหมาย ${formatThaiDate(project.targetDate)}` : ''}
                  </p>

                  {project.description && (
                    <p className="text-sm text-slate-600 mt-3 line-clamp-2 leading-relaxed">
                      {project.description}
                    </p>
                  )}

                  <div className="mt-5">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-600">
                        เสร็จสิ้น {doneCount} / {linked.length} รายการ
                        {overdueCount > 0 && (
                          <span className="text-red-700 font-medium"> · เลยกำหนด {overdueCount}</span>
                        )}
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {avgProgress}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${avgProgress}%`,
                          backgroundColor: project.color || '#0F766E',
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectProjectTasks(project.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
                  >
                    ดูรายการงาน
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  {confirmDeleteId === project.id ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteProject(project, allLinkedIds);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                      >
                        ยืนยันลบ
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1">
                      {!isArchived && (
                        <button
                          type="button"
                          onClick={() => onEditProject(project)}
                          title="แก้ไขโปรเจกต์"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!isArchived && (
                        <button
                          type="button"
                          onClick={() => onArchiveProject(project)}
                          title="เก็บเข้าคลัง (ล็อกสถานะถาวร)"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(project.id)}
                        title="ลบโปรเจกต์"
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
