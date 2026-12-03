import { ArrowUpDown, CheckCircle2, Circle, Clock } from 'lucide-react';
import { useState } from 'react';
import { TaskItem, TaskPriority, TaskStatus } from '../types';
import {
  formatThaiDate,
  getPriorityTextClass,
  getStatusTextClass,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from '../utils/formatters';

interface TableViewProps {
  tasks: TaskItem[];
  onSelectTask: (task: TaskItem) => void;
  onToggleTaskDone: (task: TaskItem) => void;
  onResetFilters: () => void;
}

type SortKey = 'id' | 'title' | 'status' | 'priority' | 'dueDate';

export function TableView({
  tasks,
  onSelectTask,
  onToggleTaskDone,
  onResetFilters,
}: TableViewProps) {
  const [sortKey, setSortKey] = useState<SortKey>('dueDate');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const priorityRank: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
  const statusRank: Record<TaskStatus, number> = { todo: 0, in_progress: 1, done: 2 };

  const sortedTasks = [...tasks].sort((a, b) => {
    let cmp = 0;
    switch (sortKey) {
      case 'id':
        cmp = a.id.localeCompare(b.id);
        break;
      case 'title':
        cmp = a.title.localeCompare(b.title, 'th');
        break;
      case 'status':
        cmp = statusRank[a.status] - statusRank[b.status];
        break;
      case 'priority':
        cmp = priorityRank[a.priority] - priorityRank[b.priority];
        break;
      case 'dueDate':
      default:
        cmp = a.dueDate.localeCompare(b.dueDate);
        break;
    }
    return sortAsc ? cmp : -cmp;
  });

  const statusIcon = (status: TaskStatus) => {
    if (status === 'done') return <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    if (status === 'in_progress') return <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    return <Circle className="w-4 h-4 text-slate-400" />;
  };

  if (sortedTasks.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
          ไม่พบรายการงานที่ตรงกับเงื่อนไข
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          ลองปรับคำค้นหาหรือล้างตัวกรองเพื่อดูงานทั้งหมดในโปรเจกต์
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 px-4 py-2 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors"
        >
          ล้างตัวกรองทั้งหมด
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-xs font-medium text-slate-500 dark:text-slate-400">
              <th className="py-3 pl-4 pr-2 w-10">
                <span className="sr-only">สถานะเสร็จสิ้น</span>
              </th>
              <th className="py-3 px-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('id')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>รหัส</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-3 min-w-[240px]">
                <button
                  type="button"
                  onClick={() => handleSort('title')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>ชื่องาน</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-3 whitespace-nowrap">หมวดหมู่</th>
              <th className="py-3 px-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('status')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>สถานะ</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('priority')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>ความสำคัญ</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-3 whitespace-nowrap">ผู้รับผิดชอบ</th>
              <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('dueDate')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>กำหนดส่ง</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {sortedTasks.map((task) => {
              const completedSub = task.subtasks.filter((s) => s.completed).length;
              return (
                <tr
                  key={task.id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-2.5 pl-4 pr-2">
                    <button
                      type="button"
                      onClick={() => onToggleTaskDone(task)}
                      aria-label={`สลับสถานะเสร็จสิ้นของ ${task.title}`}
                      className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
                    >
                      {statusIcon(task.status)}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {task.id}
                  </td>
                  <td className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className="text-left font-medium text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors focus-visible:outline-none focus-visible:underline"
                    >
                      <span className={task.status === 'done' ? 'line-through text-slate-400 dark:text-slate-500' : ''}>
                        {task.title}
                      </span>
                    </button>
                    {task.subtasks.length > 0 && (
                      <span className="ml-2 font-mono text-xs tabular-nums text-slate-400">
                        ({completedSub}/{task.subtasks.length})
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {task.category}
                  </td>
                  <td className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap ${getStatusTextClass(task.status)}`}>
                    {STATUS_LABELS[task.status]}
                  </td>
                  <td className={`py-2.5 px-3 text-xs font-medium whitespace-nowrap ${getPriorityTextClass(task.priority)}`}>
                    {PRIORITY_LABELS[task.priority]}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {task.assignee}
                  </td>
                  <td className="py-2.5 pl-3 pr-5 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {formatThaiDate(task.dueDate)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
