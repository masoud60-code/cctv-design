import React, { useState } from 'react';
import { Download, FileJson, Printer, X } from 'lucide-react';
import { CAMERA_PRESETS } from '../constants';
import { Project, ProjectMeta } from '../types';
import { exportProjectPng } from '../utils/exportPng';
import { polylineLengthMeters } from '../utils/geometry';
import { exportProjectJson } from '../utils/storage';

interface ReportModalProps {
  project: Project;
  onUpdateMeta: (patch: Partial<ProjectMeta>) => void;
  onClose: () => void;
}

const inputClass =
  'w-full px-2.5 py-1.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500';

export const ReportModal: React.FC<ReportModalProps> = ({ project, onUpdateMeta, onClose }) => {
  const { meta, data } = project;
  const [exporting, setExporting] = useState(false);

  const counts = { dome: 0, bullet: 0, ptz: 0, fisheye: 0 };
  for (const c of data.cameras) counts[c.type]++;
  const rawCable = data.cables.reduce((s, cab) => s + polylineLengthMeters(cab.points), 0);
  const totalCable = Math.ceil(rawCable * (1 + meta.slackPercent / 100));

  const handlePng = async () => {
    setExporting(true);
    try {
      await exportProjectPng(project);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto print:static print:inset-auto print:bg-transparent print:p-0 print:block"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:shadow-none print:border-0 print:overflow-visible"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">گزارش بازدید و خروجی تجهیزات</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              مشخصات کارفرما را تکمیل کرده و نقشه را به صورت تصویر، فایل چاپ یا پشتیبان ذخیره کنید.
            </p>
          </div>
          <button
            onClick={onClose}
            className="no-print p-2 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto slim-scroll flex flex-col gap-6">
          {/* Editable Project Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">عنوان پروژه</label>
              <input
                type="text"
                value={meta.name}
                onChange={(e) => onUpdateMeta({ name: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">نام کارفرما / مجموعه</label>
              <input
                type="text"
                value={meta.customer}
                onChange={(e) => onUpdateMeta({ customer: e.target.value })}
                placeholder="مثلاً: فروشگاه مرکزی"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">شماره تماس</label>
              <input
                type="text"
                value={meta.phone}
                onChange={(e) => onUpdateMeta({ phone: e.target.value })}
                placeholder="0912..."
                className={`${inputClass} tabular-nums`}
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">تاریخ بازدید</label>
              <input
                type="text"
                value={meta.date}
                onChange={(e) => onUpdateMeta({ date: e.target.value })}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">نشانی محل</label>
              <input
                type="text"
                value={meta.address}
                onChange={(e) => onUpdateMeta({ address: e.target.value })}
                placeholder="آدرس دقیق محل نصب..."
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">درصد اضافه کابل (٪)</label>
              <input
                type="number"
                min={0}
                max={60}
                value={meta.slackPercent}
                onChange={(e) => onUpdateMeta({ slackPercent: Math.max(0, Number(e.target.value) || 0) })}
                className={`${inputClass} tabular-nums`}
                dir="ltr"
              />
            </div>
          </div>

          {/* Summary strip (clean hairline dividers, no nested card soup) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 py-4 border-y border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">{data.cameras.length}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">کل دوربین‌ها</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">{counts.dome}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">دام</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">{counts.bullet}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">بولت</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {counts.ptz + counts.fisheye}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">PTZ / چشم‌ماهی</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums text-sky-700 dark:text-sky-400">
                {totalCable} <span className="text-xs font-normal">متر</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">کابل با {meta.slackPercent}٪ اضافه</div>
            </div>
          </div>

          {/* Camera table */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2.5">فهرست دقیق دوربین‌ها</h3>
            {data.cameras.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">دوربینی ثبت نشده است.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
                <table className="w-full text-xs text-right">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2 px-3 font-medium">کد</th>
                      <th className="py-2 px-3 font-medium">نوع</th>
                      <th className="py-2 px-3 font-medium">رزولوشن</th>
                      <th className="py-2 px-3 font-medium">لنز</th>
                      <th className="py-2 px-3 font-medium">زاویه / برد</th>
                      <th className="py-2 px-3 font-medium">ارتفاع</th>
                      <th className="py-2 px-3 font-medium">توضیحات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                    {data.cameras.map((cam) => (
                      <tr key={cam.id}>
                        <td className="py-2 px-3 font-mono font-semibold">{cam.code}</td>
                        <td className="py-2 px-3">{CAMERA_PRESETS[cam.type].shortLabel}</td>
                        <td className="py-2 px-3 tabular-nums" dir="ltr">
                          {cam.resolution}
                        </td>
                        <td className="py-2 px-3 tabular-nums" dir="ltr">
                          {cam.lens}
                        </td>
                        <td className="py-2 px-3 tabular-nums">
                          {cam.fov}° · {cam.range} م
                        </td>
                        <td className="py-2 px-3 tabular-nums">{cam.height} م</td>
                        <td className="py-2 px-3 text-slate-500 dark:text-slate-400">{cam.note || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Central Devices & Cables */}
          {(data.devices.length > 0 || data.cables.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {data.devices.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">تجهیزات مرکزی</h3>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
                    {data.devices.map((d) => (
                      <div key={d.id} className="px-3 py-2 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-medium text-slate-900 dark:text-white">{d.label}</div>
                          {d.note && <div className="text-slate-500 dark:text-slate-400">{d.note}</div>}
                        </div>
                        <span className="font-mono text-slate-500">{d.code}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {data.cables.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">مسیرهای کابل‌کشی</h3>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
                    {data.cables.map((c) => {
                      const len = polylineLengthMeters(c.points);
                      const withSlack = Math.ceil(len * (1 + meta.slackPercent / 100));
                      return (
                        <div key={c.id} className="px-3 py-2 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-medium text-slate-900 dark:text-white">{c.label}</div>
                            <div className="text-slate-500 dark:text-slate-400">{c.cableType}</div>
                          </div>
                          <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                            {len.toFixed(1)} م ← {withSlack} م
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Export Actions */}
        <div className="no-print px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button
            onClick={() => exportProjectJson(project)}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium rounded-md cursor-pointer transition-colors"
          >
            <FileJson className="w-4 h-4" />
            ذخیره فایل پروژه (JSON)
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium rounded-md cursor-pointer transition-colors"
          >
            <Printer className="w-4 h-4" />
            چاپ / PDF
          </button>
          <button
            onClick={handlePng}
            disabled={exporting}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 text-white text-xs font-medium rounded-md cursor-pointer transition-colors disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {exporting ? 'در حال ساخت تصویر...' : 'دانلود تصویر نقشه (PNG)'}
          </button>
        </div>
      </div>
    </div>
  );
};
