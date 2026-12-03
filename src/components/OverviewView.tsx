import { ArrowRight, CheckCircle2, Circle, Clock, Plus } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { ProjectItem, TaskItem, TaskPriority, TaskStatus, WorkspaceView } from '../types';
import { formatThaiDate, getPriorityTextClass, PRIORITY_LABELS, STATUS_LABELS } from '../utils/formatters';

interface OverviewViewProps {
  project: ProjectItem;
  tasks: TaskItem[];
  onQuickAddTask: (title: string) => void;
  onSelectTask: (task: TaskItem) => void;
  onToggleTaskDone: (task: TaskItem) => void;
  onNavigateView: (view: WorkspaceView) => void;
}

export function OverviewView({
  project,
  tasks,
  onQuickAddTask,
  onSelectTask,
  onToggleTaskDone,
  onNavigateView,
}: OverviewViewProps) {
  const [quickTitle, setQuickTitle] = useState('');

  const totalCount = tasks.length;
  const todoCount = tasks.filter((t) => t.status === 'todo').length;
  const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length;
  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const completionPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  // Group tasks by category
  const categoryMap = new Map<string, { total: number; done: number }>();
  for (const task of tasks) {
    const current = categoryMap.get(task.category) ?? { total: 0, done: 0 };
    current.total += 1;
    if (task.status === 'done') current.done += 1;
    categoryMap.set(task.category, current);
  }
  const categories = Array.from(categoryMap.entries()).sort((a, b) => b[1].total - a[1].total);

  // Sort active tasks by priority & dueDate
  const priorityWeight: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
  const upcomingTasks = [...tasks]
    .filter((t) => t.status !== 'done')
    .sort((a, b) => {
      if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      return priorityWeight[a.priority] - priorityWeight[b.priority];
    })
    .slice(0, 6);

  const handleQuickSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    onQuickAddTask(quickTitle.trim());
    setQuickTitle('');
  };

  const statusIcon = (status: TaskStatus) => {
    if (status === 'done') return <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
    if (status === 'in_progress') return <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />;
    return <Circle className="w-4 h-4 text-slate-400 shrink-0" />;
  };

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            รายละเอียดโปรเจกต์ · เริ่มเมื่อ {formatThaiDate(project.createdAt)}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            {project.name}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            {project.description}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateView('board')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <span>เปิดบอร์ดงาน</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <section
        aria-label="สรุปสถิติงาน"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800"
      >
        <div className="p-5 flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            งานทั้งหมด
          </span>
          <span className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {totalCount}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            รายการในโปรเจกต์นี้
          </span>
        </div>

        <div className="p-5 flex flex-col gap-1 border-l border-slate-200 dark:border-slate-800 lg:border-l-0">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            รอดำเนินการ
          </span>
          <span className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {todoCount}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            พร้อมหยิบไปทำต่อ
          </span>
        </div>

        <div className="p-5 flex flex-col gap-1">
          <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
            กำลังดำเนินการ
          </span>
          <span className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {inProgressCount}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            อยู่ระหว่างพัฒนาและตรวจรับ
          </span>
        </div>

        <div className="p-5 flex flex-col gap-1 border-l border-slate-200 dark:border-slate-800 lg:border-l-0">
          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            ความคืบหน้าโดยรวม
          </span>
          <span className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {completionPct}%
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            เสร็จสิ้น {doneCount} จาก {totalCount} งาน
          </span>
        </div>
      </section>

      <form
        onSubmit={handleQuickSubmit}
        className="flex items-center gap-3 p-2 pl-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
      >
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="เพิ่มงานด่วนเข้าสู่รายการรอดำเนินการ (กด Enter เพื่อบันทึก)..."
          className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!quickTitle.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มงานด่วน</span>
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              งานที่ต้องติดตามใกล้กำหนด
            </h2>
            <button
              type="button"
              onClick={() => onNavigateView('table')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 whitespace-nowrap"
            >
              ดูทั้งหมด
            </button>
          </div>

          {upcomingTasks.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                ไม่มีงานค้างในโปรเจกต์นี้
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                งานทั้งหมดเสร็จสิ้นเรียบร้อยแล้ว หรือสามารถเพิ่มงานใหม่ได้จากช่องด้านบน
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {upcomingTasks.map((task) => (
                <div
                  key={task.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleTaskDone(task)}
                      aria-label={`ทำเครื่องหมาย ${task.title} ว่าเสร็จสิ้น`}
                      className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
                    >
                      {statusIcon(task.status)}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className="text-left min-w-0 focus-visible:outline-none focus-visible:underline"
                    >
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        <span className="font-mono tabular-nums">{task.id}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{task.category}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{STATUS_LABELS[task.status]}</span>
                      </p>
                    </button>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 text-xs">
                    <span className={`font-medium ${getPriorityTextClass(task.priority)}`}>
                      {PRIORITY_LABELS[task.priority]}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 w-20 text-right">
                      {formatThaiDate(task.dueDate)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              สัดส่วนงานตามหมวดหมู่
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {categories.length} หมวดหมู่
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>ความสำเร็จรวมของโปรเจกต์</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {completionPct}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          {categories.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              ยังไม่มีข้อมูลหมวดหมู่งาน
            </p>
          ) : (
            <div className="flex flex-col gap-3.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              {categories.map(([cat, stats]) => {
                const ratio = Math.round((stats.done / stats.total) * 100);
                return (
                  <div key={cat} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {cat}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {stats.done}/{stats.total} งาน ({ratio}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-slate-700 dark:bg-slate-300 transition-all duration-300"
                        style={{ width: `${(stats.total / Math.max(totalCount, 1)) * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
