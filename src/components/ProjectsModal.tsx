import React, { useRef } from 'react';
import { Copy, FileUp, Plus, Trash2, X } from 'lucide-react';
import {
  createEmptyProject,
  createOfficeTemplate,
  createParkingTemplate,
  createShopTemplate,
} from '../constants';
import { Project } from '../types';
import { parseProjectJsonFile } from '../utils/storage';

interface ProjectsModalProps {
  projects: Project[];
  activeId: string;
  onSelectProject: (id: string) => void;
  onCreateProject: (project: Project) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onClose: () => void;
}

export const ProjectsModal: React.FC<ProjectsModalProps> = ({
  projects,
  activeId,
  onSelectProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await parseProjectJsonFile(file);
    if (parsed) {
      onCreateProject(parsed);
      onClose();
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">پروژه‌های بازدید</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              تمام نقشه‌ها به صورت خودکار روی همین دستگاه ذخیره می‌شوند.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto slim-scroll flex flex-col gap-5">
          {/* Quick Start Templates */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">شروع پروژه جدید</h3>
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 text-xs text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                ورود فایل JSON
              </button>
              <input ref={fileRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                onClick={() => {
                  onCreateProject(createEmptyProject());
                  onClose();
                }}
                className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-md border border-slate-200 dark:border-slate-700 hover:border-sky-500 hover:bg-sky-50/50 dark:hover:bg-sky-950/30 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4 text-sky-600" />
                صفحه خالی
              </button>
              <button
                onClick={() => {
                  onCreateProject(createShopTemplate());
                  onClose();
                }}
                className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-md border border-slate-200 dark:border-slate-700 hover:border-sky-500 hover:bg-sky-50/50 dark:hover:bg-sky-950/30 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
              >
                <span>فروشگاه نمونه</span>
                <span className="text-[11px] font-normal text-slate-400">۴ دوربین</span>
              </button>
              <button
                onClick={() => {
                  onCreateProject(createOfficeTemplate());
                  onClose();
                }}
                className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-md border border-slate-200 dark:border-slate-700 hover:border-sky-500 hover:bg-sky-50/50 dark:hover:bg-sky-950/30 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
              >
                <span>دفتر اداری</span>
                <span className="text-[11px] font-normal text-slate-400">۲ دوربین</span>
              </button>
              <button
                onClick={() => {
                  onCreateProject(createParkingTemplate());
                  onClose();
                }}
                className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-md border border-slate-200 dark:border-slate-700 hover:border-sky-500 hover:bg-sky-50/50 dark:hover:bg-sky-950/30 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
              >
                <span>پارکینگ / حیاط</span>
                <span className="text-[11px] font-normal text-slate-400">۳ دوربین</span>
              </button>
            </div>
          </div>

          {/* Saved Projects List */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              پروژه‌های ذخیره‌شده ({projects.length})
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
              {projects.map((p) => {
                const isActive = p.meta.id === activeId;
                return (
                  <div
                    key={p.meta.id}
                    className={`px-3.5 py-3 flex items-center justify-between gap-3 transition-colors ${
                      isActive
                        ? 'bg-sky-50/70 dark:bg-sky-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <button
                      onClick={() => {
                        onSelectProject(p.meta.id);
                        onClose();
                      }}
                      className="flex-1 text-right min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white truncate">
                        <span className="truncate">{p.meta.name}</span>
                        {isActive && (
                          <span className="text-[11px] font-normal text-sky-700 dark:text-sky-400 shrink-0">
                            · فعال
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap gap-x-2">
                        {p.meta.customer && (
                          <>
                            <span>{p.meta.customer}</span>
                            <span>·</span>
                          </>
                        )}
                        <span className="tabular-nums">{p.data.cameras.length} دوربین</span>
                        <span>·</span>
                        <span className="tabular-nums">{p.meta.date}</span>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => onDuplicateProject(p.meta.id)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded cursor-pointer"
                        title="کپی پروژه"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteProject(p.meta.id)}
                        disabled={projects.length <= 1}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        title="حذف پروژه"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
