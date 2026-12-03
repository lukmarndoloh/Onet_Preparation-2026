import { ChevronRight, Menu, Plus } from 'lucide-react';
import { WorkspaceView } from '../types';
import { VIEW_LABELS } from '../utils/formatters';

interface TopBarProps {
  projectName: string;
  activeView: WorkspaceView;
  onOpenMobileMenu: () => void;
  onOpenNewTask: () => void;
}

export function TopBar({
  projectName,
  activeView,
  onOpenMobileMenu,
  onOpenNewTask,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="เปิดเมนูนำทาง"
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav aria-label="ตำแหน่งปัจจุบัน" className="flex items-center gap-1.5 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            เวิร์กสเปซ
          </span>
          <ChevronRight className="hidden sm:inline w-4 h-4 text-slate-400 shrink-0" />
          <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[160px] sm:max-w-[240px]">
            {projectName}
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            {VIEW_LABELS[activeView]}
          </span>
        </nav>
      </div>

      <button
        type="button"
        onClick={onOpenNewTask}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 active:bg-indigo-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
      >
        <Plus className="w-4 h-4 shrink-0" />
        <span>เพิ่มงานใหม่</span>
      </button>
    </header>
  );
}
