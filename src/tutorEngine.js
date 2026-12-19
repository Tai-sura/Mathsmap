/**
 * Uni+ `一個點嘅旅程` V2.9 — Agile Interactive Stick-Figure Tutor Engine
 * Combines free-drag canvas pinning (with normalized resize clamping and
 * station-switch auto-restore), smart non-occluding spot scoring, auto-facing
 * planar 2-bone arm IK (outsideElbow), 3 semantic entrance motions
 * (fly-in / parabolic hop / elastic pop-in), drag-freeze debounce, 4-quadrant
 * bubble placement, smart drag-dodge, and progressive 2-tier coaching bubbles.
 *
 * Strictly zero-DOM helpers exported cleanly for Layer-1 Node tests.
 */
import { PAL } from './plotEngine.js';

function smoothstep(u) {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/**
 * Planar 2-bone IK solver keeping elbow outside torso (inspired by outsideElbow geometry).
 */
export function solveTwoBoneArm(shoulder, target, upperLen, foreLen, bendDir = 1) {
  const sx = shoulder && Number.isFinite(shoulder.x) ? shoulder.x : 0;
  const sy = shoulder && Number.isFinite(shoulder.y) ? shoulder.y : 0;
  const uL = Math.max(1e-3, Number(upperLen) || 14);
  const fL = Math.max(1e-3, Number(foreLen) || 14);
  const dir = bendDir >= 0 ? 1 : -1;

  if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)) {
    const hand = { x: sx + dir * (uL * 0.5), y: sy + (uL + fL) * 0.45 };
    return {
      shoulder: { x: sx, y: sy },
      elbow: { x: sx + dir * (uL * 0.55), y: sy + uL * 0.65 },
      hand,
      clamped: false,
    };
  }

  const dx = target.x - sx;
  const dy = target.y - sy;
  const rawD = Math.hypot(dx, dy);
  const minR = Math.abs(uL - fL) + 1e-3;
  const maxR = uL + fL - 1e-3;
  const clamped = rawD < minR || rawD > maxR;
  const d = Math.max(minR, Math.min(maxR, rawD));
  const ux = rawD > 1e-6 ? dx / rawD : dir;
  const uy = rawD > 1e-6 ? dy / rawD : 0;

  const hand = { x: sx + ux * d, y: sy + uy * d };
  const a = (uL * uL - fL * fL + d * d) / (2 * d);
  const b = Math.sqrt(Math.max(0, uL * uL - a * a));
  const c1 = { x: sx + a * ux - b * uy, y: sy + a * uy + b * ux };
  const c2 = { x: sx + a * ux + b * uy, y: sy + a * uy - b * ux };

  // Prefer candidate with elbow outside torso along bendDir, breaking exact ties downward (+y)
  const score = (p) => dir * (p.x - sx) * 10 + (p.y - sy) * 0.5;
  const elbow = score(c1) >= score(c2) ? c1 : c2;

  return { shoulder: { x: sx, y: sy }, elbow, hand, clamped };
}

/**
 * 4-stage gesture timeline (anticipation -> attack -> hold -> release -> rest).
 */
export function gestureEnvelope(
  elapsed,
  { anticipation = 0.10, attack = 0.12, hold = 1.80, release = 0.28, sustained = false } = {}
) {
  const t = Math.max(0, Number(elapsed) || 0);
  const ant = Math.max(0, anticipation);
  const atk = Math.max(1e-4, attack);
  const hld = Math.max(0, hold);
  const rel = Math.max(1e-4, release);

  if (t < ant && ant > 0) {
    return { phase: 'anticipation', weight: 0, pullBack: smoothstep(t / ant) };
  }
  if (t < ant + atk) {
    const u = smoothstep((t - ant) / atk);
    return { phase: 'attack', weight: u, pullBack: 1 - u };
  }
  if (sustained || t <= ant + atk + hld) {
    return { phase: 'hold', weight: 1, pullBack: 0 };
  }
  if (t < ant + atk + hld + rel) {
    const u = smoothstep((t - ant - atk - hld) / rel);
    return { phase: 'release', weight: 1 - u, pullBack: 0 };
  }
  return { phase: 'rest', weight: 0, pullBack: 0 };
}

/**
 * Rate-limited rigid neck angle clamped within +-maxDeg so head tracking never snaps.
 */
export function computeHeadAngle(
  anchor,
  target,
  prevAngleDeg = 0,
  dt = 0.016,
  { maxDeg = 18, maxDegPerSec = 140, facing = 1 } = {}
) {
  const prev = Number.isFinite(prevAngleDeg) ? prevAngleDeg : 0;
  const maxStep = Math.max(0.5, maxDegPerSec * Math.max(0.001, Number(dt) || 0.016));
  const f = facing < 0 ? -1 : 1;
  let desired = 0;
  if (anchor && target && Number.isFinite(target.x) && Number.isFinite(target.y)) {
    const dx = (target.x - anchor.x) * f;
    const dy = target.y - anchor.y;
    if (Math.hypot(dx, dy) > 4) {
      const rawDeg = (Math.atan2(dy, Math.max(12, Math.abs(dx))) * 180) / Math.PI;
      desired = Math.max(-maxDeg, Math.min(maxDeg, rawDeg * 0.42));
    }
  }
  const diff = Math.max(-maxStep, Math.min(maxStep, desired - prev));
  return Math.max(-maxDeg, Math.min(maxDeg, prev + diff));
}

/**
 * Checks proximity between tutor anchor and draggable points/pointer so tutor smoothly
 * ghosts/steps aside whenever a student drags near the tutor.
 */
export function computeSmartDodge(basePos, handles = [], dragPos = null, { radius = 78 } = {}) {
  if (!basePos || !Number.isFinite(basePos.x) || !Number.isFinite(basePos.y)) {
    return { offsetX: 0, offsetY: 0, opacity: 1 };
  }
  let minD = Infinity;
  if (dragPos && Number.isFinite(dragPos.x) && Number.isFinite(dragPos.y)) {
    minD = Math.min(minD, Math.hypot(dragPos.x - basePos.x, dragPos.y - (basePos.y - 36)));
  }
  if (Array.isArray(handles)) {
    for (const h of handles) {
      if (h && Number.isFinite(h.x) && Number.isFinite(h.y)) {
        minD = Math.min(minD, Math.hypot(h.x - basePos.x, h.y - (basePos.y - 36)));
      }
    }
  }
  if (minD < radius) {
    const k = Math.max(0, Math.min(1, 1 - minD / radius));
    return {
      offsetX: -10 * k,
      offsetY: 0,
      opacity: Math.max(0.28, 1 - 0.72 * k),
    };
  }
  return { offsetX: 0, offsetY: 0, opacity: 1 };
}

/**
 * Computes safe foot-anchor bounds inside the visible canvas.
 * Manual drag covers the whole canvas (respecting HUD/subtitle/WhatsApp safe margins),
 * while auto-staging stays clear of desktop panelR when open.
 */
export function getTutorSafeRect(
  W,
  H,
  { compact = false, theatreMode = false, showInfo = true, forManualDrag = false } = {}
) {
  const safeW = Math.max(120, Number(W) || 390);
  const safeH = Math.max(180, Number(H) || 400);
  const isCompact = Boolean(compact) || safeW < 860;
  const s = theatreMode ? 0.52 : (isCompact ? 0.56 : 0.88);
  const minX = Math.max(22, Math.round(28 * s));
  const fullMaxX = Math.max(minX + 20, safeW - Math.max(24, Math.round(28 * s)));
  const maxX = forManualDrag
    ? fullMaxX
    : ((!isCompact && !theatreMode && showInfo !== false)
      ? Math.max(minX + 60, safeW - 324)
      : fullMaxX);
  const minY = forManualDrag
    ? Math.max(76, Math.round(92 * s))
    : Math.max(92, Math.round(100 * s));
  const bottomPad = forManualDrag
    ? (theatreMode ? 48 : isCompact ? 58 : 74)
    : (theatreMode ? 52 : isCompact ? 68 : 88);
  const maxY = Math.max(minY + 10, safeH - bottomPad);
  return { minX, maxX, minY, maxY, s };
}

/**
 * Clamps tutor feet position inside the safe visible rectangle and respects mobile
 * 76px bottom-right WhatsApp safe zone. Returns absolute and normalized coordinates.
 */
export function clampTutorPosition(pos, W, H, opts = {}) {
  const safeW = Math.max(1, Number(W) || 390);
  const safeH = Math.max(1, Number(H) || 400);
  const isCompact = Boolean(opts.compact) || safeW < 860;
  const rect = getTutorSafeRect(safeW, safeH, { ...opts, compact: isCompact });
  const rawX = pos && Number.isFinite(pos.x) ? pos.x : rect.minX;
  const rawY = pos && Number.isFinite(pos.y) ? pos.y : rect.maxY;
  const x = Math.max(rect.minX, Math.min(rect.maxX, rawX));
  let y = Math.max(rect.minY, Math.min(rect.maxY, rawY));
  if (isCompact && x > safeW - 82 && y > safeH - 86) {
    y = Math.max(rect.minY, Math.min(y, safeH - 88));
  }
  return {
    x,
    y,
    nx: x / safeW,
    ny: y / safeH,
  };
}

/**
 * Scores candidate staging positions around the current focal point to avoid
 * overlapping the focal dot, draggable handles, .hud, .subtitle, and desktop panelR.
 */
export function chooseOptimalTutorSpot(target, handles = [], W = 900, H = 450, opts = {}) {
  const safeW = Math.max(120, Number(W) || 900);
  const safeH = Math.max(180, Number(H) || 450);
  const isCompact = Boolean(opts.compact) || safeW < 860;
  const clampOpts = { ...opts, compact: isCompact, forManualDrag: false };
  const rect = getTutorSafeRect(safeW, safeH, clampOpts);
  const s = rect.s;

  const dockL = clampTutorPosition({ x: isCompact ? 28 : 54, y: rect.maxY }, safeW, safeH, clampOpts);
  const dockR = clampTutorPosition({ x: rect.maxX - (isCompact ? 10 : 18), y: rect.maxY }, safeW, safeH, clampOpts);
  const rawCandidates = [dockL, dockR];

  if (target && Number.isFinite(target.x) && Number.isFinite(target.y)) {
    const dSide = isCompact ? 76 : 112;
    const dWide = isCompact ? 96 : 148;
    const dY = isCompact ? 26 : 38;
    rawCandidates.push(
      { x: target.x - dSide, y: target.y + dY + 26 },
      { x: target.x + dSide, y: target.y + dY + 26 },
      { x: target.x - dWide, y: target.y + 30 * s },
      { x: target.x + dWide, y: target.y + 30 * s },
      { x: target.x - dSide, y: target.y - 28 * s },
      { x: target.x + dSide, y: target.y - 28 * s }
    );
  }

  const hasTarget = Boolean(target && Number.isFinite(target.x) && Number.isFinite(target.y));
  let best = { x: dockL.x, y: dockL.y, score: -Infinity };

  for (const raw of rawCandidates) {
    const c = clampTutorPosition(raw, safeW, safeH, clampOpts);
    const torsoY = c.y - 36 * s;
    let score = 0;

    if (hasTarget) {
      const dist = Math.hypot(c.x - target.x, torsoY - target.y);
      if (dist >= 78 && dist <= 165) score += 65;
      else if (dist < 58) score -= 260 + (58 - dist) * 4;
      else if (dist < 78) score -= (78 - dist) * 2.2;
      else score -= Math.min(180, (dist - 165) * 0.65);

      if (c.y >= target.y + 10) score += 8;
    }

    if (Array.isArray(handles)) {
      for (const h of handles) {
        if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y)) continue;
        const dh = Math.hypot(h.x - c.x, h.y - torsoY);
        if (dh < 56) score -= (56 - dh) * 4.5 + 35;
        else if (dh < 76) score -= (76 - dh) * 1.1;
      }
    }

    // Avoid top-left .hud title block
    if (c.x < Math.min(340, safeW * 0.45) && c.y - 76 * s < 76) {
      score -= 220;
    }
    // Extra breathing room from desktop panelR
    if (!isCompact && !opts.theatreMode && opts.showInfo !== false && c.x > safeW - 340) {
      score -= 120;
    }
    // Avoid sitting directly on centered subtitle pill near canvas bottom
    if (c.y > safeH - (isCompact ? 96 : 86) && c.x > safeW * 0.16 && c.x < safeW * 0.84) {
      score -= 140;
    }
    // Keep mobile stickman nicely parked near left/right edge
    if (isCompact) {
      const edgeDist = Math.min(c.x - rect.minX, rect.maxX - c.x);
      score += edgeDist < 38 ? 28 : -edgeDist * 0.25;
    }
    // Hysteresis bonus prevents tiny cursor moves from jittering auto-position
    if (opts.currentPos && Number.isFinite(opts.currentPos.x) && Number.isFinite(opts.currentPos.y)) {
      if (Math.hypot(c.x - opts.currentPos.x, c.y - opts.currentPos.y) < 42) {
        score += 22;
      }
    }

    if (score > best.score) {
      best = { x: c.x, y: c.y, score };
    }
  }

  const facing = hasTarget && target.x < best.x - 12 ? -1 : 1;
  return { x: best.x, y: best.y, facing, score: best.score };
}

/**
 * Evaluates semantic tutor entrance / relocation transitions:
 * - 'fly-in': swooping arc from outside canvas edge with tilt and neon trail ghosts
 * - 'hop': crouch anticipation -> parabolic jump -> landing squash + ring
 * - 'pop-in': elastic scale overshoot + neon ripple for traps / eureka moments
 * - 'land': micro landing squash after manual drag drop
 */
export function computeTutorMotion(transition, elapsed, reducedMotion = false) {
  if (!transition || transition.type === 'none') {
    const to = transition && transition.to ? transition.to : { x: 0, y: 0 };
    return {
      x: to.x,
      y: to.y,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      tiltDeg: 0,
      airborne: 0,
      ringProgress: -1,
      ghosts: [],
      done: true,
    };
  }

  const to = transition.to || { x: 0, y: 0 };
  const from = transition.from || to;
  const t = Math.max(0, Number(elapsed) || 0);

  if (reducedMotion) {
    const dur = 0.18;
    const u = Math.max(0, Math.min(1, t / dur));
    return {
      x: to.x,
      y: to.y,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      opacity: u,
      tiltDeg: 0,
      airborne: 0,
      ringProgress: -1,
      ghosts: [],
      done: t >= dur,
    };
  }

  if (transition.type === 'land') {
    const dur = transition.duration || 0.18;
    const u = Math.max(0, Math.min(1, t / dur));
    const bounce = Math.sin(u * Math.PI) * (1 - u * 0.4);
    return {
      x: to.x,
      y: to.y,
      scale: 1,
      scaleX: 1 + 0.14 * bounce,
      scaleY: 1 - 0.14 * bounce,
      opacity: 1,
      tiltDeg: 0,
      airborne: 0,
      ringProgress: u,
      ghosts: [],
      done: t >= dur,
    };
  }

  if (transition.type === 'fly-in') {
    const dur = transition.duration || 0.50;
    const u = Math.max(0, Math.min(1, t / dur));
    const e = 1 - Math.pow(1 - u, 3);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const arcH = Math.max(24, Math.min(64, Math.hypot(dx, dy) * 0.18));
    const x = from.x + dx * e;
    const y = from.y + dy * e - Math.sin(e * Math.PI) * arcH;
    const tiltDir = dx >= 0 ? 1 : -1;
    const tiltDeg = tiltDir * 14 * (1 - e);
    const ghosts = [];
    for (let k = 1; k <= 4; k++) {
      const gu = Math.max(0, u - k * 0.055);
      const ge = 1 - Math.pow(1 - gu, 3);
      ghosts.push({
        x: from.x + dx * ge,
        y: from.y + dy * ge - Math.sin(ge * Math.PI) * arcH,
        alpha: Math.max(0, (1 - u) * (0.34 - k * 0.065)),
      });
    }
    return {
      x,
      y,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      opacity: Math.min(1, 0.3 + u * 0.9),
      tiltDeg,
      airborne: Math.sin(e * Math.PI),
      ringProgress: u > 0.72 ? (u - 0.72) / 0.28 : -1,
      ghosts,
      done: t >= dur,
    };
  }

  if (transition.type === 'hop') {
    const dur = transition.duration || 0.48;
    const u = Math.max(0, Math.min(1, t / dur));
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    if (u < 0.16) {
      const cu = u / 0.16;
      const sq = Math.sin(cu * Math.PI * 0.5);
      return {
        x: from.x,
        y: from.y,
        scale: 1,
        scaleX: 1 + 0.14 * sq,
        scaleY: 1 - 0.16 * sq,
        opacity: 1,
        tiltDeg: 0,
        airborne: 0,
        ringProgress: -1,
        ghosts: [],
        done: false,
      };
    }
    if (u < 0.84) {
      const ju = (u - 0.16) / 0.68;
      const je = smoothstep(ju);
      const arcH = Math.max(28, Math.min(72, dist * 0.32 + 18));
      const x = from.x + (to.x - from.x) * je;
      const y = from.y + (to.y - from.y) * je - 4 * ju * (1 - ju) * arcH;
      const stretch = 0.08 * Math.sin(ju * Math.PI);
      const tiltDeg = (to.x >= from.x ? 1 : -1) * 9 * (0.5 - ju) * 2;
      return {
        x,
        y,
        scale: 1,
        scaleX: 1 - stretch,
        scaleY: 1 + stretch,
        opacity: 1,
        tiltDeg,
        airborne: 4 * ju * (1 - ju),
        ringProgress: -1,
        ghosts: [],
        done: false,
      };
    }
    const lu = (u - 0.84) / 0.16;
    const sq = Math.sin(lu * Math.PI);
    return {
      x: to.x,
      y: to.y,
      scale: 1,
      scaleX: 1 + 0.16 * sq,
      scaleY: 1 - 0.15 * sq,
      opacity: 1,
      tiltDeg: 0,
      airborne: 0,
      ringProgress: lu,
      ghosts: [],
      done: t >= dur,
    };
  }

  // Elastic 'pop-in'
  const dur = transition.duration || 0.34;
  const u = Math.max(0, Math.min(1, t / dur));
  let scale = 1;
  if (u < 0.58) {
    scale = 0.22 + (1.14 - 0.22) * smoothstep(u / 0.58);
  } else if (u < 0.82) {
    scale = 1.14 + (0.96 - 1.14) * smoothstep((u - 0.58) / 0.24);
  } else {
    scale = 0.96 + (1.0 - 0.96) * smoothstep((u - 0.82) / 0.18);
  }
  return {
    x: to.x,
    y: to.y,
    scale,
    scaleX: scale,
    scaleY: scale,
    opacity: Math.min(1, 0.35 + u * 2.1),
    tiltDeg: 0,
    airborne: 0,
    ringProgress: u,
    ghosts: [],
    done: t >= dur,
  };
}

function rectOverlapArea(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2) {
  const ox = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
  const oy = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
  return ox * oy;
}

/**
 * Picks the clearest quadrant for the coaching bubble without overflowing canvas edges,
 * intruding into desktop panelR, covering the stickman, or burying the focal point.
 */
export function computeBubblePlacement(
  tutorPos,
  bubbleSize,
  target,
  W,
  H,
  { compact = false, showInfo = true, scale = 0.88 } = {}
) {
  const safeW = Math.max(120, Number(W) || 900);
  const safeH = Math.max(180, Number(H) || 450);
  const isCompact = Boolean(compact) || safeW < 860;
  const bw = Math.max(80, bubbleSize?.w || 200);
  const bh = Math.max(40, bubbleSize?.h || 90);
  const sx = tutorPos && Number.isFinite(tutorPos.x) ? tutorPos.x : 46;
  const sy = tutorPos && Number.isFinite(tutorPos.y) ? tutorPos.y : safeH - 84;
  const maxRight = (!isCompact && showInfo !== false) ? Math.max(bw + 16, safeW - 308) : safeW - 8;
  const minX = 8;
  const maxX = Math.max(minX, maxRight - bw);
  const minY = 56;
  const maxY = Math.max(minY, safeH - bh - (isCompact ? 82 : 58));

  const candidates = [
    { side: 'right', x: sx + (isCompact ? 30 : 38), y: sy - bh - 10, prefBonus: 6 },
    { side: 'left', x: sx - bw - (isCompact ? 30 : 38), y: sy - bh - 10, prefBonus: 6 },
    { side: 'above', x: sx - bw / 2, y: sy - 96 * scale - bh, prefBonus: 2 },
    { side: 'left', x: 10, y: minY + 12, prefBonus: -8 },
    { side: 'right', x: maxX, y: minY + 12, prefBonus: -8 },
  ];

  const tx1 = sx - 24 * scale;
  const ty1 = sy - 76 * scale;
  const tx2 = sx + 24 * scale;
  const ty2 = sy;

  let best = { x: Math.max(minX, Math.min(maxX, candidates[0].x)), y: Math.max(minY, Math.min(maxY, candidates[0].y)), side: 'right', score: -Infinity };

  for (const cand of candidates) {
    const bx = Math.max(minX, Math.min(maxX, cand.x));
    const by = Math.max(minY, Math.min(maxY, cand.y));
    let score = cand.prefBonus;

    // Penalize clamp displacement so natural placement wins
    score -= Math.hypot(bx - cand.x, by - cand.y) * 0.25;

    // Heavily penalize overlapping the stickman
    const ovTutor = rectOverlapArea(bx, by, bx + bw, by + bh, tx1, ty1, tx2, ty2);
    score -= ovTutor * 0.14;

    // Penalize covering the mathematical focal point
    if (target && Number.isFinite(target.x) && Number.isFinite(target.y)) {
      const ovTarget = rectOverlapArea(bx, by, bx + bw, by + bh, target.x - 28, target.y - 28, target.x + 28, target.y + 28);
      score -= ovTarget * 0.08;
      // Bonus if bubble stays opposite side of target
      const bcx = bx + bw / 2;
      if ((sx <= target.x && bcx < target.x) || (sx > target.x && bcx > target.x)) score += 10;
    }

    if (score > best.score) {
      best = { x: bx, y: by, side: cand.side, score };
    }
  }

  return { x: best.x, y: best.y, side: best.side };
}

function roundRectPath(c, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function wrapText(c, text, maxW) {
  const str = String(text || '');
  if (!str) return [];
  const tokens =
    str.match(
      /[^\s\u3400-\u9fff\u3000-\u303f\uff00-\uffef—…·]+[，。！？：；、）」》]?\s*|[\u3400-\u9fff\u3000-\u303f\uff00-\uffef—…·][，。！？：；、）」》]?|\s+/g
    ) || [str];
  const lines = [];
  let cur = '';
  for (const tk of tokens) {
    if (!cur && /^\s+$/.test(tk)) continue;
    if (c.measureText(cur + tk).width <= maxW) {
      cur += tk;
    } else {
      if (cur.trim()) lines.push(cur.trimEnd());
      const trimmed = tk.trimStart();
      if (!trimmed) {
        cur = '';
      } else if (c.measureText(trimmed).width > maxW) {
        let sub = '';
        for (const ch of Array.from(trimmed)) {
          if (c.measureText(sub + ch).width > maxW && sub) {
            lines.push(sub);
            sub = ch;
          } else {
            sub += ch;
          }
        }
        cur = sub;
      } else {
        cur = trimmed;
      }
    }
  }
  if (cur.trim()) lines.push(cur.trimEnd());
  return lines;
}

export class TutorController {
  constructor() {
    this.bubbleLevel = 0; // 0 = closed, 1 = direction hint / teacher Q, 2 = formula/trap tip
    this.cueKey = '';
    this.lastCueId = '';
    this.gestureElapsed = 0;
    this.headAngleDeg = 0;
    this.dodgeOpacity = 1;
    this.dodgeX = 0;
    this.eurekaTimer = 0;
    this.hitBox = null;
    this.closeBox = null;
    this.pillBox = null;
    this.unpinBox = null;
    this.bubbleBox = null;
    this.speaking = false;
    this.lastDt = 0.016;
    this.clock = 0;

    // V2.9 agile staging & free-drag state
    this.mode = 'auto'; // 'auto' | 'pinned'
    this.pinnedNorm = null; // { nx, ny }
    this.pos = null; // { x, y }
    this.facing = 1; // 1 = facing right, -1 = facing left
    this.dragging = false;
    this.dragOffset = { x: 0, y: 0 };
    this.transition = null; // { type, from, to, elapsed, duration }
    this.queuedStage = null; // 'auto' | 'fly-in' | 'hop' | 'pop-in'
    this.pendingStage = null; // { kind, delay }
    this.sceneJustEntered = true;
    this.lastMoveClock = -99;
    this.lastMotionType = 'none';
    this.lastW = 900;
    this.lastH = 450;

    this.lastSnapshot = {
      bubbleLevel: 0,
      mood: 'idle',
      trap: false,
      hasTarget: false,
      cueId: 'init',
      mode: 'auto',
      x: 46,
      y: 366,
      nx: 0.05,
      ny: 0.81,
      facing: 1,
      dragging: false,
      motionType: 'none',
      hitBox: null,
      bubbleBox: null,
      unpinBox: null,
    };
  }

  resetBubble() {
    this.bubbleLevel = 0;
    this.closeBox = null;
    this.bubbleBox = null;
  }

  resetScene({ autoFlyIn = true } = {}) {
    this.bubbleLevel = 0;
    this.closeBox = null;
    this.pillBox = null;
    this.unpinBox = null;
    this.bubbleBox = null;
    this.eurekaTimer = 0;
    this.cueKey = '';
    this.lastCueId = '';
    this.gestureElapsed = 0;
    // Preference 1: switching stations restores smart auto-staging cleanly
    this.mode = 'auto';
    this.pinnedNorm = null;
    this.dragging = false;
    this.transition = null;
    this.pendingStage = null;
    this.queuedStage = autoFlyIn ? 'fly-in' : null;
    this.sceneJustEntered = Boolean(autoFlyIn);
    this.lastMotionType = 'none';
  }

  isBubbleOpen() {
    return this.bubbleLevel > 0;
  }

  cycleBubble(teacherMode = false) {
    if (teacherMode) {
      this.bubbleLevel = this.bubbleLevel === 0 ? 1 : 0;
    } else {
      this.bubbleLevel = (this.bubbleLevel + 1) % 3;
    }
    if (this.bubbleLevel > 0) this.gestureElapsed = 0;
    return this.bubbleLevel;
  }

  triggerEureka(duration = 2.8) {
    this.eurekaTimer = Math.max(this.eurekaTimer, duration);
    this.gestureElapsed = 0;
    if (this.mode === 'auto') {
      this.queuedStage = 'pop-in';
    }
  }

  beginDrag(px, py) {
    this.dragging = true;
    this.mode = 'pinned';
    this.transition = null;
    this.pendingStage = null;
    this.queuedStage = null;
    this.sceneJustEntered = false;
    this.lastMotionType = 'none';
    const cx = this.pos && Number.isFinite(this.pos.x) ? this.pos.x : px;
    const cy = this.pos && Number.isFinite(this.pos.y) ? this.pos.y : py;
    this.dragOffset = { x: cx - px, y: cy - py };
    this.pinnedNorm = {
      nx: cx / Math.max(1, this.lastW),
      ny: cy / Math.max(1, this.lastH),
    };
  }

  moveDrag(px, py, W, H, opts = {}) {
    const raw = {
      x: px + this.dragOffset.x,
      y: py + this.dragOffset.y,
    };
    const clamped = clampTutorPosition(raw, W, H, { ...opts, forManualDrag: true });
    this.pos = { x: clamped.x, y: clamped.y };
    this.pinnedNorm = { nx: clamped.nx, ny: clamped.ny };
    this.mode = 'pinned';
    return clamped;
  }

  endDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    if (this.pos) {
      this.transition = {
        type: 'land',
        from: { ...this.pos },
        to: { ...this.pos },
        elapsed: 0,
        duration: 0.18,
      };
      this.lastMotionType = 'land';
    }
  }

  setManualPosition(px, py, W, H, opts = {}) {
    const clamped = clampTutorPosition({ x: px, y: py }, W, H, { ...opts, forManualDrag: true });
    this.dragging = false;
    this.mode = 'pinned';
    this.transition = null;
    this.pendingStage = null;
    this.queuedStage = null;
    this.sceneJustEntered = false;
    this.lastMotionType = 'none';
    this.pos = { x: clamped.x, y: clamped.y };
    this.pinnedNorm = { nx: clamped.nx, ny: clamped.ny };
    return clamped;
  }

  unpinToAuto(motionType = 'fly-in') {
    this.mode = 'auto';
    this.pinnedNorm = null;
    this.dragging = false;
    this.pendingStage = null;
    this.queuedStage = motionType;
    this.sceneJustEntered = false;
    this.lastMotionType = motionType;
  }

  requestStage(kind = 'auto', { forceAuto = false } = {}) {
    if (forceAuto) {
      this.mode = 'auto';
      this.pinnedNorm = null;
      this.dragging = false;
    }
    this.pendingStage = null;
    this.queuedStage = kind;
  }

  step(dt, { speaking = false } = {}) {
    const safeDt = Math.max(0, Math.min(0.25, Number(dt) || 0.016));
    this.lastDt = safeDt;
    this.clock += safeDt;
    this.gestureElapsed += safeDt;
    this.eurekaTimer = Math.max(0, this.eurekaTimer - safeDt);
    this.speaking = Boolean(speaking);

    if (this.transition) {
      this.transition.elapsed += safeDt;
      if (this.transition.elapsed >= (this.transition.duration || 0.4)) {
        if (this.transition.to) this.pos = { ...this.transition.to };
        this.transition = null;
      }
    }

    if (this.pendingStage) {
      this.pendingStage.delay -= safeDt;
      if (this.pendingStage.delay <= 0) {
        this.queuedStage = this.pendingStage.kind;
        this.pendingStage = null;
      }
    }
  }

  hit(px, py) {
    if (this.closeBox) {
      const cb = this.closeBox;
      if (px >= cb.x - 8 && px <= cb.x + cb.w + 8 && py >= cb.y - 8 && py <= cb.y + cb.h + 8) {
        return 'close';
      }
    }
    if (this.unpinBox) {
      const ub = this.unpinBox;
      if (px >= ub.x - 6 && px <= ub.x + ub.w + 6 && py >= ub.y - 6 && py <= ub.y + ub.h + 6) {
        return 'unpin';
      }
    }
    if (this.hitBox) {
      const hb = this.hitBox;
      if (px >= hb.x && px <= hb.x + hb.w && py >= hb.y && py <= hb.y + hb.h) {
        return 'tutor';
      }
    }
    if (this.pillBox) {
      const pb = this.pillBox;
      if (px >= pb.x - 4 && px <= pb.x + pb.w + 4 && py >= pb.y - 4 && py <= pb.y + pb.h + 4) {
        return 'tutor';
      }
    }
    if (this.bubbleBox) {
      const bb = this.bubbleBox;
      if (px >= bb.x && px <= bb.x + bb.w && py >= bb.y && py <= bb.y + bb.h) {
        return 'bubble';
      }
    }
    return null;
  }

  getSnapshot() {
    return {
      ...this.lastSnapshot,
      bubbleLevel: this.bubbleLevel,
      mode: this.mode,
      dragging: this.dragging,
      facing: this.facing,
      motionType: this.lastMotionType,
      x: this.pos ? Math.round(this.pos.x * 10) / 10 : this.lastSnapshot.x,
      y: this.pos ? Math.round(this.pos.y * 10) / 10 : this.lastSnapshot.y,
      nx: this.pos ? this.pos.x / Math.max(1, this.lastW) : this.lastSnapshot.nx,
      ny: this.pos ? this.pos.y / Math.max(1, this.lastH) : this.lastSnapshot.ny,
      hitBox: this.hitBox ? { ...this.hitBox } : null,
      bubbleBox: this.bubbleBox ? { ...this.bubbleBox } : null,
      unpinBox: this.unpinBox ? { ...this.unpinBox } : null,
    };
  }

  _startTransition(type, fromPos, toPos, durationOverride = null) {
    const durMap = { 'fly-in': 0.50, hop: 0.48, 'pop-in': 0.34, land: 0.18 };
    this.transition = {
      type,
      from: { x: fromPos.x, y: fromPos.y },
      to: { x: toPos.x, y: toPos.y },
      elapsed: 0,
      duration: durationOverride || durMap[type] || 0.4,
    };
    this.lastMotionType = type;
    this.lastMoveClock = this.clock;
  }

  render(c, opts = {}) {
    const {
      W,
      H,
      time = 0,
      lang = 'zh',
      cue,
      handles = [],
      dragPos = null,
      teacherMode = false,
      theatreMode = false,
      showInfo = true,
      isUserDraggingMath = false,
      reducedMotion = false,
      ui = {},
    } = opts;
    if (!c || !W || !H || !cue) return;

    this.lastW = W;
    this.lastH = H;

    const compact = W < 860;
    const s = theatreMode ? 0.52 : (compact ? 0.56 : 0.88);
    const screenTarget = cue.screenTarget && Number.isFinite(cue.screenTarget.x) && Number.isFinite(cue.screenTarget.y)
      ? cue.screenTarget
      : null;

    const effMood = this.eurekaTimer > 0 ? 'eureka' : (cue.mood || 'idle');
    const fingerKey = `${cue.cueId}|${effMood}|${cue.trap ? 1 : 0}`;
    const cueChanged = fingerKey !== this.cueKey;
    const cueIdChanged = cue.cueId !== this.lastCueId;
    if (cueChanged) {
      this.cueKey = fingerKey;
      if (effMood === 'warn' || effMood === 'point' || effMood === 'eureka') {
        this.gestureElapsed = 0;
      }
    }

    // Resolve target anchor and semantic transitions
    let baseX = compact ? 22 : 46;
    let baseY = H - (theatreMode ? 52 : compact ? 64 : 84);
    let motion = {
      x: baseX,
      y: baseY,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      tiltDeg: 0,
      airborne: 0,
      ringProgress: -1,
      ghosts: [],
      done: true,
    };

    if (theatreMode) {
      this.transition = null;
      this.pendingStage = null;
      this.queuedStage = null;
      this.sceneJustEntered = false;
      this.unpinBox = null;
      this.facing = screenTarget && screenTarget.x < baseX - 12 ? -1 : 1;
      motion.x = baseX;
      motion.y = baseY;
    } else if (this.dragging && this.pos) {
      baseX = this.pos.x;
      baseY = this.pos.y;
      motion.x = baseX;
      motion.y = baseY;
      this.facing = screenTarget && screenTarget.x < baseX - 12 ? -1 : 1;
    } else if (this.mode === 'pinned' && this.pinnedNorm) {
      const clamped = clampTutorPosition(
        { x: this.pinnedNorm.nx * W, y: this.pinnedNorm.ny * H },
        W,
        H,
        { compact, theatreMode, showInfo, forManualDrag: true }
      );
      baseX = clamped.x;
      baseY = clamped.y;
      this.pos = { x: baseX, y: baseY };
      this.pinnedNorm = { nx: clamped.nx, ny: clamped.ny };
      this.facing = screenTarget && screenTarget.x < baseX - 12 ? -1 : 1;
      if (this.transition) {
        this.transition.to = { x: baseX, y: baseY };
        motion = computeTutorMotion(this.transition, this.transition.elapsed, reducedMotion);
        if (motion.done) this.transition = null;
      } else {
        motion.x = baseX;
        motion.y = baseY;
      }
      this.lastCueId = cue.cueId || '';
    } else {
      // Auto optimal staging with drag-freeze debounce
      const spot = chooseOptimalTutorSpot(screenTarget, handles, W, H, {
        compact,
        theatreMode,
        showInfo,
        currentPos: this.pos,
      });

      if (!this.pos || this.sceneJustEntered) {
        this.pos = { x: spot.x, y: spot.y };
        this.facing = spot.facing;
        this.sceneJustEntered = false;
        this.queuedStage = null;
        this.pendingStage = null;
        this.lastCueId = cue.cueId || '';
        const edgeX = spot.x < W / 2 ? -34 : W + 34;
        this._startTransition('fly-in', { x: edgeX, y: Math.max(88, spot.y - 14) }, { x: spot.x, y: spot.y });
      } else if (isUserDraggingMath) {
        // Freeze body while student drags a math handle; debounce relocation until idle
        if (cueIdChanged || this.queuedStage) {
          const desired = this.queuedStage || ((cue.trap || effMood === 'eureka') ? 'pop-in' : 'hop');
          this.pendingStage = { kind: desired, delay: 0.35 };
          this.queuedStage = null;
        }
        this.lastCueId = cue.cueId || '';
        this.facing = screenTarget && screenTarget.x < this.pos.x - 12 ? -1 : 1;
      } else if (this.queuedStage || cueIdChanged) {
        const prevPos = { ...this.pos };
        const reqKind = this.queuedStage;
        this.queuedStage = null;
        this.lastCueId = cue.cueId || '';
        const moveDist = Math.hypot(spot.x - prevPos.x, spot.y - prevPos.y);

        let chosenKind = null;
        if (reqKind === 'fly-in') {
          chosenKind = 'fly-in';
        } else if (reqKind === 'pop-in' || cue.trap || effMood === 'eureka') {
          chosenKind = 'pop-in';
        } else if (reqKind === 'hop' || moveDist >= 42) {
          chosenKind = 'hop';
        }

        if (chosenKind === 'fly-in') {
          const edgeX = spot.x < W / 2 ? -34 : W + 34;
          this.pos = { x: spot.x, y: spot.y };
          this.facing = spot.facing;
          this._startTransition('fly-in', { x: edgeX, y: Math.max(88, spot.y - 14) }, { x: spot.x, y: spot.y });
        } else if (chosenKind === 'pop-in') {
          this.pos = { x: spot.x, y: spot.y };
          this.facing = spot.facing;
          this._startTransition('pop-in', { x: spot.x, y: spot.y }, { x: spot.x, y: spot.y });
        } else if (chosenKind === 'hop') {
          this.pos = { x: spot.x, y: spot.y };
          this.facing = spot.facing;
          this._startTransition('hop', prevPos, { x: spot.x, y: spot.y });
        } else {
          this.facing = screenTarget && screenTarget.x < this.pos.x - 12 ? -1 : 1;
        }
      }

      baseX = this.pos.x;
      baseY = this.pos.y;
      if (this.transition) {
        motion = computeTutorMotion(this.transition, this.transition.elapsed, reducedMotion);
        if (motion.done) this.transition = null;
      } else {
        motion.x = baseX;
        motion.y = baseY;
      }
    }

    // Smart dodge when user drags a math point near the stationary stickman
    const dodge = (this.dragging || this.transition)
      ? { offsetX: 0, offsetY: 0, opacity: 1 }
      : computeSmartDodge({ x: motion.x, y: motion.y }, handles, dragPos, { radius: compact ? 64 : 78 });
    this.dodgeX += (dodge.offsetX - this.dodgeX) * 0.25;
    this.dodgeOpacity += (dodge.opacity - this.dodgeOpacity) * 0.22;

    const sx = motion.x + this.dodgeX;
    const sy = motion.y;
    const facing = this.facing < 0 ? -1 : 1;
    const totalAlpha = Math.max(0, Math.min(1, this.dodgeOpacity * motion.opacity));

    const headCenter = { x: sx, y: sy - 64 * s };
    if (reducedMotion) {
      this.headAngleDeg = 0;
    } else {
      this.headAngleDeg = computeHeadAngle(headCenter, screenTarget, this.headAngleDeg, this.lastDt, {
        maxDeg: 18,
        maxDegPerSec: 140,
        facing,
      });
    }

    const sustained = this.bubbleLevel > 0 || effMood === 'warn' || effMood === 'eureka';
    const env = reducedMotion
      ? { phase: sustained ? 'hold' : 'rest', weight: (effMood === 'point' || sustained) ? 1 : 0, pullBack: 0 }
      : gestureEnvelope(this.gestureElapsed, { sustained });

    const accentCol = effMood === 'warn' ? PAL.pink : (effMood === 'eureka' || effMood === 'happy') ? PAL.amber : PAL.cyan;
    const bodyCol = '#bae6fd';

    // Bobbing (disabled in reducedMotion, dragging, or airborne transitions)
    let bob = 0;
    if (!reducedMotion && !this.dragging && motion.airborne < 0.05) {
      if (effMood === 'happy' || effMood === 'eureka') bob = -Math.abs(Math.sin(time * 6.5)) * 4.5 * s;
      else if (effMood === 'warn') bob = Math.sin(time * 8) * 1.2 * s;
      else if (effMood === 'think') bob = Math.sin(time * 1.8) * 1.3 * s;
      else bob = Math.sin(time * 1.3) * 1.1 * s;
    }

    const tx = sx;
    const ty = sy + bob;

    // Local coordinates relative to feet anchor (0, 0), facing right (+X)
    const rSh = { x: 1 * s, y: -44 * s };
    const lSh = { x: -1 * s, y: -44 * s };

    const lRestHand = {
      x: -(11 - env.pullBack * 2) * s,
      y: -(27 + (reducedMotion ? 0 : Math.sin(time * 1.3) * 1.5)) * s,
    };
    const lTargetHand = (effMood === 'happy' || effMood === 'eureka')
      ? { x: -16 * s, y: -58 * s }
      : lRestHand;
    const leftIK = solveTwoBoneArm(lSh, lTargetHand, 13 * s, 13 * s, -1);

    const rRestHand = {
      x: (11 - env.pullBack * 3) * s,
      y: -(27 - (reducedMotion ? 0 : Math.sin(time * 1.3) * 1.5)) * s,
    };
    let rGoalHand = rRestHand;
    const activePointing = !this.dragging && (effMood === 'point' || effMood === 'warn' || effMood === 'eureka') && env.weight > 0.04;
    if (activePointing) {
      let dirX = 0.85;
      let dirY = -0.52;
      if (screenTarget) {
        const vx = (screenTarget.x - tx) * facing;
        const vy = screenTarget.y - ty;
        const len = Math.hypot(vx - rSh.x, vy - rSh.y) || 1;
        dirX = (vx - rSh.x) / len;
        dirY = (vy - rSh.y) / len;
      }
      const reach = 24 * s;
      const aimHand = { x: rSh.x + dirX * reach, y: rSh.y + dirY * reach };
      rGoalHand = {
        x: rRestHand.x + (aimHand.x - rRestHand.x) * env.weight,
        y: rRestHand.y + (aimHand.y - rRestHand.y) * env.weight,
      };
    } else if (effMood === 'think') {
      rGoalHand = { x: 6 * s, y: -54 * s };
    } else if (effMood === 'happy') {
      rGoalHand = { x: 16 * s, y: -58 * s };
    }
    const rightIK = solveTwoBoneArm(rSh, rGoalHand, 14 * s, 14 * s, 1);

    let wandTip = null;
    let wandTipWorld = null;
    if (activePointing && env.weight > 0.25) {
      const wx = rightIK.hand.x - rightIK.elbow.x;
      const wy = rightIK.hand.y - rightIK.elbow.y;
      const wLen = Math.hypot(wx, wy) || 1;
      const wandLen = 17 * s * env.weight;
      wandTip = {
        x: rightIK.hand.x + (wx / wLen) * wandLen,
        y: rightIK.hand.y + (wy / wLen) * wandLen,
      };
      const radT = (motion.tiltDeg * Math.PI) / 180;
      const cosT = Math.cos(radT);
      const sinT = Math.sin(radT);
      const lx = wandTip.x * motion.scaleX * facing;
      const ly = wandTip.y * motion.scaleY;
      wandTipWorld = {
        x: tx + lx * cosT - ly * sinT,
        y: ty + lx * sinT + ly * cosT,
      };
    }

    // Store generous >= 48x68 touch hitbox for pointer interaction
    this.hitBox = {
      x: sx - Math.max(24, 24 * s),
      y: sy - Math.max(68, 90 * s),
      w: Math.max(48, 48 * s),
      h: Math.max(68, 94 * s),
    };

    // Draw fly-in neon trail ghosts (if active)
    if (motion.ghosts && motion.ghosts.length) {
      for (const g of motion.ghosts) {
        if (g.alpha <= 0.01) continue;
        c.save();
        c.globalAlpha = g.alpha;
        c.strokeStyle = accentCol;
        c.lineWidth = 2.4 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(g.x, g.y - 24 * s); c.lineTo(g.x, g.y - 51 * s);
        c.moveTo(g.x, g.y - 24 * s); c.lineTo(g.x - 9 * s, g.y - 3 * s);
        c.moveTo(g.x, g.y - 24 * s); c.lineTo(g.x + 9 * s, g.y - 3 * s);
        c.stroke();
        c.beginPath();
        c.arc(g.x, g.y - 64 * s, 9.5 * s, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
    }

    // Landing / pop-in shockwave ripple ring
    if (motion.ringProgress >= 0 && motion.ringProgress <= 1) {
      const rp = motion.ringProgress;
      c.save();
      c.globalAlpha = (1 - rp) * 0.72;
      c.strokeStyle = accentCol;
      c.lineWidth = 2 * (1 - rp * 0.5);
      c.beginPath();
      c.ellipse(tx, ty - 2 * s, (10 + 36 * rp) * s, (4 + 13 * rp) * s, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // Subtle dashed grab halo while manually dragging the stickman
    if (this.dragging) {
      c.save();
      c.strokeStyle = 'rgba(34, 211, 238, 0.72)';
      c.lineWidth = 1.6;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.arc(tx, ty - 38 * s, 32 * s + 6, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }

    // Target halo & subtle desktop pointer beam (in unflipped screen space)
    if (screenTarget && activePointing && env.weight > 0.25 && !theatreMode) {
      const pulseR = reducedMotion ? 13 : 12 + Math.sin(time * 4.5) * 2.5;
      c.save();
      c.globalAlpha = totalAlpha;
      if (!compact && wandTipWorld) {
        const grad = c.createLinearGradient(wandTipWorld.x, wandTipWorld.y, screenTarget.x, screenTarget.y);
        grad.addColorStop(0, accentCol);
        grad.addColorStop(1, 'rgba(34,211,238,0.12)');
        c.strokeStyle = grad;
        c.lineWidth = 1.6;
        c.globalAlpha = 0.42 * totalAlpha * env.weight;
        c.setLineDash([5, 6]);
        c.beginPath();
        c.moveTo(wandTipWorld.x, wandTipWorld.y);
        c.lineTo(screenTarget.x, screenTarget.y);
        c.stroke();
        c.setLineDash([]);
      }
      c.globalAlpha = 0.72 * totalAlpha * env.weight;
      c.strokeStyle = accentCol;
      c.lineWidth = 2;
      c.shadowColor = accentCol;
      c.shadowBlur = 10;
      c.beginPath();
      c.arc(screenTarget.x, screenTarget.y, pulseR, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // Draw stickman body & limbs in local anchor space (auto-mirrored by facing)
    c.save();
    c.globalAlpha = totalAlpha;
    c.translate(tx, ty);
    if (motion.tiltDeg) c.rotate((motion.tiltDeg * Math.PI) / 180);
    c.scale(motion.scaleX * facing, motion.scaleY);

    c.strokeStyle = bodyCol;
    c.lineWidth = 3 * s;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.shadowColor = effMood === 'warn' ? PAL.pink : '#38bdf8';
    c.shadowBlur = 9;

    // Legs (gentle dangle swing while dragging) & torso
    const legSwing = this.dragging && !reducedMotion ? Math.sin(time * 12) * 5 * s : 0;
    const legLift = this.dragging ? 3 * s : 0;
    c.beginPath();
    c.moveTo(0, -24 * s); c.lineTo(-11 * s + legSwing, -2 * s - legLift);
    c.moveTo(0, -24 * s); c.lineTo(11 * s - legSwing, -2 * s - legLift);
    c.moveTo(0, -24 * s); c.lineTo(0, -51 * s);
    c.stroke();

    // Left 2-bone arm
    c.beginPath();
    c.moveTo(leftIK.shoulder.x, leftIK.shoulder.y);
    c.lineTo(leftIK.elbow.x, leftIK.elbow.y);
    c.lineTo(leftIK.hand.x, leftIK.hand.y);
    c.stroke();

    // Right (forward) 2-bone arm
    c.beginPath();
    c.moveTo(rightIK.shoulder.x, rightIK.shoulder.y);
    c.lineTo(rightIK.elbow.x, rightIK.elbow.y);
    c.lineTo(rightIK.hand.x, rightIK.hand.y);
    c.stroke();

    // Neon teaching pointer wand
    if (wandTip) {
      c.save();
      c.strokeStyle = accentCol;
      c.lineWidth = 2.4 * s;
      c.shadowColor = accentCol;
      c.shadowBlur = 12;
      c.beginPath();
      c.moveTo(rightIK.hand.x, rightIK.hand.y);
      c.lineTo(wandTip.x, wandTip.y);
      c.stroke();
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(wandTip.x, wandTip.y, 2.4 * s, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // Head with rigid rotation around neck anchor & decoupled facial acting
    c.save();
    c.translate(0, -52 * s);
    c.rotate((this.headAngleDeg * Math.PI) / 180);
    c.translate(0, -12 * s);

    c.beginPath();
    c.arc(0, 0, 11 * s, 0, Math.PI * 2);
    c.fillStyle = 'rgba(10,20,40,.92)';
    c.fill();
    c.strokeStyle = bodyCol;
    c.stroke();
    c.shadowBlur = 0;

    // Gaze tracking in local facing space + blink
    let gazeX = 0;
    let gazeY = 0;
    if (screenTarget) {
      const gx = (screenTarget.x - sx) * facing;
      const gy = screenTarget.y - (sy - 64 * s);
      const gl = Math.hypot(gx, gy) || 1;
      gazeX = (gx / gl) * 1.9 * s;
      gazeY = (gy / gl) * 1.5 * s;
    }
    const blinkCycle = time % 3.7;
    const isBlinking = !reducedMotion && blinkCycle > 3.56;

    c.fillStyle = bodyCol;
    c.strokeStyle = bodyCol;
    c.lineWidth = 1.6 * s;
    if (isBlinking) {
      c.beginPath();
      c.moveTo(-5.8 * s, -2 * s); c.lineTo(-2.2 * s, -2 * s);
      c.moveTo(2.2 * s, -2 * s); c.lineTo(5.8 * s, -2 * s);
      c.stroke();
    } else {
      c.beginPath();
      c.arc(-4 * s + gazeX, -2 * s + gazeY, 1.8 * s, 0, Math.PI * 2);
      c.arc(4 * s + gazeX, -2 * s + gazeY, 1.8 * s, 0, Math.PI * 2);
      c.fill();
    }

    if (effMood === 'warn') {
      c.strokeStyle = PAL.pink;
      c.lineWidth = 1.8 * s;
      c.beginPath();
      c.moveTo(-6.2 * s, -5.8 * s); c.lineTo(-1.8 * s, -4.4 * s);
      c.moveTo(6.2 * s, -5.8 * s); c.lineTo(1.8 * s, -4.4 * s);
      c.stroke();
    } else if (effMood === 'think') {
      c.lineWidth = 1.5 * s;
      c.beginPath();
      c.moveTo(-6 * s, -5.5 * s); c.lineTo(-2 * s, -5.5 * s);
      c.moveTo(2 * s, -6.5 * s); c.lineTo(6 * s, -5.2 * s);
      c.stroke();
    }

    c.strokeStyle = effMood === 'warn' ? PAL.pink : bodyCol;
    c.lineWidth = 2 * s;
    c.beginPath();
    if (this.speaking && effMood !== 'happy' && effMood !== 'eureka') {
      const openR = reducedMotion ? 2.0 * s : (1.5 + Math.abs(Math.sin(time * 14)) * 1.8) * s;
      c.ellipse(0, 4.4 * s, 2.7 * s, openR, 0, 0, Math.PI * 2);
    } else if (effMood === 'happy' || effMood === 'eureka') {
      c.arc(0, 3 * s, 4 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    } else if (effMood === 'warn') {
      c.arc(0, 6.2 * s, 3.2 * s, 1.15 * Math.PI, 1.85 * Math.PI);
    } else if (effMood === 'think') {
      c.moveTo(-3 * s, 4.5 * s); c.lineTo(3 * s, 4.5 * s);
    } else {
      c.arc(0, 3.6 * s, 2.6 * s, 0.12 * Math.PI, 0.88 * Math.PI);
    }
    c.stroke();

    if (this.speaking) {
      c.strokeStyle = PAL.cyan;
      c.lineWidth = 1.4 * s;
      const waveOff = reducedMotion ? 0 : Math.sin(time * 10) * 1.2 * s;
      c.beginPath();
      c.arc(13 * s, 2 * s, 4 * s + waveOff * 0.4, -0.45, 0.45);
      c.stroke();
      c.beginPath();
      c.arc(14 * s, 2 * s, 7.5 * s + waveOff * 0.6, -0.5, 0.5);
      c.stroke();
    }

    if (effMood === 'eureka') {
      c.save();
      c.strokeStyle = PAL.amber;
      c.fillStyle = 'rgba(251, 191, 36, 0.25)';
      c.lineWidth = 1.7 * s;
      c.shadowColor = PAL.amber;
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(0, -18 * s, 5 * s, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-2.5 * s, -13 * s); c.lineTo(2.5 * s, -13 * s);
      c.moveTo(0, -25.5 * s); c.lineTo(0, -28.5 * s);
      c.moveTo(-6.5 * s, -22 * s); c.lineTo(-9 * s, -24 * s);
      c.moveTo(6.5 * s, -22 * s); c.lineTo(9 * s, -24 * s);
      c.stroke();
      c.restore();
    } else if (effMood === 'warn') {
      c.save();
      c.strokeStyle = PAL.pink;
      c.fillStyle = 'rgba(244, 114, 182, 0.24)';
      c.lineWidth = 1.7 * s;
      c.shadowColor = PAL.pink;
      c.shadowBlur = 10;
      c.beginPath();
      c.moveTo(0, -24 * s);
      c.lineTo(-6.2 * s, -14 * s);
      c.lineTo(6.2 * s, -14 * s);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = PAL.amber;
      c.fillRect(-0.9 * s, -21 * s, 1.8 * s, 4 * s);
      c.fillRect(-0.9 * s, -16.2 * s, 1.8 * s, 1.5 * s);
      c.restore();
    }

    c.restore(); // end head
    c.restore(); // end stickman

    // Record snapshot before bubble branch
    this.lastSnapshot = {
      bubbleLevel: this.bubbleLevel,
      mood: effMood,
      trap: Boolean(cue.trap),
      hasTarget: Boolean(screenTarget),
      cueId: cue.cueId || 'idle',
      mode: this.mode,
      x: Math.round(sx * 10) / 10,
      y: Math.round(sy * 10) / 10,
      nx: sx / Math.max(1, W),
      ny: sy / Math.max(1, H),
      facing,
      dragging: this.dragging,
      motionType: this.lastMotionType,
      hitBox: this.hitBox ? { ...this.hitBox } : null,
      bubbleBox: this.bubbleBox ? { ...this.bubbleBox } : null,
      unpinBox: this.unpinBox ? { ...this.unpinBox } : null,
    };

    if (theatreMode) {
      this.closeBox = null;
      this.pillBox = null;
      this.unpinBox = null;
      this.bubbleBox = null;
      return;
    }

    // Closed bubble: show compact prompt pill OR '↺ 自動' unpin chip when manually pinned
    if (this.bubbleLevel === 0) {
      this.closeBox = null;
      this.bubbleBox = null;
      const shortTrap = lang === 'en' ? 'Trap H' : '易錯 H';
      const shortTip = lang === 'en' ? 'Tip H' : '提示 H';
      const badgeTxt = cue.trap ? shortTrap : effMood === 'eureka' ? shortTip : '';
      let pillBottom = sy - (compact ? 92 : 108);

      if (badgeTxt && H >= 280) {
        c.save();
        c.font = `700 ${compact ? 10 : 11}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
        const tw = c.measureText(badgeTxt).width + 12;
        const th = compact ? 19 : 21;
        const bx = Math.max(4, Math.min(W - tw - 4, sx - tw / 2));
        const by = Math.max(54, Math.min(H - th - 60, sy - (compact ? 92 : 108)));
        this.pillBox = { x: bx, y: by, w: tw, h: th };
        pillBottom = by - 4;
        roundRectPath(c, bx, by, tw, th, 999);
        c.fillStyle = cue.trap ? 'rgba(62, 12, 34, 0.92)' : 'rgba(10, 22, 44, 0.92)';
        c.fill();
        c.strokeStyle = cue.trap ? PAL.pink : PAL.amber;
        c.lineWidth = 1.2;
        c.stroke();
        c.fillStyle = cue.trap ? '#fbcfe8' : '#fef3c7';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(badgeTxt, bx + tw / 2, by + th / 2 + 0.5);
        c.restore();
      } else {
        this.pillBox = null;
      }

      if (this.mode === 'pinned' && !this.dragging && H >= 280) {
        const autoTxt = ui.tutorPinnedBadge || (lang === 'en' ? '↺ Auto' : '↺ 自動站位');
        c.save();
        c.font = `700 ${compact ? 9.5 : 10.5}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
        const uw = c.measureText(autoTxt).width + 12;
        const uh = compact ? 18 : 20;
        const ux = Math.max(4, Math.min(W - uw - 4, sx - uw / 2));
        const uy = Math.max(52, Math.min(H - uh - 60, badgeTxt ? pillBottom - uh : sy - (compact ? 90 : 106)));
        this.unpinBox = { x: ux, y: uy, w: uw, h: uh };
        roundRectPath(c, ux, uy, uw, uh, 999);
        c.fillStyle = 'rgba(15, 23, 42, 0.92)';
        c.fill();
        c.strokeStyle = 'rgba(34, 211, 238, 0.65)';
        c.lineWidth = 1.1;
        c.stroke();
        c.fillStyle = PAL.cyan;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(autoTxt, ux + uw / 2, uy + uh / 2 + 0.5);
        c.restore();
      } else {
        this.unpinBox = null;
      }
      this.lastSnapshot.unpinBox = this.unpinBox ? { ...this.unpinBox } : null;
      return;
    }

    this.pillBox = null;
    this.unpinBox = null;

    // Progressive Coaching Bubble (Level 1 or 2, or Teacher Prompt Card)
    const lKey = lang === 'en' ? 'en' : 'zh';
    const headerTitle = teacherMode
      ? (ui.tutorTeacherTitle || (lKey === 'en' ? 'Teacher Question' : '教師提問卡'))
      : `${(cue.title && (cue.title[lKey] || cue.title.zh)) || 'Tutor'} (${this.bubbleLevel}/2)`;
    const rawBodyText = teacherMode
      ? ((cue.teacherQuestion && (cue.teacherQuestion[lKey] || cue.teacherQuestion.zh)) || '')
      : ((cue.hints && cue.hints[this.bubbleLevel - 1] && (cue.hints[this.bubbleLevel - 1][lKey] || cue.hints[this.bubbleLevel - 1].zh)) || '');
    const bodyText = teacherMode
      ? rawBodyText.replace(/^(課堂提問[：:]\s*|Class prompt[：:]\s*)/i, '')
      : rawBodyText;
    const footText = teacherMode
      ? (ui.tutorCloseTip || '')
      : (this.bubbleLevel === 1 ? (ui.tutorNextTip || '') : (ui.tutorCloseTip || ''));

    c.save();
    const titleFs = compact ? 11.5 : 13;
    const bodyFs = compact ? 11.5 : 13.5;
    const footFs = compact ? 10 : 11;
    const padX = compact ? 10 : 12;
    const padY = compact ? 8 : 10;
    const maxW = compact ? Math.min(246, W - 70) : Math.min(242, Math.max(184, W - 465));
    const innerW = Math.max(120, maxW - padX * 2);

    c.font = `700 ${titleFs}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
    const titleLines = wrapText(c, headerTitle, innerW - 22);
    c.font = `600 ${bodyFs}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
    const bodyLines = wrapText(c, bodyText, innerW);
    c.font = `400 ${footFs}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
    const footLines = footText ? wrapText(c, footText, innerW) : [];

    let contentW = 140;
    c.font = `700 ${titleFs}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
    for (const ln of titleLines) contentW = Math.max(contentW, c.measureText(ln).width + 24);
    c.font = `600 ${bodyFs}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
    for (const ln of bodyLines) contentW = Math.max(contentW, c.measureText(ln).width);
    c.font = `400 ${footFs}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
    for (const ln of footLines) contentW = Math.max(contentW, c.measureText(ln).width);

    const bw = Math.min(maxW, Math.ceil(contentW) + padX * 2);
    const lhTitle = titleFs + 5;
    const lhBody = bodyFs + 6;
    const lhFoot = footFs + 4;
    const bh = padY * 2 + titleLines.length * lhTitle + 4 + bodyLines.length * lhBody + (footLines.length ? 4 + footLines.length * lhFoot : 0);

    const placed = computeBubblePlacement(
      { x: sx, y: sy },
      { w: bw, h: bh },
      screenTarget,
      W,
      H,
      { compact, showInfo, scale: s }
    );
    const bx = placed.x;
    const by = placed.y;
    this.bubbleBox = { x: bx, y: by, w: bw, h: bh };
    this.lastSnapshot.bubbleBox = { ...this.bubbleBox };

    roundRectPath(c, bx, by, bw, bh, 12);
    c.fillStyle = 'rgba(7, 13, 26, 0.94)';
    c.fill();
    c.strokeStyle = teacherMode ? PAL.amber : accentCol;
    c.lineWidth = 1.6;
    c.shadowColor = teacherMode ? PAL.amber : accentCol;
    c.shadowBlur = 12;
    c.stroke();
    c.shadowBlur = 0;

    // Close button 'x'
    const cSize = 20;
    const cx = bx + bw - cSize - 8;
    const cy = by + 7;
    this.closeBox = { x: cx, y: cy, w: cSize, h: cSize };
    c.strokeStyle = 'rgba(203, 213, 225, 0.85)';
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(cx + 5, cy + 5); c.lineTo(cx + cSize - 5, cy + cSize - 5);
    c.moveTo(cx + cSize - 5, cy + 5); c.lineTo(cx + 5, cy + cSize - 5);
    c.stroke();

    // Draw bubble text lines
    let curY = by + padY + titleFs * 0.5;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.font = `700 ${titleFs}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
    c.fillStyle = teacherMode ? PAL.amber : accentCol;
    for (const ln of titleLines) {
      c.fillText(ln, bx + padX, curY);
      curY += lhTitle;
    }
    curY += 3;
    c.font = `600 ${bodyFs}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
    c.fillStyle = '#e8eefc';
    for (const ln of bodyLines) {
      c.fillText(ln, bx + padX, curY);
      curY += lhBody;
    }
    if (footLines.length) {
      curY += 3;
      c.font = `400 ${footFs}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
      c.fillStyle = PAL.dim;
      for (const ln of footLines) {
        c.fillText(ln, bx + padX, curY);
        curY += lhFoot;
      }
    }
    c.restore();
  }
}
