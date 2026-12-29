import React from 'react';
import {
  ChevronDown,
  Eye,
  EyeOff,
  FileText,
  Grid3x3,
  ImagePlus,
  Maximize2,
  Moon,
  Redo2,
  Shield,
  SlidersHorizontal,
  Sun,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ProjectMeta } from '../types';

interface TopBarProps {
  meta: ProjectMeta;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  hasBackground: boolean;
  isDark: boolean;
  onOpenProjects: () => void;
  onOpenBackground: () => void;
  onOpenReport: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  onToggleMeta: (key: 'showFov' | 'wallOcclusion' | 'showGrid') => void;
  onToggleTheme: () => void;
  onToggleMobileInspector: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  meta,
  zoom,
  canUndo,
  canRedo,
  hasBackground,
  isDark,
  onOpenProjects,
  onOpenBackground,
  onOpenReport,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onFitView,
  onToggleMeta,
  onToggleTheme,
  onToggleMobileInspector,
}) => {
  return (
    <header className="no-print h-14 shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 flex items-center justify-between gap-4 z-30">
      {/* Zone 1: Brand & Project Selector */}
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          دیدنقشه
        </span>
        <span className="h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0" aria-hidden="true" />
        <button
          onClick={onOpenProjects}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 min-w-0 max-w-[180px] sm:max-w-[240px] cursor-pointer transition-colors"
          title="مدیریت و تغییر پروژه"
        >
          <span className="truncate">{meta.name}</span>
          <ChevronDown className="w-4 h-4 shrink-0 text-slate-400" />
        </button>
      </div>

      {/* Zone 2: Drafting quick actions (desktop / tablet) */}
      <div className="hidden lg:flex items-center gap-1">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
          title="واگرد (Ctrl+Z)"
          aria-label="واگرد"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className="p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
          title="ازنو (Ctrl+Y)"
          aria-label="ازنو"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <span className="mx-1.5 h-5 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />

        <button
          onClick={onZoomOut}
          className="p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          title="کوچک‌نمایی"
          aria-label="کوچک‌نمایی"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="w-12 text-center text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 select-none">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={onZoomIn}
          className="p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          title="بزرگ‌نمایی"
          aria-label="بزرگ‌نمایی"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={onFitView}
          className="p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          title="تنظیم نما روی کل نقشه"
          aria-label="تنظیم نما"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        <span className="mx-1.5 h-5 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />

        <button
          onClick={() => onToggleMeta('showGrid')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            meta.showGrid
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title="نمایش یا مخفی کردن شبکه متری"
        >
          <Grid3x3 className="w-3.5 h-3.5" />
          شبکه
        </button>
        <button
          onClick={() => onToggleMeta('showFov')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            meta.showFov
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title="نمایش محدوده دید دوربین‌ها"
        >
          {meta.showFov ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          زاویه دید
        </button>
        <button
          onClick={() => onToggleMeta('wallOcclusion')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            meta.wallOcclusion
              ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title="محاسبه نقاط کور پشت دیوارها و ستون‌ها"
        >
          <Shield className="w-3.5 h-3.5" />
          سایه دیوار
        </button>
      </div>

      {/* Zone 3: Background photo, theme, mobile inspector & Primary Report CTA */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="lg:hidden p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
          aria-label="واگرد"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={onOpenBackground}
          className={`p-2 rounded-md transition-colors cursor-pointer ${
            hasBackground
              ? 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title="بارگذاری عکس نقشه یا کروکی پس‌زمینه"
          aria-label="تصویر پس‌زمینه"
        >
          <ImagePlus className="w-4 h-4" />
        </button>
        <button
          onClick={onToggleTheme}
          className="p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title={isDark ? 'حالت روز' : 'حالت شب'}
          aria-label="تغییر تم"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
        <button
          onClick={onToggleMobileInspector}
          className="xl:hidden p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="تنظیمات و مشخصات"
          aria-label="مشخصات"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
        <button
          onClick={onOpenReport}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <FileText className="w-4 h-4" />
          <span className="hidden sm:inline">گزارش و خروجی</span>
          <span className="sm:hidden">خروجی</span>
        </button>
      </div>
    </header>
  );
};
