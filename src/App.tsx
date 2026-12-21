/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Bell,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  archiveProject,
  archiveWorkItem,
  createProject,
  createWorkItem,
  deleteNotificationLog,
  deleteProjectAndUnlinkItems,
  deleteWorkItem,
  ensureUserProfile,
  quickUpdateWorkItemStatus,
  seedDemoWorkspace,
  updateProject,
  updateUserPreferences,
  updateWorkItem,
} from './services/firestoreService';
import { fetchChannelStatus, sendNotificationAndLog } from './services/notificationApi';
import {
  isItemDueForAlert,
  type ChannelStatusResponse,
  type NotificationChannel,
  type NotificationLog,
  type Project,
  type UserProfile,
  type WorkItem,
  type WorkItemStatus,
} from './types/work';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { DashboardView } from './components/DashboardView';
import { WorkItemsView } from './components/WorkItemsView';
import { ProjectsView } from './components/ProjectsView';
import { NotificationsView } from './components/NotificationsView';
import { WorkItemModal, type WorkItemFormValues } from './components/WorkItemModal';
import { ProjectModal, type ProjectFormValues } from './components/ProjectModal';

type NavTab = 'dashboard' | 'tasks' | 'projects' | 'notifications';

interface ToastState {
  tone: 'success' | 'info' | 'error';
  message: string;
}

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [workItems, setWorkItems] = useState<WorkItem[]>([]);
  const [notificationLogs, setNotificationLogs] = useState<NotificationLog[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [channelStatus, setChannelStatus] = useState<ChannelStatusResponse | null>(null);

  const [selectedProjectFilter, setSelectedProjectFilter] = useState('');

  // Modals
  const [workItemModalOpen, setWorkItemModalOpen] = useState(false);
  const [editingWorkItem, setEditingWorkItem] = useState<WorkItem | null>(null);
  const [defaultModalProjectId, setDefaultModalProjectId] = useState('');
  const [savingWorkItem, setSavingWorkItem] = useState(false);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [savingProject, setSavingProject] = useState(false);

  // Action pending states
  const [sendingItemId, setSendingItemId] = useState<string | null>(null);
  const [sendingBatch, setSendingBatch] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [testingChannel, setTestingChannel] = useState<NotificationChannel | null>(null);
  const [lastTestPreview, setLastTestPreview] = useState<{
    channel: NotificationChannel;
    preview: string;
    detail: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (tone: ToastState['tone'], message: string) => {
    setToast({ tone, message });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Auth subscription
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setProjects([]);
        setWorkItems([]);
        setNotificationLogs([]);
        setChannelStatus(null);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // Ensure profile + fetch server channel readiness when user signs in
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !user || !uid) return;
    let cancelled = false;
    setDataLoading(true);

    void (async () => {
      try {
        const ensured = await ensureUserProfile(user);
        if (!cancelled) setProfile(ensured);
      } catch (err) {
        console.error('Failed to ensure profile:', err);
      }
      try {
        const status = await fetchChannelStatus(user);
        if (!cancelled) setChannelStatus(status);
      } catch {
        // Non-fatal if status check fails briefly
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, uid]);

  // Real-time bounded Firestore listeners gated strictly on authReady & uid
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
    );

    const projectsQuery = query(
      collection(db, 'projects'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubProjects = onSnapshot(
      projectsQuery,
      (snap) => {
        const list: Project[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Project, 'id'>),
        }));
        list.sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
        setProjects(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'projects')
    );

    const itemsQuery = query(
      collection(db, 'workItems'),
      where('ownerId', '==', uid),
      limit(150)
    );
    const unsubItems = onSnapshot(
      itemsQuery,
      (snap) => {
        const list: WorkItem[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WorkItem, 'id'>),
        }));
        setWorkItems(list);
        setDataLoading(false);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'workItems')
    );

    const logsQuery = query(
      collection(db, 'notificationLogs'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        const list: NotificationLog[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NotificationLog, 'id'>),
        }));
        list.sort((a, b) => (b.sentAt?.toMillis() ?? 0) - (a.sentAt?.toMillis() ?? 0));
        setNotificationLogs(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'notificationLogs')
    );

    return () => {
      unsubProfile();
      unsubProjects();
      unsubItems();
      unsubLogs();
    };
  }, [authReady, uid]);

  const dueCount = useMemo(() => {
    const leadDays = profile?.remindBeforeDays ?? 2;
    return workItems.filter((item) => isItemDueForAlert(item, leadDays)).length;
  }, [workItems, profile?.remindBeforeDays]);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `ไม่สามารถเข้าสู่ระบบได้: ${err.message}`
          : 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSaveWorkItem = async (values: WorkItemFormValues) => {
    if (!uid) return;
    setSavingWorkItem(true);
    try {
      if (editingWorkItem) {
        await updateWorkItem(editingWorkItem.id, values);
        showToast('success', 'อัปเดตข้อมูลงานเรียบร้อยแล้ว');
      } else {
        await createWorkItem(uid, values);
        showToast('success', 'เพิ่มรายการงานใหม่เรียบร้อยแล้ว');
      }
      setWorkItemModalOpen(false);
      setEditingWorkItem(null);
    } catch {
      showToast('error', 'ไม่สามารถบันทึกข้อมูลงานได้ กรุณาตรวจสอบข้อมูลอีกครั้ง');
    } finally {
      setSavingWorkItem(false);
    }
  };

  const handleSaveProject = async (values: ProjectFormValues) => {
    if (!uid) return;
    setSavingProject(true);
    try {
      if (editingProject) {
        await updateProject(editingProject.id, values);
        showToast('success', 'อัปเดตข้อมูลโปรเจกต์เรียบร้อยแล้ว');
      } else {
        await createProject(uid, values);
        showToast('success', 'สร้างโปรเจกต์ใหม่เรียบร้อยแล้ว');
      }
      setProjectModalOpen(false);
      setEditingProject(null);
    } catch {
      showToast('error', 'ไม่สามารถบันทึกโปรเจกต์ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setSavingProject(false);
    }
  };

  const handleQuickStatusChange = async (
    item: WorkItem,
    nextStatus: Exclude<WorkItemStatus, 'archived'>
  ) => {
    try {
      await quickUpdateWorkItemStatus(item.id, nextStatus, item.progress);
      showToast('success', `อัปเดตสถานะ "${item.title}" แล้ว`);
    } catch {
      showToast('error', 'ไม่สามารถเปลี่ยนสถานะงานได้');
    }
  };

  const handleSendItemReminder = async (item: WorkItem) => {
    if (!user || !profile) return;
    const channelsToSend: Array<{ channel: NotificationChannel; recipient: string }> = [];

    if (item.notifyEmail && profile.notifyEmail.trim()) {
      channelsToSend.push({ channel: 'email', recipient: profile.notifyEmail.trim() });
    }
    if (item.notifyLine && profile.lineTargetId.trim()) {
      channelsToSend.push({ channel: 'line', recipient: profile.lineTargetId.trim() });
    }

    if (channelsToSend.length === 0) {
      showToast(
        'info',
        'กรุณาตั้งค่าอีเมลผู้รับหรือ LINE User ID ในหน้า "ระบบแจ้งเตือน" ก่อนส่งข้อความ'
      );
      setActiveTab('notifications');
      return;
    }

    setSendingItemId(item.id);
    try {
      const projectName = item.projectId ? projectMap.get(item.projectId)?.name ?? '' : '';
      let sentReal = 0;
      let simulated = 0;
      for (const target of channelsToSend) {
        const res = await sendNotificationAndLog({
          user,
          channel: target.channel,
          recipient: target.recipient,
          workItem: item,
          projectName,
        });
        if (res.deliveryStatus === 'sent') sentReal += 1;
        else if (res.deliveryStatus === 'simulated') simulated += 1;
      }

      if (sentReal > 0) {
        showToast('success', `ส่งแจ้งเตือนจริงสำหรับ "${item.title}" แล้ว (${sentReal} ช่องทาง)`);
      } else if (simulated > 0) {
        showToast(
          'info',
          `บันทึกการจำลองแจ้งเตือนสำหรับ "${item.title}" แล้ว (${simulated} ช่องทาง) — ดูรายละเอียดได้ในประวัติแจ้งเตือน`
        );
      } else {
        showToast('error', 'ส่งแจ้งเตือนไม่สำเร็จ กรุณาตรวจสอบประวัติการส่ง');
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างส่งแจ้งเตือน');
    } finally {
      setSendingItemId(null);
    }
  };

  const handleDispatchBatchDue = async (dueItems: WorkItem[]) => {
    if (!user || !profile) return;
    const emailTarget = profile.enableEmailAlerts ? profile.notifyEmail.trim() : '';
    const lineTarget = profile.enableLineAlerts ? profile.lineTargetId.trim() : '';
    if (!emailTarget && !lineTarget) {
      showToast('info', 'กรุณาเปิดใช้งานและตั้งค่าอีเมลหรือ LINE ในหน้า "ระบบแจ้งเตือน" ก่อนส่ง');
      setActiveTab('notifications');
      return;
    }

    setSendingBatch(true);
    try {
      let count = 0;
      for (const item of dueItems.slice(0, 10)) {
        const projectName = item.projectId ? projectMap.get(item.projectId)?.name ?? '' : '';
        if (item.notifyEmail && emailTarget) {
          await sendNotificationAndLog({
            user,
            channel: 'email',
            recipient: emailTarget,
            workItem: item,
            projectName,
          });
          count += 1;
        }
        if (item.notifyLine && lineTarget) {
          await sendNotificationAndLog({
            user,
            channel: 'line',
            recipient: lineTarget,
            workItem: item,
            projectName,
          });
          count += 1;
        }
      }
      if (count === 0) {
        showToast('info', 'ไม่มีรายการในคิวที่เปิดแจ้งเตือนตรงกับช่องทางที่คุณตั้งค่าไว้');
      } else {
        showToast('success', `ส่งแจ้งเตือนกำหนดส่งเรียบร้อยแล้วทั้งหมด ${count} รายการ`);
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'ไม่สามารถส่งแจ้งเตือนแบบกลุ่มได้');
    } finally {
      setSendingBatch(false);
    }
  };

  const handleSendTest = async (channel: NotificationChannel, recipient: string) => {
    if (!user) return;
    setTestingChannel(channel);
    try {
      const result = await sendNotificationAndLog({
        user,
        channel,
        recipient,
        overrideTitle: 'ทดสอบระบบแจ้งเตือนกำหนดส่ง (ตามงาน)',
        overrideItemType: 'test',
        overridePriority: 'high',
        overrideDueDate: new Date().toISOString().slice(0, 10),
        note: 'ข้อความทดสอบการเชื่อมต่อช่องทางแจ้งเตือนกำหนดส่งจากระบบตามงาน',
      });
      setLastTestPreview({
        channel,
        preview: result.messagePreview,
        detail: result.detail,
      });
      showToast(
        result.deliveryStatus === 'sent'
          ? 'success'
          : result.deliveryStatus === 'failed'
            ? 'error'
            : 'info',
        result.detail
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'ทดสอบส่งแจ้งเตือนไม่สำเร็จ');
    } finally {
      setTestingChannel(null);
    }
  };

  const handleSeedDemo = async () => {
    if (!uid || !profile || profile.seededDemo) return;
    setSeedingDemo(true);
    try {
      await seedDemoWorkspace(uid, profile.displayName || 'คุณ');
      showToast('success', 'สร้างข้อมูลตัวอย่าง 2 โปรเจกต์ และ 6 รายการเรียบร้อยแล้ว');
    } catch {
      showToast('error', 'ไม่สามารถสร้างข้อมูลตัวอย่างได้');
    } finally {
      setSeedingDemo(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <p className="text-sm text-slate-500">กำลังเชื่อมต่อพื้นที่ทำงาน...</p>
      </div>
    );
  }

  if (!user) {
    return <SignInView onSignIn={handleSignIn} loading={signingIn} error={authError} />;
  }

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'dashboard', label: 'แดชบอร์ดสรุปสถานะ', icon: LayoutDashboard },
    {
      id: 'tasks',
      label: 'งานและกิจกรรม',
      icon: CheckSquare,
      count: workItems.filter((w) => w.status !== 'archived' && w.status !== 'done').length,
    },
    {
      id: 'projects',
      label: 'โปรเจกต์ทั้งหมด',
      icon: FolderKanban,
      count: projects.filter((p) => p.status !== 'archived').length,
    },
    {
      id: 'notifications',
      label: 'แจ้งเตือนอีเมลและ LINE',
      icon: Bell,
      count: dueCount,
    },
  ];

  const pageMeta: Record<NavTab, { breadcrumb: string; title: string }> = {
    dashboard: { breadcrumb: 'ตามงาน / ภาพรวม', title: 'แดชบอร์ดสรุปสถานะการทำงาน' },
    tasks: { breadcrumb: 'ตามงาน / รายการทั้งหมด', title: 'ติดตามงานและกิจกรรมที่ได้รับมอบหมาย' },
    projects: { breadcrumb: 'ตามงาน / โครงการ', title: 'บริหารโปรเจกต์' },
    notifications: {
      breadcrumb: 'ตามงาน / การแจ้งเตือน',
      title: 'ระบบแจ้งเตือนกำหนดส่งผ่านอีเมลและ LINE',
    },
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            ตามงาน
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1" aria-label="เมนูหลัก">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`text-xs font-mono tabular-nums shrink-0 ${
                      item.id === 'notifications' && dueCount > 0
                        ? 'text-amber-700 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="mb-3 px-2">
            <p className="text-sm font-medium text-slate-900 truncate">
              {profile?.displayName || user.displayName || 'ผู้ใช้งาน'}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] bg-white border-r border-slate-200 flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-lg font-bold tracking-tight text-slate-900">ตามงาน</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="ปิดเมนู"
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-teal-50 text-teal-800' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className="text-xs font-mono tabular-nums text-slate-400">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                ออกจากระบบ
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar: Contextual breadcrumb on left, 1 primary CTA on right */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="เปิดเมนูนำทาง"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-medium text-slate-500 truncate">
              {pageMeta[activeTab].breadcrumb}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingWorkItem(null);
              setDefaultModalProjectId('');
              setWorkItemModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            เพิ่มงานใหม่
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-7 max-w-[1280px] w-full mx-auto">
          {toast && (
            <div
              role="status"
              className={`mb-6 px-4 py-3 rounded-lg border text-sm flex items-center justify-between gap-4 ${
                toast.tone === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : toast.tone === 'error'
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : 'bg-slate-100 border-slate-300 text-slate-800'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="ปิดข้อความแจ้งเตือน"
                className="text-current opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {pageMeta[activeTab].title}
            </h1>
          </div>

          {activeTab === 'dashboard' && (
            <DashboardView
              profile={profile}
              projects={projects}
              workItems={workItems}
              loading={dataLoading}
              sendingItemId={sendingItemId}
              sendingBatch={sendingBatch}
              seedingDemo={seedingDemo}
              onOpenNewItem={() => {
                setEditingWorkItem(null);
                setDefaultModalProjectId('');
                setWorkItemModalOpen(true);
              }}
              onEditItem={(item) => {
                setEditingWorkItem(item);
                setWorkItemModalOpen(true);
              }}
              onSelectProject={(projectId) => {
                setSelectedProjectFilter(projectId);
                setActiveTab('tasks');
              }}
              onSendReminder={(item) => void handleSendItemReminder(item)}
              onDispatchAllDue={(items) => void handleDispatchBatchDue(items)}
              onSeedDemo={() => void handleSeedDemo()}
              onNavigateNotifications={() => setActiveTab('notifications')}
            />
          )}

          {activeTab === 'tasks' && (
            <WorkItemsView
              projects={projects}
              workItems={workItems}
              selectedProjectFilter={selectedProjectFilter}
              sendingItemId={sendingItemId}
              onChangeProjectFilter={setSelectedProjectFilter}
              onOpenNewItem={(defaultProj) => {
                setEditingWorkItem(null);
                setDefaultModalProjectId(defaultProj ?? '');
                setWorkItemModalOpen(true);
              }}
              onEditItem={(item) => {
                setEditingWorkItem(item);
                setWorkItemModalOpen(true);
              }}
              onQuickStatusChange={(item, nextStatus) =>
                void handleQuickStatusChange(item, nextStatus)
              }
              onSendReminder={(item) => void handleSendItemReminder(item)}
              onArchiveItem={(item) => {
                void (async () => {
                  try {
                    await archiveWorkItem(item.id);
                    showToast('info', `เก็บ "${item.title}" เข้าคลังแล้ว`);
                  } catch {
                    showToast('error', 'ไม่สามารถเก็บรายการเข้าคลังได้');
                  }
                })();
              }}
              onDeleteItem={(item) => {
                void (async () => {
                  try {
                    await deleteWorkItem(item.id);
                    showToast('info', `ลบ "${item.title}" แล้ว`);
                  } catch {
                    showToast('error', 'ไม่สามารถลบรายการได้');
                  }
                })();
              }}
            />
          )}

          {activeTab === 'projects' && (
            <ProjectsView
              projects={projects}
              workItems={workItems}
              onOpenNewProject={() => {
                setEditingProject(null);
                setProjectModalOpen(true);
              }}
              onEditProject={(project) => {
                setEditingProject(project);
                setProjectModalOpen(true);
              }}
              onSelectProjectTasks={(projectId) => {
                setSelectedProjectFilter(projectId);
                setActiveTab('tasks');
              }}
              onArchiveProject={(project) => {
                void (async () => {
                  try {
                    await archiveProject(project.id);
                    showToast('info', `เก็บโปรเจกต์ "${project.name}" เข้าคลังแล้ว`);
                  } catch {
                    showToast('error', 'ไม่สามารถเก็บโปรเจกต์เข้าคลังได้');
                  }
                })();
              }}
              onDeleteProject={(project, linkedIds) => {
                void (async () => {
                  try {
                    await deleteProjectAndUnlinkItems(project.id, linkedIds);
                    if (selectedProjectFilter === project.id) setSelectedProjectFilter('');
                    showToast('info', `ลบโปรเจกต์ "${project.name}" เรียบร้อยแล้ว`);
                  } catch {
                    showToast('error', 'ไม่สามารถลบโปรเจกต์ได้');
                  }
                })();
              }}
            />
          )}

          {activeTab === 'notifications' && (
            <NotificationsView
              profile={profile}
              channelStatus={channelStatus}
              logs={notificationLogs}
              savingPrefs={savingPrefs}
              testingChannel={testingChannel}
              lastTestPreview={lastTestPreview}
              onSavePreferences={async (values) => {
                if (!uid) return;
                setSavingPrefs(true);
                try {
                  await updateUserPreferences(uid, values);
                  showToast('success', 'บันทึกการตั้งค่าการแจ้งเตือนแล้ว');
                } catch {
                  showToast('error', 'ไม่สามารถบันทึกการตั้งค่าได้');
                } finally {
                  setSavingPrefs(false);
                }
              }}
              onSendTest={handleSendTest}
              onDeleteLog={(logId) => {
                void (async () => {
                  try {
                    await deleteNotificationLog(logId);
                  } catch {
                    showToast('error', 'ไม่สามารถลบประวัติได้');
                  }
                })();
              }}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <WorkItemModal
        open={workItemModalOpen}
        editingItem={editingWorkItem}
        projects={projects}
        defaultProjectId={defaultModalProjectId}
        defaultAssigneeName={profile?.displayName || user.displayName || ''}
        defaultLeadDays={profile?.remindBeforeDays ?? 2}
        defaultEnableEmail={profile?.enableEmailAlerts ?? true}
        defaultEnableLine={profile?.enableLineAlerts ?? false}
        submitting={savingWorkItem}
        onClose={() => {
          setWorkItemModalOpen(false);
          setEditingWorkItem(null);
        }}
        onSubmit={handleSaveWorkItem}
      />

      <ProjectModal
        open={projectModalOpen}
        editingProject={editingProject}
        submitting={savingProject}
        onClose={() => {
          setProjectModalOpen(false);
          setEditingProject(null);
        }}
        onSubmit={handleSaveProject}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
