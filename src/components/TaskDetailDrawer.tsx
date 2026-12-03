import { CheckSquare, Plus, Square, Trash2, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { TaskItem, TaskPriority, TaskStatus } from '../types';
import { formatThaiDate, STATUS_LABELS } from '../utils/formatters';

interface TaskDetailDrawerProps {
  task: TaskItem | null;
  onClose: () => void;
  onUpdateTask: (taskId: string, updates: Partial<TaskItem>) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onAddSubtask: (taskId: string, title: string) => void;
  onDeleteTask: (taskId: string) => void;
}

export function TaskDetailDrawer({
  task,
  onClose,
  onUpdateTask,
  onToggleSubtask,
  onAddSubtask,
  onDeleteTask,
}: TaskDetailDrawerProps) {
  const [newSubtask, setNewSubtask] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    setNewSubtask('');
  }, [task?.id]);

  useEffect(() => {
    if (!task) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [task, onClose]);

  if (!task) return null;

  const handleAddSubtask = (e: FormEvent) => {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    onAddSubtask(task.id, newSubtask.trim());
    setNewSubtask('');
  };

  const completedCount = task.subtasks.filter((s) => s.completed).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`รายละเอียดงาน ${task.id}`}
        className="relative z-10 w-full max-w-lg h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
              {task.id}
            </span>
            <span aria-hidden="true">·</span>
            <span>สร้างเมื่อ {formatThaiDate(task.createdAt)}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดรายละเอียดงาน"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label htmlFor="detail-title" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              ชื่องาน
            </label>
            <input
              id="detail-title"
              type="text"
              value={task.title}
              onChange={(e) => onUpdateTask(task.id, { title: e.target.value })}
              className="w-full px-3 py-2 rounded-lg font-display text-lg font-semibold bg-transparent border border-transparent hover:border-slate-200 focus:border-indigo-600 focus:bg-white dark:hover:border-slate-800 dark:focus:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              สถานะงาน
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['todo', 'in_progress', 'done'] as TaskStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onUpdateTask(task.id, { status: st })}
                  className={`py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    task.status === st
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {STATUS_LABELS[st]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="detail-priority" className="text-xs font-medium text-slate-500 dark:text-slate-400">
                ความสำคัญ
              </label>
              <select
                id="detail-priority"
                value={task.priority}
                onChange={(e) => onUpdateTask(task.id, { priority: e.target.value as TaskPriority })}
                className="h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="high">สำคัญมาก</option>
                <option value="medium">ปานกลาง</option>
                <option value="low">ปกติ</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="detail-due" className="text-xs font-medium text-slate-500 dark:text-slate-400">
                กำหนดส่ง
              </label>
              <input
                id="detail-due"
                type="date"
                value={task.dueDate}
                onChange={(e) => onUpdateTask(task.id, { dueDate: e.target.value })}
                className="h-10 px-3 rounded-lg text-sm font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="detail-category" className="text-xs font-medium text-slate-500 dark:text-slate-400">
                หมวดหมู่
              </label>
              <input
                id="detail-category"
                type="text"
                value={task.category}
                onChange={(e) => onUpdateTask(task.id, { category: e.target.value })}
                className="h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="detail-assignee" className="text-xs font-medium text-slate-500 dark:text-slate-400">
                ผู้รับผิดชอบ
              </label>
              <input
                id="detail-assignee"
                type="text"
                value={task.assignee}
                onChange={(e) => onUpdateTask(task.id, { assignee: e.target.value })}
                className="h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="detail-desc" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              รายละเอียดงาน
            </label>
            <textarea
              id="detail-desc"
              rows={4}
              value={task.description}
              onChange={(e) => onUpdateTask(task.id, { description: e.target.value })}
              placeholder="เพิ่มคำอธิบายหรือขั้นตอนการทำงาน..."
              className="w-full p-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600 resize-y"
            />
          </div>

          <div className="flex flex-col gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                รายการย่อย
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {completedCount}/{task.subtasks.length}
              </span>
            </div>

            {task.subtasks.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {task.subtasks.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onToggleSubtask(task.id, sub.id)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    {sub.completed ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span
                      className={
                        sub.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-800 dark:text-slate-200'
                      }
                    >
                      {sub.title}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleAddSubtask} className="flex items-center gap-2">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="เพิ่มรายการย่อยใหม่..."
                className="flex-1 h-9 px-3 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              <button
                type="submit"
                disabled={!newSubtask.trim()}
                className="inline-flex items-center gap-1 h-9 px-3 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>เพิ่ม</span>
              </button>
            </form>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/50">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
            >
              <Trash2 className="w-4 h-4" />
              <span>ลบงานนี้</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-600 dark:text-red-400 font-medium">
                ยืนยันการลบ?
              </span>
              <button
                type="button"
                onClick={() => {
                  onDeleteTask(task.id);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-red-600 text-white hover:bg-red-700"
              >
                ลบถาวร
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              >
                ยกเลิก
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors"
          >
            เสร็จสิ้น
          </button>
        </div>
      </aside>
    </div>
  );
}
