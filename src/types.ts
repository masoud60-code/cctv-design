export interface Point {
  x: number;
  y: number;
}

export type CameraType = 'dome' | 'bullet' | 'ptz' | 'fisheye';
export type DeviceType = 'nvr' | 'rack';
export type OpeningType = 'door' | 'window';

export type ToolType =
  | 'select'
  | 'pan'
  | 'wall'
  | 'room'
  | 'door'
  | 'window'
  | 'pillar'
  | 'cam-dome'
  | 'cam-bullet'
  | 'cam-ptz'
  | 'cam-fisheye'
  | 'nvr'
  | 'rack'
  | 'cable'
  | 'note';

export interface Wall {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number; // world px (e.g. 6..12)
}

export interface Opening {
  id: string;
  type: OpeningType;
  x: number;
  y: number;
  angle: number; // degrees
  width: number; // meters
  flipped?: boolean; // door swing direction
}

export interface Pillar {
  id: string;
  x: number;
  y: number;
  width: number; // meters
  height: number; // meters
  angle: number; // degrees
}

export interface CameraItem {
  id: string;
  code: string; // e.g. C1, C2
  type: CameraType;
  x: number;
  y: number;
  angle: number; // degrees (0 = right, 90 = down)
  fov: number; // degrees (10..360)
  range: number; // meters (1..60)
  color: string;
  resolution: string; // e.g. 4MP
  lens: string; // e.g. 2.8mm
  height: number; // mounting height in meters
  note: string;
}

export interface DeviceItem {
  id: string;
  code: string; // e.g. NVR-1, RACK-1
  type: DeviceType;
  x: number;
  y: number;
  label: string;
  channels?: number;
  note: string;
}

export interface CableRun {
  id: string;
  label: string;
  points: Point[];
  cableType: string; // e.g. CAT6, RG59
  cameraId?: string;
}

export interface TextNote {
  id: string;
  x: number;
  y: number;
  text: string;
  fontSize: number; // 12..28
}

export interface BackgroundImage {
  dataUrl: string;
  opacity: number; // 0.05..1
  scale: number; // 0.2..4
  x: number;
  y: number;
  locked: boolean;
  naturalWidth: number;
  naturalHeight: number;
}

export interface FloorPlanData {
  walls: Wall[];
  openings: Opening[];
  pillars: Pillar[];
  cameras: CameraItem[];
  devices: DeviceItem[];
  cables: CableRun[];
  notes: TextNote[];
  background: BackgroundImage | null;
}

export interface ProjectMeta {
  id: string;
  name: string;
  customer: string;
  phone: string;
  address: string;
  date: string; // display string
  slackPercent: number; // extra cable allowance % (e.g. 15)
  wallOcclusion: boolean;
  showFov: boolean;
  showDimensions: boolean;
  showGrid: boolean;
  snapStep: number; // meters: 0, 0.25, 0.5, 1
  updatedAt: number;
}

export interface Project {
  meta: ProjectMeta;
  data: FloorPlanData;
}

export type SelectedItem =
  | { kind: 'wall'; id: string }
  | { kind: 'opening'; id: string }
  | { kind: 'pillar'; id: string }
  | { kind: 'camera'; id: string }
  | { kind: 'device'; id: string }
  | { kind: 'cable'; id: string }
  | { kind: 'note'; id: string }
  | null;
