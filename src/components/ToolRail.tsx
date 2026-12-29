import React from 'react';
import {
  Box,
  Cable,
  DoorOpen,
  Hand,
  HardDrive,
  Minus,
  MousePointer2,
  RectangleHorizontal,
  Server,
  Square,
  Type,
} from 'lucide-react';
import { ToolType } from '../types';

interface ToolItem {
  id: ToolType;
  label: string;
  group: 'nav' | 'arch' | 'cam' | 'infra';
  renderIcon: () => React.ReactNode;
}

const DomeIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9">
    <circle cx="12" cy="12" r="7.5" />
    <circle cx="12" cy="12" r="3" fill="currentColor" />
    <path d="M12 4.5 L12 2.5" strokeLinecap="round" />
  </svg>
);

const BulletIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="8" width="13" height="8" rx="1.5" />
    <path d="M16 10 L21 7.5 L21 16.5 L16 14" />
    <path d="M7 16 L7 20" />
  </svg>
);

const PtzIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
    <path d="M7 6 H17 L15 11 H9 Z" />
    <circle cx="12" cy="15" r="4.5" />
    <circle cx="12" cy="15" r="1.5" fill="currentColor" />
  </svg>
);

const FisheyeIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9">
    <circle cx="12" cy="12" r="8.5" strokeDasharray="3 2" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" />
  </svg>
);

const TOOLS: ToolItem[] = [
  { id: 'select', label: 'انتخاب', group: 'nav', renderIcon: () => <MousePointer2 className="w-[18px] h-[18px]" /> },
  { id: 'pan', label: 'حرکت', group: 'nav', renderIcon: () => <Hand className="w-[18px] h-[18px]" /> },

  { id: 'room', label: 'اتاق', group: 'arch', renderIcon: () => <Square className="w-[18px] h-[18px]" /> },
  { id: 'wall', label: 'دیوار', group: 'arch', renderIcon: () => <Minus className="w-[18px] h-[18px] -rotate-45 stroke-[2.5]" /> },
  { id: 'door', label: 'درب', group: 'arch', renderIcon: () => <DoorOpen className="w-[18px] h-[18px]" /> },
  { id: 'window', label: 'پنجره', group: 'arch', renderIcon: () => <RectangleHorizontal className="w-[18px] h-[18px]" /> },
  { id: 'pillar', label: 'ستون', group: 'arch', renderIcon: () => <Box className="w-[18px] h-[18px]" /> },

  { id: 'cam-dome', label: 'دام', group: 'cam', renderIcon: () => <DomeIcon /> },
  { id: 'cam-bullet', label: 'بولت', group: 'cam', renderIcon: () => <BulletIcon /> },
  { id: 'cam-ptz', label: 'PTZ', group: 'cam', renderIcon: () => <PtzIcon /> },
  { id: 'cam-fisheye', label: '۳۶۰°', group: 'cam', renderIcon: () => <FisheyeIcon /> },

  { id: 'nvr', label: 'NVR', group: 'infra', renderIcon: () => <HardDrive className="w-[18px] h-[18px]" /> },
  { id: 'rack', label: 'رک', group: 'infra', renderIcon: () => <Server className="w-[18px] h-[18px]" /> },
  { id: 'cable', label: 'کابل', group: 'infra', renderIcon: () => <Cable className="w-[18px] h-[18px]" /> },
  { id: 'note', label: 'متن', group: 'infra', renderIcon: () => <Type className="w-[18px] h-[18px]" /> },
];

interface ToolRailProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
}

export const ToolRail: React.FC<ToolRailProps> = ({ activeTool, onSelectTool }) => {
  const renderDesktopButton = (tool: ToolItem) => {
    const active = activeTool === tool.id;
    return (
      <button
        key={tool.id}
        onClick={() => onSelectTool(tool.id)}
        title={tool.label}
        aria-label={tool.label}
        aria-pressed={active}
        className={`w-full flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md transition-colors cursor-pointer ${
          active
            ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {tool.renderIcon()}
        <span className="text-[10.5px] font-medium leading-none whitespace-nowrap">{tool.label}</span>
      </button>
    );
  };

  return (
    <>
      {/* Desktop right-side drafting rail (RTL start edge) */}
      <aside className="no-print hidden md:flex flex-col w-[72px] shrink-0 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-1.5 gap-1 overflow-y-auto slim-scroll z-20">
        <div className="flex flex-col gap-0.5">
          {TOOLS.filter((t) => t.group === 'nav').map(renderDesktopButton)}
        </div>
        <div className="my-1 h-px bg-slate-200 dark:bg-slate-800 mx-1" />
        <div className="flex flex-col gap-0.5">
          <span className="text-[9.5px] text-center text-slate-400 dark:text-slate-500 pb-0.5">ساختار</span>
          {TOOLS.filter((t) => t.group === 'arch').map(renderDesktopButton)}
        </div>
        <div className="my-1 h-px bg-slate-200 dark:bg-slate-800 mx-1" />
        <div className="flex flex-col gap-0.5">
          <span className="text-[9.5px] text-center text-slate-400 dark:text-slate-500 pb-0.5">دوربین</span>
          {TOOLS.filter((t) => t.group === 'cam').map(renderDesktopButton)}
        </div>
        <div className="my-1 h-px bg-slate-200 dark:bg-slate-800 mx-1" />
        <div className="flex flex-col gap-0.5">
          <span className="text-[9.5px] text-center text-slate-400 dark:text-slate-500 pb-0.5">تجهیزات</span>
          {TOOLS.filter((t) => t.group === 'infra').map(renderDesktopButton)}
        </div>
      </aside>

      {/* Mobile bottom scrollable toolbar (>= 44px touch targets) */}
      <nav className="no-print md:hidden shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar z-30">
        {TOOLS.map((tool) => {
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              onClick={() => onSelectTool(tool.id)}
              aria-pressed={active}
              className={`min-w-[52px] min-h-[48px] shrink-0 flex flex-col items-center justify-center gap-1 px-2 py-1 rounded-md transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white dark:bg-sky-600'
                  : 'text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800'
              }`}
            >
              {tool.renderIcon()}
              <span className="text-[10px] font-medium leading-none whitespace-nowrap">{tool.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
