import { TaskPriority, TaskStatus, WorkspaceView } from '../types';

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'รอดำเนินการ',
  in_progress: 'กำลังดำเนินการ',
  done: 'เสร็จสิ้น',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'สำคัญมาก',
  medium: 'ปานกลาง',
  low: 'ปกติ',
};

export const VIEW_LABELS: Record<WorkspaceView, string> = {
  overview: 'ภาพรวมโปรเจกต์',
  board: 'บอร์ดงาน',
  table: 'รายการงาน',
  notes: 'บันทึกโปรเจกต์',
};

const THAI_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export function formatThaiDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (Number.isNaN(year) || Number.isNaN(day) || !THAI_MONTHS[monthIdx]) {
    return isoDate;
  }
  const buddhistYear = (year + 543).toString().slice(-2);
  return `${day} ${THAI_MONTHS[monthIdx]} ${buddhistYear}`;
}

export function getStatusTextClass(status: TaskStatus): string {
  switch (status) {
    case 'done':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'in_progress':
      return 'text-amber-700 dark:text-amber-400';
    case 'todo':
    default:
      return 'text-slate-600 dark:text-slate-400';
  }
}

export function getPriorityTextClass(priority: TaskPriority): string {
  switch (priority) {
    case 'high':
      return 'text-red-700 dark:text-red-400';
    case 'medium':
      return 'text-amber-700 dark:text-amber-400';
    case 'low':
    default:
      return 'text-slate-600 dark:text-slate-400';
  }
}
