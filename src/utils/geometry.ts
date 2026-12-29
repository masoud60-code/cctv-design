import { PIXELS_PER_METER } from '../constants';
import { CameraItem, Pillar, Point, Wall } from '../types';

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function normalizeAngle(deg: number): number {
  let a = deg % 360;
  if (a < 0) a += 360;
  return a;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function distanceToMeters(px: number): number {
  return px / PIXELS_PER_METER;
}

export function snapValue(value: number, stepMeters: number): number {
  if (!stepMeters || stepMeters <= 0) return value;
  const stepPx = stepMeters * PIXELS_PER_METER;
  return Math.round(value / stepPx) * stepPx;
}

export function snapPoint(p: Point, stepMeters: number): Point {
  return {
    x: snapValue(p.x, stepMeters),
    y: snapValue(p.y, stepMeters),
  };
}

/** Snap an end point orthogonally (horizontal or vertical) relative to start point */
export function snapOrtho(start: Point, end: Point): Point {
  const dx = Math.abs(end.x - start.x);
  const dy = Math.abs(end.y - start.y);
  if (dx >= dy) {
    return { x: end.x, y: start.y };
  }
  return { x: start.x, y: end.y };
}

/** Distance from point P to segment AB */
export function pointToSegmentDistance(p: Point, a: Point, b: Point): { dist: number; closest: Point } {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) {
    return { dist: distance(p, a), closest: { x: a.x, y: a.y } };
  }
  let t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const closest = { x: a.x + t * vx, y: a.y + t * vy };
  return { dist: distance(p, closest), closest };
}

/** Convert walls and rectangular pillars into blocking line segments for FOV raycasting */
export function getBlockingSegments(walls: Wall[], pillars: Pillar[]): Segment[] {
  const segs: Segment[] = [];
  for (const w of walls) {
    segs.push({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 });
  }
  for (const p of pillars) {
    const hw = (p.width * PIXELS_PER_METER) / 2;
    const hh = (p.height * PIXELS_PER_METER) / 2;
    const rad = degToRad(p.angle || 0);
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rot = (dx: number, dy: number): Point => ({
      x: p.x + dx * cos - dy * sin,
      y: p.y + dx * sin + dy * cos,
    });
    const c1 = rot(-hw, -hh);
    const c2 = rot(hw, -hh);
    const c3 = rot(hw, hh);
    const c4 = rot(-hw, hh);
    segs.push(
      { x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y },
      { x1: c2.x, y1: c2.y, x2: c3.x, y2: c3.y },
      { x1: c3.x, y1: c3.y, x2: c4.x, y2: c4.y },
      { x1: c4.x, y1: c4.y, x2: c1.x, y2: c1.y },
    );
  }
  return segs;
}

/** Ray-segment intersection distance t along ray (ox, oy) + t*(dx, dy) */
function raySegmentIntersect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  seg: Segment,
  maxDist: number,
): number | null {
  const sx = seg.x2 - seg.x1;
  const sy = seg.y2 - seg.y1;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-9) return null;

  const qpx = seg.x1 - ox;
  const qpy = seg.y1 - oy;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * dy - qpy * dx) / denom;

  if (t >= 2 && t <= maxDist && u >= 0 && u <= 1) {
    return t;
  }
  return null;
}

/** Compute polygon points representing a camera's FOV cone (with optional wall occlusion) */
export function computeFovPolygon(
  cam: CameraItem,
  segments: Segment[],
  useOcclusion: boolean,
): Point[] {
  const r = cam.range * PIXELS_PER_METER;
  const isFullCircle = cam.fov >= 359;
  const startDeg = isFullCircle ? 0 : cam.angle - cam.fov / 2;
  const sweepDeg = isFullCircle ? 360 : cam.fov;

  // Dense uniform angular sweep gives super smooth arcs AND catches walls cleanly
  const stepDeg = isFullCircle ? 3 : Math.max(1.5, Math.min(3, sweepDeg / 36));
  const angles: number[] = [];

  for (let a = 0; a <= sweepDeg; a += stepDeg) {
    angles.push(degToRad(startDeg + a));
  }
  if (!isFullCircle) {
    const endRad = degToRad(startDeg + sweepDeg);
    if (Math.abs(angles[angles.length - 1] - endRad) > 1e-4) {
      angles.push(endRad);
    }
  }

  // If occluding, also cast rays toward exact segment endpoints inside the cone for crisp wall shadows
  if (useOcclusion && segments.length > 0) {
    const extra: number[] = [];
    const startRad = degToRad(startDeg);
    const sweepRad = degToRad(sweepDeg);
    const eps = 0.0025;

    for (const seg of segments) {
      const endpoints = [
        [seg.x1, seg.y1],
        [seg.x2, seg.y2],
      ];
      for (const [ex, ey] of endpoints) {
        const dist = Math.hypot(ex - cam.x, ey - cam.y);
        if (dist > r + 4 || dist < 4) continue;
        const ang = Math.atan2(ey - cam.y, ex - cam.x);
        if (isFullCircle) {
          extra.push(ang - eps, ang, ang + eps);
        } else {
          // Check if ang lies inside [startRad, startRad + sweepRad] mod 2PI
          let rel = (ang - startRad) % (Math.PI * 2);
          if (rel < 0) rel += Math.PI * 2;
          if (rel <= sweepRad) {
            const clampedMinus = Math.max(startRad, startRad + rel - eps);
            const clampedPlus = Math.min(startRad + sweepRad, startRad + rel + eps);
            extra.push(clampedMinus, startRad + rel, clampedPlus);
          }
        }
      }
    }

    if (extra.length > 0) {
      // Normalize all angles relative to startRad for sorting
      const normalizeRel = (rad: number): number => {
        let rel = (rad - startRad) % (Math.PI * 2);
        if (rel < 0) rel += Math.PI * 2;
        if (rel > Math.PI * 2 - 1e-6) rel = 0;
        return rel;
      };
      const combined = [...angles, ...extra].map((rad) => ({
        rad,
        rel: isFullCircle ? normalizeRel(rad) : rad - startRad,
      }));
      combined.sort((a, b) => a.rel - b.rel);
      angles.length = 0;
      for (const item of combined) {
        if (angles.length === 0 || Math.abs(item.rel - normalizeRel(angles[angles.length - 1])) > 1e-4) {
          angles.push(item.rad);
        }
      }
      if (!isFullCircle) {
        const endRad = startRad + sweepRad;
        angles[0] = startRad;
        angles[angles.length - 1] = endRad;
      }
    }
  }

  // Filter nearby segments for speed
  const activeSegs = useOcclusion
    ? segments.filter((s) => {
        const minX = Math.min(s.x1, s.x2);
        const maxX = Math.max(s.x1, s.x2);
        const minY = Math.min(s.y1, s.y2);
        const maxY = Math.max(s.y1, s.y2);
        return maxX >= cam.x - r && minX <= cam.x + r && maxY >= cam.y - r && minY <= cam.y + r;
      })
    : [];

  const poly: Point[] = [];
  if (!isFullCircle) {
    poly.push({ x: cam.x, y: cam.y });
  }

  for (const ang of angles) {
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let bestT = r;
    if (useOcclusion) {
      for (const seg of activeSegs) {
        const t = raySegmentIntersect(cam.x, cam.y, dx, dy, seg, bestT);
        if (t !== null && t < bestT) {
          bestT = t;
        }
      }
    }
    poly.push({
      x: cam.x + dx * bestT,
      y: cam.y + dy * bestT,
    });
  }

  return poly;
}

export function polygonToSvgPath(points: Point[]): string {
  if (points.length === 0) return '';
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}`;
  }
  d += ' Z';
  return d;
}

export function polylineLengthMeters(points: Point[]): number {
  let totalPx = 0;
  for (let i = 1; i < points.length; i++) {
    totalPx += distance(points[i - 1], points[i]);
  }
  return totalPx / PIXELS_PER_METER;
}

export function formatMeters(m: number): string {
  return `${m.toFixed(1)} م`;
}

export function formatNumber(n: number, decimals = 1): string {
  return Number(n.toFixed(decimals)).toString();
}
