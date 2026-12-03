import { Search, X } from 'lucide-react';
import { TaskPriority, TaskStatus } from '../types';

interface FilterToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  priorityFilter: TaskPriority | 'all';
  onPriorityChange: (value: TaskPriority | 'all') => void;
  statusFilter?: TaskStatus | 'all';
  onStatusChange?: (value: TaskStatus | 'all') => void;
  showStatusFilter?: boolean;
  totalCount: number;
  filteredCount: number;
  onResetFilters: () => void;
}

export function FilterToolbar({
  searchQuery,
  onSearchChange,
  priorityFilter,
  onPriorityChange,
  statusFilter = 'all',
  onStatusChange,
  showStatusFilter = false,
  totalCount,
  filteredCount,
  onResetFilters,
}: FilterToolbarProps) {
  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    priorityFilter !== 'all' ||
    (showStatusFilter && statusFilter !== 'all');

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-5 border-b border-slate-200 dark:border-slate-800">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ค้นหาชื่องาน รหัส หรือผู้รับผิดชอบ..."
            className="w-full h-10 pl-9 pr-8 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="ล้างคำค้นหา"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="กรองตามความสำคัญ"
          className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 self-start sm:self-auto"
        >
          {(
            [
              { id: 'all', label: 'ทุกความสำคัญ' },
              { id: 'high', label: 'สำคัญมาก' },
              { id: 'medium', label: 'ปานกลาง' },
              { id: 'low', label: 'ปกติ' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onPriorityChange(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                priorityFilter === opt.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {showStatusFilter && onStatusChange && (
          <div
            role="group"
            aria-label="กรองตามสถานะ"
            className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 self-start sm:self-auto"
          >
            {(
              [
                { id: 'all', label: 'ทุกสถานะ' },
                { id: 'todo', label: 'รอดำเนินการ' },
                { id: 'in_progress', label: 'กำลังทำ' },
                { id: 'done', label: 'เสร็จสิ้น' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onStatusChange(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                  statusFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 shrink-0">
        <span className="tabular-nums">
          แสดง {filteredCount} จาก {totalCount} งาน
        </span>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={onResetFilters}
            className="text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium whitespace-nowrap"
          >
            ล้างตัวกรอง
          </button>
        )}
      </div>
    </div>
  );
}
