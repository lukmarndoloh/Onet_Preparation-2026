import { X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { TaskPriority, TaskStatus } from '../types';

interface TaskModalProps {
  isOpen: boolean;
  defaultStatus?: TaskStatus;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    category: string;
    assignee: string;
    dueDate: string;
    subtasks: string[];
  }) => void;
}

export function TaskModal({
  isOpen,
  defaultStatus = 'todo',
  onClose,
  onCreate,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState('พัฒนา Frontend');
  const [assignee, setAssignee] = useState('ณัฐพล ก.');
  const [dueDate, setDueDate] = useState('2026-12-10');
  const [subtaskText, setSubtaskText] = useState('');

  useEffect(() => {
    if (isOpen) {
      setStatus(defaultStatus);
    }
  }, [isOpen, defaultStatus]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const subtasks = subtaskText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    onCreate({
      title,
      description,
      status,
      priority,
      category,
      assignee,
      dueDate,
      subtasks,
    });

    setTitle('');
    setDescription('');
    setSubtaskText('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-task-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2
            id="create-task-title"
            className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            สร้างงานใหม่
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-title" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              ชื่องาน *
            </label>
            <input
              id="task-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น สร้างฟอร์มเข้าสู่ระบบและตรวจสอบข้อมูล"
              className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-desc" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              รายละเอียด
            </label>
            <textarea
              id="task-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="อธิบายขอบเขตงานหรือเกณฑ์การตรวจรับ..."
              className="w-full p-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="task-status" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                สถานะเริ่มต้น
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="todo">รอดำเนินการ</option>
                <option value="in_progress">กำลังดำเนินการ</option>
                <option value="done">เสร็จสิ้น</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="task-priority" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                ระดับความสำคัญ
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="high">สำคัญมาก</option>
                <option value="medium">ปานกลาง</option>
                <option value="low">ปกติ</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="task-category" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                หมวดหมู่
              </label>
              <input
                id="task-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="task-assignee" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                ผู้รับผิดชอบ
              </label>
              <input
                id="task-assignee"
                type="text"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="task-due" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                กำหนดส่ง
              </label>
              <input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 px-3 rounded-lg text-sm font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-subtasks" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              รายการย่อย (คั่นด้วยการขึ้นบรรทัดใหม่ ไม่บังคับ)
            </label>
            <textarea
              id="task-subtasks"
              rows={2}
              value={subtaskText}
              onChange={(e) => setSubtaskText(e.target.value)}
              placeholder="ตัวอย่าง:&#10;ออกแบบ Layout ฟอร์ม&#10;เชื่อมต่อ Validation"
              className="w-full p-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600 resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 transition-colors"
            >
              บันทึกงาน
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
