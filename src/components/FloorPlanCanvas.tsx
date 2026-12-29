import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { CAMERA_PRESETS, DEFAULT_WALL_THICKNESS, PIXELS_PER_METER, TOOL_HINTS, createId } from '../constants';
import {
  CameraItem,
  CameraType,
  DeviceItem,
  FloorPlanData,
  Opening,
  Pillar,
  Point,
  ProjectMeta,
  SelectedItem,
  TextNote,
  ToolType,
  Wall,
} from '../types';
import {
  computeFovPolygon,
  degToRad,
  distance,
  getBlockingSegments,
  normalizeAngle,
  pointToSegmentDistance,
  polygonToSvgPath,
  polylineLengthMeters,
  radToDeg,
  snapOrtho,
  snapPoint,
} from '../utils/geometry';

interface ViewState {
  x: number;
  y: number;
  zoom: number;
}

interface FloorPlanCanvasProps {
  meta: ProjectMeta;
  data: FloorPlanData;
  activeTool: ToolType;
  selected: SelectedItem;
  view: ViewState;
  onViewChange: (v: ViewState) => void;
  onSelect: (item: SelectedItem) => void;
  onCommitData: (updater: (prev: FloorPlanData) => FloorPlanData) => void;
  onLiveData: (updater: (prev: FloorPlanData) => FloorPlanData) => void;
  onPushHistory: () => void;
  onSetTool: (tool: ToolType) => void;
  isDark: boolean;
}

type DragState =
  | { kind: 'pan'; startClientX: number; startClientY: number; origX: number; origY: number }
  | { kind: 'room'; startWorld: Point; currWorld: Point }
  | { kind: 'move-camera'; id: string; dx: number; dy: number }
  | { kind: 'cam-range-angle'; id: string }
  | { kind: 'cam-fov'; id: string }
  | { kind: 'move-device'; id: string; dx: number; dy: number }
  | { kind: 'move-pillar'; id: string; dx: number; dy: number }
  | { kind: 'move-opening'; id: string; dx: number; dy: number }
  | { kind: 'move-note'; id: string; dx: number; dy: number }
  | { kind: 'move-wall'; id: string; startWorld: Point; orig: Wall }
  | { kind: 'wall-end'; id: string; end: '1' | '2' }
  | { kind: 'move-cable-pt'; id: string; index: number }
  | { kind: 'move-bg'; startWorld: Point; origX: number; origY: number };

function getNextCode(existing: { code: string }[], prefix: string): string {
  const nums = existing
    .map((e) => {
      const m = e.code.match(new RegExp(`^${prefix}-?(\\d+)$`));
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n) => n > 0);
  const next = nums.length > 0 ? Math.max(...nums) + 1 : 1;
  return `${prefix}${next}`;
}

export const FloorPlanCanvas: React.FC<FloorPlanCanvasProps> = ({
  meta,
  data,
  activeTool,
  selected,
  view,
  onViewChange,
  onSelect,
  onCommitData,
  onLiveData,
  onPushHistory,
  onSetTool,
  isDark,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [wallAnchor, setWallAnchor] = useState<Point | null>(null);
  const [cablePoints, setCablePoints] = useState<Point[]>([]);
  const [hoverWorld, setHoverWorld] = useState<Point | null>(null);
  const [shiftPressed, setShiftPressed] = useState(false);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; zoom: number; midX: number; midY: number; vx: number; vy: number } | null>(null);
  const historyPushedForDragRef = useRef(false);

  // Clear in-progress drawing when switching tools
  useEffect(() => {
    setWallAnchor(null);
    setCablePoints([]);
  }, [activeTool]);

  // Keyboard helpers (Space pan, Shift ortho, Esc finish drawing, Enter finish cable)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
      }
      if (e.key === 'Shift') setShiftPressed(true);
      if (e.key === 'Escape') {
        setWallAnchor(null);
        setCablePoints([]);
        setDrag(null);
        onSelect(null);
      }
      if (e.key === 'Enter' && cablePoints.length >= 2) {
        finishCable(cablePoints);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
      if (e.key === 'Shift') setShiftPressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cablePoints]);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - view.x) / view.zoom,
        y: (clientY - rect.top - view.y) / view.zoom,
      };
    },
    [view],
  );

  // Snap point to nearby wall endpoint or grid
  const smartSnap = useCallback(
    (raw: Point, snapToDevices = false): Point => {
      const threshold = 14 / view.zoom;
      if (snapToDevices) {
        for (const c of data.cameras) {
          if (distance(raw, { x: c.x, y: c.y }) < threshold + 6) return { x: c.x, y: c.y };
        }
        for (const d of data.devices) {
          if (distance(raw, { x: d.x, y: d.y }) < threshold + 8) return { x: d.x, y: d.y };
        }
      }
      for (const w of data.walls) {
        if (distance(raw, { x: w.x1, y: w.y1 }) < threshold) return { x: w.x1, y: w.y1 };
        if (distance(raw, { x: w.x2, y: w.y2 }) < threshold) return { x: w.x2, y: w.y2 };
      }
      return snapPoint(raw, meta.snapStep);
    },
    [data.cameras, data.devices, data.walls, meta.snapStep, view.zoom],
  );

  // Snap an opening (door/window) onto the nearest wall segment
  const snapToNearestWall = useCallback(
    (pt: Point): { x: number; y: number; angle: number } => {
      let bestDist = 36 / view.zoom;
      let best: { x: number; y: number; angle: number } | null = null;
      for (const w of data.walls) {
        const res = pointToSegmentDistance(pt, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 });
        if (res.dist < bestDist) {
          bestDist = res.dist;
          const ang = radToDeg(Math.atan2(w.y2 - w.y1, w.x2 - w.x1));
          best = { x: res.closest.x, y: res.closest.y, angle: ang };
        }
      }
      if (best) return best;
      const snapped = snapPoint(pt, meta.snapStep);
      return { x: snapped.x, y: snapped.y, angle: 0 };
    },
    [data.walls, meta.snapStep, view.zoom],
  );

  const finishCable = useCallback(
    (pts: Point[]) => {
      if (pts.length < 2) {
        setCablePoints([]);
        return;
      }
      // Try auto-linking camera if first or last point lands on one
      const startCam = data.cameras.find((c) => distance(pts[0], { x: c.x, y: c.y }) < 16);
      const endCam = data.cameras.find((c) => distance(pts[pts.length - 1], { x: c.x, y: c.y }) < 16);
      const linkedCam = startCam || endCam;
      const label = linkedCam
        ? `${linkedCam.code} → رک`
        : `مسیر ${data.cables.length + 1}`;
      const newId = createId('cab');
      onCommitData((prev) => ({
        ...prev,
        cables: [
          ...prev.cables,
          {
            id: newId,
            label,
            points: pts,
            cableType: 'CAT6 UTP',
            cameraId: linkedCam?.id,
          },
        ],
      }));
      setCablePoints([]);
      onSelect({ kind: 'cable', id: newId });
    },
    [data.cables.length, data.cameras, onCommitData, onSelect],
  );

  // Compute blocking segments once per wall/pillar change
  const blockingSegments = useMemo(
    () => getBlockingSegments(data.walls, data.pillars),
    [data.walls, data.pillars],
  );

  // Compute camera FOV polygons
  const fovPaths = useMemo(() => {
    if (!meta.showFov) return {};
    const map: Record<string, string> = {};
    for (const cam of data.cameras) {
      const poly = computeFovPolygon(cam, blockingSegments, meta.wallOcclusion);
      map[cam.id] = polygonToSvgPath(poly);
    }
    return map;
  }, [data.cameras, blockingSegments, meta.showFov, meta.wallOcclusion]);

  // Wheel zoom around cursor
  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextZoom = Math.min(3.5, Math.max(0.25, view.zoom * factor));
    const ratio = nextZoom / view.zoom;
    onViewChange({
      zoom: nextZoom,
      x: mx - (mx - view.x) * ratio,
      y: my - (my - view.y) * ratio,
    });
  };

  // Place item helpers
  const placeCamera = (camType: CameraType, pt: Point) => {
    const preset = CAMERA_PRESETS[camType];
    const snapped = snapPoint(pt, meta.snapStep);
    const code = getNextCode(data.cameras, 'C');
    const newCam: CameraItem = {
      id: createId('cam'),
      code,
      type: camType,
      x: snapped.x,
      y: snapped.y,
      angle: 90,
      fov: preset.fov,
      range: preset.range,
      color: preset.color,
      resolution: preset.resolution,
      lens: preset.lens,
      height: preset.height,
      note: '',
    };
    onCommitData((prev) => ({ ...prev, cameras: [...prev.cameras, newCam] }));
    onSelect({ kind: 'camera', id: newCam.id });
    onSetTool('select');
  };

  const placeDevice = (type: 'nvr' | 'rack', pt: Point) => {
    const snapped = snapPoint(pt, meta.snapStep);
    const prefix = type === 'nvr' ? 'NVR-' : 'RACK-';
    const existing = data.devices.filter((d) => d.type === type);
    const code = getNextCode(existing, prefix);
    const newDev: DeviceItem = {
      id: createId('dev'),
      code,
      type,
      x: snapped.x,
      y: snapped.y,
      label: type === 'nvr' ? 'دستگاه NVR' : 'رک شبکه / PoE',
      channels: type === 'nvr' ? 8 : undefined,
      note: '',
    };
    onCommitData((prev) => ({ ...prev, devices: [...prev.devices, newDev] }));
    onSelect({ kind: 'device', id: newDev.id });
    onSetTool('select');
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 2) {
      // Right-click cancels active wall/cable chain
      setWallAnchor(null);
      if (cablePoints.length >= 2) finishCable(cablePoints);
      else setCablePoints([]);
      return;
    }

    svgRef.current?.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Pinch-to-zoom with 2 fingers on touch devices
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = svgRef.current!.getBoundingClientRect();
      pinchRef.current = {
        dist,
        zoom: view.zoom,
        midX: (pts[0].x + pts[1].x) / 2 - rect.left,
        midY: (pts[0].y + pts[1].y) / 2 - rect.top,
        vx: view.x,
        vy: view.y,
      };
      setDrag(null);
      return;
    }

    const world = clientToWorld(e.clientX, e.clientY);

    // Pan with hand tool, space key, or middle mouse button
    if (activeTool === 'pan' || spacePressed || e.button === 1) {
      setDrag({ kind: 'pan', startClientX: e.clientX, startClientY: e.clientY, origX: view.x, origY: view.y });
      return;
    }

    if (activeTool === 'wall') {
      let pt = smartSnap(world);
      if (wallAnchor && (shiftPressed || Math.abs(pt.x - wallAnchor.x) < 10 || Math.abs(pt.y - wallAnchor.y) < 10)) {
        pt = snapOrtho(wallAnchor, pt);
      }
      if (!wallAnchor) {
        setWallAnchor(pt);
      } else if (distance(wallAnchor, pt) > 8) {
        const newWall: Wall = {
          id: createId('w'),
          x1: wallAnchor.x,
          y1: wallAnchor.y,
          x2: pt.x,
          y2: pt.y,
          thickness: DEFAULT_WALL_THICKNESS,
        };
        onCommitData((prev) => ({ ...prev, walls: [...prev.walls, newWall] }));
        setWallAnchor(pt);
      }
      return;
    }

    if (activeTool === 'room') {
      const snapped = snapPoint(world, meta.snapStep);
      setDrag({ kind: 'room', startWorld: snapped, currWorld: snapped });
      return;
    }

    if (activeTool === 'door' || activeTool === 'window') {
      const snapped = snapToNearestWall(world);
      const op: Opening = {
        id: createId('op'),
        type: activeTool,
        x: snapped.x,
        y: snapped.y,
        angle: snapped.angle,
        width: activeTool === 'door' ? 1.0 : 1.6,
        flipped: false,
      };
      onCommitData((prev) => ({ ...prev, openings: [...prev.openings, op] }));
      onSelect({ kind: 'opening', id: op.id });
      return;
    }

    if (activeTool === 'pillar') {
      const snapped = snapPoint(world, meta.snapStep);
      const pil: Pillar = {
        id: createId('pil'),
        x: snapped.x,
        y: snapped.y,
        width: 0.55,
        height: 0.55,
        angle: 0,
      };
      onCommitData((prev) => ({ ...prev, pillars: [...prev.pillars, pil] }));
      onSelect({ kind: 'pillar', id: pil.id });
      return;
    }

    if (activeTool === 'cam-dome') return placeCamera('dome', world);
    if (activeTool === 'cam-bullet') return placeCamera('bullet', world);
    if (activeTool === 'cam-ptz') return placeCamera('ptz', world);
    if (activeTool === 'cam-fisheye') return placeCamera('fisheye', world);
    if (activeTool === 'nvr') return placeDevice('nvr', world);
    if (activeTool === 'rack') return placeDevice('rack', world);

    if (activeTool === 'cable') {
      let pt = smartSnap(world, true);
      if (cablePoints.length > 0 && shiftPressed) {
        pt = snapOrtho(cablePoints[cablePoints.length - 1], pt);
      }
      setCablePoints((prev) => [...prev, pt]);
      return;
    }

    if (activeTool === 'note') {
      const note: TextNote = {
        id: createId('n'),
        x: world.x,
        y: world.y,
        text: 'یادداشت جدید',
        fontSize: 14,
      };
      onCommitData((prev) => ({ ...prev, notes: [...prev.notes, note] }));
      onSelect({ kind: 'note', id: note.id });
      onSetTool('select');
      return;
    }

    // In select mode clicking empty canvas deselects (or drags unlocked background image)
    if (activeTool === 'select') {
      onSelect(null);
      if (data.background && !data.background.locked) {
        const bg = data.background;
        const bw = bg.naturalWidth * bg.scale;
        const bh = bg.naturalHeight * bg.scale;
        if (world.x >= bg.x && world.x <= bg.x + bw && world.y >= bg.y && world.y <= bg.y + bh) {
          historyPushedForDragRef.current = false;
          setDrag({ kind: 'move-bg', startWorld: world, origX: bg.x, origY: bg.y });
          return;
        }
      }
      // Also allow dragging empty canvas to pan effortlessly!
      setDrag({ kind: 'pan', startClientX: e.clientX, startClientY: e.clientY, origX: view.x, origY: view.y });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Handle 2-finger pinch zoom
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZoom = Math.min(3.5, Math.max(0.25, (pinchRef.current.zoom * dist) / pinchRef.current.dist));
      const ratio = nextZoom / pinchRef.current.zoom;
      onViewChange({
        zoom: nextZoom,
        x: pinchRef.current.midX - (pinchRef.current.midX - pinchRef.current.vx) * ratio,
        y: pinchRef.current.midY - (pinchRef.current.midY - pinchRef.current.vy) * ratio,
      });
      return;
    }

    const world = clientToWorld(e.clientX, e.clientY);
    setHoverWorld(world);

    if (!drag) return;

    const pushOnce = () => {
      if (!historyPushedForDragRef.current) {
        onPushHistory();
        historyPushedForDragRef.current = true;
      }
    };

    switch (drag.kind) {
      case 'pan': {
        onViewChange({
          ...view,
          x: drag.origX + (e.clientX - drag.startClientX),
          y: drag.origY + (e.clientY - drag.startClientY),
        });
        break;
      }
      case 'room': {
        setDrag({ ...drag, currWorld: snapPoint(world, meta.snapStep) });
        break;
      }
      case 'move-camera': {
        pushOnce();
        const pt = snapPoint({ x: world.x + drag.dx, y: world.y + drag.dy }, meta.snapStep);
        onLiveData((prev) => ({
          ...prev,
          cameras: prev.cameras.map((c) => (c.id === drag.id ? { ...c, x: pt.x, y: pt.y } : c)),
        }));
        break;
      }
      case 'cam-range-angle': {
        pushOnce();
        onLiveData((prev) => ({
          ...prev,
          cameras: prev.cameras.map((c) => {
            if (c.id !== drag.id) return c;
            const ang = Math.round(normalizeAngle(radToDeg(Math.atan2(world.y - c.y, world.x - c.x))));
            const rng = Math.max(1.5, Math.min(35, Math.round((distance({ x: c.x, y: c.y }, world) / PIXELS_PER_METER) * 2) / 2));
            return { ...c, angle: ang, range: rng };
          }),
        }));
        break;
      }
      case 'cam-fov': {
        pushOnce();
        onLiveData((prev) => ({
          ...prev,
          cameras: prev.cameras.map((c) => {
            if (c.id !== drag.id) return c;
            const mouseAng = normalizeAngle(radToDeg(Math.atan2(world.y - c.y, world.x - c.x)));
            let diff = Math.abs(mouseAng - c.angle);
            if (diff > 180) diff = 360 - diff;
            const fov = Math.max(16, Math.min(360, Math.round((diff * 2) / 2) * 2));
            return { ...c, fov };
          }),
        }));
        break;
      }
      case 'move-device': {
        pushOnce();
        const pt = snapPoint({ x: world.x + drag.dx, y: world.y + drag.dy }, meta.snapStep);
        onLiveData((prev) => ({
          ...prev,
          devices: prev.devices.map((d) => (d.id === drag.id ? { ...d, x: pt.x, y: pt.y } : d)),
        }));
        break;
      }
      case 'move-pillar': {
        pushOnce();
        const pt = snapPoint({ x: world.x + drag.dx, y: world.y + drag.dy }, meta.snapStep);
        onLiveData((prev) => ({
          ...prev,
          pillars: prev.pillars.map((p) => (p.id === drag.id ? { ...p, x: pt.x, y: pt.y } : p)),
        }));
        break;
      }
      case 'move-opening': {
        pushOnce();
        const snapped = snapToNearestWall({ x: world.x + drag.dx, y: world.y + drag.dy });
        onLiveData((prev) => ({
          ...prev,
          openings: prev.openings.map((o) =>
            o.id === drag.id ? { ...o, x: snapped.x, y: snapped.y, angle: snapped.angle } : o,
          ),
        }));
        break;
      }
      case 'move-note': {
        pushOnce();
        onLiveData((prev) => ({
          ...prev,
          notes: prev.notes.map((n) =>
            n.id === drag.id ? { ...n, x: world.x + drag.dx, y: world.y + drag.dy } : n,
          ),
        }));
        break;
      }
      case 'move-wall': {
        pushOnce();
        const dx = snapPoint(world, meta.snapStep).x - snapPoint(drag.startWorld, meta.snapStep).x;
        const dy = snapPoint(world, meta.snapStep).y - snapPoint(drag.startWorld, meta.snapStep).y;
        onLiveData((prev) => ({
          ...prev,
          walls: prev.walls.map((w) =>
            w.id === drag.id
              ? {
                  ...w,
                  x1: drag.orig.x1 + dx,
                  y1: drag.orig.y1 + dy,
                  x2: drag.orig.x2 + dx,
                  y2: drag.orig.y2 + dy,
                }
              : w,
          ),
        }));
        break;
      }
      case 'wall-end': {
        pushOnce();
        onLiveData((prev) => ({
          ...prev,
          walls: prev.walls.map((w) => {
            if (w.id !== drag.id) return w;
            let pt = smartSnap(world);
            if (shiftPressed) {
              const other = drag.end === '1' ? { x: w.x2, y: w.y2 } : { x: w.x1, y: w.y1 };
              pt = snapOrtho(other, pt);
            }
            return drag.end === '1' ? { ...w, x1: pt.x, y1: pt.y } : { ...w, x2: pt.x, y2: pt.y };
          }),
        }));
        break;
      }
      case 'move-cable-pt': {
        pushOnce();
        const pt = smartSnap(world, true);
        onLiveData((prev) => ({
          ...prev,
          cables: prev.cables.map((c) => {
            if (c.id !== drag.id) return c;
            const nextPts = c.points.map((p, idx) => (idx === drag.index ? pt : p));
            return { ...c, points: nextPts };
          }),
        }));
        break;
      }
      case 'move-bg': {
        pushOnce();
        const nx = drag.origX + (world.x - drag.startWorld.x);
        const ny = drag.origY + (world.y - drag.startWorld.y);
        onLiveData((prev) => ({
          ...prev,
          background: prev.background ? { ...prev.background, x: nx, y: ny } : null,
        }));
        break;
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }

    if (drag?.kind === 'room') {
      const { startWorld, currWorld } = drag;
      const x1 = Math.min(startWorld.x, currWorld.x);
      const y1 = Math.min(startWorld.y, currWorld.y);
      const x2 = Math.max(startWorld.x, currWorld.x);
      const y2 = Math.max(startWorld.y, currWorld.y);
      if (x2 - x1 >= 24 && y2 - y1 >= 24) {
        const newWalls: Wall[] = [
          { id: createId('w'), x1, y1, x2, y2: y1, thickness: DEFAULT_WALL_THICKNESS },
          { id: createId('w'), x1: x2, y1, x2, y2, thickness: DEFAULT_WALL_THICKNESS },
          { id: createId('w'), x1: x2, y1: y2, x2: x1, y2, thickness: DEFAULT_WALL_THICKNESS },
          { id: createId('w'), x1, y1: y2, x2: x1, y2: y1, thickness: DEFAULT_WALL_THICKNESS },
        ];
        onCommitData((prev) => ({ ...prev, walls: [...prev.walls, ...newWalls] }));
      }
    }

    historyPushedForDragRef.current = false;
    setDrag(null);
  };

  const startElementDrag = (e: React.PointerEvent, nextDrag: DragState, sel?: SelectedItem) => {
    if (activeTool !== 'select') return;
    e.stopPropagation();
    if (sel !== undefined) onSelect(sel);
    historyPushedForDragRef.current = false;
    setDrag(nextDrag);
  };

  // Preview wall target
  const previewWallEnd = useMemo(() => {
    if (activeTool !== 'wall' || !wallAnchor || !hoverWorld) return null;
    let pt = smartSnap(hoverWorld);
    if (shiftPressed || Math.abs(pt.x - wallAnchor.x) < 10 || Math.abs(pt.y - wallAnchor.y) < 10) {
      pt = snapOrtho(wallAnchor, pt);
    }
    return pt;
  }, [activeTool, wallAnchor, hoverWorld, smartSnap, shiftPressed]);

  // Preview cable target
  const previewCableEnd = useMemo(() => {
    if (activeTool !== 'cable' || cablePoints.length === 0 || !hoverWorld) return null;
    let pt = smartSnap(hoverWorld, true);
    if (shiftPressed) {
      pt = snapOrtho(cablePoints[cablePoints.length - 1], pt);
    }
    return pt;
  }, [activeTool, cablePoints, hoverWorld, smartSnap, shiftPressed]);

  const cursorClass = spacePressed || activeTool === 'pan'
    ? drag?.kind === 'pan'
      ? 'cursor-grabbing'
      : 'cursor-grab'
    : activeTool === 'select'
      ? 'cursor-default'
      : 'cursor-crosshair';

  const gridMinor = isDark ? 'rgba(148,163,184,0.08)' : 'rgba(148,163,184,0.22)';
  const gridMajor = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(100,116,139,0.28)';
  const wallStroke = isDark ? '#cbd5e1' : '#1e293b';
  const dimBg = isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)';
  const dimText = isDark ? '#cbd5e1' : '#334155';

  return (
    <div className="relative flex-1 overflow-hidden bg-slate-50 dark:bg-slate-950 select-none">
      <svg
        ref={svgRef}
        className={`w-full h-full block touch-none ${cursorClass}`}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
        onDoubleClick={() => {
          if (activeTool === 'wall') setWallAnchor(null);
          if (activeTool === 'cable' && cablePoints.length >= 2) finishCable(cablePoints);
        }}
      >
        <defs>
          <pattern
            id="grid-minor"
            width={PIXELS_PER_METER / 2}
            height={PIXELS_PER_METER / 2}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}
          >
            <path
              d={`M ${PIXELS_PER_METER / 2} 0 L 0 0 0 ${PIXELS_PER_METER / 2}`}
              fill="none"
              stroke={gridMinor}
              strokeWidth={1 / view.zoom}
            />
          </pattern>
          <pattern
            id="grid-major"
            width={PIXELS_PER_METER}
            height={PIXELS_PER_METER}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}
          >
            <rect width={PIXELS_PER_METER} height={PIXELS_PER_METER} fill="url(#grid-minor)" />
            <path
              d={`M ${PIXELS_PER_METER} 0 L 0 0 0 ${PIXELS_PER_METER}`}
              fill="none"
              stroke={gridMajor}
              strokeWidth={1 / view.zoom}
            />
          </pattern>
        </defs>

        {/* Infinite metric blueprint grid */}
        {meta.showGrid && <rect x="0" y="0" width="100%" height="100%" fill="url(#grid-major)" />}

        {/* World space transform */}
        <g transform={`translate(${view.x}, ${view.y}) scale(${view.zoom})`}>
          {/* Uploaded background sketch / blueprint */}
          {data.background && (
            <image
              href={data.background.dataUrl}
              x={data.background.x}
              y={data.background.y}
              width={data.background.naturalWidth * data.background.scale}
              height={data.background.naturalHeight * data.background.scale}
              opacity={data.background.opacity}
              style={{ pointerEvents: 'none' }}
            />
          )}

          {/* Layer 1: Camera FOV visibility cones */}
          {meta.showFov &&
            data.cameras.map((cam) => {
              const pathD = fovPaths[cam.id];
              if (!pathD) return null;
              const isSel = selected?.kind === 'camera' && selected.id === cam.id;
              return (
                <path
                  key={`fov-${cam.id}`}
                  d={pathD}
                  fill={cam.color}
                  fillOpacity={isSel ? 0.28 : 0.16}
                  stroke={cam.color}
                  strokeOpacity={isSel ? 0.9 : 0.45}
                  strokeWidth={isSel ? 1.8 : 1.1}
                  style={{ pointerEvents: 'none' }}
                />
              );
            })}

          {/* Layer 2: Cable runs */}
          {data.cables.map((cab) => {
            if (cab.points.length < 2) return null;
            const isSel = selected?.kind === 'cable' && selected.id === cab.id;
            const dAttr = cab.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
            const lenM = polylineLengthMeters(cab.points);
            const midIdx = Math.floor(cab.points.length / 2);
            const pA = cab.points[Math.max(0, midIdx - 1)];
            const pB = cab.points[midIdx];
            const mx = (pA.x + pB.x) / 2;
            const my = (pA.y + pB.y) / 2;

            return (
              <g key={cab.id}>
                <path
                  d={dAttr}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className={activeTool === 'select' ? 'cursor-pointer' : ''}
                  onPointerDown={(e) => {
                    if (activeTool === 'select') {
                      e.stopPropagation();
                      onSelect({ kind: 'cable', id: cab.id });
                    }
                  }}
                />
                <path
                  d={dAttr}
                  fill="none"
                  stroke={isSel ? '#0284c7' : '#ea580c'}
                  strokeWidth={isSel ? 3.2 : 2.4}
                  strokeDasharray="7 5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  style={{ pointerEvents: 'none' }}
                />
                {(isSel || meta.showDimensions) && (
                  <g transform={`translate(${mx}, ${my - 10})`} style={{ pointerEvents: 'none' }}>
                    <rect
                      x={-22}
                      y={-8}
                      width={44}
                      height={16}
                      rx={3}
                      fill={isSel ? '#0284c7' : '#ea580c'}
                      opacity={0.92}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="9.5"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight={600}
                      fill="#ffffff"
                    >
                      {lenM.toFixed(1)}m
                    </text>
                  </g>
                )}
                {isSel &&
                  cab.points.map((pt, idx) => (
                    <circle
                      key={`cabpt-${idx}`}
                      cx={pt.x}
                      cy={pt.y}
                      r={5.5}
                      fill="#ffffff"
                      stroke="#0284c7"
                      strokeWidth={2}
                      className="cursor-move"
                      onPointerDown={(e) =>
                        startElementDrag(e, { kind: 'move-cable-pt', id: cab.id, index: idx })
                      }
                    />
                  ))}
              </g>
            );
          })}

          {/* Layer 3: Walls */}
          {data.walls.map((w) => {
            const isSel = selected?.kind === 'wall' && selected.id === w.id;
            const lenM = distance({ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }) / PIXELS_PER_METER;
            const mx = (w.x1 + w.x2) / 2;
            const my = (w.y1 + w.y2) / 2;
            const ang = Math.atan2(w.y2 - w.y1, w.x2 - w.x1);
            const nx = -Math.sin(ang) * 16;
            const ny = Math.cos(ang) * 16;

            return (
              <g key={w.id}>
                {/* Wide invisible hit target */}
                <line
                  x1={w.x1}
                  y1={w.y1}
                  x2={w.x2}
                  y2={w.y2}
                  stroke="transparent"
                  strokeWidth={Math.max(18, w.thickness + 10)}
                  strokeLinecap="round"
                  className={activeTool === 'select' ? 'cursor-move' : ''}
                  onPointerDown={(e) => {
                    const world = clientToWorld(e.clientX, e.clientY);
                    startElementDrag(
                      e,
                      { kind: 'move-wall', id: w.id, startWorld: world, orig: { ...w } },
                      { kind: 'wall', id: w.id },
                    );
                  }}
                />
                <line
                  x1={w.x1}
                  y1={w.y1}
                  x2={w.x2}
                  y2={w.y2}
                  stroke={isSel ? '#0284c7' : wallStroke}
                  strokeWidth={w.thickness}
                  strokeLinecap="round"
                  style={{ pointerEvents: 'none' }}
                />
                {meta.showDimensions && lenM >= 0.7 && (
                  <g transform={`translate(${mx + nx}, ${my + ny})`} style={{ pointerEvents: 'none' }}>
                    <rect x={-21} y={-8} width={42} height={16} rx={3} fill={dimBg} />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight={600}
                      fill={isSel ? '#0284c7' : dimText}
                    >
                      {lenM.toFixed(1)}m
                    </text>
                  </g>
                )}
                {isSel && (
                  <>
                    <circle
                      cx={w.x1}
                      cy={w.y1}
                      r={6.5}
                      fill="#ffffff"
                      stroke="#0284c7"
                      strokeWidth={2.2}
                      className="cursor-move"
                      onPointerDown={(e) => startElementDrag(e, { kind: 'wall-end', id: w.id, end: '1' })}
                    />
                    <circle
                      cx={w.x2}
                      cy={w.y2}
                      r={6.5}
                      fill="#ffffff"
                      stroke="#0284c7"
                      strokeWidth={2.2}
                      className="cursor-move"
                      onPointerDown={(e) => startElementDrag(e, { kind: 'wall-end', id: w.id, end: '2' })}
                    />
                  </>
                )}
              </g>
            );
          })}

          {/* Layer 4: Pillars */}
          {data.pillars.map((p) => {
            const isSel = selected?.kind === 'pillar' && selected.id === p.id;
            const pw = p.width * PIXELS_PER_METER;
            const ph = p.height * PIXELS_PER_METER;
            return (
              <g
                key={p.id}
                transform={`translate(${p.x}, ${p.y}) rotate(${p.angle || 0})`}
                className={activeTool === 'select' ? 'cursor-move' : ''}
                onPointerDown={(e) => {
                  const world = clientToWorld(e.clientX, e.clientY);
                  startElementDrag(
                    e,
                    { kind: 'move-pillar', id: p.id, dx: p.x - world.x, dy: p.y - world.y },
                    { kind: 'pillar', id: p.id },
                  );
                }}
              >
                <rect
                  x={-pw / 2}
                  y={-ph / 2}
                  width={pw}
                  height={ph}
                  fill={isDark ? '#94a3b8' : '#334155'}
                  stroke={isSel ? '#0284c7' : isDark ? '#e2e8f0' : '#0f172a'}
                  strokeWidth={isSel ? 2.5 : 1.5}
                  rx={2}
                />
                <line x1={-pw / 2} y1={-ph / 2} x2={pw / 2} y2={ph / 2} stroke="rgba(255,255,255,0.25)" strokeWidth={1} />
                <line x1={pw / 2} y1={-ph / 2} x2={-pw / 2} y2={ph / 2} stroke="rgba(255,255,255,0.25)" strokeWidth={1} />
              </g>
            );
          })}

          {/* Layer 5: Doors & Windows */}
          {data.openings.map((op) => {
            const isSel = selected?.kind === 'opening' && selected.id === op.id;
            const ow = op.width * PIXELS_PER_METER;
            const flip = op.flipped ? -1 : 1;
            return (
              <g
                key={op.id}
                transform={`translate(${op.x}, ${op.y}) rotate(${op.angle})`}
                className={activeTool === 'select' ? 'cursor-move' : ''}
                onPointerDown={(e) => {
                  const world = clientToWorld(e.clientX, e.clientY);
                  startElementDrag(
                    e,
                    { kind: 'move-opening', id: op.id, dx: op.x - world.x, dy: op.y - world.y },
                    { kind: 'opening', id: op.id },
                  );
                }}
              >
                {op.type === 'door' ? (
                  <>
                    <rect x={-ow / 2} y={-7} width={ow} height={14} fill={isDark ? '#020617' : '#f8fafc'} />
                    <line
                      x1={-ow / 2}
                      y1={0}
                      x2={-ow / 2}
                      y2={flip * ow}
                      stroke={isSel ? '#0284c7' : '#0369a1'}
                      strokeWidth={2.5}
                    />
                    <path
                      d={`M ${-ow / 2} ${flip * ow} A ${ow} ${ow} 0 0 ${flip > 0 ? 0 : 1} ${ow / 2} 0`}
                      fill="none"
                      stroke={isSel ? '#0284c7' : '#0369a1'}
                      strokeWidth={1.3}
                      strokeDasharray="4 3"
                    />
                  </>
                ) : (
                  <>
                    <rect
                      x={-ow / 2}
                      y={-5}
                      width={ow}
                      height={10}
                      fill={isDark ? '#0c4a6e' : '#bae6fd'}
                      stroke={isSel ? '#0284c7' : '#0284c7'}
                      strokeWidth={isSel ? 2.4 : 1.6}
                    />
                    <line x1={-ow / 2} y1={0} x2={ow / 2} y2={0} stroke="#0284c7" strokeWidth={1.2} />
                  </>
                )}
              </g>
            );
          })}

          {/* Layer 6: NVR / Rack devices */}
          {data.devices.map((d) => {
            const isSel = selected?.kind === 'device' && selected.id === d.id;
            return (
              <g
                key={d.id}
                transform={`translate(${d.x}, ${d.y})`}
                className={activeTool === 'select' ? 'cursor-move' : ''}
                onPointerDown={(e) => {
                  const world = clientToWorld(e.clientX, e.clientY);
                  startElementDrag(
                    e,
                    { kind: 'move-device', id: d.id, dx: d.x - world.x, dy: d.y - world.y },
                    { kind: 'device', id: d.id },
                  );
                }}
              >
                <rect
                  x={-20}
                  y={-14}
                  width={40}
                  height={28}
                  rx={4}
                  fill={d.type === 'nvr' ? '#0f172a' : '#1e3a8a'}
                  stroke={isSel ? '#38bdf8' : '#ffffff'}
                  strokeWidth={isSel ? 2.6 : 1.8}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight={700}
                  fill="#ffffff"
                >
                  {d.type === 'nvr' ? 'NVR' : 'RACK'}
                </text>
                <text
                  y={25}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={600}
                  fill={isDark ? '#e2e8f0' : '#0f172a'}
                  style={{ paintOrder: 'stroke', stroke: isDark ? '#020617' : '#f8fafc', strokeWidth: 3 }}
                >
                  {d.label}
                </text>
              </g>
            );
          })}

          {/* Layer 7: Cameras + interactive rotation/range/FOV handles */}
          {data.cameras.map((cam) => {
            const isSel = selected?.kind === 'camera' && selected.id === cam.id;
            const rangePx = cam.range * PIXELS_PER_METER;
            const handleX = cam.x + Math.cos(degToRad(cam.angle)) * rangePx;
            const handleY = cam.y + Math.sin(degToRad(cam.angle)) * rangePx;
            const fovEdgeRad = degToRad(cam.angle + cam.fov / 2);
            const fovHandleDist = Math.min(rangePx, Math.max(48, rangePx * 0.65));
            const fovHandleX = cam.x + Math.cos(fovEdgeRad) * fovHandleDist;
            const fovHandleY = cam.y + Math.sin(fovEdgeRad) * fovHandleDist;

            return (
              <g key={cam.id}>
                {/* Selected camera interactive handles */}
                {isSel && (
                  <g>
                    {/* Center axis dashed guide */}
                    <line
                      x1={cam.x}
                      y1={cam.y}
                      x2={handleX}
                      y2={handleY}
                      stroke={cam.color}
                      strokeWidth={1.4}
                      strokeDasharray="4 4"
                      style={{ pointerEvents: 'none' }}
                    />
                    {/* Range + Angle drag handle */}
                    <circle
                      cx={handleX}
                      cy={handleY}
                      r={8}
                      fill="#ffffff"
                      stroke={cam.color}
                      strokeWidth={2.6}
                      className="cursor-grab active:cursor-grabbing"
                      onPointerDown={(e) => startElementDrag(e, { kind: 'cam-range-angle', id: cam.id })}
                    />
                    <g transform={`translate(${handleX}, ${handleY - 18})`} style={{ pointerEvents: 'none' }}>
                      <rect x={-32} y={-9} width={64} height={18} rx={4} fill="#0f172a" />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#ffffff"
                      >
                        {cam.range.toFixed(1)}m · {Math.round(cam.angle)}°
                      </text>
                    </g>

                    {/* FOV Width handle */}
                    {cam.fov < 359 && (
                      <circle
                        cx={fovHandleX}
                        cy={fovHandleY}
                        r={6.5}
                        fill={cam.color}
                        stroke="#ffffff"
                        strokeWidth={2}
                        className="cursor-ew-resize"
                        onPointerDown={(e) => startElementDrag(e, { kind: 'cam-fov', id: cam.id })}
                      />
                    )}
                  </g>
                )}

                {/* Camera Body */}
                <g
                  transform={`translate(${cam.x}, ${cam.y})`}
                  className={activeTool === 'select' ? 'cursor-move' : ''}
                  onPointerDown={(e) => {
                    const world = clientToWorld(e.clientX, e.clientY);
                    startElementDrag(
                      e,
                      { kind: 'move-camera', id: cam.id, dx: cam.x - world.x, dy: cam.y - world.y },
                      { kind: 'camera', id: cam.id },
                    );
                  }}
                >
                  {isSel && (
                    <circle r={20} fill="none" stroke={cam.color} strokeWidth={1.6} strokeDasharray="3 3" />
                  )}
                  <circle
                    r={14}
                    fill={isDark ? '#0f172a' : '#ffffff'}
                    stroke={cam.color}
                    strokeWidth={2.6}
                  />
                  <g transform={`rotate(${cam.angle})`}>
                    {cam.type === 'bullet' ? (
                      <rect x={-2} y={-4.5} width={14} height={9} rx={2} fill={cam.color} />
                    ) : cam.type === 'fisheye' ? (
                      <>
                        <circle r={7} fill={cam.color} />
                        <circle r={3} fill="#ffffff" />
                      </>
                    ) : (
                      <>
                        <circle r={5.5} fill={cam.color} />
                        <polygon points="4,-4 13,0 4,4" fill={cam.color} />
                      </>
                    )}
                  </g>
                  {/* Crisp code tag */}
                  <rect x={-15} y={-29} width={30} height={15} rx={3} fill={isSel ? cam.color : '#0f172a'} />
                  <text
                    y={-21.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="9.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight={700}
                    fill="#ffffff"
                  >
                    {cam.code}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Layer 8: Text Notes */}
          {data.notes.map((n) => {
            const isSel = selected?.kind === 'note' && selected.id === n.id;
            return (
              <g
                key={n.id}
                transform={`translate(${n.x}, ${n.y})`}
                className={activeTool === 'select' ? 'cursor-move' : ''}
                onPointerDown={(e) => {
                  const world = clientToWorld(e.clientX, e.clientY);
                  startElementDrag(
                    e,
                    { kind: 'move-note', id: n.id, dx: n.x - world.x, dy: n.y - world.y },
                    { kind: 'note', id: n.id },
                  );
                }}
              >
                {isSel && (
                  <rect
                    x={-54}
                    y={-n.fontSize}
                    width={108}
                    height={n.fontSize * 1.9}
                    rx={4}
                    fill="rgba(2,132,199,0.08)"
                    stroke="#0284c7"
                    strokeWidth={1.2}
                    strokeDasharray="3 2"
                  />
                )}
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={n.fontSize}
                  fontWeight={600}
                  fill={isDark ? '#e2e8f0' : '#1e293b'}
                  style={{ paintOrder: 'stroke', stroke: isDark ? '#020617' : '#f8fafc', strokeWidth: 3.5 }}
                >
                  {n.text}
                </text>
              </g>
            );
          })}

          {/* Preview: active Wall drawing */}
          {activeTool === 'wall' && wallAnchor && previewWallEnd && (
            <g style={{ pointerEvents: 'none' }}>
              <line
                x1={wallAnchor.x}
                y1={wallAnchor.y}
                x2={previewWallEnd.x}
                y2={previewWallEnd.y}
                stroke="#0284c7"
                strokeWidth={DEFAULT_WALL_THICKNESS}
                strokeLinecap="round"
                opacity={0.75}
              />
              <circle cx={wallAnchor.x} cy={wallAnchor.y} r={5} fill="#0284c7" />
              <circle cx={previewWallEnd.x} cy={previewWallEnd.y} r={5} fill="#ffffff" stroke="#0284c7" strokeWidth={2} />
              <g
                transform={`translate(${(wallAnchor.x + previewWallEnd.x) / 2}, ${(wallAnchor.y + previewWallEnd.y) / 2 - 18})`}
              >
                <rect x={-26} y={-9} width={52} height={18} rx={4} fill="#0f172a" />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="10.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#ffffff"
                >
                  {(distance(wallAnchor, previewWallEnd) / PIXELS_PER_METER).toFixed(1)}m
                </text>
              </g>
            </g>
          )}

          {/* Preview: active Room box drag */}
          {drag?.kind === 'room' && (
            <g style={{ pointerEvents: 'none' }}>
              {(() => {
                const x = Math.min(drag.startWorld.x, drag.currWorld.x);
                const y = Math.min(drag.startWorld.y, drag.currWorld.y);
                const w = Math.abs(drag.currWorld.x - drag.startWorld.x);
                const h = Math.abs(drag.currWorld.y - drag.startWorld.y);
                return (
                  <>
                    <rect
                      x={x}
                      y={y}
                      width={w}
                      height={h}
                      fill="rgba(2,132,199,0.08)"
                      stroke="#0284c7"
                      strokeWidth={DEFAULT_WALL_THICKNESS}
                      opacity={0.8}
                    />
                    <g transform={`translate(${x + w / 2}, ${y + h / 2})`}>
                      <rect x={-48} y={-11} width={96} height={22} rx={4} fill="#0f172a" />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="11"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#ffffff"
                      >
                        {(w / PIXELS_PER_METER).toFixed(1)} × {(h / PIXELS_PER_METER).toFixed(1)}m
                      </text>
                    </g>
                  </>
                );
              })()}
            </g>
          )}

          {/* Preview: active Cable path */}
          {activeTool === 'cable' && cablePoints.length > 0 && (
            <g style={{ pointerEvents: 'none' }}>
              <path
                d={[...cablePoints, ...(previewCableEnd ? [previewCableEnd] : [])]
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                  .join(' ')}
                fill="none"
                stroke="#ea580c"
                strokeWidth={2.6}
                strokeDasharray="6 4"
              />
              {cablePoints.map((p, i) => (
                <circle key={`cp-${i}`} cx={p.x} cy={p.y} r={4.5} fill="#ea580c" stroke="#ffffff" strokeWidth={1.5} />
              ))}
              {previewCableEnd && (
                <g transform={`translate(${previewCableEnd.x}, ${previewCableEnd.y - 20})`}>
                  <rect x={-28} y={-9} width={56} height={18} rx={4} fill="#ea580c" />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#ffffff"
                  >
                    {polylineLengthMeters([...cablePoints, previewCableEnd]).toFixed(1)}m
                  </text>
                </g>
              )}
            </g>
          )}
        </g>
      </svg>

      {/* Active drawing action pill (Finish / Cancel wall or cable) */}
      {(wallAnchor || cablePoints.length > 0) && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-slate-900 text-white px-3.5 py-2 rounded-lg shadow-md text-xs">
          <span className="whitespace-nowrap">
            {wallAnchor
              ? 'رسم دیوار فعال است'
              : `مسیر کابل: ${polylineLengthMeters(cablePoints).toFixed(1)} متر`}
          </span>
          {cablePoints.length >= 2 && (
            <button
              onClick={() => finishCable(cablePoints)}
              className="flex items-center gap-1 px-2.5 py-1 bg-sky-500 hover:bg-sky-400 text-white rounded font-medium cursor-pointer whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              اتمام مسیر
            </button>
          )}
          <button
            onClick={() => {
              setWallAnchor(null);
              setCablePoints([]);
            }}
            className="flex items-center gap-1 px-2 py-1 bg-slate-700 hover:bg-slate-600 rounded cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            لغو
          </button>
        </div>
      )}

      {/* Subtle contextual tool guide */}
      <div className="pointer-events-none hidden sm:flex items-center gap-2 absolute bottom-3 right-3 z-10 px-3 py-1.5 bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-md text-xs text-slate-600 dark:text-slate-300">
        <span>{TOOL_HINTS[activeTool]}</span>
      </div>

      {/* Scale indicator (bottom left of canvas) */}
      <div className="pointer-events-none hidden sm:flex flex-col items-center gap-1 absolute bottom-3 left-3 z-10 px-2.5 py-1.5 bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-md text-[11px] text-slate-600 dark:text-slate-300">
        <span className="tabular-nums leading-none">
          {view.zoom >= 1.2 ? '۱ متر' : view.zoom >= 0.55 ? '۲ متر' : '۵ متر'}
        </span>
        <div
          className="h-1.5 border-b-2 border-x-2 border-slate-700 dark:border-slate-300"
          style={{
            width: `${(view.zoom >= 1.2 ? 1 : view.zoom >= 0.55 ? 2 : 5) * PIXELS_PER_METER * view.zoom}px`,
          }}
        />
      </div>
    </div>
  );
};
