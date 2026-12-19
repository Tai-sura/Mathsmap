/**
 * Uni+ 2D Mathematical Canvas & Neon Blackboard Plot Engine
 * Enforces 3-coordinate-space clarity (World <-> CSS <-> Backing Pixels),
 * exact equal-aspect scaling (sx === sy), non-colliding axes/ticks,
 * clamped line labels, clipped dots with pill backdrops, and zero mobile panelR overlap.
 */

export const PAL = {
  bg: '#04060d',
  cyan: '#22d3ee',
  amber: '#fbbf24',
  pink: '#f472b6',
  green: '#34d399',
  violet: '#a78bfa',
  white: '#e8eefc',
  dim: '#8ea1bc',
  grid: 'rgba(125,180,255,.085)',
  axis: 'rgba(148,180,220,.48)',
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

export function bg(c, W, H) {
  c.save();
  const g = c.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
  g.addColorStop(0, '#0a0f1f');
  g.addColorStop(0.55, '#060914');
  g.addColorStop(1, '#04060e');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(120,155,220,.042)';
  c.lineWidth = 1;
  const step = 48;
  for (let x = 0; x < W; x += step) {
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke();
  }
  for (let y = 0; y < H; y += step) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
  }
  c.restore();
}

export function setFont(c, size, o = {}) {
  c.font =
    (o.bold ? '700 ' : '') +
    (size || 15) +
    'px ' +
    (o.mono
      ? 'ui-monospace, "Cascadia Mono", Consolas, monospace'
      : '"PingFang HK", "Microsoft JhengHei", "Noto Sans TC", system-ui, sans-serif');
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

export function txt(c, s, x, y, o = {}) {
  c.save();
  setFont(c, o.size || 15, o);
  const padX = o.pill ? 6 : 0;
  const padY = o.pill ? 3 : 0;
  const align = o.align || 'left';
  const tw = o.pill || o.clampRect ? c.measureText(s).width : 0;
  const th = (o.size || 15) + padY * 2;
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
    c.fillStyle = o.pillBg || 'rgba(4,8,18,.88)';
    c.fill();
    if (o.pillBorder) {
      c.strokeStyle = o.pillBorder;
      c.lineWidth = 1;
      c.stroke();
    }
  }
  c.fillStyle = o.color || PAL.white;
  c.textAlign = align;
  c.textBaseline = o.baseline || 'middle';
  if (o.glow) {
    c.shadowColor = o.glow;
    c.shadowBlur = 12;
  }
  if (o.maxWidth) c.fillText(s, drawX, drawY, o.maxWidth);
  else c.fillText(s, drawX, drawY);
  c.restore();
}

export function panel(c, x, y, lines, opt = {}) {
  const lh = opt.lh || 25;
  const pad = opt.pad || 12;
  let w = 0;
  for (const l of lines) {
    setFont(c, l.size || 14, l);
    w = Math.max(w, c.measureText(l.t).width);
  }
  const h = pad * 2 + lines.length * lh;
  const bw = Math.min(w + pad * 2, opt.maxW || 420);
  c.save();
  rr(c, x, y, bw, h, 12);
  c.fillStyle = opt.bg || 'rgba(11, 14, 29, .92)';
  c.fill();
  c.strokeStyle = opt.border || 'rgba(148, 163, 184, .24)';
  c.lineWidth = 1;
  c.stroke();
  c.save();
  rr(c, x, y, bw, h, 12);
  c.clip();
  c.fillStyle = opt.accent || 'rgba(235, 192, 77, .55)';
  c.fillRect(x, y, bw, 2);
  c.restore();
  lines.forEach((l, i) => {
    txt(c, l.t, x + pad, y + pad + lh * (i + 0.5), {
      size: l.size || 14,
      color: l.color || PAL.white,
      bold: l.bold,
      mono: l.mono,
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
  const lh = opt.lh || 25;
  const pad = opt.pad || 12;
  let w = 0;
  for (const l of lines) {
    setFont(c, l.size || 14, l);
    w = Math.max(w, c.measureText(l.t).width);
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

export function neon(c, color, w, fn, glow = 12) {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.shadowColor = color;
  c.shadowBlur = glow;
  fn(c);
  c.stroke();
  c.shadowBlur = 0;
  c.lineWidth = Math.max(1, w * 0.5);
  fn(c);
  c.stroke();
  c.restore();
}

export class Plot {
  constructor(c, W, H, x0, x1, y0, y1, opt = {}) {
    this.c = c;
    this.W = W;
    this.H = H;
    this.x0 = x0;
    this.x1 = x1;
    this.y0 = y0;
    this.y1 = y1;
    this.isSquare = Boolean(opt.square || opt.equalAspect);
    this.gridCellX = null;
    this.gridCellY = null;
    this.tickStepX = null;
    this.tickStepY = null;
    const compact = W < 860;
    const leftPad = compact ? 44 : 74;
    const topPad = compact ? 64 : 70;
    const bottomPad = H < 430 ? 58 : compact ? 74 : 96;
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
    if (opt.square || opt.equalAspect) {
      const side = Math.min(a.w, a.h);
      a = {
        x: a.x + (a.w - side) / 2,
        y: a.y + (a.h - side) / 2,
        w: side,
        h: side,
      };
      const xSpan = x1 - x0;
      const ySpan = y1 - y0;
      if (Math.abs(xSpan - ySpan) > 1e-6) {
        const maxSpan = Math.max(xSpan, ySpan);
        const cx = (x0 + x1) / 2;
        const cy = (y0 + y1) / 2;
        this.x0 = cx - maxSpan / 2;
        this.x1 = cx + maxSpan / 2;
        this.y0 = cy - maxSpan / 2;
        this.y1 = cy + maxSpan / 2;
      }
    }
    this.a = a;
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
    this.gridCellX = Math.abs(this.x1 - this.x0) / Math.max(1, nx);
    this.gridCellY = Math.abs(this.y1 - this.y0) / Math.max(1, ny);
    const c = this.c;
    const a = this.a;
    c.save();
    c.strokeStyle = PAL.grid;
    c.lineWidth = 1;
    for (let i = 0; i <= nx; i++) {
      const x = a.x + (a.w * i) / nx;
      c.beginPath(); c.moveTo(x, a.y); c.lineTo(x, a.y + a.h); c.stroke();
    }
    for (let j = 0; j <= ny; j++) {
      const y = a.y + (a.h * j) / ny;
      c.beginPath(); c.moveTo(a.x, y); c.lineTo(a.x + a.w, y); c.stroke();
    }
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

    const sX = o.stepX || niceStep(this.x1 - this.x0, 7);
    const sY = o.stepY || niceStep(this.y1 - this.y0, 6);
    this.tickStepX = sX;
    this.tickStepY = sY;
    c.fillStyle = PAL.dim;
    setFont(c, 11, { mono: true });

    // X ticks strictly BELOW the x-axis line (clear of xLabel above axis)
    c.textAlign = 'center';
    c.textBaseline = 'top';
    const xTickY = Math.min(this.H - 16, yz + 5);
    for (let x = Math.ceil(this.x0 / sX) * sX; x <= this.x1 + 1e-9; x += sX) {
      if (Math.abs(x) < 1e-9) continue;
      const px = this.X(x);
      if (px < a.x + 8 || px > a.x + a.w - 4) continue;
      c.fillText(fmtN(x), px, xTickY);
    }

    // Y ticks strictly LEFT of the y-axis line (clear of yLabel placed above plot)
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    const yTickX = Math.max(36, xz - 6);
    for (let y = Math.ceil(this.y0 / sY) * sY; y <= this.y1 + 1e-9; y += sY) {
      if (Math.abs(y) < 1e-9) continue;
      const py = this.Y(y);
      if (py < a.y + 8 || py > a.y + a.h - 8) continue;
      c.fillText(fmtN(y), yTickX, py);
    }

    if (o.xLabel) {
      txt(c, o.xLabel, a.x + a.w - 2, Math.max(a.y + 10, yz - 12), {
        size: 11.5, color: PAL.dim, align: 'right', pill: true,
      });
    }
    if (o.yLabel) {
      // Place yLabel cleanly ABOVE the top of the y-axis so it never collides with top y-tick!
      txt(c, o.yLabel, Math.max(a.x + 4, xz - 4), Math.max(12, a.y - 12), {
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
    const c = this.c;
    c.save();
    c.beginPath();
    c.rect(this.a.x - 2, this.a.y - 2, this.a.w + 4, this.a.h + 4);
    c.clip();
    if (opt.dash) c.setLineDash(opt.dash);
    const fn = (k) => {
      k.beginPath();
      k.moveTo(this.X(x1), this.Y(y1));
      k.lineTo(this.X(x2), this.Y(y2));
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
    const x1 = px - ux * big;
    const y1 = py - uy * big;
    const x2 = px + ux * big;
    const y2 = py + uy * big;
    const c = this.c;
    c.save();
    c.beginPath();
    c.rect(this.a.x - 2, this.a.y - 2, this.a.w + 4, this.a.h + 4);
    c.clip();
    if (opt.dash) {
      c.setLineDash(opt.dash);
      c.strokeStyle = color;
      c.lineWidth = opt.w || 1.6;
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
    c.save();
    c.beginPath();
    c.rect(this.a.x - 2, this.a.y - 2, this.a.w + 4, this.a.h + 4);
    c.clip();
    c.beginPath();
    c.arc(this.X(cx), this.Y(cy), r * this.sx, 0, Math.PI * 2);
    c.strokeStyle = color;
    c.lineWidth = opt.w || 2.2;
    if (opt.dash) c.setLineDash(opt.dash);
    if (opt.glow !== 0) {
      c.shadowColor = color;
      c.shadowBlur = 12;
    }
    c.stroke();
    c.restore();
    return this;
  }

  rightAngle(vx, vy, u, v, color = PAL.green, sizeWorld = 0.45) {
    const c = this.c;
    const p1 = { x: vx + u.x * sizeWorld, y: vy + u.y * sizeWorld };
    const p2 = { x: p1.x + v.x * sizeWorld, y: p1.y + v.y * sizeWorld };
    const p3 = { x: vx + v.x * sizeWorld, y: vy + v.y * sizeWorld };
    c.save();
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
