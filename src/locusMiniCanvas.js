/**
 * Uni+ Animated Mini-Locus Canvas Renderer (Types 1–6)
 * Renders crisp 30fps deep-obsidian + warm-gold previews inside the Glossary quick-reference grid,
 * respecting `prefers-reduced-motion` and skipping hidden canvases.
 */

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace';

const MINI_COLORS = {
  1: { rgb: '156,201,255', hex: '#9cc9ff' },  // Circle — soft blue
  2: { rgb: '199,179,255', hex: '#c7b3ff' },  // Pair of parallel lines — warm lavender
  3: { rgb: '140,226,176', hex: '#8ce2b0' },  // Midline — warm mint
  4: { rgb: '255,213,138', hex: '#ffd58a' },  // Perpendicular bisector — warm gold
  5: { rgb: '255,156,134', hex: '#ff9c86' },  // Angle bisectors — coral
  6: { rgb: '224,163,74',  hex: '#e0a34a' },  // Parabola — warm amber
};

function normVec(v) {
  const len = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / len, y: v.y / len };
}

function setupMini(canvas) {
  const w = Math.max(1, canvas.clientWidth || 240);
  const h = Math.max(1, canvas.clientHeight || 108);
  const dpr = Math.min(typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1, 2);
  const bw = Math.round(w * dpr);
  const bh = Math.round(h * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  return { g, w, h };
}

function drawMiniBg(g, w, h, rgb) {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#0f0b07');
  grd.addColorStop(1, '#050403');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  const rg = g.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.62);
  rg.addColorStop(0, `rgba(${rgb},.16)`);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,215,150,.14)';
  for (let x = 14; x < w; x += 26) {
    for (let y = 14; y < h; y += 26) {
      g.beginPath();
      g.arc(x, y, 0.9, 0, TAU);
      g.fill();
    }
  }
}

function drawMiniDot(g, x, y, r, color, ring = true) {
  g.save();
  g.shadowColor = color;
  g.shadowBlur = 10;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = color;
  g.fill();
  g.shadowBlur = 0;
  if (ring) {
    g.lineWidth = 1.6;
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.stroke();
  }
  g.restore();
}

function drawMiniLine(g, x1, y1, x2, y2, color, width, dash = [], glow = 0) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.setLineDash(dash);
  if (glow) {
    g.shadowColor = color;
    g.shadowBlur = glow;
  }
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
  g.restore();
}

export function drawMiniLocus(typeNo, canvas, time = 0.5) {
  const s = setupMini(canvas);
  if (!s) return;
  const { g, w, h } = s;
  const pal = MINI_COLORS[typeNo] || MINI_COLORS[1];
  const gold = '#ffd58a';
  const ref = 'rgba(246,231,204,.72)';
  drawMiniBg(g, w, h, pal.rgb);

  const cx = w * 0.5;
  const cy = h * 0.5;
  const unit = Math.min(w, h * 1.75);
  const t = Number.isFinite(time) ? time : 0.5;

  if (typeNo === 1) {
    const A = { x: cx - 2, y: cy + 2 };
    const R = Math.min(h * 0.34, w * 0.21);
    g.save();
    g.beginPath();
    g.arc(A.x, A.y, R, 0, TAU);
    g.fillStyle = `rgba(${pal.rgb},.08)`;
    g.fill();
    g.strokeStyle = pal.hex;
    g.lineWidth = 2.4;
    g.shadowColor = pal.hex;
    g.shadowBlur = 12;
    g.stroke();
    g.restore();
    const th = -0.8 + Math.sin(t * 0.95) * 1.0;
    const P = { x: A.x + R * Math.cos(th), y: A.y + R * Math.sin(th) };
    drawMiniLine(g, A.x, A.y, P.x, P.y, 'rgba(255,213,138,.9)', 1.7, [4, 4]);
    drawMiniDot(g, A.x, A.y, 4.2, '#fff1d6');
    drawMiniDot(g, P.x, P.y, 5.2, pal.hex);
    g.font = `700 10.5px ${MONO}`;
    g.fillStyle = '#f6e7cc';
    g.fillText('A', A.x - 14, A.y + 4);
    g.fillStyle = pal.hex;
    g.fillText('P', P.x + 8, P.y - 6);
  } else if (typeNo === 2) {
    const ang = -0.24;
    const half = w * 0.54;
    const d = Math.min(h * 0.22, 22);
    g.save();
    g.translate(cx, cy);
    g.rotate(ang);
    drawMiniLine(g, -half, 0, half, 0, ref, 1.8);
    drawMiniLine(g, -half, -d, half, -d, pal.hex, 2.4, [], 10);
    drawMiniLine(g, -half, d, half, d, pal.hex, 2.4, [], 10);
    const px = Math.sin(t * 1.1) * half * 0.56;
    const branch = Math.cos(t * 0.45) >= 0 ? -d : d;
    drawMiniLine(g, px, branch, px, 0, 'rgba(255,213,138,.9)', 1.6, [4, 4]);
    const sgn = branch < 0 ? -1 : 1;
    g.strokeStyle = gold;
    g.lineWidth = 1.4;
    g.strokeRect(px, sgn * 8 < 0 ? -8 : 0, 8, 8);
    drawMiniDot(g, px, branch, 5, pal.hex);
    g.restore();
  } else if (typeNo === 3) {
    const ang = -0.22;
    const half = w * 0.54;
    const d = Math.min(h * 0.26, 26);
    g.save();
    g.translate(cx, cy);
    g.rotate(ang);
    drawMiniLine(g, -half, -d, half, -d, ref, 1.8);
    drawMiniLine(g, -half, d, half, d, ref, 1.8);
    drawMiniLine(g, -half, 0, half, 0, pal.hex, 2.6, [], 12);
    const px = Math.sin(t * 0.9 + 0.4) * half * 0.52;
    drawMiniLine(g, px, 0, px, -d, 'rgba(255,213,138,.88)', 1.5, [3, 3]);
    drawMiniLine(g, px, 0, px, d, 'rgba(255,213,138,.88)', 1.5, [3, 3]);
    drawMiniDot(g, px, 0, 5.2, pal.hex);
    g.restore();
  } else if (typeNo === 4) {
    const A = { x: cx - unit * 0.22, y: cy + h * 0.16 };
    const B = { x: cx + unit * 0.22, y: cy - h * 0.12 };
    const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const dx = B.x - A.x, dy = B.y - A.y;
    const L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L;
    drawMiniLine(g, A.x, A.y, B.x, B.y, ref, 1.9);
    drawMiniLine(g, M.x - nx * h * 0.58, M.y - ny * h * 0.58, M.x + nx * h * 0.58, M.y + ny * h * 0.58, pal.hex, 2.5, [], 12);
    const tt = Math.sin(t * 0.95) * h * 0.28;
    const P = { x: M.x + nx * tt, y: M.y + ny * tt };
    drawMiniLine(g, P.x, P.y, A.x, A.y, 'rgba(255,213,138,.85)', 1.5, [4, 3]);
    drawMiniLine(g, P.x, P.y, B.x, B.y, 'rgba(255,213,138,.85)', 1.5, [4, 3]);
    drawMiniDot(g, M.x, M.y, 2.8, '#f6e7cc', false);
    drawMiniDot(g, A.x, A.y, 4.4, '#fff1d6');
    drawMiniDot(g, B.x, B.y, 4.4, '#fff1d6');
    drawMiniDot(g, P.x, P.y, 5.2, pal.hex);
    g.font = `700 10.5px ${MONO}`;
    g.fillStyle = '#f6e7cc';
    g.fillText('A', A.x - 14, A.y + 4);
    g.fillText('B', B.x + 7, B.y - 4);
    g.fillStyle = pal.hex;
    g.fillText('P', P.x + 8, P.y - 5);
  } else if (typeNo === 5) {
    const a1 = -0.32, a2 = 1.02;
    const u1 = { x: Math.cos(a1), y: Math.sin(a1) };
    const u2 = { x: Math.cos(a2), y: Math.sin(a2) };
    const R = w * 0.52;
    drawMiniLine(g, cx - u1.x * R, cy - u1.y * R, cx + u1.x * R, cy + u1.y * R, ref, 1.8);
    drawMiniLine(g, cx - u2.x * R, cy - u2.y * R, cx + u2.x * R, cy + u2.y * R, ref, 1.8);
    const b1 = normVec({ x: u1.x + u2.x, y: u1.y + u2.y });
    const b2 = normVec({ x: u1.x - u2.x, y: u1.y - u2.y });
    drawMiniLine(g, cx - b1.x * R, cy - b1.y * R, cx + b1.x * R, cy + b1.y * R, pal.hex, 2.3, [7, 4], 10);
    drawMiniLine(g, cx - b2.x * R, cy - b2.y * R, cx + b2.x * R, cy + b2.y * R, pal.hex, 2.3, [7, 4], 10);
    const dir = Math.sin(t * 0.7) >= 0 ? b1 : b2;
    const tt = Math.sin(t * 1.25) * h * 0.36;
    const P = { x: cx + dir.x * tt, y: cy + dir.y * tt };
    drawMiniDot(g, cx, cy, 3.8, '#fff1d6');
    drawMiniDot(g, P.x, P.y, 5.2, pal.hex);
    g.font = `700 10.5px ${MONO}`;
    g.fillStyle = pal.hex;
    g.fillText('P', P.x + 8, P.y - 5);
  } else {
    const vx = cx;
    const vy = cy + 12;
    const p = Math.min(h * 0.2, 22);
    const A = { x: vx, y: vy - p };
    const ly = vy + p;
    const fn = (x) => vy - ((x - vx) * (x - vx)) / (4 * p);
    g.save();
    g.strokeStyle = pal.hex;
    g.lineWidth = 2.5;
    g.shadowColor = pal.hex;
    g.shadowBlur = 11;
    g.beginPath();
    const span = w * 0.36;
    for (let dx = -span; dx <= span; dx += 2) {
      const x = vx + dx;
      const y = fn(x);
      if (dx === -span) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.restore();
    drawMiniLine(g, w * 0.08, ly, w * 0.92, ly, 'rgba(156,201,255,.85)', 1.7, [6, 4]);
    const px = vx + Math.sin(t * 0.9) * w * 0.24;
    const py = fn(px);
    drawMiniLine(g, px, py, A.x, A.y, 'rgba(255,213,138,.88)', 1.5, [4, 3]);
    drawMiniLine(g, px, py, px, ly, 'rgba(156,201,255,.88)', 1.5, [4, 3]);
    drawMiniDot(g, A.x, A.y, 4.4, gold);
    drawMiniDot(g, px, py, 5.2, pal.hex);
    g.font = `700 10.5px ${MONO}`;
    g.fillStyle = gold;
    g.fillText('A', A.x + 8, A.y - 4);
    g.fillStyle = pal.hex;
    g.fillText('P', px + 8, py - 5);
  }
}

export function startMiniLocusLoop(rootEl) {
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return () => {};
  const canvases = Array.from(rootEl.querySelectorAll('.locus-mini-canvas[data-mini]'));
  if (!canvases.length) return () => {};

  const drawAll = (t) => {
    for (const c of canvases) {
      if (c.offsetParent === null) continue;
      drawMiniLocus(Number(c.dataset.mini), c, t);
    }
  };
  drawAll(0.5);

  const reduce =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || typeof requestAnimationFrame !== 'function') {
    return () => {};
  }

  let raf = 0;
  let last = 0;
  let stopped = false;
  const t0 = performance.now();
  const loop = (now) => {
    if (stopped) return;
    if (now - last > 33) {
      last = now;
      drawAll((now - t0) / 1000);
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
  };
}
