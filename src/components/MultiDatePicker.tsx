import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { FIELD_LIMITS, formatThaiDate } from '../types/work';

interface MultiDatePickerProps {
  selectedDates: string[];
  onChange: (nextDates: string[]) => void;
}

const WEEKDAY_LABELS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] as const;

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function MultiDatePicker({ selectedDates, onChange }: MultiDatePickerProps) {
  const initialDate = useMemo(() => {
    if (selectedDates.length > 0) {
      const parts = selectedDates[0].split('-').map(Number);
      if (parts.length === 3 && !parts.some((n) => Number.isNaN(n))) {
        return new Date(parts[0], parts[1] - 1, 1);
      }
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, []);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const todayIso = useMemo(() => {
    const now = new Date();
    return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const selectedSet = useMemo(() => new Set(selectedDates), [selectedDates]);

  const monthHeading = useMemo(() => {
    return new Intl.DateTimeFormat('th-TH', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(viewYear, viewMonth, 1));
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ iso: null, day: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ iso: toIsoDate(viewYear, viewMonth, day), day });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const toggleDate = (iso: string) => {
    if (selectedSet.has(iso)) {
      onChange(selectedDates.filter((d) => d !== iso));
      return;
    }
    if (selectedDates.length >= FIELD_LIMITS.maxSelectedDates) {
      return;
    }
    const next = [...selectedDates, iso].sort();
    onChange(next);
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="space-y-3">
      <div className="bg-white border border-slate-200 rounded-lg p-3.5">
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="เดือนก่อนหน้า"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold text-slate-900">{monthHeading}</span>
          <button
            type="button"
            onClick={goNextMonth}
            aria-label="เดือนถัดไป"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center mb-1">
          {WEEKDAY_LABELS.map((label) => (
            <span key={label} className="text-[11px] font-medium text-slate-400 py-1">
              {label}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((cell, idx) => {
            if (!cell.iso || cell.day === null) {
              return <div key={`empty-${idx}`} className="h-9" />;
            }
            const isSelected = selectedSet.has(cell.iso);
            const isToday = cell.iso === todayIso;
            const reachedMax =
              !isSelected && selectedDates.length >= FIELD_LIMITS.maxSelectedDates;

            return (
              <button
                key={cell.iso}
                type="button"
                disabled={reachedMax}
                onClick={() => toggleDate(cell.iso!)}
                className={`h-9 rounded-md text-xs font-mono tabular-nums font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isSelected
                    ? 'bg-teal-700 text-white hover:bg-teal-800'
                    : isToday
                      ? 'border border-teal-600 text-teal-800 hover:bg-teal-50'
                      : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {cell.day}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected dates summary list */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-600">
            วันที่เลือกไว้ (คลิกที่ปฏิทินเพื่อเพิ่มหรือยกเลิกได้สูงสุด {FIELD_LIMITS.maxSelectedDates} วัน)
          </span>
          <span className="font-mono tabular-nums font-semibold text-teal-800">
            {selectedDates.length} วัน
          </span>
        </div>

        {selectedDates.length === 0 ? (
          <p className="text-xs text-amber-700">
            กรุณาคลิกเลือกอย่างน้อย 1 วันที่บนปฏิทินด้านบน
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1">
            {selectedDates.map((iso) => (
              <button
                key={iso}
                type="button"
                onClick={() => toggleDate(iso)}
                title="คลิกเพื่อลบวันนี้ออก"
                className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-slate-800 hover:text-red-700 border-b border-slate-300 hover:border-red-400 pb-0.5 transition-colors cursor-pointer"
              >
                <span>{formatThaiDate(iso)}</span>
                <X className="w-3 h-3 text-slate-400" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
