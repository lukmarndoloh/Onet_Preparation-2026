import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import { DragEvent, useState } from 'react';
import { TaskItem, TaskStatus } from '../types';
import { formatThaiDate, getPriorityTextClass, PRIORITY_LABELS, STATUS_LABELS } from '../utils/formatters';

interface BoardViewProps {
  tasks: TaskItem[];
  onSelectTask: (task: TaskItem) => void;
  onMoveTask: (taskId: string, newStatus: TaskStatus) => void;
  onOpenNewTaskWithStatus: (status: TaskStatus) => void;
}

const COLUMNS: { status: TaskStatus; title: string }[] = [
  { status: 'todo', title: STATUS_LABELS.todo },
  { status: 'in_progress', title: STATUS_LABELS.in_progress },
  { status: 'done', title: STATUS_LABELS.done },
];

export function BoardView({
  tasks,
  onSelectTask,
  onMoveTask,
  onOpenNewTaskWithStatus,
}: BoardViewProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  const handleDragStart = (e: DragEvent<HTMLDivElement>, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: DragEvent<HTMLElement>, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCol !== status) setDragOverCol(status);
  };

  const handleDrop = (e: DragEvent<HTMLElement>, targetStatus: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    if (taskId) {
      onMoveTask(taskId, targetStatus);
    }
    setDraggedTaskId(null);
    setDragOverCol(null);
  };

  const getPrevStatus = (status: TaskStatus): TaskStatus | null => {
    if (status === 'in_progress') return 'todo';
    if (status === 'done') return 'in_progress';
    return null;
  };

  const getNextStatus = (status: TaskStatus): TaskStatus | null => {
    if (status === 'todo') return 'in_progress';
    if (status === 'in_progress') return 'done';
    return null;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
      {COLUMNS.map((col) => {
        const columnTasks = tasks.filter((t) => t.status === col.status);
        const isDragOver = dragOverCol === col.status;

        return (
          <section
            key={col.status}
            onDragOver={(e) => handleDragOver(e, col.status)}
            onDragLeave={() => setDragOverCol(null)}
            onDrop={(e) => handleDrop(e, col.status)}
            className={`flex flex-col gap-3 rounded-xl p-3.5 border transition-colors min-h-[320px] ${
              isDragOver
                ? 'bg-indigo-50/60 border-indigo-400 dark:bg-indigo-950/30 dark:border-indigo-500'
                : 'bg-slate-100/70 border-slate-200 dark:bg-slate-900/50 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between px-1 pb-1">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {col.title}
                </h2>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {columnTasks.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onOpenNewTaskWithStatus(col.status)}
                aria-label={`เพิ่มงานในคอลัมน์ ${col.title}`}
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {columnTasks.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ยังไม่มีงานในสถานะ{col.title}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenNewTaskWithStatus(col.status)}
                  className="mt-2 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                >
                  + เพิ่มงานใหม่
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {columnTasks.map((task) => {
                  const completedSub = task.subtasks.filter((s) => s.completed).length;
                  const totalSub = task.subtasks.length;
                  const prevStatus = getPrevStatus(task.status);
                  const nextStatus = getNextStatus(task.status);

                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDragOverCol(null);
                      }}
                      className={`group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col gap-3 cursor-grab active:cursor-grabbing hover:border-slate-300 dark:hover:border-slate-700 transition-colors ${
                        draggedTaskId === task.id ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-1.5 min-w-0 truncate">
                          <span className="font-mono tabular-nums font-medium text-slate-600 dark:text-slate-300">
                            {task.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{task.category}</span>
                        </div>
                        <span className={`font-medium shrink-0 ${getPriorityTextClass(task.priority)}`}>
                          {PRIORITY_LABELS[task.priority]}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded"
                      >
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                          {task.title}
                        </h3>
                      </button>

                      {totalSub > 0 && (
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span>รายการย่อย</span>
                            <span className="font-mono tabular-nums">
                              {completedSub}/{totalSub}
                            </span>
                          </div>
                          <div className="w-full h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-200"
                              style={{ width: `${(completedSub / totalSub) * 100}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-1.5 min-w-0 truncate">
                          <span className="truncate">{task.assignee}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums shrink-0">
                            {formatThaiDate(task.dueDate)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {prevStatus && (
                            <button
                              type="button"
                              onClick={() => onMoveTask(task.id, prevStatus)}
                              title={`ย้ายไป ${STATUS_LABELS[prevStatus]}`}
                              aria-label={`ย้ายไป ${STATUS_LABELS[prevStatus]}`}
                              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {nextStatus && (
                            <button
                              type="button"
                              onClick={() => onMoveTask(task.id, nextStatus)}
                              title={`ย้ายไป ${STATUS_LABELS[nextStatus]}`}
                              aria-label={`ย้ายไป ${STATUS_LABELS[nextStatus]}`}
                              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
