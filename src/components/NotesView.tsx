import { useState } from 'react';
import { ProjectItem } from '../types';

interface NotesViewProps {
  project: ProjectItem;
  onSaveNotes: (projectId: string, notes: string) => void;
}

export function NotesView({ project, onSaveNotes }: NotesViewProps) {
  const [mode, setMode] = useState<'edit' | 'preview'>('preview');

  const lines = project.notes.split('\n');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            บันทึกและเอกสารโปรเจกต์
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            บันทึกขอบเขตงาน ข้อกำหนด หรือสรุปการประชุมสำหรับ {project.name} (บันทึกอัตโนมัติ)
          </p>
        </div>

        <div
          role="group"
          aria-label="โหมดเอกสาร"
          className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 self-start"
        >
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'preview'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            อ่านเอกสาร
          </button>
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'edit'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            แก้ไขบันทึก
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {mode === 'edit' ? (
          <textarea
            value={project.notes}
            onChange={(e) => onSaveNotes(project.id, e.target.value)}
            rows={16}
            placeholder="พิมพ์บันทึกโปรเจกต์ที่นี่ (รองรับหัวข้อ # และ ## รวมถึงรายการ - )..."
            className="w-full p-6 bg-transparent text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-y font-sans"
          />
        ) : (
          <article className="p-6 sm:p-8 max-w-3xl flex flex-col gap-3 min-h-[380px]">
            {project.notes.trim().length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  ยังไม่มีบันทึกสำหรับโปรเจกต์นี้
                </p>
                <button
                  type="button"
                  onClick={() => setMode('edit')}
                  className="mt-3 px-4 py-2 rounded-lg text-xs font-medium bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  เริ่มเขียนบันทึก
                </button>
              </div>
            ) : (
              lines.map((line, index) => {
                const trimmed = line.trim();
                if (trimmed === '') {
                  return <div key={index} className="h-2" />;
                }
                if (trimmed.startsWith('# ')) {
                  return (
                    <h2
                      key={index}
                      className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 pb-2 border-b border-slate-200 dark:border-slate-800"
                    >
                      {trimmed.slice(2)}
                    </h2>
                  );
                }
                if (trimmed.startsWith('## ')) {
                  return (
                    <h3
                      key={index}
                      className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 mt-3"
                    >
                      {trimmed.slice(3)}
                    </h3>
                  );
                }
                if (trimmed.startsWith('- ')) {
                  return (
                    <div key={index} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed pl-2">
                      <span className="text-slate-400 mt-0.5" aria-hidden="true">•</span>
                      <span>{trimmed.slice(2)}</span>
                    </div>
                  );
                }
                return (
                  <p key={index} className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {trimmed}
                  </p>
                );
              })
            )}
          </article>
        )}
      </div>
    </div>
  );
}
