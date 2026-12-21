import { useState } from 'react';
import { ArrowRight, Bell, CheckSquare, FolderKanban } from 'lucide-react';

interface SignInViewProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

export function SignInView({ onSignIn, loading, error }: SignInViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left column: Primary editorial sign-in */}
      <div className="lg:col-span-7 flex flex-col justify-between px-8 py-10 md:px-16 md:py-14 bg-white border-b lg:border-b-0 lg:border-r border-slate-200">
        <header className="flex items-center justify-between gap-8">
          <span className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            ตามงาน
          </span>
          <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            ระบบติดตามงาน กิจกรรม และโปรเจกต์
          </span>
        </header>

        <main className="my-12 max-w-xl">
          <p className="text-sm font-medium text-teal-700 mb-3">
            ศูนย์รวมการติดตามงานและกำหนดส่ง
          </p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 leading-tight mb-5">
            บริหารงานที่ได้รับมอบหมายและทุกโปรเจกต์ให้ครบกำหนดส่งอย่างเป็นระบบ
          </h1>
          <p className="text-base text-slate-600 leading-relaxed mb-8">
            ติดตามสถานะงาน กิจกรรมจากผู้มอบหมาย และความคืบหน้ารายโปรเจกต์ในหน้าจอเดียว
            พร้อมระบบแจ้งเตือนกำหนดส่งผ่านอีเมลและ LINE ก่อนถึงวันครบกำหนด
          </p>

          <div className="space-y-4 border-t border-b border-slate-200 py-6 mb-8">
            <div className="flex items-start gap-3">
              <CheckSquare className="w-4 h-4 text-teal-700 mt-1 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  แยกประเภทงาน กิจกรรมที่ได้รับมอบหมาย และเป้าหมายสำคัญ
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  ระบุผู้มอบหมาย ผู้รับผิดชอบ ระดับความสำคัญ และความคืบหน้าได้ละเอียด
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FolderKanban className="w-4 h-4 text-teal-700 mt-1 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  แดชบอร์ดสรุปสถานะและอัตราความสำเร็จแบบเรียลไทม์
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  เห็นภาพรวมงานที่เลยกำหนด ใกล้ครบกำหนด และความคืบหน้าของแต่ละโปรเจกต์ทันที
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Bell className="w-4 h-4 text-teal-700 mt-1 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  ระบบแจ้งเตือนกำหนดส่งผ่านอีเมลและ LINE พร้อมประวัติการส่ง
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  ตั้งค่าระยะเวลาแจ้งเตือนล่วงหน้าและส่งแจ้งเตือนงานเร่งด่วนได้ในคลิกเดียว
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={() => void onSignIn()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <span>{loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <p className="text-xs text-slate-500 mt-3">
            ข้อมูลงานและโปรเจกต์ของคุณจะถูกจัดเก็บแยกเป็นส่วนตัวบนคลาวด์อย่างปลอดภัย
          </p>
        </main>

        <footer className="text-xs text-slate-400">
          ตามงาน · แพลตฟอร์มบริหารงานและแจ้งเตือนกำหนดส่ง
        </footer>
      </div>

      {/* Right column: Architectural workspace photography */}
      <div className="lg:col-span-5 relative min-h-[300px] lg:min-h-full bg-slate-900 overflow-hidden">
        {!imgFailed ? (
          <img
            src="/src/assets/images/signin_workspace_cover_1797840554936.jpg"
            alt="โต๊ะทำงานสไตล์โมเดิร์นสำหรับการวางแผนและติดตามโปรเจกต์"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-teal-950 flex items-center justify-center p-12">
            <div className="text-center">
              <p className="text-2xl font-semibold text-white">ตามงาน</p>
              <p className="text-sm text-slate-300 mt-2">
                จัดการงาน กิจกรรม และกำหนดส่งอย่างเป็นระบบ
              </p>
            </div>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
        <div className="absolute bottom-8 left-8 right-8 text-white">
          <p className="text-xs text-slate-200 mb-1.5">
            ครบทุกกำหนดส่ง · ไม่พลาดงานสำคัญ
          </p>
          <p className="text-lg font-semibold leading-snug">
            ติดตามความคืบหน้าและรับแจ้งเตือนล่วงหน้าทั้งทางอีเมลและ LINE
          </p>
        </div>
      </div>
    </div>
  );
}
