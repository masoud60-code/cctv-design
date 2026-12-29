import { CameraType, Project } from './types';

export const PIXELS_PER_METER = 40;
export const DEFAULT_WALL_THICKNESS = 8;

export const CAMERA_PRESETS: Record<
  CameraType,
  {
    label: string;
    shortLabel: string;
    fov: number;
    range: number;
    color: string;
    lens: string;
    resolution: string;
    height: number;
  }
> = {
  dome: {
    label: 'دوربین دام',
    shortLabel: 'دام',
    fov: 100,
    range: 7,
    color: '#0284c7', // sky-600
    lens: '2.8mm',
    resolution: '4MP',
    height: 2.8,
  },
  bullet: {
    label: 'دوربین بولت',
    shortLabel: 'بولت',
    fov: 70,
    range: 11,
    color: '#0f766e', // teal-700
    lens: '3.6mm',
    resolution: '4MP',
    height: 3.2,
  },
  ptz: {
    label: 'اسپید دام (PTZ)',
    shortLabel: 'PTZ',
    fov: 360,
    range: 12,
    color: '#d97706', // amber-600
    lens: 'موتورایز 25x',
    resolution: '4MP',
    height: 4.5,
  },
  fisheye: {
    label: 'چشم‌ماهی (360°)',
    shortLabel: 'چشم‌ماهی',
    fov: 360,
    range: 5.5,
    color: '#7c3aed', // violet-600
    lens: '1.4mm',
    resolution: '6MP',
    height: 3.0,
  },
};

export const CAMERA_COLORS = [
  { value: '#0284c7', label: 'آبی' },
  { value: '#0f766e', label: 'سبزآبی' },
  { value: '#16a34a', label: 'سبز' },
  { value: '#d97706', label: 'نارنجی' },
  { value: '#dc2626', label: 'قرمز' },
  { value: '#7c3aed', label: 'بنفش' },
  { value: '#475569', label: 'طوسی' },
];

export const RESOLUTION_OPTIONS = ['2MP', '4MP', '5MP', '6MP', '8MP (4K)', '12MP'];
export const LENS_OPTIONS = ['1.4mm', '2.8mm', '3.6mm', '4mm', '6mm', '2.8-12mm', 'موتورایز 25x'];
export const CABLE_TYPES = ['CAT6 SFTP', 'CAT6 UTP', 'RG59 ترکیبی', 'فیبر نوری'];

export const TOOL_HINTS: Record<string, string> = {
  select: 'برای انتخاب کلیک کنید · دوربین را بکشید یا با نقطه روی کمان زاویه و برد را تنظیم کنید',
  pan: 'صفحه را بکشید تا جابجا شوید · با چرخ ماوس بزرگ‌نمایی کنید',
  wall: 'برای شروع و پایان دیوار کلیک کنید · Shift برای قفل زاویه ۹۰ درجه · Esc برای پایان',
  room: 'کلیک و درگ کنید تا یک اتاق چهاردیواری با ابعاد دلخواه رسم شود',
  door: 'روی دیوار یا محل ورودی کلیک کنید تا درب قرار گیرد',
  window: 'روی دیوار کلیک کنید تا پنجره قرار گیرد',
  pillar: 'روی نقشه کلیک کنید تا ستون یا مانع دید قرار گیرد',
  'cam-dome': 'روی محل نصب کلیک کنید تا دوربین دام قرار گیرد',
  'cam-bullet': 'روی محل نصب کلیک کنید تا دوربین بولت قرار گیرد',
  'cam-ptz': 'روی محل نصب کلیک کنید تا دوربین اسپید دام قرار گیرد',
  'cam-fisheye': 'روی محل نصب کلیک کنید تا دوربین چشم‌ماهی قرار گیرد',
  nvr: 'محل قرارگیری دستگاه ضبط (NVR/DVR) را مشخص کنید',
  rack: 'محل نصب رک شبکه، سوییچ PoE یا منبع تغذیه را مشخص کنید',
  cable: 'نقاط مسیر کابل را به ترتیب کلیک کنید · دوبار کلیک یا Enter برای اتمام مسیر',
  note: 'روی نقشه کلیک کنید تا یادداشت متنی (مثل صندوق، ورودی، انبار) اضافه شود',
};

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getTodayPersian(): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function createEmptyProject(name = 'پروژه بازدید جدید'): Project {
  return {
    meta: {
      id: createId('proj'),
      name,
      customer: '',
      phone: '',
      address: '',
      date: getTodayPersian(),
      slackPercent: 15,
      wallOcclusion: true,
      showFov: true,
      showDimensions: true,
      showGrid: true,
      snapStep: 0.25,
      updatedAt: Date.now(),
    },
    data: {
      walls: [],
      openings: [],
      pillars: [],
      cameras: [],
      devices: [],
      cables: [],
      notes: [],
      background: null,
    },
  };
}

export function createShopTemplate(): Project {
  const m = PIXELS_PER_METER;
  const x0 = 120;
  const y0 = 120;
  const W = 12 * m; // 12m wide
  const H = 8 * m; // 8m deep

  return {
    meta: {
      id: createId('proj'),
      name: 'بازدید فروشگاه لوازم خانگی',
      customer: 'فروشگاه مرکزی بهار',
      phone: '09120000000',
      address: 'تهران، خیابان ولیعصر، پلاک ۱۲۰',
      date: getTodayPersian(),
      slackPercent: 15,
      wallOcclusion: true,
      showFov: true,
      showDimensions: true,
      showGrid: true,
      snapStep: 0.25,
      updatedAt: Date.now(),
    },
    data: {
      walls: [
        // Outer rectangle
        { id: 'w-top', x1: x0, y1: y0, x2: x0 + W, y2: y0, thickness: 9 },
        { id: 'w-right', x1: x0 + W, y1: y0, x2: x0 + W, y2: y0 + H, thickness: 9 },
        { id: 'w-bottom', x1: x0 + W, y1: y0 + H, x2: x0, y2: y0 + H, thickness: 9 },
        { id: 'w-left', x1: x0, y1: y0 + H, x2: x0, y2: y0, thickness: 9 },
        // Storage room partition (top-left corner)
        { id: 'w-store-v', x1: x0 + 4 * m, y1: y0, x2: x0 + 4 * m, y2: y0 + 2.4 * m, thickness: 7 },
        { id: 'w-store-h', x1: x0, y1: y0 + 3.2 * m, x2: x0 + 4 * m, y2: y0 + 3.2 * m, thickness: 7 },
        // Back office partition (top-right corner)
        { id: 'w-off-v', x1: x0 + 8.5 * m, y1: y0, x2: x0 + 8.5 * m, y2: y0 + 2.5 * m, thickness: 7 },
        { id: 'w-off-h', x1: x0 + 9.4 * m, y1: y0 + 3.2 * m, x2: x0 + W, y2: y0 + 3.2 * m, thickness: 7 },
      ],
      openings: [
        { id: 'op-main', type: 'door', x: x0 + 6 * m, y: y0 + H, angle: 0, width: 1.8 },
        { id: 'op-win1', type: 'window', x: x0 + 2.8 * m, y: y0 + H, angle: 0, width: 2.8 },
        { id: 'op-win2', type: 'window', x: x0 + 9.2 * m, y: y0 + H, angle: 0, width: 2.8 },
        { id: 'op-store', type: 'door', x: x0 + 4 * m, y: y0 + 2.8 * m, angle: 90, width: 0.9 },
        { id: 'op-off', type: 'door', x: x0 + 8.95 * m, y: y0 + 3.2 * m, angle: 0, width: 0.9 },
      ],
      pillars: [
        { id: 'pil-1', x: x0 + 4.5 * m, y: y0 + 5.5 * m, width: 0.55, height: 0.55, angle: 0 },
        { id: 'pil-2', x: x0 + 8.5 * m, y: y0 + 5.5 * m, width: 0.55, height: 0.55, angle: 0 },
      ],
      cameras: [
        {
          id: 'cam-1',
          code: 'C1',
          type: 'dome',
          x: x0 + 11.7 * m,
          y: y0 + 7.6 * m,
          angle: 215,
          fov: 95,
          range: 9,
          color: '#0284c7',
          resolution: '4MP',
          lens: '2.8mm',
          height: 2.8,
          note: 'پوشش ورودی اصلی و صندوق',
        },
        {
          id: 'cam-2',
          code: 'C2',
          type: 'dome',
          x: x0 + 0.35 * m,
          y: y0 + 7.6 * m,
          angle: 325,
          fov: 100,
          range: 9,
          color: '#0284c7',
          resolution: '4MP',
          lens: '2.8mm',
          height: 2.8,
          note: 'پوشش سالن فروش و ویترین',
        },
        {
          id: 'cam-3',
          code: 'C3',
          type: 'bullet',
          x: x0 + 6.2 * m,
          y: y0 + 0.35 * m,
          angle: 90,
          fov: 75,
          range: 8.5,
          color: '#0f766e',
          resolution: '5MP',
          lens: '3.6mm',
          height: 3.1,
          note: 'دید مستقیم روی درب ورودی (چهره‌نگاری)',
        },
        {
          id: 'cam-4',
          code: 'C4',
          type: 'dome',
          x: x0 + 0.4 * m,
          y: y0 + 0.4 * m,
          angle: 38,
          fov: 105,
          range: 5.5,
          color: '#7c3aed',
          resolution: '4MP',
          lens: '2.8mm',
          height: 2.7,
          note: 'داخل انبار کالا',
        },
      ],
      devices: [
        {
          id: 'dev-nvr',
          code: 'NVR-1',
          type: 'nvr',
          x: x0 + 11.2 * m,
          y: y0 + 0.7 * m,
          label: 'NVR 8CH + مانیتور',
          channels: 8,
          note: 'داخل اتاق مدیریت · هارد 4TB',
        },
        {
          id: 'dev-rack',
          code: 'RACK-1',
          type: 'rack',
          x: x0 + 11.2 * m,
          y: y0 + 1.8 * m,
          label: 'رک 6U + PoE',
          note: 'سوییچ 8 پورت PoE و UPS',
        },
      ],
      cables: [
        {
          id: 'cab-1',
          label: 'C1 → رک',
          cableType: 'CAT6 UTP',
          cameraId: 'cam-1',
          points: [
            { x: x0 + 11.7 * m, y: y0 + 7.6 * m },
            { x: x0 + 11.7 * m, y: y0 + 1.8 * m },
            { x: x0 + 11.2 * m, y: y0 + 1.8 * m },
          ],
        },
        {
          id: 'cab-2',
          label: 'C2 → رک',
          cableType: 'CAT6 UTP',
          cameraId: 'cam-2',
          points: [
            { x: x0 + 0.35 * m, y: y0 + 7.6 * m },
            { x: x0 + 0.35 * m, y: y0 + 3.4 * m },
            { x: x0 + 10.6 * m, y: y0 + 3.4 * m },
            { x: x0 + 10.6 * m, y: y0 + 1.8 * m },
            { x: x0 + 11.2 * m, y: y0 + 1.8 * m },
          ],
        },
        {
          id: 'cab-3',
          label: 'C3 → رک',
          cableType: 'CAT6 UTP',
          cameraId: 'cam-3',
          points: [
            { x: x0 + 6.2 * m, y: y0 + 0.35 * m },
            { x: x0 + 8.3 * m, y: y0 + 0.35 * m },
            { x: x0 + 8.3 * m, y: y0 + 1.8 * m },
            { x: x0 + 11.2 * m, y: y0 + 1.8 * m },
          ],
        },
      ],
      notes: [
        { id: 'n-1', x: x0 + 2 * m, y: y0 + 1.5 * m, text: 'انبار کالا', fontSize: 15 },
        { id: 'n-2', x: x0 + 10.2 * m, y: y0 + 1.6 * m, text: 'دفتر مدیریت', fontSize: 14 },
        { id: 'n-3', x: x0 + 6.2 * m, y: y0 + 4.8 * m, text: 'سالن اصلی فروش', fontSize: 17 },
        { id: 'n-4', x: x0 + 6 * m, y: y0 + 7.2 * m, text: 'ورودی اصلی', fontSize: 13 },
      ],
      background: null,
    },
  };
}

export function createOfficeTemplate(): Project {
  const m = PIXELS_PER_METER;
  const x0 = 120;
  const y0 = 120;
  const W = 14 * m;
  const H = 9 * m;

  return {
    meta: {
      id: createId('proj'),
      name: 'دفتر اداری طبقه دوم',
      customer: 'شرکت مهندسی پارس',
      phone: '',
      address: '',
      date: getTodayPersian(),
      slackPercent: 15,
      wallOcclusion: true,
      showFov: true,
      showDimensions: true,
      showGrid: true,
      snapStep: 0.25,
      updatedAt: Date.now(),
    },
    data: {
      walls: [
        { id: 'ow-1', x1: x0, y1: y0, x2: x0 + W, y2: y0, thickness: 9 },
        { id: 'ow-2', x1: x0 + W, y1: y0, x2: x0 + W, y2: y0 + H, thickness: 9 },
        { id: 'ow-3', x1: x0 + W, y1: y0 + H, x2: x0, y2: y0 + H, thickness: 9 },
        { id: 'ow-4', x1: x0, y1: y0 + H, x2: x0, y2: y0, thickness: 9 },
        { id: 'ow-5', x1: x0 + 5 * m, y1: y0, x2: x0 + 5 * m, y2: y0 + 3.8 * m, thickness: 7 },
        { id: 'ow-6', x1: x0, y1: y0 + 4.8 * m, x2: x0 + 5 * m, y2: y0 + 4.8 * m, thickness: 7 },
        { id: 'ow-7', x1: x0 + 9.5 * m, y1: y0, x2: x0 + 9.5 * m, y2: y0 + 3.8 * m, thickness: 7 },
        { id: 'ow-8', x1: x0 + 9.5 * m, y1: y0 + 4.8 * m, x2: x0 + W, y2: y0 + 4.8 * m, thickness: 7 },
      ],
      openings: [
        { id: 'oo-1', type: 'door', x: x0 + 7.2 * m, y: y0 + H, angle: 0, width: 1.4 },
        { id: 'oo-2', type: 'door', x: x0 + 5 * m, y: y0 + 4.3 * m, angle: 90, width: 0.9 },
        { id: 'oo-3', type: 'door', x: x0 + 9.5 * m, y: y0 + 4.3 * m, angle: 90, width: 0.9 },
        { id: 'oo-4', type: 'window', x: x0 + 2.5 * m, y: y0, angle: 0, width: 2.2 },
        { id: 'oo-5', type: 'window', x: x0 + 11.7 * m, y: y0, angle: 0, width: 2.2 },
      ],
      pillars: [],
      cameras: [
        {
          id: 'oc-1',
          code: 'C1',
          type: 'dome',
          x: x0 + 5.4 * m,
          y: y0 + 0.4 * m,
          angle: 78,
          fov: 95,
          range: 9.5,
          color: '#0284c7',
          resolution: '4MP',
          lens: '2.8mm',
          height: 2.7,
          note: 'دید کامل سالن و ورودی',
        },
        {
          id: 'oc-2',
          code: 'C2',
          type: 'dome',
          x: x0 + 13.6 * m,
          y: y0 + 8.6 * m,
          angle: 215,
          fov: 100,
          range: 9,
          color: '#0284c7',
          resolution: '4MP',
          lens: '2.8mm',
          height: 2.7,
          note: 'پوشش میز پذیرش و راهرو',
        },
      ],
      devices: [
        {
          id: 'od-1',
          code: 'RACK-1',
          type: 'rack',
          x: x0 + 0.8 * m,
          y: y0 + 0.8 * m,
          label: 'اتاق سرور / رک 9U',
          note: 'محل تجمیع کابل شبکه و NVR',
        },
      ],
      cables: [],
      notes: [
        { id: 'on-1', x: x0 + 2.5 * m, y: y0 + 2.6 * m, text: 'اتاق سرور / بایگانی', fontSize: 14 },
        { id: 'on-2', x: x0 + 11.7 * m, y: y0 + 2.6 * m, text: 'اتاق جلسات', fontSize: 14 },
        { id: 'on-3', x: x0 + 7.2 * m, y: y0 + 6.8 * m, text: 'فضای کار و پذیرش', fontSize: 16 },
      ],
      background: null,
    },
  };
}

export function createParkingTemplate(): Project {
  const m = PIXELS_PER_METER;
  const x0 = 100;
  const y0 = 100;
  const W = 16 * m;
  const H = 10 * m;

  return {
    meta: {
      id: createId('proj'),
      name: 'محوطه پارکینگ و ورودی',
      customer: 'ساختمان مسکونی سرو',
      phone: '',
      address: '',
      date: getTodayPersian(),
      slackPercent: 20,
      wallOcclusion: true,
      showFov: true,
      showDimensions: true,
      showGrid: true,
      snapStep: 0.25,
      updatedAt: Date.now(),
    },
    data: {
      walls: [
        { id: 'pw-1', x1: x0, y1: y0, x2: x0 + W, y2: y0, thickness: 10 },
        { id: 'pw-2', x1: x0 + W, y1: y0, x2: x0 + W, y2: y0 + H, thickness: 10 },
        { id: 'pw-3', x1: x0 + W, y1: y0 + H, x2: x0 + 10.5 * m, y2: y0 + H, thickness: 10 },
        { id: 'pw-4', x1: x0 + 6.5 * m, y1: y0 + H, x2: x0, y2: y0 + H, thickness: 10 },
        { id: 'pw-5', x1: x0, y1: y0 + H, x2: x0, y2: y0, thickness: 10 },
      ],
      openings: [
        { id: 'po-1', type: 'door', x: x0 + 8.5 * m, y: y0 + H, angle: 0, width: 3.8 },
      ],
      pillars: [
        { id: 'pp-1', x: x0 + 5.2 * m, y: y0 + 4.8 * m, width: 0.65, height: 0.65, angle: 0 },
        { id: 'pp-2', x: x0 + 10.8 * m, y: y0 + 4.8 * m, width: 0.65, height: 0.65, angle: 0 },
      ],
      cameras: [
        {
          id: 'pc-1',
          code: 'C1',
          type: 'bullet',
          x: x0 + 6.2 * m,
          y: y0 + 9.4 * m,
          angle: 280,
          fov: 65,
          range: 11,
          color: '#0f766e',
          resolution: '4MP',
          lens: '3.6mm',
          height: 3.2,
          note: 'پلاک‌خوان / درب ورودی خودرو',
        },
        {
          id: 'pc-2',
          code: 'C2',
          type: 'bullet',
          x: x0 + 0.4 * m,
          y: y0 + 0.4 * m,
          angle: 35,
          fov: 75,
          range: 14,
          color: '#0284c7',
          resolution: '5MP',
          lens: '2.8mm',
          height: 3.5,
          note: 'پوشش مورب محوطه غربی',
        },
        {
          id: 'pc-3',
          code: 'C3',
          type: 'ptz',
          x: x0 + 15.4 * m,
          y: y0 + 0.6 * m,
          angle: 135,
          fov: 360,
          range: 12,
          color: '#d97706',
          resolution: '4MP',
          lens: 'موتورایز 25x',
          height: 4.0,
          note: 'پوشش چرخشی کل پارکینگ',
        },
      ],
      devices: [
        {
          id: 'pd-1',
          code: 'NVR-1',
          type: 'nvr',
          x: x0 + 15 * m,
          y: y0 + 9.2 * m,
          label: 'اتاقک نگهبانی / NVR',
          channels: 8,
          note: 'دارای UPS',
        },
      ],
      cables: [],
      notes: [
        { id: 'pn-1', x: x0 + 8.5 * m, y: y0 + 9.3 * m, text: 'درب ریموتی پارکینگ', fontSize: 14 },
        { id: 'pn-2', x: x0 + 8 * m, y: y0 + 3.2 * m, text: 'فضای پارک خودروها', fontSize: 16 },
      ],
      background: null,
    },
  };
}
