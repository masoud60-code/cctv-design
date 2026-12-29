import React, { useRef } from 'react';
import { ImagePlus, Lock, Trash2, Unlock, X } from 'lucide-react';
import { BackgroundImage } from '../types';

interface BackgroundModalProps {
  background: BackgroundImage | null;
  onChange: (bg: BackgroundImage | null) => void;
  onClose: () => void;
}

export const BackgroundModal: React.FC<BackgroundModalProps> = ({ background, onChange, onClose }) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const targetWidth = 560; // ~14 meters initial width on drafting grid
        const initScale = Math.min(2, Math.max(0.25, targetWidth / Math.max(1, img.naturalWidth)));
        onChange({
          dataUrl,
          opacity: 0.45,
          scale: Number(initScale.toFixed(2)),
          x: 80,
          y: 80,
          locked: false,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">عکس نقشه یا کروکی پس‌زمینه</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              عکس پلان یا کروکی دستی را زیر نقشه بگذارید و روی آن دوربین بکشید.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            className="w-full py-5 border border-dashed border-slate-300 dark:border-slate-700 hover:border-sky-500 hover:bg-sky-50/40 dark:hover:bg-sky-950/30 rounded-md flex flex-col items-center justify-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
          >
            <ImagePlus className="w-6 h-6 text-sky-600" />
            <span>{background ? 'تعویض تصویر پس‌زمینه' : 'انتخاب عکس از گالری یا کامپیوتر'}</span>
            <span className="text-xs text-slate-400">JPG, PNG یا WebP</span>
          </button>

          {background && (
            <div className="flex flex-col gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-300">شفافیت تصویر</span>
                  <span className="font-mono tabular-nums">{Math.round(background.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={background.opacity}
                  onChange={(e) => onChange({ ...background, opacity: Number(e.target.value) })}
                  className="w-full accent-sky-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-300">مقیاس (بزرگ‌نمایی تصویر)</span>
                  <span className="font-mono tabular-nums">{background.scale.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={3}
                  step={0.05}
                  value={background.scale}
                  onChange={(e) => onChange({ ...background, scale: Number(e.target.value) })}
                  className="w-full accent-sky-600"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  onClick={() => onChange({ ...background, locked: !background.locked })}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {background.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  {background.locked ? 'قفل‌شده (قابل درگ نیست)' : 'باز (قابل جابجایی با ماوس)'}
                </button>
                <button
                  onClick={() => onChange(null)}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  حذف عکس
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
