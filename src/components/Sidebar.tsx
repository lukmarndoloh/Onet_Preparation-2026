import {
  FileText,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import { ProjectItem, TaskItem, WorkspaceView } from '../types';

interface SidebarProps {
  projects: ProjectItem[];
  tasks: TaskItem[];
  activeProjectId: string;
  activeView: WorkspaceView;
  theme: 'light' | 'dark';
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectProject: (id: string) => void;
  onSelectView: (view: WorkspaceView) => void;
  onOpenNewProject: () => void;
  onToggleTheme: () => void;
  onResetDemo: () => void;
}

const NAV_ITEMS: { id: WorkspaceView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'ภาพรวม', icon: LayoutDashboard },
  { id: 'board', label: 'บอร์ดงาน', icon: FolderKanban },
  { id: 'table', label: 'รายการงาน', icon: ListTodo },
  { id: 'notes', label: 'บันทึกโปรเจกต์', icon: FileText },
];

export function Sidebar({
  projects,
  tasks,
  activeProjectId,
  activeView,
  theme,
  mobileOpen,
  onCloseMobile,
  onSelectProject,
  onSelectView,
  onOpenNewProject,
  onToggleTheme,
  onResetDemo,
}: SidebarProps) {
  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="flex flex-col gap-6 p-5 overflow-y-auto">
        <div className="flex items-center justify-between">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              onSelectView('overview');
              onCloseMobile();
            }}
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            Workboard
          </a>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="ปิดเมนู"
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="มุมมองหลัก" className="flex flex-col gap-1">
          <p className="px-3 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            มุมมองทำงาน
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-5 flex flex-col gap-2">
          <div className="flex items-center justify-between px-3">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              โปรเจกต์ทั้งหมด
            </span>
            <button
              type="button"
              onClick={() => {
                onOpenNewProject();
                onCloseMobile();
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded px-1.5 py-0.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>สร้างใหม่</span>
            </button>
          </div>

          <div className="flex flex-col gap-1">
            {projects.map((project) => {
              const count = tasks.filter((t) => t.projectId === project.id).length;
              const isSelected = project.id === activeProjectId;
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(project.id);
                    onCloseMobile();
                  }}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                    isSelected
                      ? 'bg-slate-100 font-semibold text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200'
                  }`}
                >
                  <span className="truncate">{project.name}</span>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        >
          <span className="flex items-center gap-2.5">
            {theme === 'light' ? (
              <Moon className="w-4 h-4 text-slate-500" />
            ) : (
              <Sun className="w-4 h-4 text-amber-400" />
            )}
            <span>{theme === 'light' ? 'สลับเป็นโหมดมืด' : 'สลับเป็นโหมดสว่าง'}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onResetDemo}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span>รีเซ็ตข้อมูลเริ่มต้น</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
