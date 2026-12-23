/**
 * Uni+ 2D Mathematical Canvas & Neon Blackboard Plot Engine
 * Enforces 3-coordinate-space clarity (World <-> CSS <-> Backing Pixels),
 * exact equal-aspect scaling (sx === sy), non-colliding axes/ticks,
 * clamped line labels, clipped dots with pill backdrops, and zero mobile panelR overlap.
 */

import { parseMathRuns } from './mathEngine.js';

export const PAL = {
  bg: '#050403',
  gold: '#ffd58a',
  cream: '#fff1d6',
  blue: '#9cc9ff',
  cyan: '#9beeff',
  amber: '#ffd58a',
  pink: '#ff9c86',
  green: '#8ce2b0',
  violet: '#c7b3ff',
  white: '#f6e7cc',
  dim: '#b9a88c',
  grid: 'rgba(255,215,150,.11)',
  axis: 'rgba(255,220,165,.58)',
};

export function fmtN(v) {
  if (!Number.isFinite(v)) return '—';
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
}

export function niceStep(span, target = 8) {
  const raw = Math.abs(span) / Math.max(1, target);
  if (raw <= 0 || !Number.isFinite(raw)) return 1;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
}

/* Deterministic 66-particle warm-gold bokeh background sprite */
function _bokehRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const _bokehRand = _bokehRng(20261219);
const _BOKEH_PARTS = Array.from({ length: 66 }, () => ({
  x: _bokehRand(),
  y: _bokehRand(),
  r: 2.5 + _bokehRand() * _bokehRand() * 20,
  a: 0.045 + _bokehRand() * 0.16,
  dx: (_bokehRand() - 0.5) * 0.012,
  dy: (_bokehRand() - 0.5) * 0.009,
  ph: _bokehRand() * Math.PI * 2,
  sp: 0.2 + _bokehRand() * 0.55,
}));
let _bokehSprite = null;
function _getBokehSprite() {
  if (_bokehSprite || typeof document === 'undefined') return _bokehSprite;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const gx = cv.getContext('2d');
  if (!gx) return null;
  const grad = gx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,226,180,.92)');
  grad.addColorStop(0.35, 'rgba(255,208,145,.38)');
  grad.addColorStop(1, 'rgba(255,198,130,0)');
  gx.fillStyle = grad;
  gx.fillRect(0, 0, 64, 64);
  _bokehSprite = cv;
  return _bokehSprite;
}

export function bg(c, W, H, opts = {}) {
  c.save();
  // Warm black-gold cinema base + dual radial amber ambient glow
  c.fillStyle = '#050403';
  c.fillRect(0, 0, W, H);
  const g1 = c.createRadialGradient(W * 0.18, H * 0.28, 20, W * 0.18, H * 0.28, Math.max(W, H) * 0.65);
  g1.addColorStop(0, 'rgba(98, 62, 24, .34)');
  g1.addColorStop(1, 'rgba(5, 4, 3, 0)');
  c.fillStyle = g1;
  c.fillRect(0, 0, W, H);
  const g2 = c.createRadialGradient(W * 0.82, H * 0.72, 20, W * 0.82, H * 0.72, Math.max(W, H) * 0.6);
  g2.addColorStop(0, 'rgba(84, 54, 22, .25)');
  g2.addColorStop(1, 'rgba(5, 4, 3, 0)');
  c.fillStyle = g2;
  c.fillRect(0, 0, W, H);

  // Subtle warm drafting grid
  c.strokeStyle = 'rgba(255, 215, 150, .032)';
  c.lineWidth = 1;
  const step = 48;
  for (let x = 0; x < W; x += step) {
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke();
  }
  for (let y = 0; y < H; y += step) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
  }

  // 66 pre-rendered warm-gold bokeh sprites (paused when reducedMotion or hidden)
  const sp = _getBokehSprite();
  if (sp) {
    const freeze = Boolean(opts.reducedMotion) || (typeof document !== 'undefined' && document.hidden);
    const t = freeze ? 0 : (Number.isFinite(opts.time) ? opts.time : 0);
    for (const p of _BOKEH_PARTS) {
      const px = (((p.x + p.dx * t) % 1) + 1) % 1;
      const py = (((p.y + p.dy * t) % 1) + 1) % 1;
      const tw = 0.72 + 0.28 * Math.sin(t * p.sp * 2 + p.ph);
      const rad = ((p.r + 1.4 * Math.sin(t * p.sp + p.ph)) * W) / 1280 * 1.45;
      if (rad <= 0.5) continue;
      c.globalAlpha = Math.max(0, Math.min(1, p.a * tw));
      c.drawImage(sp, px * W - rad, py * H - rad, rad * 2, rad * 2);
    }
    c.globalAlpha = 1;
  }

  // Soft dark vignette framing the stage
  const vig = c.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.28, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,.52)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);
  c.restore();
}

export function setFont(c, size, o = {}) {
  const family = o.mono
    ? 'ui-monospace, "Cascadia Mono", Consolas, monospace'
    : o.hand
      ? '"Caveat", "BiauKai", "Kaiti SC", "STKaiti", "KaiTi", "DFKai-SB", "Noto Serif TC", serif'
      : '"PingFang HK", "Noto Sans HK", "Microsoft JhengHei", "Noto Sans TC", system-ui, sans-serif';
  c.font = (o.bold ? '700 ' : '') + (size || 15) + 'px ' + family;
}

export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function hasRichMath(s) {
  return typeof s === 'string' && (s.includes('^{') || s.includes('_{'));
}

export function measureRichText(c, s, size, opt = {}) {
  const str = typeof s === 'string' ? s : (s == null ? '' : String(s));
  if (!hasRichMath(str)) {
    setFont(c, size, opt);
    return c.measureText(str).width;
  }
  const runs = parseMathRuns(str);
  let total = 0;
  for (const r of runs) {
    const rs = r.script ? Math.max(8, Math.round(size * 0.68 * 10) / 10) : size;
    setFont(c, rs, opt);
    total += c.measureText(r.text).width + (r.script ? 0.5 : 0);
  }
  setFont(c, size, opt);
  return total;
}

export function drawRichText(c, s, x, y, size, opt = {}) {
  const str = typeof s === 'string' ? s : (s == null ? '' : String(s));
  const align = opt.align || 'left';
  if (!hasRichMath(str)) {
    setFont(c, size, opt);
    c.textAlign = align;
    c.textBaseline = opt.baseline || 'middle';
    if (opt.maxWidth) c.fillText(str, x, y, opt.maxWidth);
    else c.fillText(str, x, y);
    return;
  }
  const runs = parseMathRuns(str);
  const totalW = measureRichText(c, str, size, opt);
  c.save();
  if (opt.maxWidth && totalW > opt.maxWidth && totalW > 0) {
    c.translate(x, y);
    c.scale(opt.maxWidth / totalW, 1);
    c.translate(-x, -y);
  }
  let curX = align === 'center' ? x - totalW / 2 : align === 'right' ? x - totalW : x;
  c.textAlign = 'left';
  c.textBaseline = opt.baseline || 'middle';
  for (const r of runs) {
    const rs = r.script ? Math.max(8, Math.round(size * 0.68 * 10) / 10) : size;
    const dy = r.script === 'sup' ? -size * 0.34 : r.script === 'sub' ? size * 0.24 : 0;
    setFont(c, rs, opt);
    c.fillText(r.text, curX, y + dy);
    curX += c.measureText(r.text).width + (r.script ? 0.5 : 0);
  }
  c.restore();
}

export function txt(c, s, x, y, o = {}) {
  c.save();
  const fs = o.size || 15;
  setFont(c, fs, o);
  const padX = o.pill ? 6 : 0;
  const padY = o.pill ? 3 : 0;
  const align = o.align || 'left';
  const tw = o.pill || o.clampRect ? measureRichText(c, s, fs, o) : 0;
  const th = fs + padY * 2;
  let drawX = x;
  let drawY = y;
  let pillX = align === 'center' ? drawX - tw / 2 - padX : align === 'right' ? drawX - tw - padX : drawX - padX;
  let pillY = drawY - th / 2;

  if (o.clampRect) {
    const r = o.clampRect;
    const m = r.pad == null ? 4 : r.pad;
    const totalW = tw + padX * 2;
    const minPx = r.x + m;
    const maxPx = Math.max(minPx, r.x + r.w - totalW - m);
    const minPy = r.y + m;
    const maxPy = Math.max(minPy, r.y + r.h - th - m);
    const clampedPx = Math.max(minPx, Math.min(maxPx, pillX));
    const clampedPy = Math.max(minPy, Math.min(maxPy, pillY));
    drawX += clampedPx - pillX;
    drawY += clampedPy - pillY;
    pillX = clampedPx;
    pillY = clampedPy;
  }

  if (o.pill) {
    rr(c, pillX, pillY, tw + padX * 2, th, 6);
    c.fillStyle = o.pillBg || 'rgba(12,9,6,.88)';
    c.fill();
    if (o.pillBorder) {
      c.strokeStyle = o.pillBorder;
      c.lineWidth = 1;
      c.stroke();
    }
  }
  c.fillStyle = o.color || PAL.white;
  if (o.glow) {
    c.shadowColor = o.glow;
    c.shadowBlur = 12;
  }
  drawRichText(c, s, drawX, drawY, fs, o);
  c.restore();
}

export function panel(c, x, y, lines, opt = {}) {
  const useHand = opt.hand !== false;
  const lineSize = (l) => (useHand ? Math.round((l.size || 14) * 1.24 * 10) / 10 : (l.size || 14));
  const fontOpts = (l) => (useHand ? { ...l, hand: true, mono: false } : l);
  const lh = opt.lh || (useHand ? 26 : 25);
  const pad = opt.pad || 12;
  let w = 0;
  for (const l of lines) {
    w = Math.max(w, measureRichText(c, l.t, lineSize(l), fontOpts(l)));
  }
  const h = pad * 2 + lines.length * lh;
  const bw = Math.min(w + pad * 2, opt.maxW || 420);
  c.save();
  rr(c, x, y, bw, h, 12);
  c.fillStyle = opt.bg || 'rgba(16, 13, 9, .92)';
  c.fill();
  c.strokeStyle = opt.border || 'rgba(255, 210, 150, .24)';
  c.lineWidth = 1;
  c.stroke();
  c.save();
  rr(c, x, y, bw, h, 12);
  c.clip();
  c.fillStyle = opt.accent || 'rgba(255, 213, 138, .65)';
  c.fillRect(x, y, bw, 2);
  c.restore();
  lines.forEach((l, i) => {
    txt(c, l.t, x + pad, y + pad + lh * (i + 0.5), {
      size: lineSize(l),
      color: l.color || PAL.white,
      bold: l.bold,
      mono: useHand ? false : l.mono,
      hand: useHand ? true : l.hand,
      maxWidth: bw - pad * 2,
    });
  });
  c.restore();
  return { w: bw, h };
}

/**
 * Only draws floating telemetry card inside canvas on wide desktop (>= 860px)
 * so narrow mobile viewports never suffer overlapping formula boxes!
 */
export function panelR(c, W, y, lines, opt = {}) {
  if (opt.hidden || W < 860 || !lines || !lines.length) return { x: W, w: 0, h: 0 };
  const useHand = opt.hand !== false;
  const lineSize = (l) => (useHand ? Math.round((l.size || 14) * 1.24 * 10) / 10 : (l.size || 14));
  const fontOpts = (l) => (useHand ? { ...l, hand: true, mono: false } : l);
  const pad = opt.pad || 12;
  let w = 0;
  for (const l of lines) {
    w = Math.max(w, measureRichText(c, l.t, lineSize(l), fontOpts(l)));
  }
  const bw = Math.min(w + pad * 2, opt.maxW || 360);
  const x = W - bw - (opt.margin == null ? 16 : opt.margin);
  const r = panel(c, x, y, lines, { ...opt, maxW: bw });
  return { x, w: r.w, h: r.h };
}

export function dot(c, x, y, color, r = 5, glow = 12) {
  c.save();
  c.shadowColor = color;
  c.shadowBlur = glow;
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export function neon(c, color, w, fn, glow = 10) {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.shadowColor = color === PAL.gold || color === PAL.amber ? 'rgba(255, 203, 120, .62)' : color;
  c.shadowBlur = Math.min(12, glow);
  fn(c);
  c.stroke();
  c.shadowBlur = 0;
  c.lineWidth = Math.max(1.1, w * 0.54);
  c.strokeStyle = color === PAL.gold || color === PAL.amber ? '#fff3d6' : color;
  c.globalAlpha = color === PAL.gold || color === PAL.amber ? 0.55 : 0.85;
  fn(c);
  c.stroke();
  c.restore();
}

/**
 * Reusable Blackboard Algebra Derivation Card with animated coral diagonal strike-through
 * (`~~token~~`) and golden boxed final answer (`==line==`).
 */
export function drawAlgebraCard(c, x, y, lines, opts = {}) {
  if (!lines || !lines.length) return { w: 0, h: 0 };
  const pad = opts.pad || 14;
  const lh = opts.lh || 26;
  const progress = Math.max(0, Math.min(1, opts.progress == null ? 1 : opts.progress));
  const title = opts.title || '';
  const parseSegs = (raw) => {
    const segs = [];
    const re = /~~([^~]+)~~/g;
    let last = 0;
    let m;
    while ((m = re.exec(raw)) !== null) {
      if (m.index > last) segs.push({ text: raw.slice(last, m.index), strike: false });
      segs.push({ text: m[1], strike: true });
      last = m.index + m[0].length;
    }
    if (last < raw.length) segs.push({ text: raw.slice(last), strike: false });
    return segs;
  };

  let maxW = 0;
  if (title) {
    setFont(c, 13.5, { bold: true, hand: true });
    maxW = Math.max(maxW, c.measureText(title).width + 18);
  }
  const parsed = lines.map((line) => {
    const text = typeof line === 'string' ? line : (line.t || '');
    const isBox = /^==.*==$/.test(text.trim());
    const clean = isBox ? text.trim().slice(2, -2) : text;
    const isNote = typeof line === 'object' && line.note;
    const sz = typeof line === 'object' && line.size ? line.size : isBox ? 16 : isNote ? 12 : 14.5;
    const segs = parseSegs(clean);
    setFont(c, sz, { hand: !isNote, bold: isBox });
    const lw = c.measureText(clean.replace(/~~/g, '')).width + (isBox ? 22 : 6);
    maxW = Math.max(maxW, lw);
    return { segs, isBox, isNote, sz, color: (typeof line === 'object' && line.color) || (isBox ? '#ffe2a8' : isNote ? '#b9a88c' : '#f6e7cc') };
  });

  const bw = Math.min(Math.max(240, maxW + pad * 2), opts.maxW || 410);
  const titleH = title ? 24 : 0;
  const bh = pad * 2 + titleH + parsed.length * lh + 4;

  c.save();
  rr(c, x, y, bw, bh, 14);
  c.fillStyle = 'rgba(11, 9, 6, .95)';
  c.fill();
  c.strokeStyle = 'rgba(255, 210, 150, .38)';
  c.lineWidth = 1.25;
  c.stroke();
  c.save();
  rr(c, x, y, bw, bh, 14);
  c.clip();
  c.fillStyle = 'rgba(255, 213, 138, .75)';
  c.fillRect(x, y, bw, 2.5);
  c.restore();

  if (title) {
    txt(c, title, x + pad, y + pad + 8, { size: 13.5, color: PAL.gold, bold: true, hand: true, maxWidth: bw - pad * 2 });
  }

  const total = parsed.length;
  parsed.forEach((row, i) => {
    const startP = (i / Math.max(1, total)) * 0.72;
    const localP = Math.max(0, Math.min(1, (progress - startP) / 0.28));
    if (localP <= 0.01) return;
    const cy = y + pad + titleH + lh * (i + 0.52);
    c.save();
    c.globalAlpha = localP;
    setFont(c, row.sz, { hand: !row.isNote, bold: row.isBox });
    const totalLineW = row.segs.reduce((acc, s) => acc + c.measureText(s.text).width, 0);
    const rx = x + (bw - totalLineW) / 2;

    if (row.isBox) {
      const boxW = Math.min(bw - pad * 1.4, totalLineW + 24);
      rr(c, x + (bw - boxW) / 2, cy - lh * 0.44, boxW, lh * 0.88, 9);
      c.fillStyle = 'rgba(255, 208, 130, .10)';
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.6;
      c.stroke();
    }

    let curX = rx;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    for (const seg of row.segs) {
      const sw = c.measureText(seg.text).width;
      c.fillStyle = seg.strike ? PAL.pink : row.color;
      c.fillText(seg.text, curX, cy);
      if (seg.strike) {
        const sp = Math.max(0, Math.min(1, (localP - 0.15) / 0.85));
        c.strokeStyle = PAL.pink;
        c.lineWidth = 2;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(curX - 2, cy + 7);
        c.lineTo(curX - 2 + (sw + 4) * sp, cy + 7 - 15 * sp);
        c.stroke();
      }
      curX += sw;
    }
    c.restore();
  });

  c.restore();
  return { w: bw, h: bh };
}

/**
 * Rotated (-7 deg) coral double-border conclusion stamp matching warm cinema style.
 */
export function drawStamp(c, x, y, text, opts = {}) {
  const angle = ((opts.angleDeg == null ? -7 : opts.angleDeg) * Math.PI) / 180;
  const col = opts.color || PAL.pink;
  const sz = opts.size || 15.5;
  c.save();
  setFont(c, sz, { hand: true, bold: true });
  const tw = c.measureText(text).width;
  const bw = tw + 26;
  const bh = sz + 18;
  c.translate(x, y);
  c.rotate(angle);
  if (opts.scale && opts.scale !== 1) c.scale(opts.scale, opts.scale);
  rr(c, -bw / 2, -bh / 2, bw, bh, 8);
  c.fillStyle = 'rgba(255, 156, 134, .08)';
  c.fill();
  c.strokeStyle = col;
  c.lineWidth = 2.2;
  c.stroke();
  rr(c, -bw / 2 + 4, -bh / 2 + 4, bw - 8, bh - 8, 5);
  c.strokeStyle = 'rgba(255, 156, 134, .58)';
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = '#ffb9a8';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, 0, 1);
  c.restore();
}

export const VIEW_MIN_ZOOM = 0.2;
export const VIEW_MAX_ZOOM = 6;

export function normalizeView(view) {
  const zRaw = view && Number.isFinite(view.zoom) ? view.zoom : 1;
  const zoom = Math.max(VIEW_MIN_ZOOM, Math.min(VIEW_MAX_ZOOM, zRaw > 0 ? zRaw : 1));
  const panX = view && Number.isFinite(view.panX) ? view.panX : 0;
  const panY = view && Number.isFinite(view.panY) ? view.panY : 0;
  return { zoom, panX, panY };
}

export function computeBaseViewport(x0, x1, y0, y1, area, isSquare) {
  const reqW = Math.max(1e-9, x1 - x0);
  const reqH = Math.max(1e-9, y1 - y0);
  const baseCx = (x0 + x1) / 2;
  const baseCy = (y0 + y1) / 2;
  let worldW = reqW;
  let worldH = reqH;
  if (isSquare) {
    const scale = Math.min(Math.max(1, area.w) / reqW, Math.max(1, area.h) / reqH);
    worldW = Math.max(1, area.w) / scale;
    worldH = Math.max(1, area.h) / scale;
  }
  return {
    baseCx,
    baseCy,
    worldW,
    worldH,
    x0: baseCx - worldW / 2,
    x1: baseCx + worldW / 2,
    y0: baseCy - worldH / 2,
    y1: baseCy + worldH / 2,
  };
}

export function applyViewportTransform(base, view) {
  const v = normalizeView(view);
  const curW = base.worldW / v.zoom;
  const curH = base.worldH / v.zoom;
  const cx = base.baseCx + v.panX;
  const cy = base.baseCy + v.panY;
  return {
    x0: cx - curW / 2,
    x1: cx + curW / 2,
    y0: cy - curH / 2,
    y1: cy + curH / 2,
    zoom: v.zoom,
    panX: v.panX,
    panY: v.panY,
  };
}

export function zoomViewAtPoint(plot, view, factor, qx, qy) {
  if (!plot || !Number.isFinite(factor) || factor <= 0) return normalizeView(view);
  const v0 = normalizeView(view);
  const z1 = Math.max(VIEW_MIN_ZOOM, Math.min(VIEW_MAX_ZOOM, v0.zoom * factor));
  const aw = Math.max(1, plot.a.w);
  const ah = Math.max(1, plot.a.h);
  const cxPx = plot.a.x + aw / 2;
  const cyPx = plot.a.y + ah / 2;
  const u = (qx - cxPx) / aw;
  const v = (cyPx - qy) / ah;
  const wx = plot.invX(qx);
  const wy = plot.invY(qy);
  const baseCx = Number.isFinite(plot.baseCx) ? plot.baseCx : (plot.x0 + plot.x1) / 2;
  const baseCy = Number.isFinite(plot.baseCy) ? plot.baseCy : (plot.y0 + plot.y1) / 2;
  const baseW = Number.isFinite(plot.baseWorldW) ? plot.baseWorldW : (plot.x1 - plot.x0) * v0.zoom;
  const baseH = Number.isFinite(plot.baseWorldH) ? plot.baseWorldH : (plot.y1 - plot.y0) * v0.zoom;
  const maxPanX = Math.max(baseW * 4, 200);
  const maxPanY = Math.max(baseH * 4, 20000);
  const panX = Math.max(-maxPanX, Math.min(maxPanX, wx - baseCx - u * (baseW / z1)));
  const panY = Math.max(-maxPanY, Math.min(maxPanY, wy - baseCy - v * (baseH / z1)));
  return { zoom: z1, panX, panY };
}

export function computeFitView(plot, contentBounds, padFrac = 0.14) {
  if (
    !plot ||
    !contentBounds ||
    ![contentBounds.x0, contentBounds.x1, contentBounds.y0, contentBounds.y1].every(Number.isFinite)
  ) {
    return { zoom: 1, panX: 0, panY: 0 };
  }
  const bx0 = Math.min(contentBounds.x0, contentBounds.x1);
  const bx1 = Math.max(contentBounds.x0, contentBounds.x1);
  const by0 = Math.min(contentBounds.y0, contentBounds.y1);
  const by1 = Math.max(contentBounds.y0, contentBounds.y1);
  const needW = Math.max(1e-3, (bx1 - bx0) * (1 + 2 * padFrac));
  const needH = Math.max(1e-3, (by1 - by0) * (1 + 2 * padFrac));
  const baseW = Math.max(1e-9, plot.baseWorldW || (plot.x1 - plot.x0));
  const baseH = Math.max(1e-9, plot.baseWorldH || (plot.y1 - plot.y0));
  const zoom = Math.max(VIEW_MIN_ZOOM, Math.min(VIEW_MAX_ZOOM, Math.min(baseW / needW, baseH / needH)));
  const baseCx = Number.isFinite(plot.baseCx) ? plot.baseCx : (plot.x0 + plot.x1) / 2;
  const baseCy = Number.isFinite(plot.baseCy) ? plot.baseCy : (plot.y0 + plot.y1) / 2;
  return {
    zoom,
    panX: (bx0 + bx1) / 2 - baseCx,
    panY: (by0 + by1) / 2 - baseCy,
  };
}

export function isContentClipped(plot, contentBounds, eps = 1e-3) {
  if (
    !plot ||
    !contentBounds ||
    ![contentBounds.x0, contentBounds.x1, contentBounds.y0, contentBounds.y1].every(Number.isFinite)
  ) {
    return false;
  }
  const bx0 = Math.min(contentBounds.x0, contentBounds.x1);
  const bx1 = Math.max(contentBounds.x0, contentBounds.x1);
  const by0 = Math.min(contentBounds.y0, contentBounds.y1);
  const by1 = Math.max(contentBounds.y0, contentBounds.y1);
  return (
    bx0 < plot.x0 - eps ||
    bx1 > plot.x1 + eps ||
    by0 < plot.y0 - eps ||
    by1 > plot.y1 + eps
  );
}

export class Plot {
  constructor(c, W, H, x0, x1, y0, y1, opt = {}) {
    this.c = c;
    this.W = W;
    this.H = H;
    this.baseReqX0 = x0;
    this.baseReqX1 = x1;
    this.baseReqY0 = y0;
    this.baseReqY1 = y1;
    this.isSquare = Boolean(opt.square || opt.equalAspect);
    this.gridCellX = null;
    this.gridCellY = null;
    this.tickStepX = null;
    this.tickStepY = null;
    this._autoTickX = null;
    this._autoTickY = null;
    const compact = W < 860;
    const baseLeftPad = compact ? 44 : 74;
    const leftPad = (!compact && opt.reserveLeft) ? Math.max(baseLeftPad, opt.reserveLeft) : baseLeftPad;
    const topPad = compact ? (H < 250 ? 44 : 82) : 70;
    const bottomPad = compact ? (H < 250 ? 48 : 74) : (H < 340 ? 64 : H < 430 ? 84 : 96);
    let a = opt.area || {
      x: leftPad,
      y: topPad,
      w: W - leftPad - (compact ? 22 : opt.reserveRight ? Math.max(opt.reserveRight + 34, 392) : 74),
      h: H - topPad - bottomPad,
    };
    const maxAvailH = Math.max(80, H - a.y - 36);
    a = {
      x: a.x,
      y: a.y,
      w: Math.max(160, Math.min(a.w, W - a.x - 12)),
      h: Math.max(80, Math.min(a.h, maxAvailH)),
    };
    this.a = a;

    // Widescreen 1:1 equal-aspect: expand world spans to match a.w/a.h instead of shrinking plot box
    const base = computeBaseViewport(x0, x1, y0, y1, a, this.isSquare);
    this.baseCx = base.baseCx;
    this.baseCy = base.baseCy;
    this.baseWorldW = base.worldW;
    this.baseWorldH = base.worldH;

    const tr = applyViewportTransform(base, opt.view);
    this.x0 = tr.x0;
    this.x1 = tr.x1;
    this.y0 = tr.y0;
    this.y1 = tr.y1;
    this.zoom = tr.zoom;
    this.panX = tr.panX;
    this.panY = tr.panY;
    this.isZoomed = Math.abs(this.zoom - 1) > 1e-4;
    this.isPanned = Math.abs(this.panX) > 1e-4 || Math.abs(this.panY) > 1e-4;
  }

  X(x) {
    return this.a.x + ((x - this.x0) / (this.x1 - this.x0)) * this.a.w;
  }
  Y(y) {
    return this.a.y + this.a.h - ((y - this.y0) / (this.y1 - this.y0)) * this.a.h;
  }
  invX(px) {
    return this.x0 + ((px - this.a.x) / this.a.w) * (this.x1 - this.x0);
  }
  invY(py) {
    return this.y0 + ((this.a.y + this.a.h - py) / this.a.h) * (this.y1 - this.y0);
  }
  get sx() {
    return this.a.w / (this.x1 - this.x0);
  }
  get sy() {
    return this.a.h / (this.y1 - this.y0);
  }

  grid(nx = 10, ny = 8) {
    let cellX, cellY;
    if (!this.isZoomed) {
      if (this.isSquare) {
        const cUnit = Math.abs(this.baseReqY1 - this.baseReqY0) / Math.max(1, ny);
        cellX = cUnit;
        cellY = cUnit;
      } else {
        cellX = Math.abs(this.baseReqX1 - this.baseReqX0) / Math.max(1, nx);
        cellY = Math.abs(this.baseReqY1 - this.baseReqY0) / Math.max(1, ny);
      }
      this._autoTickX = null;
      this._autoTickY = null;
    } else {
      const tickY = niceStep(this.y1 - this.y0, Math.max(4, Math.round(this.a.h / 54)));
      const tickX = this.isSquare
        ? tickY
        : niceStep(this.x1 - this.x0, Math.max(4, Math.round(this.a.w / 72)));
      cellY = (tickY * this.sy >= 44) ? tickY / 2 : tickY;
      cellX = this.isSquare
        ? cellY
        : ((tickX * this.sx >= 44) ? tickX / 2 : tickX);
      this._autoTickX = tickX;
      this._autoTickY = tickY;
    }
    this.gridCellX = cellX;
    this.gridCellY = cellY;

    const c = this.c;
    const a = this.a;
    c.save();
    c.beginPath();
    c.rect(a.x, a.y, a.w, a.h);
    c.clip();
    c.strokeStyle = PAL.grid;
    c.lineWidth = 1;
    if (cellX > 0 && Number.isFinite(cellX)) {
      const startX = Math.ceil(this.x0 / cellX - 1e-9) * cellX;
      let count = 0;
      for (let x = startX; x <= this.x1 + cellX * 1e-6 && count < 120; x += cellX, count++) {
        const px = this.X(x);
        if (px < a.x - 1 || px > a.x + a.w + 1) continue;
        c.beginPath(); c.moveTo(px, a.y); c.lineTo(px, a.y + a.h); c.stroke();
      }
    }
    if (cellY > 0 && Number.isFinite(cellY)) {
      const startY = Math.ceil(this.y0 / cellY - 1e-9) * cellY;
      let count = 0;
      for (let y = startY; y <= this.y1 + cellY * 1e-6 && count < 120; y += cellY, count++) {
        const py = this.Y(y);
        if (py < a.y - 1 || py > a.y + a.h + 1) continue;
        c.beginPath(); c.moveTo(a.x, py); c.lineTo(a.x + a.w, py); c.stroke();
      }
    }
    c.restore();
    // Crisp outer frame using rect()+stroke() (compatible with minimal canvas stubs)
    c.save();
    c.strokeStyle = PAL.grid;
    c.lineWidth = 1;
    c.beginPath();
    c.rect(a.x, a.y, a.w, a.h);
    c.stroke();
    c.restore();
    return this;
  }

  axes(o = {}) {
    const c = this.c;
    const a = this.a;
    const xZero = Math.min(Math.max(0, this.x0), this.x1);
    const yZero = Math.min(Math.max(0, this.y0), this.y1);
    const yz = this.Y(yZero);
    const xz = this.X(xZero);
    c.save();
    c.strokeStyle = PAL.axis;
    c.lineWidth = 1.25;
    c.beginPath(); c.moveTo(a.x, yz); c.lineTo(a.x + a.w, yz); c.stroke();
    c.beginPath(); c.moveTo(xz, a.y); c.lineTo(xz, a.y + a.h); c.stroke();

    const sX = this.isZoomed
      ? (this._autoTickX || niceStep(this.x1 - this.x0, Math.max(4, Math.round(a.w / 72))))
      : (o.stepX || niceStep(this.x1 - this.x0, 7));
    const sY = this.isZoomed
      ? (this._autoTickY || niceStep(this.y1 - this.y0, Math.max(4, Math.round(a.h / 54))))
      : (o.stepY || niceStep(this.y1 - this.y0, 6));
    this.tickStepX = sX;
    this.tickStepY = sY;
    c.fillStyle = PAL.dim;
    setFont(c, 11, { mono: true });

    // X ticks strictly BELOW the x-axis line (clear of xLabel above axis)
    c.textAlign = 'center';
    c.textBaseline = 'top';
    const xTickY = Math.min(this.H - 16, yz + 5);
    if (sX > 0 && Number.isFinite(sX)) {
      let count = 0;
      for (let x = Math.ceil(this.x0 / sX - 1e-9) * sX; x <= this.x1 + sX * 1e-6 && count < 60; x += sX, count++) {
        if (Math.abs(x) < sX * 1e-6) continue;
        const px = this.X(x);
        if (px < a.x + 8 || px > a.x + a.w - 4) continue;
        c.fillText(fmtN(x), px, xTickY);
      }
    }

    // Y ticks strictly LEFT of the y-axis line (clear of yLabel placed above plot)
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    const yTickX = Math.max(36, xz - 6);
    if (sY > 0 && Number.isFinite(sY)) {
      let count = 0;
      for (let y = Math.ceil(this.y0 / sY - 1e-9) * sY; y <= this.y1 + sY * 1e-6 && count < 60; y += sY, count++) {
        if (Math.abs(y) < sY * 1e-6) continue;
        const py = this.Y(y);
        if (py < a.y + 8 || py > a.y + a.h - 8) continue;
        c.fillText(fmtN(y), yTickX, py);
      }
    }

    if (o.xLabel) {
      txt(c, o.xLabel, a.x + a.w - 2, Math.max(a.y + 10, yz - 12), {
        size: 11.5, color: PAL.dim, align: 'right', pill: true,
      });
    }
    if (o.yLabel) {
      // Place yLabel cleanly ABOVE the top of the y-axis so it never collides with top y-tick!
      txt(c, o.yLabel, Math.min(a.x + a.w - 30, Math.max(a.x + 4, xz - 4)), Math.max(12, a.y - 12), {
        size: 11.5, color: PAL.dim, align: 'left', pill: true,
      });
    }
    c.restore();
    return this;
  }

  /**
   * Draws ANY general-form line Ax + By + C = 0, clamping labels cleanly inside visible box.
   */
  generalLine(A, B, C, color, opt = {}) {
    const p = opt.progress == null ? 1 : opt.progress;
    if (p <= 0 || (Math.abs(A) < 1e-12 && Math.abs(B) < 1e-12)) return this;
    const c = this.c;
    let x1, y1, x2, y2;
    if (Math.abs(B) < 1e-9) {
      const xConst = -C / A;
      x1 = xConst;
      x2 = xConst;
      y1 = this.y0;
      y2 = this.y0 + (this.y1 - this.y0) * p;
    } else {
      x1 = this.x0;
      x2 = this.x0 + (this.x1 - this.x0) * p;
      y1 = (-A * x1 - C) / B;
      y2 = (-A * x2 - C) / B;
    }
    c.save();
    c.beginPath();
    c.rect(this.a.x - 4, this.a.y - 4, this.a.w + 8, this.a.h + 8);
    c.clip();
    const fn = (k) => {
      k.beginPath();
      k.moveTo(this.X(x1), this.Y(y1));
      k.lineTo(this.X(x2), this.Y(y2));
    };
    if (opt.dash) {
      c.setLineDash(opt.dash);
      c.strokeStyle = color;
      c.lineWidth = opt.w || 2;
      if (opt.glow) { c.shadowColor = color; c.shadowBlur = opt.glow; }
      fn(c);
      c.stroke();
    } else {
      neon(c, color, opt.w || 2.6, fn, opt.glow);
    }

    if (opt.label) {
      let lx, ly;
      const padX = (this.x1 - this.x0) * 0.1;
      const padY = (this.y1 - this.y0) * 0.1;
      if (Math.abs(B) < 1e-9) {
        lx = -C / A;
        ly = this.y1 - padY;
      } else if (opt.labelX != null) {
        lx = Math.max(this.x0 + padX, Math.min(this.x1 - padX, opt.labelX));
        ly = (-A * lx - C) / B;
      } else {
        // Pick an x whose y falls comfortably inside [y0 + padY, y1 - padY]
        const candidates = [0.8, 0.22, 0.6, 0.38].map((frac) => this.x0 + (this.x1 - this.x0) * frac);
        lx = candidates[0];
        ly = (-A * lx - C) / B;
        for (const cx of candidates) {
          const cy = (-A * cx - C) / B;
          if (cy >= this.y0 + padY && cy <= this.y1 - padY) {
            lx = cx;
            ly = cy;
            break;
          }
        }
        ly = Math.max(this.y0 + padY, Math.min(this.y1 - padY, ly));
        if (Math.abs(A) >= 1e-9) {
          const solvedX = (-B * ly - C) / A;
          if (solvedX >= this.x0 + padX * 0.5 && solvedX <= this.x1 - padX * 0.5) lx = solvedX;
        }
      }
      const px = Math.max(this.a.x + 24, Math.min(this.a.x + this.a.w - 36, this.X(lx)));
      const py = Math.max(this.a.y + 14, Math.min(this.a.y + this.a.h - 14, this.Y(ly) - 12));
      txt(c, opt.label, px, py, { size: 12.5, color, bold: true, align: 'center', pill: true, clampRect: this.a });
    }
    c.restore();
    return this;
  }

  line(m, cc, color, opt = {}) {
    return this.generalLine(m, -1, cc, color, opt);
  }

  curve(fn, color, opt = {}) {
    const c = this.c;
    const p = opt.progress == null ? 1 : opt.progress;
    if (p <= 0) return this;
    const xStart = opt.xMin != null ? Math.max(this.x0, opt.xMin) : this.x0;
    const xEndMax = opt.xMax != null ? Math.min(this.x1, opt.xMax) : this.x1;
    if (xEndMax <= xStart) return this;
    const N = opt.n || 240;
    c.save();
    c.beginPath();
    c.rect(this.a.x - 2, this.a.y - 2, this.a.w + 4, this.a.h + 4);
    c.clip();
    const trace = (k) => {
      k.beginPath();
      let started = false;
      for (let i = 0; i <= N; i++) {
        const x = xStart + (xEndMax - xStart) * (i / N) * p;
        const y = fn(x);
        if (!Number.isFinite(y) || Math.abs(y) > 1e6) {
          started = false;
          continue;
        }
        const sx = this.X(x);
        const sy = this.Y(y);
        if (!started) {
          k.moveTo(sx, sy);
          started = true;
        } else {
          k.lineTo(sx, sy);
        }
      }
    };
    if (opt.dash) {
      c.setLineDash(opt.dash);
      c.strokeStyle = color;
      c.lineWidth = opt.w || 1.8;
      trace(c);
      c.stroke();
    } else {
      neon(c, color, opt.w || 2.6, trace, opt.glow);
    }
    c.restore();
    return this;
  }

  dashed(fn, color, opt = {}) {
    return this.curve(fn, color, { ...opt, dash: opt.dash || [5, 7], w: opt.w || 1.6 });
  }

  seg(x1, y1, x2, y2, color, opt = {}) {
    let ex = x2;
    let ey = y2;
    if (opt.progress != null) {
      const p = Math.max(0, Math.min(1, opt.progress));
      if (p <= 1e-6) return this;
      ex = x1 + (x2 - x1) * p;
      ey = y1 + (y2 - y1) * p;
    }
    const c = this.c;
    c.save();
    c.beginPath();
    c.rect(this.a.x - 2, this.a.y - 2, this.a.w + 4, this.a.h + 4);
    c.clip();
    if (opt.dash) c.setLineDash(opt.dash);
    const fn = (k) => {
      k.beginPath();
      k.moveTo(this.X(x1), this.Y(y1));
      k.lineTo(this.X(ex), this.Y(ey));
    };
    if (opt.dash) {
      c.strokeStyle = color;
      c.lineWidth = opt.w || 1.6;
      c.lineCap = 'round';
      if (opt.glow) { c.shadowColor = color; c.shadowBlur = opt.glow; }
      fn(c);
      c.stroke();
    } else {
      neon(c, color, opt.w || 2, fn, opt.glow);
    }
    c.restore();
    return this;
  }

  longLine(px, py, dx, dy, color, opt = {}) {
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return this;
    const ux = dx / len;
    const uy = dy / len;
    const big = (this.x1 - this.x0) + (this.y1 - this.y0) + 12;
    let x1;
    let y1;
    let x2;
    let y2;
    if (opt.progress != null) {
      const pr = Math.max(0, Math.min(1, opt.progress));
      if (pr <= 1e-4) return this;
      const padX = Math.max(0.5, (this.x1 - this.x0) * 0.08);
      const padY = Math.max(0.5, (this.y1 - this.y0) * 0.08);
      const bx0 = this.x0 - padX;
      const bx1 = this.x1 + padX;
      const by0 = this.y0 - padY;
      const by1 = this.y1 + padY;
      let tMin = -Infinity;
      let tMax = Infinity;
      const clipAxis = (p, q) => {
        if (Math.abs(p) < 1e-12) return q >= 0;
        const r = q / p;
        if (p < 0) {
          if (r > tMax) return false;
          if (r > tMin) tMin = r;
        } else {
          if (r < tMin) return false;
          if (r < tMax) tMax = r;
        }
        return true;
      };
      const ok =
        clipAxis(-ux, px - bx0) &&
        clipAxis(ux, bx1 - px) &&
        clipAxis(-uy, py - by0) &&
        clipAxis(uy, by1 - py);
      if (!ok || !Number.isFinite(tMin) || !Number.isFinite(tMax) || tMax <= tMin) {
        tMin = -big;
        tMax = big;
      }
      const t0 = opt.ray ? 0 : Math.min(0, tMin) * pr;
      const t1 = Math.max(0, tMax) * pr;
      if (Math.abs(t1 - t0) < 1e-6) return this;
      x1 = px + ux * t0;
      y1 = py + uy * t0;
      x2 = px + ux * t1;
      y2 = py + uy * t1;
    } else {
      x1 = px - ux * big;
      y1 = py - uy * big;
      x2 = px + ux * big;
      y2 = py + uy * big;
    }
    const c = this.c;
    c.save();
    c.beginPath();
    c.rect(this.a.x - 2, this.a.y - 2, this.a.w + 4, this.a.h + 4);
    c.clip();
    if (opt.dash) {
      c.setLineDash(opt.dash);
      c.strokeStyle = color;
      c.lineWidth = opt.w || 1.6;
      if (opt.glow) { c.shadowColor = color; c.shadowBlur = opt.glow; }
      c.beginPath();
      c.moveTo(this.X(x1), this.Y(y1));
      c.lineTo(this.X(x2), this.Y(y2));
      c.stroke();
    } else {
      neon(c, color, opt.w || 2, (k) => {
        k.beginPath();
        k.moveTo(this.X(x1), this.Y(y1));
        k.lineTo(this.X(x2), this.Y(y2));
      }, opt.glow);
    }
    c.restore();
    return this;
  }

  /**
   * Clipped dot with optional pill backdrop and clamped offscreen indicator badge.
   */
  dot(x, y, color, r = 5, opt = {}) {
    const c = this.c;
    const rawPx = this.X(x);
    const rawPy = this.Y(y);
    const inside =
      rawPx >= this.a.x - 6 && rawPx <= this.a.x + this.a.w + 6 &&
      rawPy >= this.a.y - 6 && rawPy <= this.a.y + this.a.h + 6;

    if (!inside) {
      if (opt.label) {
        const cx = Math.max(this.a.x + 28, Math.min(this.a.x + this.a.w - 36, rawPx));
        const cy = Math.max(this.a.y + 14, Math.min(this.a.y + this.a.h - 14, rawPy));
        const arrow = (rawPy < this.a.y ? '↑' : rawPy > this.a.y + this.a.h ? '↓' : '') + (rawPx < this.a.x ? '←' : rawPx > this.a.x + this.a.w ? '→' : '');
        txt(c, `${opt.label} ${arrow}`, cx, cy, { size: 11.5, color, bold: true, align: 'center', pill: true });
      }
      return this;
    }

    c.save();
    c.beginPath();
    c.rect(this.a.x - 10, this.a.y - 10, this.a.w + 20, this.a.h + 20);
    c.clip();
    dot(c, rawPx, rawPy, color, r, opt.glow);
    c.restore();

    if (opt.label) {
      const px = Math.max(this.a.x + 8, Math.min(this.a.x + this.a.w - 8, rawPx + (opt.dx == null ? 9 : opt.dx)));
      const py = Math.max(this.a.y + 10, Math.min(this.a.y + this.a.h - 10, rawPy + (opt.dy || 0)));
      txt(c, opt.label, px, py, {
        size: opt.size || 12.5,
        color,
        bold: true,
        align: opt.align || 'left',
        pill: opt.pill !== false,
        clampRect: this.a,
      });
    }
    return this;
  }

  label(s, wx, wy, o = {}) {
    const px = this.X(wx) + (o.dx || 0);
    const py = this.Y(wy) + (o.dy || 0);
    txt(this.c, s, px, py, {
      size: o.size || 12,
      color: o.color || PAL.white,
      bold: o.bold !== false,
      mono: o.mono,
      align: o.align || 'left',
      pill: o.pill !== false,
      pillBg: o.pillBg,
      pillBorder: o.pillBorder,
      clampRect: o.clampRect === false ? null : (o.clampRect || this.a),
    });
    return this;
  }

  tick(x1, y1, x2, y2, count = 1, color = PAL.amber, opt = {}) {
    const px1 = this.X(x1);
    const py1 = this.Y(y1);
    const px2 = this.X(x2);
    const py2 = this.Y(y2);
    const dx = px2 - px1;
    const dy = py2 - py1;
    const len = Math.hypot(dx, dy);
    if (len < 16) return this;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const markLen = opt.len || 9;
    const ts = count === 1 ? [0.5] : count === 2 ? [0.44, 0.56] : [0.38, 0.5, 0.62];
    const c = this.c;
    c.save();
    c.beginPath();
    c.rect(this.a.x - 4, this.a.y - 4, this.a.w + 8, this.a.h + 8);
    c.clip();
    c.strokeStyle = color;
    c.lineWidth = opt.w || 2;
    c.lineCap = 'round';
    c.beginPath();
    for (const t of ts) {
      const mx = px1 + dx * t;
      const my = py1 + dy * t;
      c.moveTo(mx - nx * (markLen / 2), my - ny * (markLen / 2));
      c.lineTo(mx + nx * (markLen / 2), my + ny * (markLen / 2));
    }
    c.stroke();
    c.restore();
    return this;
  }

  arc(cx, cy, r, color, opt = {}) {
    if (!Number.isFinite(r) || r <= 0) return this;
    const c = this.c;
    const hasSweep = opt.sweepAngle != null;
    if (hasSweep && Math.abs(opt.sweepAngle) <= 1e-6) return this;
    c.save();
    c.beginPath();
    c.rect(this.a.x - 2, this.a.y - 2, this.a.w + 4, this.a.h + 4);
    c.clip();
    c.beginPath();
    if (!hasSweep || Math.abs(opt.sweepAngle) >= Math.PI * 2 - 1e-6) {
      c.arc(this.X(cx), this.Y(cy), r * this.sx, 0, Math.PI * 2);
    } else {
      const sa = opt.startAngle || 0;
      const cStart = -sa;
      const cEnd = -(sa + opt.sweepAngle);
      c.arc(this.X(cx), this.Y(cy), r * this.sx, cStart, cEnd, opt.sweepAngle > 0);
    }
    c.strokeStyle = color;
    c.lineWidth = opt.w || 2.2;
    c.lineCap = opt.cap || 'round';
    if (opt.dash) c.setLineDash(opt.dash);
    const glow = opt.glow === undefined ? 12 : opt.glow;
    if (glow > 0) {
      c.shadowColor = color;
      c.shadowBlur = glow;
    }
    c.stroke();
    c.restore();
    return this;
  }

  isInside(wx, wy, pad = 6) {
    if (!Number.isFinite(wx) || !Number.isFinite(wy)) return false;
    const px = this.X(wx);
    const py = this.Y(wy);
    return (
      px >= this.a.x - pad && px <= this.a.x + this.a.w + pad &&
      py >= this.a.y - pad && py <= this.a.y + this.a.h + pad
    );
  }

  pulseDot(wx, wy, color, r = 4.2, glow = 12) {
    if (!this.isInside(wx, wy, r + 2)) return this;
    const c = this.c;
    c.save();
    c.beginPath();
    c.rect(this.a.x - 2, this.a.y - 2, this.a.w + 4, this.a.h + 4);
    c.clip();
    dot(c, this.X(wx), this.Y(wy), color, r, glow);
    c.restore();
    return this;
  }

  kineticDot(wx, wy, opt = {}) {
    const r = opt.r || 8;
    if (!this.isInside(wx, wy, r + 4)) return this;
    const c = this.c;
    const px = this.X(wx);
    const py = this.Y(wy);
    c.save();
    c.beginPath();
    c.rect(this.a.x - 4, this.a.y - 4, this.a.w + 8, this.a.h + 8);
    c.clip();
    c.beginPath();
    c.arc(px, py, r, 0, Math.PI * 2);
    if (opt.hollow) {
      c.fillStyle = '#050403';
      c.fill();
      c.setLineDash([3, 3]);
      c.strokeStyle = PAL.pink;
      c.lineWidth = 2.2;
      c.shadowColor = PAL.pink;
      c.shadowBlur = 8;
      c.stroke();
    } else {
      c.shadowColor = 'rgba(140,190,255,.95)';
      c.shadowBlur = 14;
      c.fillStyle = '#eaf5ff';
      c.fill();
      c.lineWidth = 2.2;
      c.strokeStyle = PAL.blue;
      c.stroke();
    }
    c.restore();
    if (opt.label) {
      this.label(opt.label, wx, wy, {
        dx: opt.dx == null ? 12 : opt.dx,
        dy: opt.dy == null ? -12 : opt.dy,
        size: opt.size || 12.5,
        color: opt.hollow ? PAL.pink : PAL.blue,
        align: opt.align || 'left',
        bold: true,
        pill: true,
      });
    }
    return this;
  }

  rightAngle(vx, vy, u, v, color = PAL.green, sizeWorld = 0.45) {
    const c = this.c;
    const pxSize = Math.max(9, Math.min(18, sizeWorld * this.sx));
    const sX = pxSize / Math.max(1e-9, this.sx);
    const sY = pxSize / Math.max(1e-9, this.sy);
    const p1 = { x: vx + u.x * sX, y: vy + u.y * sY };
    const p2 = { x: p1.x + v.x * sX, y: p1.y + v.y * sY };
    const p3 = { x: vx + v.x * sX, y: vy + v.y * sY };
    c.save();
    c.beginPath();
    c.rect(this.a.x - 2, this.a.y - 2, this.a.w + 4, this.a.h + 4);
    c.clip();
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.shadowColor = color;
    c.shadowBlur = 8;
    c.beginPath();
    c.moveTo(this.X(p1.x), this.Y(p1.y));
    c.lineTo(this.X(p2.x), this.Y(p2.y));
    c.lineTo(this.X(p3.x), this.Y(p3.y));
    c.stroke();
    c.restore();
    return this;
  }

  angleArc(vx, vy, ang1, ang2, rWorld, color, opt = {}) {
    if (![vx, vy, ang1, ang2, rWorld].every(Number.isFinite) || rWorld <= 0) return this;
    const delta = ((ang2 - ang1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (Math.abs(delta) < 1e-4) return this;
    const rPx = opt.rawRadius ? rWorld * this.sx : Math.max(13, Math.min(34, rWorld * this.sx));
    const cx = this.X(vx);
    const cy = this.Y(vy);
    const cStart = -ang1;
    const cEnd = -(ang1 + delta);
    const ccw = delta > 0;
    const c = this.c;
    c.save();
    c.beginPath();
    c.rect(this.a.x - 2, this.a.y - 2, this.a.w + 4, this.a.h + 4);
    c.clip();
    if (opt.fill) {
      c.beginPath();
      c.moveTo(cx, cy);
      c.arc(cx, cy, rPx, cStart, cEnd, ccw);
      c.closePath();
      c.fillStyle = opt.fill;
      c.fill();
    }
    c.beginPath();
    c.arc(cx, cy, rPx, cStart, cEnd, ccw);
    c.strokeStyle = color;
    c.lineWidth = opt.w || 2;
    c.lineCap = 'round';
    if (opt.dash) c.setLineDash(opt.dash);
    if (opt.glow) { c.shadowColor = color; c.shadowBlur = opt.glow; }
    c.stroke();
    c.restore();
    if (opt.label) {
      const angMid = ang1 + delta / 2;
      const lx = cx + Math.cos(angMid) * (rPx + 16);
      const ly = cy - Math.sin(angMid) * (rPx + 16);
      txt(c, opt.label, lx, ly, {
        size: opt.size || 11.5,
        color,
        bold: true,
        align: 'center',
        pill: true,
        clampRect: this.a,
      });
    }
    return this;
  }
}

export function stick(c, x, y, s, mood, t) {
  const col = '#bae6fd';
  let bob = Math.sin(t * 1.3) * 1.2 * s;
  if (mood === 'happy') bob = -Math.abs(Math.sin(t * 7)) * 5 * s;
  else if (mood === 'think') bob = Math.sin(t * 2) * 1.4 * s;
  c.save();
  c.translate(x, y + bob);
  c.strokeStyle = col;
  c.lineWidth = 3 * s;
  c.lineCap = 'round';
  c.shadowColor = '#38bdf8';
  c.shadowBlur = 9;
  c.beginPath();
  c.moveTo(0, -24 * s); c.lineTo(-11 * s, -2 * s);
  c.moveTo(0, -24 * s); c.lineTo(11 * s, -2 * s);
  c.stroke();
  c.beginPath();
  c.moveTo(0, -24 * s); c.lineTo(0, -50 * s);
  c.stroke();
  if (mood === 'happy') {
    c.beginPath();
    c.moveTo(0, -44 * s); c.lineTo(-15 * s, -60 * s);
    c.moveTo(0, -44 * s); c.lineTo(15 * s, -60 * s);
    c.stroke();
  } else if (mood === 'think') {
    c.beginPath();
    c.moveTo(0, -44 * s); c.lineTo(-13 * s, -38 * s);
    c.moveTo(0, -44 * s); c.lineTo(12 * s, -52 * s);
    c.stroke();
  } else {
    const sw = Math.sin(t * 1.3) * 2 * s;
    c.beginPath();
    c.moveTo(0, -44 * s); c.lineTo(-13 * s, -28 * s + sw);
    c.moveTo(0, -44 * s); c.lineTo(13 * s, -28 * s - sw);
    c.stroke();
  }
  c.beginPath();
  c.arc(0, -64 * s, 11 * s, 0, Math.PI * 2);
  c.fillStyle = 'rgba(10,20,40,.9)';
  c.fill();
  c.strokeStyle = col;
  c.stroke();
  c.shadowBlur = 0;
  c.fillStyle = col;
  c.beginPath();
  c.arc(-4 * s, -66 * s, 1.8 * s, 0, Math.PI * 2);
  c.arc(4 * s, -66 * s, 1.8 * s, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.strokeStyle = col;
  c.lineWidth = 2.2 * s;
  if (mood === 'happy') c.arc(0, -61 * s, 4 * s, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (mood === 'think') { c.moveTo(-3 * s, -59 * s); c.lineTo(3 * s, -59 * s); }
  else c.arc(0, -58 * s, 2.6 * s, 0.1 * Math.PI, 0.9 * Math.PI);
  c.stroke();
  c.restore();
}

/**
 * Centered warm-gold rounded condition box (.eqbox style) at top of plotArea.
 */
export function drawConditionPill(c, text, plotArea, opts = {}) {
  if (!text || !plotArea || plotArea.w <= 40 || plotArea.h <= 40) return null;
  const compact = Boolean(opts.compact);
  const size = opts.size || (compact ? 15 : 19);
  const padX = compact ? 12 : 18;
  const padY = compact ? 5 : 7;
  c.save();
  setFont(c, size, { hand: true, bold: true });
  const tw = c.measureText(text).width;
  const w = Math.min(plotArea.w - 12, tw + padX * 2);
  const h = size + padY * 2;
  const minX = plotArea.x + 6;
  const maxX = Math.max(minX, plotArea.x + plotArea.w - w - 6);
  const x = Math.max(minX, Math.min(maxX, plotArea.x + (plotArea.w - w) / 2));
  const minY = plotArea.y + 6;
  const maxY = Math.max(minY, plotArea.y + plotArea.h - h - 6);
  const targetCy = plotArea.y + (compact ? 18 : 22);
  const y = Math.max(minY, Math.min(maxY, targetCy - h / 2));

  rr(c, x, y, w, h, 10);
  c.fillStyle = 'rgba(18, 13, 8, .88)';
  c.fill();
  c.fillStyle = 'rgba(255, 208, 130, .10)';
  c.fill();
  c.strokeStyle = PAL.gold;
  c.lineWidth = 1.8;
  c.shadowColor = 'rgba(255, 205, 120, .45)';
  c.shadowBlur = 8;
  c.stroke();
  c.shadowBlur = 0;

  c.fillStyle = PAL.gold;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x + w / 2, y + h / 2, w - 10);
  c.restore();
  return { x, y, w, h };
}
