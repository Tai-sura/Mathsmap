/**
 * Uni+ `一個點嘅旅程` V2.4 — Interactive Stick-Figure Tutor Engine
 * Combines planar 2-bone arm IK (outsideElbow), 4-stage motion envelope
 * (anticipation -> attack -> hold -> release), decoupled facial acting (gaze,
 * blink, brows, speech mouth without happy-drift), smart drag-dodge, neon
 * pointer beam, and progressive 2-tier coaching / Teacher prompt bubbles.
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
  { maxDeg = 18, maxDegPerSec = 140 } = {}
) {
  const prev = Number.isFinite(prevAngleDeg) ? prevAngleDeg : 0;
  const maxStep = Math.max(0.5, maxDegPerSec * Math.max(0.001, Number(dt) || 0.016));
  let desired = 0;
  if (anchor && target && Number.isFinite(target.x) && Number.isFinite(target.y)) {
    const dx = target.x - anchor.x;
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
 * ghosts/steps aside whenever a student drags near the bottom-left corner.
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
  const hasSpaces = /\s/.test(str);
  const tokens = hasSpaces ? str.match(/\S+\s*|\s+/g) || [str] : Array.from(str);
  const lines = [];
  let cur = '';
  for (const tk of tokens) {
    if (c.measureText(cur + tk).width <= maxW) {
      cur += tk;
    } else {
      if (cur.trim()) lines.push(cur.trimEnd());
      // Break overly long token character-by-character if needed
      if (c.measureText(tk.trim()).width > maxW) {
        let sub = '';
        for (const ch of Array.from(tk)) {
          if (c.measureText(sub + ch).width > maxW && sub) {
            lines.push(sub);
            sub = ch;
          } else {
            sub += ch;
          }
        }
        cur = sub;
      } else {
        cur = tk.trimStart();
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
    this.gestureElapsed = 0;
    this.headAngleDeg = 0;
    this.dodgeOpacity = 1;
    this.dodgeX = 0;
    this.eurekaTimer = 0;
    this.hitBox = null;
    this.closeBox = null;
    this.pillBox = null;
    this.bubbleBox = null;
    this.speaking = false;
    this.lastDt = 0.016;
    this.lastSnapshot = { bubbleLevel: 0, mood: 'idle', trap: false, hasTarget: false, cueId: 'init' };
  }

  resetBubble() {
    this.bubbleLevel = 0;
    this.closeBox = null;
    this.bubbleBox = null;
  }

  resetScene() {
    this.bubbleLevel = 0;
    this.closeBox = null;
    this.pillBox = null;
    this.bubbleBox = null;
    this.eurekaTimer = 0;
    this.cueKey = '';
    this.gestureElapsed = 0;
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
  }

  step(dt, { speaking = false } = {}) {
    const safeDt = Math.max(0, Math.min(0.25, Number(dt) || 0.016));
    this.lastDt = safeDt;
    this.gestureElapsed += safeDt;
    this.eurekaTimer = Math.max(0, this.eurekaTimer - safeDt);
    this.speaking = Boolean(speaking);
  }

  hit(px, py) {
    if (this.closeBox) {
      const cb = this.closeBox;
      if (px >= cb.x - 8 && px <= cb.x + cb.w + 8 && py >= cb.y - 8 && py <= cb.y + cb.h + 8) {
        return 'close';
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
    return { ...this.lastSnapshot, bubbleLevel: this.bubbleLevel };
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
      reducedMotion = false,
      ui = {},
    } = opts;
    if (!c || !W || !H || !cue) return;

    const compact = W < 860;
    const s = theatreMode ? 0.52 : (compact ? 0.56 : 0.88);
    const baseX = compact ? 22 : 46;
    const baseY = H - (theatreMode ? 52 : compact ? 64 : 84);

    // Smooth smart dodge around nearby handles or active pointer drag
    const dodge = computeSmartDodge({ x: baseX, y: baseY }, handles, dragPos, { radius: compact ? 64 : 78 });
    this.dodgeX += (dodge.offsetX - this.dodgeX) * 0.25;
    this.dodgeOpacity += (dodge.opacity - this.dodgeOpacity) * 0.22;

    const sx = baseX + this.dodgeX;
    const sy = baseY;

    const effMood = this.eurekaTimer > 0 ? 'eureka' : (cue.mood || 'idle');
    const fingerKey = `${cue.cueId}|${effMood}|${cue.trap ? 1 : 0}`;
    if (fingerKey !== this.cueKey) {
      this.cueKey = fingerKey;
      if (effMood === 'warn' || effMood === 'point' || effMood === 'eureka') {
        this.gestureElapsed = 0;
      }
    }

    const screenTarget = cue.screenTarget && Number.isFinite(cue.screenTarget.x) && Number.isFinite(cue.screenTarget.y)
      ? cue.screenTarget
      : null;

    this.lastSnapshot = {
      bubbleLevel: this.bubbleLevel,
      mood: effMood,
      trap: Boolean(cue.trap),
      hasTarget: Boolean(screenTarget),
      cueId: cue.cueId || 'idle',
    };

    const headCenter = { x: sx, y: sy - 64 * s };
    if (reducedMotion) {
      this.headAngleDeg = 0;
    } else {
      this.headAngleDeg = computeHeadAngle(headCenter, screenTarget, this.headAngleDeg, this.lastDt, {
        maxDeg: 18,
        maxDegPerSec: 140,
      });
    }

    const sustained = this.bubbleLevel > 0 || effMood === 'warn' || effMood === 'eureka';
    const env = reducedMotion
      ? { phase: sustained ? 'hold' : 'rest', weight: (effMood === 'point' || sustained) ? 1 : 0, pullBack: 0 }
      : gestureEnvelope(this.gestureElapsed, { sustained });

    // Mood-specific primary accent color
    const accentCol = effMood === 'warn' ? PAL.pink : (effMood === 'eureka' || effMood === 'happy') ? PAL.amber : PAL.cyan;
    const bodyCol = '#bae6fd';

    // Bobbing (disabled in reducedMotion)
    let bob = 0;
    if (!reducedMotion) {
      if (effMood === 'happy' || effMood === 'eureka') bob = -Math.abs(Math.sin(time * 6.5)) * 4.5 * s;
      else if (effMood === 'warn') bob = Math.sin(time * 8) * 1.2 * s;
      else if (effMood === 'think') bob = Math.sin(time * 1.8) * 1.3 * s;
      else bob = Math.sin(time * 1.3) * 1.1 * s;
    }

    const tx = sx;
    const ty = sy + bob;
    const rSh = { x: tx + 1 * s, y: ty - 44 * s };
    const lSh = { x: tx - 1 * s, y: ty - 44 * s };

    // Left arm (rest by default — single-arm pointing clarity; raised on celebration)
    const lRestHand = {
      x: tx - (11 - env.pullBack * 2) * s,
      y: ty - (27 + (reducedMotion ? 0 : Math.sin(time * 1.3) * 1.5)) * s,
    };
    const lTargetHand = (effMood === 'happy' || effMood === 'eureka')
      ? { x: tx - 16 * s, y: ty - 58 * s }
      : lRestHand;
    const leftIK = solveTwoBoneArm(lSh, lTargetHand, 13 * s, 13 * s, -1);

    // Right arm (2-bone planar IK driving neon teaching wand when pointing)
    const rRestHand = {
      x: tx + (11 - env.pullBack * 3) * s,
      y: ty - (27 - (reducedMotion ? 0 : Math.sin(time * 1.3) * 1.5)) * s,
    };
    let rGoalHand = rRestHand;
    const activePointing = (effMood === 'point' || effMood === 'warn' || effMood === 'eureka') && env.weight > 0.04;
    if (activePointing) {
      let dirX = 0.85;
      let dirY = -0.52;
      if (screenTarget) {
        const vx = screenTarget.x - rSh.x;
        const vy = screenTarget.y - rSh.y;
        const len = Math.hypot(vx, vy) || 1;
        dirX = vx / len;
        dirY = vy / len;
      }
      const reach = 24 * s;
      const aimHand = { x: rSh.x + dirX * reach, y: rSh.y + dirY * reach };
      rGoalHand = {
        x: rRestHand.x + (aimHand.x - rRestHand.x) * env.weight,
        y: rRestHand.y + (aimHand.y - rRestHand.y) * env.weight,
      };
    } else if (effMood === 'think') {
      rGoalHand = { x: tx + 6 * s, y: ty - 54 * s };
    } else if (effMood === 'happy') {
      rGoalHand = { x: tx + 16 * s, y: ty - 58 * s };
    }
    const rightIK = solveTwoBoneArm(rSh, rGoalHand, 14 * s, 14 * s, 1);

    // Compute wand tip when pointing actively
    let wandTip = null;
    if (activePointing && env.weight > 0.25) {
      const wx = rightIK.hand.x - rightIK.elbow.x;
      const wy = rightIK.hand.y - rightIK.elbow.y;
      const wLen = Math.hypot(wx, wy) || 1;
      const wandLen = 17 * s * env.weight;
      wandTip = {
        x: rightIK.hand.x + (wx / wLen) * wandLen,
        y: rightIK.hand.y + (wy / wLen) * wandLen,
      };
    }

    // Target halo & subtle desktop beam (BEFORE stickman body so figure stays crisp)
    if (screenTarget && activePointing && env.weight > 0.25 && !theatreMode) {
      const pulseR = reducedMotion ? 13 : 12 + Math.sin(time * 4.5) * 2.5;
      c.save();
      c.globalAlpha = this.dodgeOpacity;
      if (!compact && wandTip) {
        const grad = c.createLinearGradient(wandTip.x, wandTip.y, screenTarget.x, screenTarget.y);
        grad.addColorStop(0, accentCol);
        grad.addColorStop(1, 'rgba(34,211,238,0.12)');
        c.strokeStyle = grad;
        c.lineWidth = 1.6;
        c.globalAlpha = 0.42 * this.dodgeOpacity * env.weight;
        c.setLineDash([5, 6]);
        c.beginPath();
        c.moveTo(wandTip.x, wandTip.y);
        c.lineTo(screenTarget.x, screenTarget.y);
        c.stroke();
        c.setLineDash([]);
      }
      c.globalAlpha = 0.72 * this.dodgeOpacity * env.weight;
      c.strokeStyle = accentCol;
      c.lineWidth = 2;
      c.shadowColor = accentCol;
      c.shadowBlur = 10;
      c.beginPath();
      c.arc(screenTarget.x, screenTarget.y, pulseR, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // Store generous >= 48x68 touch hitbox for pointer interaction
    this.hitBox = {
      x: sx - Math.max(24, 24 * s),
      y: sy - Math.max(68, 90 * s),
      w: Math.max(48, 48 * s),
      h: Math.max(68, 94 * s),
    };

    // Draw stickman body & limbs
    c.save();
    c.globalAlpha = this.dodgeOpacity;
    c.strokeStyle = bodyCol;
    c.lineWidth = 3 * s;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.shadowColor = effMood === 'warn' ? PAL.pink : '#38bdf8';
    c.shadowBlur = 9;

    // Legs & torso
    c.beginPath();
    c.moveTo(tx, ty - 24 * s); c.lineTo(tx - 11 * s, ty - 2 * s);
    c.moveTo(tx, ty - 24 * s); c.lineTo(tx + 11 * s, ty - 2 * s);
    c.moveTo(tx, ty - 24 * s); c.lineTo(tx, ty - 51 * s);
    c.stroke();

    // Left 2-bone arm
    c.beginPath();
    c.moveTo(leftIK.shoulder.x, leftIK.shoulder.y);
    c.lineTo(leftIK.elbow.x, leftIK.elbow.y);
    c.lineTo(leftIK.hand.x, leftIK.hand.y);
    c.stroke();

    // Right 2-bone arm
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
    c.translate(tx, ty - 52 * s);
    c.rotate((this.headAngleDeg * Math.PI) / 180);
    c.translate(0, -12 * s); // head center at (0, 0) in rotated head space

    c.beginPath();
    c.arc(0, 0, 11 * s, 0, Math.PI * 2);
    c.fillStyle = 'rgba(10,20,40,.92)';
    c.fill();
    c.strokeStyle = bodyCol;
    c.stroke();
    c.shadowBlur = 0;

    // Gaze tracking + blink
    let gazeX = 0;
    let gazeY = 0;
    if (screenTarget) {
      const gx = screenTarget.x - sx;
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

    // Eyebrows aligned strictly with mood (concerned on warn, quizzical on think)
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

    // Mouth: speak animation never flips warn/think into a smile!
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

    // Soundwaves when speaking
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

    // Vector badge above head: lightbulb for eureka, warning triangle for warn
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

    // Render either subtle prompt pill (when closed on trap/eureka) OR full coaching bubble
    if (theatreMode) {
      this.closeBox = null;
      this.pillBox = null;
      this.bubbleBox = null;
      return;
    }

    if (this.bubbleLevel === 0) {
      this.closeBox = null;
      this.bubbleBox = null;
      const shortTrap = lang === 'en' ? 'Trap H' : '易錯 H';
      const shortTip = lang === 'en' ? 'Tip H' : '提示 H';
      const badgeTxt = cue.trap ? shortTrap : effMood === 'eureka' ? shortTip : '';
      if (badgeTxt && H >= 280) {
        c.save();
        c.font = `700 ${compact ? 10 : 11}px "PingFang HK", "Microsoft JhengHei", sans-serif`;
        const tw = c.measureText(badgeTxt).width + 12;
        const th = compact ? 19 : 21;
        const maxPillRight = compact ? 68 : 72;
        const bx = Math.max(4, Math.min(maxPillRight - tw, sx - tw / 2));
        const by = Math.max(54, sy - (compact ? 92 : 108));
        this.pillBox = { x: bx, y: by, w: tw, h: th };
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
      return;
    }

    this.pillBox = null;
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

    const maxRight = compact ? W - 10 : Math.max(bw + 84, W - 388);
    const bx = Math.max(compact ? 56 : sx + 38, Math.min(maxRight - bw, sx + (compact ? 34 : 38)));
    const minY = 58;
    const maxY = Math.max(minY, H - bh - (compact ? 86 : 58));
    const by = Math.max(minY, Math.min(maxY, sy - bh - 12));
    this.bubbleBox = { x: bx, y: by, w: bw, h: bh };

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
