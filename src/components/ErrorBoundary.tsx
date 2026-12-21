import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิด';
    const isQuotaError = raw.toLowerCase().includes('quota exceeded');
    let friendlyMessage = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed?.error) {
        friendlyMessage = `การดำเนินการ ${parsed.operationType ?? ''} ที่ ${parsed.path ?? 'ฐานข้อมูล'} ไม่สำเร็จ: ${parsed.error}`;
      }
    } catch {
      // Keep original message
    }
    return {
      hasError: true,
      message: friendlyMessage,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-8">
            <div className="flex items-center gap-3 text-red-700 mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="text-lg font-semibold text-slate-900">
                {this.state.isQuotaError
                  ? 'โควต้าการใช้งานฐานข้อมูลรายวันเต็มแล้ว'
                  : 'ไม่สามารถโหลดข้อมูลได้ชั่วคราว'}
              </h1>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-5 break-words">
              {this.state.isQuotaError
                ? 'ระบบใช้งานโควต้า Firestore ฟรีรายวันครบแล้ว โควต้าจะรีเซ็ตในวันถัดไป (เที่ยงคืนตามเวลา Pacific)'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
