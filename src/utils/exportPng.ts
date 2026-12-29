import { CAMERA_PRESETS, PIXELS_PER_METER } from '../constants';
import { Project } from '../types';
import { computeFovPolygon, distance, degToRad, getBlockingSegments, polylineLengthMeters } from './geometry';

function getSceneBounds(project: Project) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const expand = (x: number, y: number, pad = 24) => {
    if (x - pad < minX) minX = x - pad;
    if (y - pad < minY) minY = y - pad;
    if (x + pad > maxX) maxX = x + pad;
    if (y + pad > maxY) maxY = y + pad;
  };

  for (const w of project.data.walls) {
    expand(w.x1, w.y1, 40);
    expand(w.x2, w.y2, 40);
  }
  for (const p of project.data.pillars) {
    const pad = Math.max(p.width, p.height) * PIXELS_PER_METER;
    expand(p.x, p.y, pad + 20);
  }
  for (const c of project.data.cameras) {
    expand(c.x, c.y, 48);
  }
  for (const d of project.data.devices) {
    expand(d.x, d.y, 48);
  }
  for (const cab of project.data.cables) {
    for (const pt of cab.points) expand(pt.x, pt.y, 32);
  }
  for (const n of project.data.notes) {
    expand(n.x, n.y, 60);
  }
  if (project.data.background) {
    const bg = project.data.background;
    const bw = bg.naturalWidth * bg.scale;
    const bh = bg.naturalHeight * bg.scale;
    expand(bg.x, bg.y, 20);
    expand(bg.x + bw, bg.y + bh, 20);
  }

  if (!isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 600, maxY: 400 };
  }
  return { minX, minY, maxX, maxY };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function exportProjectPng(project: Project): Promise<void> {
  const bounds = getSceneBounds(project);
  const sceneW = Math.max(520, bounds.maxX - bounds.minX);
  const sceneH = Math.max(360, bounds.maxY - bounds.minY);
  const headerH = 74;
  const footerH = 78;
  const pad = 42;
  const totalW = Math.ceil(sceneW + pad * 2);
  const totalH = Math.ceil(sceneH + pad * 2 + headerH + footerH);

  const scale = Math.min(2.2, 2400 / totalW);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(totalW * scale);
  canvas.height = Math.round(totalH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  // Outer paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, totalW, totalH);

  // Outer architectural frame
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, totalW - 24, totalH - 24);

  // Header title bar
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(12, 12, totalW - 24, headerH);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Vazirmatn, sans-serif';
  ctx.textAlign = 'right';
  ctx.direction = 'rtl';
  ctx.fillText(project.meta.name || 'نقشه بازدید نظارت تصویری', totalW - 30, 44);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px Vazirmatn, sans-serif';
  const subParts = [
    project.meta.customer ? `مشتری: ${project.meta.customer}` : '',
    project.meta.address ? `نشانی: ${project.meta.address}` : '',
    `تاریخ: ${project.meta.date}`,
  ].filter(Boolean);
  ctx.fillText(subParts.join('   |   '), totalW - 30, 68);

  // Brand mark left side of header
  ctx.textAlign = 'left';
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 16px Vazirmatn, sans-serif';
  ctx.fillText('دیدنقشه', 30, 50);

  // Translate to scene region
  ctx.save();
  ctx.beginPath();
  ctx.rect(14, 12 + headerH, totalW - 28, totalH - 24 - headerH - footerH);
  ctx.clip();

  const offsetX = pad - bounds.minX;
  const offsetY = pad + headerH - bounds.minY;

  // Drafting background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(14, 12 + headerH, totalW - 28, totalH - 24 - headerH - footerH);

  // Metric grid
  if (project.meta.showGrid) {
    const startGX = Math.floor(bounds.minX / PIXELS_PER_METER) * PIXELS_PER_METER;
    const startGY = Math.floor(bounds.minY / PIXELS_PER_METER) * PIXELS_PER_METER;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startGX; x <= bounds.maxX + PIXELS_PER_METER; x += PIXELS_PER_METER) {
      ctx.moveTo(x + offsetX, 12 + headerH);
      ctx.lineTo(x + offsetX, totalH - 12 - footerH);
    }
    for (let y = startGY; y <= bounds.maxY + PIXELS_PER_METER; y += PIXELS_PER_METER) {
      ctx.moveTo(14, y + offsetY);
      ctx.lineTo(totalW - 14, y + offsetY);
    }
    ctx.stroke();
  }

  ctx.translate(offsetX, offsetY);

  // Background uploaded photo
  if (project.data.background) {
    const bg = project.data.background;
    const img = await loadImage(bg.dataUrl);
    if (img) {
      ctx.save();
      ctx.globalAlpha = bg.opacity;
      ctx.drawImage(img, bg.x, bg.y, bg.naturalWidth * bg.scale, bg.naturalHeight * bg.scale);
      ctx.restore();
    }
  }

  // FOV cones
  const blocking = getBlockingSegments(project.data.walls, project.data.pillars);
  if (project.meta.showFov) {
    for (const cam of project.data.cameras) {
      const poly = computeFovPolygon(cam, blocking, project.meta.wallOcclusion);
      if (poly.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
      ctx.closePath();
      ctx.fillStyle = `${cam.color}2b`;
      ctx.fill();
      ctx.strokeStyle = `${cam.color}88`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // Cables
  for (const cab of project.data.cables) {
    if (cab.points.length < 2) continue;
    ctx.save();
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cab.points[0].x, cab.points[0].y);
    for (let i = 1; i < cab.points.length; i++) ctx.lineTo(cab.points[i].x, cab.points[i].y);
    ctx.stroke();
    ctx.restore();
  }

  // Walls
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1e293b';
  for (const w of project.data.walls) {
    ctx.lineWidth = w.thickness;
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();

    if (project.meta.showDimensions) {
      const lenM = distance({ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }) / PIXELS_PER_METER;
      if (lenM >= 0.8) {
        const mx = (w.x1 + w.x2) / 2;
        const my = (w.y1 + w.y2) / 2;
        const ang = Math.atan2(w.y2 - w.y1, w.x2 - w.x1);
        const nx = -Math.sin(ang) * 16;
        const ny = Math.cos(ang) * 16;
        const label = `${lenM.toFixed(1)} m`;
        ctx.save();
        ctx.font = '600 11px "IBM Plex Mono", monospace';
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fillRect(mx + nx - tw / 2 - 4, my + ny - 8, tw + 8, 16);
        ctx.fillStyle = '#334155';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, mx + nx, my + ny);
        ctx.restore();
      }
    }
  }

  // Pillars
  for (const p of project.data.pillars) {
    const pw = p.width * PIXELS_PER_METER;
    const ph = p.height * PIXELS_PER_METER;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(degToRad(p.angle || 0));
    ctx.fillStyle = '#334155';
    ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    ctx.restore();
  }

  // Openings (doors & windows)
  for (const op of project.data.openings) {
    const ow = op.width * PIXELS_PER_METER;
    ctx.save();
    ctx.translate(op.x, op.y);
    ctx.rotate(degToRad(op.angle));
    if (op.type === 'door') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-ow / 2, -6, ow, 12);
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 2;
      const flip = op.flipped ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(-ow / 2, 0);
      ctx.lineTo(-ow / 2, flip * ow);
      ctx.stroke();
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(-ow / 2, 0, ow, flip > 0 ? 0 : -Math.PI / 2, flip > 0 ? Math.PI / 2 : 0);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-ow / 2, -5, ow, 10);
      ctx.strokeRect(-ow / 2, -5, ow, 10);
    }
    ctx.restore();
  }

  // Devices (NVR / Rack)
  for (const d of project.data.devices) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.fillStyle = d.type === 'nvr' ? '#0f172a' : '#1e3a8a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.fillRect(-18, -13, 36, 26);
    ctx.strokeRect(-18, -13, 36, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.type === 'nvr' ? 'NVR' : 'RACK', 0, 0);
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 11px Vazirmatn, sans-serif';
    ctx.fillText(d.label, 0, 24);
    ctx.restore();
  }

  // Cameras
  for (const c of project.data.cameras) {
    ctx.save();
    ctx.translate(c.x, c.y);

    // Body circle
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Directional lens wedge
    ctx.save();
    ctx.rotate(degToRad(c.angle));
    ctx.fillStyle = c.color;
    if (c.type === 'bullet') {
      ctx.fillRect(0, -4.5, 13, 9);
    } else if (c.type === 'dome' || c.type === 'ptz') {
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(5, -4);
      ctx.lineTo(13, 0);
      ctx.lineTo(5, 4);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Code badge below
    ctx.font = 'bold 10px "IBM Plex Mono", monospace';
    const tw = ctx.measureText(c.code).width;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-tw / 2 - 4, -27, tw + 8, 14);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.code, 0, -20);
    ctx.restore();
  }

  // Notes
  for (const n of project.data.notes) {
    ctx.save();
    ctx.fillStyle = '#1e293b';
    ctx.font = `600 ${n.fontSize}px Vazirmatn, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(n.text, n.x, n.y);
    ctx.restore();
  }

  ctx.restore();

  // Footer summary strip
  const fy = totalH - 12 - footerH;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(12, fy, totalW - 24, footerH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12, fy);
  ctx.lineTo(totalW - 12, fy);
  ctx.stroke();

  const counts = { dome: 0, bullet: 0, ptz: 0, fisheye: 0 };
  for (const c of project.data.cameras) counts[c.type]++;
  const rawCable = project.data.cables.reduce((s, cab) => s + polylineLengthMeters(cab.points), 0);
  const totalCable = Math.ceil(rawCable * (1 + project.meta.slackPercent / 100));

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px Vazirmatn, sans-serif';
  ctx.textAlign = 'right';
  ctx.direction = 'rtl';
  const summaryLine = `کل دوربین‌ها: ${project.data.cameras.length} عدد   ·   ${CAMERA_PRESETS.dome.shortLabel}: ${counts.dome}   ·   ${CAMERA_PRESETS.bullet.shortLabel}: ${counts.bullet}   ·   PTZ: ${counts.ptz}   ·   چشم‌ماهی: ${counts.fisheye}`;
  ctx.fillText(summaryLine, totalW - 30, fy + 28);

  ctx.fillStyle = '#475569';
  ctx.font = '12px Vazirmatn, sans-serif';
  ctx.fillText(
    `تجهیزات مرکزی (NVR/رک): ${project.data.devices.length} عدد   ·   برآورد متراژ کابل (با ${project.meta.slackPercent}٪ اضافه): ${totalCable} متر`,
    totalW - 30,
    fy + 54,
  );

  // Scale bar on left of footer
  const barPx = PIXELS_PER_METER * 2; // 2 meters
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(30, fy + 44);
  ctx.lineTo(30 + barPx, fy + 44);
  ctx.moveTo(30, fy + 38);
  ctx.lineTo(30, fy + 50);
  ctx.moveTo(30 + barPx, fy + 38);
  ctx.lineTo(30 + barPx, fy + 50);
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.font = '11px Vazirmatn, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('مقیاس: ۲ متر', 30 + barPx / 2, fy + 28);

  // Trigger download
  const link = document.createElement('a');
  const safeName = project.meta.name.replace(/[^\u0600-\u06FFa-zA-Z0-9-_]+/g, '_');
  link.download = `${safeName || 'cctv-plan'}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
