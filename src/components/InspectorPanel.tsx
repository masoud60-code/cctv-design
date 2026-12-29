import React from 'react';
import { Copy, RotateCw, Trash2, X } from 'lucide-react';
import {
  CABLE_TYPES,
  CAMERA_COLORS,
  CAMERA_PRESETS,
  LENS_OPTIONS,
  RESOLUTION_OPTIONS,
  createId,
} from '../constants';
import { CameraType, FloorPlanData, ProjectMeta, SelectedItem } from '../types';
import { distance, polylineLengthMeters } from '../utils/geometry';
import { PIXELS_PER_METER } from '../constants';

interface InspectorPanelProps {
  meta: ProjectMeta;
  data: FloorPlanData;
  selected: SelectedItem;
  onSelect: (item: SelectedItem) => void;
  onUpdateMeta: (patch: Partial<ProjectMeta>) => void;
  onCommitData: (updater: (prev: FloorPlanData) => FloorPlanData) => void;
  onDeleteSelected: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const FieldLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">{children}</label>
);

const inputClass =
  'w-full px-2.5 py-1.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500';

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  meta,
  data,
  selected,
  onSelect,
  onUpdateMeta,
  onCommitData,
  onDeleteSelected,
  mobileOpen,
  onCloseMobile,
}) => {
  const renderSelectedContent = () => {
    if (!selected) {
      const counts = { dome: 0, bullet: 0, ptz: 0, fisheye: 0 };
      for (const c of data.cameras) counts[c.type]++;
      const rawCable = data.cables.reduce((s, cab) => s + polylineLengthMeters(cab.points), 0);
      const totalCable = Math.ceil(rawCable * (1 + meta.slackPercent / 100));

      return (
        <div className="flex flex-col gap-5">
          {/* Quick survey summary */}
          <div>
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">خلاصه پروژه</h2>
            <div className="grid grid-cols-2 gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {data.cameras.length}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">تعداد دوربین</div>
              </div>
              <div>
                <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {totalCable} <span className="text-xs font-normal">متر</span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">کابل تخمینی</div>
              </div>
            </div>
            <div className="pt-3 flex flex-wrap gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>دام: {counts.dome}</span>
              <span aria-hidden="true">·</span>
              <span>بولت: {counts.bullet}</span>
              <span aria-hidden="true">·</span>
              <span>PTZ: {counts.ptz}</span>
              <span aria-hidden="true">·</span>
              <span>چشم‌ماهی: {counts.fisheye}</span>
            </div>
          </div>

          {/* Drawing options */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-3">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">تنظیمات رسم</h2>
            <div>
              <FieldLabel>گام چسبندگی به شبکه (Snap)</FieldLabel>
              <select
                value={meta.snapStep}
                onChange={(e) => onUpdateMeta({ snapStep: Number(e.target.value) })}
                className={inputClass}
              >
                <option value={0}>آزاد (بدون چسبندگی)</option>
                <option value={0.25}>۲۵ سانتی‌متر</option>
                <option value={0.5}>۵۰ سانتی‌متر</option>
                <option value={1}>۱ متر</option>
              </select>
            </div>
            <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 cursor-pointer py-1">
              <span>نمایش اندازه‌ها روی نقشه</span>
              <input
                type="checkbox"
                checked={meta.showDimensions}
                onChange={(e) => onUpdateMeta({ showDimensions: e.target.checked })}
                className="accent-sky-600 w-4 h-4 rounded"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 cursor-pointer py-1">
              <span>محاسبه سایه و نقطه کور دیوار</span>
              <input
                type="checkbox"
                checked={meta.wallOcclusion}
                onChange={(e) => onUpdateMeta({ wallOcclusion: e.target.checked })}
                className="accent-sky-600 w-4 h-4 rounded"
              />
            </label>
          </div>

          {/* Quick list of placed cameras */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              فهرست دوربین‌ها ({data.cameras.length})
            </h2>
            {data.cameras.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500 leading-relaxed">
                هنوز دوربینی قرار نگرفته است. از نوار ابزار یک دوربین انتخاب کرده و روی نقشه کلیک کنید.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
                {data.cameras.map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => onSelect({ kind: 'camera', id: cam.id })}
                    className="py-2 flex items-center justify-between text-right hover:bg-slate-50 dark:hover:bg-slate-800/60 px-1.5 -mx-1.5 rounded cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                        <span className="font-mono">{cam.code}</span>
                        <span className="text-slate-400 font-normal">·</span>
                        <span className="font-normal text-slate-600 dark:text-slate-300">
                          {CAMERA_PRESETS[cam.type].shortLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {cam.resolution} · {cam.lens} · برد {cam.range}م
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick list of devices */}
          {data.devices.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                تجهیزات مرکزی ({data.devices.length})
              </h2>
              <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
                {data.devices.map((dev) => (
                  <button
                    key={dev.id}
                    onClick={() => onSelect({ kind: 'device', id: dev.id })}
                    className="py-2 flex items-center justify-between text-right hover:bg-slate-50 dark:hover:bg-slate-800/60 px-1.5 -mx-1.5 rounded cursor-pointer"
                  >
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{dev.label}</span>
                    <span className="text-[11px] font-mono text-slate-400">{dev.code}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (selected.kind === 'camera') {
      const cam = data.cameras.find((c) => c.id === selected.id);
      if (!cam) return null;
      const updateCam = (patch: Partial<typeof cam>) =>
        onCommitData((prev) => ({
          ...prev,
          cameras: prev.cameras.map((c) => (c.id === cam.id ? { ...c, ...patch } : c)),
        }));

      const duplicateCam = () => {
        const newId = createId('cam');
        const nextNum = data.cameras.length + 1;
        onCommitData((prev) => ({
          ...prev,
          cameras: [
            ...prev.cameras,
            { ...cam, id: newId, code: `C${nextNum}`, x: cam.x + 28, y: cam.y + 28 },
          ],
        }));
        onSelect({ kind: 'camera', id: newId });
      };

      return (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">مشخصات دوربین</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={duplicateCam}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer"
                title="کپی دوربین"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={onDeleteSelected}
                className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded cursor-pointer"
                title="حذف دوربین"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <FieldLabel>کد دوربین</FieldLabel>
              <input
                type="text"
                value={cam.code}
                onChange={(e) => updateCam({ code: e.target.value })}
                className={`${inputClass} font-mono`}
                dir="ltr"
              />
            </div>
            <div>
              <FieldLabel>نوع دوربین</FieldLabel>
              <select
                value={cam.type}
                onChange={(e) => {
                  const t = e.target.value as CameraType;
                  const preset = CAMERA_PRESETS[t];
                  updateCam({ type: t, fov: preset.fov, range: preset.range, lens: preset.lens });
                }}
                className={inputClass}
              >
                {Object.entries(CAMERA_PRESETS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.shortLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-500 dark:text-slate-400">زاویه جهت (چرخش)</span>
              <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {Math.round(cam.angle)}°
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={359}
              value={cam.angle}
              onChange={(e) => updateCam({ angle: Number(e.target.value) })}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-500 dark:text-slate-400">زاویه دید لنز (FOV)</span>
              <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{cam.fov}°</span>
            </div>
            <input
              type="range"
              min={16}
              max={360}
              step={2}
              value={cam.fov}
              onChange={(e) => updateCam({ fov: Number(e.target.value) })}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-500 dark:text-slate-400">برد مفید نمایش</span>
              <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {cam.range.toFixed(1)} متر
              </span>
            </div>
            <input
              type="range"
              min={1.5}
              max={30}
              step={0.5}
              value={cam.range}
              onChange={(e) => updateCam({ range: Number(e.target.value) })}
              className="w-full accent-sky-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <FieldLabel>رزولوشن</FieldLabel>
              <select
                value={cam.resolution}
                onChange={(e) => updateCam({ resolution: e.target.value })}
                className={inputClass}
              >
                {RESOLUTION_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel>لنز</FieldLabel>
              <select
                value={cam.lens}
                onChange={(e) => updateCam({ lens: e.target.value })}
                className={inputClass}
              >
                {LENS_OPTIONS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <FieldLabel>ارتفاع نصب (متر)</FieldLabel>
            <input
              type="number"
              min={1}
              max={20}
              step={0.1}
              value={cam.height}
              onChange={(e) => updateCam({ height: Math.max(0.5, Number(e.target.value) || 2.8) })}
              className={`${inputClass} tabular-nums`}
              dir="ltr"
            />
          </div>

          <div>
            <FieldLabel>رنگ محدوده دید</FieldLabel>
            <div className="flex items-center gap-2">
              {CAMERA_COLORS.map((col) => (
                <button
                  key={col.value}
                  onClick={() => updateCam({ color: col.value })}
                  title={col.label}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                    cam.color === col.value ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-110' : ''
                  }`}
                  style={{ backgroundColor: col.value }}
                />
              ))}
            </div>
          </div>

          <div>
            <FieldLabel>توضیح / نکته محل نصب</FieldLabel>
            <textarea
              rows={2}
              value={cam.note}
              onChange={(e) => updateCam({ note: e.target.value })}
              placeholder="مثلاً: دید در شب رنگی، میکروفون‌دار، ضدآب..."
              className={`${inputClass} resize-none`}
            />
          </div>
        </div>
      );
    }

    if (selected.kind === 'device') {
      const dev = data.devices.find((d) => d.id === selected.id);
      if (!dev) return null;
      const updateDev = (patch: Partial<typeof dev>) =>
        onCommitData((prev) => ({
          ...prev,
          devices: prev.devices.map((d) => (d.id === dev.id ? { ...d, ...patch } : d)),
        }));
      return (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {dev.type === 'nvr' ? 'دستگاه ضبط (NVR)' : 'رک و تجهیزات شبکه'}
            </h2>
            <button
              onClick={onDeleteSelected}
              className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded cursor-pointer"
              title="حذف"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div>
            <FieldLabel>عنوان نمایشی</FieldLabel>
            <input
              type="text"
              value={dev.label}
              onChange={(e) => updateDev({ label: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel>کد</FieldLabel>
            <input
              type="text"
              value={dev.code}
              onChange={(e) => updateDev({ code: e.target.value })}
              className={`${inputClass} font-mono`}
              dir="ltr"
            />
          </div>
          {dev.type === 'nvr' && (
            <div>
              <FieldLabel>تعداد کانال</FieldLabel>
              <select
                value={dev.channels || 8}
                onChange={(e) => updateDev({ channels: Number(e.target.value) })}
                className={inputClass}
              >
                {[4, 8, 16, 32, 64].map((ch) => (
                  <option key={ch} value={ch}>
                    {ch} کانال
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <FieldLabel>توضیحات</FieldLabel>
            <textarea
              rows={2}
              value={dev.note}
              onChange={(e) => updateDev({ note: e.target.value })}
              placeholder="هارد، UPS، سوییچ PoE..."
              className={`${inputClass} resize-none`}
            />
          </div>
        </div>
      );
    }

    if (selected.kind === 'wall') {
      const wall = data.walls.find((w) => w.id === selected.id);
      if (!wall) return null;
      const lenM = distance({ x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 }) / PIXELS_PER_METER;
      const updateWall = (patch: Partial<typeof wall>) =>
        onCommitData((prev) => ({
          ...prev,
          walls: prev.walls.map((w) => (w.id === wall.id ? { ...w, ...patch } : w)),
        }));
      return (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">دیوار</h2>
            <button
              onClick={onDeleteSelected}
              className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded cursor-pointer"
              title="حذف دیوار"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300">
            طول دیوار: <span className="font-mono font-semibold tabular-nums">{lenM.toFixed(2)} متر</span>
          </div>
          <div>
            <FieldLabel>ضخامت نمایش دیوار</FieldLabel>
            <input
              type="range"
              min={4}
              max={16}
              value={wall.thickness}
              onChange={(e) => updateWall({ thickness: Number(e.target.value) })}
              className="w-full accent-sky-600"
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            برای تغییر طول یا زاویه، دو نقطه انتهای دیوار را روی نقشه بکشید.
          </p>
        </div>
      );
    }

    if (selected.kind === 'opening') {
      const op = data.openings.find((o) => o.id === selected.id);
      if (!op) return null;
      const updateOp = (patch: Partial<typeof op>) =>
        onCommitData((prev) => ({
          ...prev,
          openings: prev.openings.map((o) => (o.id === op.id ? { ...o, ...patch } : o)),
        }));
      return (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {op.type === 'door' ? 'درب / ورودی' : 'پنجره'}
            </h2>
            <button
              onClick={onDeleteSelected}
              className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded cursor-pointer"
              title="حذف"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-500 dark:text-slate-400">عرض</span>
              <span className="font-mono tabular-nums">{op.width.toFixed(1)} متر</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={6}
              step={0.1}
              value={op.width}
              onChange={(e) => updateOp({ width: Number(e.target.value) })}
              className="w-full accent-sky-600"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-500 dark:text-slate-400">زاویه</span>
              <span className="font-mono tabular-nums">{Math.round(op.angle)}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={359}
              value={op.angle}
              onChange={(e) => updateOp({ angle: Number(e.target.value) })}
              className="w-full accent-sky-600"
            />
          </div>
          {op.type === 'door' && (
            <button
              onClick={() => updateOp({ flipped: !op.flipped })}
              className="flex items-center justify-center gap-2 py-2 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              برعکس کردن جهت باز شدن
            </button>
          )}
        </div>
      );
    }

    if (selected.kind === 'pillar') {
      const pil = data.pillars.find((p) => p.id === selected.id);
      if (!pil) return null;
      const updatePil = (patch: Partial<typeof pil>) =>
        onCommitData((prev) => ({
          ...prev,
          pillars: prev.pillars.map((p) => (p.id === pil.id ? { ...p, ...patch } : p)),
        }));
      return (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">ستون / مانع دید</h2>
            <button
              onClick={onDeleteSelected}
              className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded cursor-pointer"
              title="حذف ستون"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <FieldLabel>عرض (متر)</FieldLabel>
              <input
                type="number"
                min={0.2}
                max={8}
                step={0.1}
                value={pil.width}
                onChange={(e) => updatePil({ width: Math.max(0.2, Number(e.target.value) || 0.5) })}
                className={`${inputClass} tabular-nums`}
                dir="ltr"
              />
            </div>
            <div>
              <FieldLabel>عمق (متر)</FieldLabel>
              <input
                type="number"
                min={0.2}
                max={8}
                step={0.1}
                value={pil.height}
                onChange={(e) => updatePil({ height: Math.max(0.2, Number(e.target.value) || 0.5) })}
                className={`${inputClass} tabular-nums`}
                dir="ltr"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-500 dark:text-slate-400">چرخش</span>
              <span className="font-mono tabular-nums">{pil.angle}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              value={pil.angle}
              onChange={(e) => updatePil({ angle: Number(e.target.value) })}
              className="w-full accent-sky-600"
            />
          </div>
        </div>
      );
    }

    if (selected.kind === 'cable') {
      const cab = data.cables.find((c) => c.id === selected.id);
      if (!cab) return null;
      const lenM = polylineLengthMeters(cab.points);
      const withSlack = Math.ceil(lenM * (1 + meta.slackPercent / 100));
      const updateCab = (patch: Partial<typeof cab>) =>
        onCommitData((prev) => ({
          ...prev,
          cables: prev.cables.map((c) => (c.id === cab.id ? { ...c, ...patch } : c)),
        }));
      return (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">مسیر کابل‌کشی</h2>
            <button
              onClick={onDeleteSelected}
              className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded cursor-pointer"
              title="حذف مسیر"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-col gap-1">
            <div>
              طول روی نقشه: <span className="font-mono font-semibold tabular-nums">{lenM.toFixed(1)} متر</span>
            </div>
            <div>
              با {meta.slackPercent}٪ اضافه افت/ارتفاع:{' '}
              <span className="font-mono font-semibold tabular-nums text-sky-700 dark:text-sky-400">
                {withSlack} متر
              </span>
            </div>
          </div>
          <div>
            <FieldLabel>برچسب مسیر</FieldLabel>
            <input
              type="text"
              value={cab.label}
              onChange={(e) => updateCab({ label: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel>نوع کابل</FieldLabel>
            <select
              value={cab.cableType}
              onChange={(e) => updateCab({ cableType: e.target.value })}
              className={inputClass}
            >
              {CABLE_TYPES.map((ct) => (
                <option key={ct} value={ct}>
                  {ct}
                </option>
              ))}
            </select>
          </div>
        </div>
      );
    }

    if (selected.kind === 'note') {
      const note = data.notes.find((n) => n.id === selected.id);
      if (!note) return null;
      const updateNote = (patch: Partial<typeof note>) =>
        onCommitData((prev) => ({
          ...prev,
          notes: prev.notes.map((n) => (n.id === note.id ? { ...n, ...patch } : n)),
        }));
      return (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">یادداشت متنی</h2>
            <button
              onClick={onDeleteSelected}
              className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded cursor-pointer"
              title="حذف یادداشت"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div>
            <FieldLabel>متن</FieldLabel>
            <input
              type="text"
              value={note.text}
              onChange={(e) => updateNote({ text: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-500 dark:text-slate-400">اندازه فونت</span>
              <span className="font-mono tabular-nums">{note.fontSize}px</span>
            </div>
            <input
              type="range"
              min={11}
              max={28}
              value={note.fontSize}
              onChange={(e) => updateNote({ fontSize: Number(e.target.value) })}
              className="w-full accent-sky-600"
            />
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <>
      {/* Desktop Left Inspector Panel */}
      <aside className="no-print hidden xl:flex flex-col w-[280px] shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-4 overflow-y-auto slim-scroll z-20">
        {renderSelectedContent()}
      </aside>

      {/* Mobile / Tablet Slide-Up Sheet */}
      {mobileOpen && (
        <div className="no-print xl:hidden fixed inset-0 z-40 flex flex-col justify-end bg-slate-950/40" onClick={onCloseMobile}>
          <div
            className="bg-white dark:bg-slate-900 rounded-t-xl border-t border-slate-200 dark:border-slate-800 p-4 max-h-[75vh] overflow-y-auto slim-scroll shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {selected ? 'ویرایش المان انتخاب‌شده' : 'خلاصه و تنظیمات'}
              </span>
              <button
                onClick={onCloseMobile}
                className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderSelectedContent()}
          </div>
        </div>
      )}
    </>
  );
};
