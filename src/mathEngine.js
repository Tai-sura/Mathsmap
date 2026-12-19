/**
 * Uni+ HKDSE Mathematics SSOT Engine (`一個點嘅旅程` V2)
 *
 * Pure-function, zero-DOM ES module serving as the Single Source of Truth (SSOT)
 * for all mathematical computations across Stations 0–8.
 *
 * Guardrails:
 * - Zero DOM / window references.
 * - Full IEEE-754 precision internally; rounding ONLY in explicit display formatters.
 * - Never feed formatted strings back into math calculations.
 * - Explicit edge-case handling: vertical lines (Ax + By + C = 0), degenerate a = 0,
 *   b = 0 horizontal scale, log(<= 0) / base <= 0 / base === 1, r^2 = 0 vs r^2 < 0,
 *   collinear & equilateral triangles, and algebraic vs practical domains.
 */

const EPS = 1e-9;
const MINUS = '−';

export function cleanZero(n) {
  if (typeof n !== 'number' || Number.isNaN(n)) return n;
  return Object.is(n, -0) || n === 0 ? 0 : n;
}

function gcdInt(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/* ============================================================================
 * 1. PRECISION_POLICY & Display Formatters
 * ============================================================================ */

export const PRECISION_POLICY = Object.freeze({
  EXACT: 'EXACT',
  FRACTION: 'FRACTION',
  SURD: 'SURD',
  SYMBOLIC: 'SYMBOLIC',
  DECIMAL_PLACES: 'DECIMAL_PLACES',
  SIGNIFICANT_FIGURES: 'SIGNIFICANT_FIGURES',
  QUESTION_DEFINED: 'QUESTION_DEFINED',
});

function formatSignVal(absStr, isNeg, unicodeMinus = false) {
  if (absStr === '0' || /^0(?:\.0+)?$/.test(absStr)) return absStr.replace(/^-/, '');
  return isNeg ? (unicodeMinus ? MINUS : '-') + absStr : absStr;
}

function roundDecimalAbs(absVal, dp) {
  const safeDp = Math.max(0, Math.min(12, Math.trunc(dp)));
  if (absVal === 0) return '0' + (safeDp > 0 ? '.' + '0'.repeat(safeDp) : '');
  // Exponential shift avoids IEEE-754 half-way quirks like (1.005).toFixed(2) -> '1.00'
  const shifted = Number(absVal + 'e' + safeDp);
  const roundedInt = Number.isFinite(shifted)
    ? Math.round(shifted)
    : Math.round(absVal * Math.pow(10, safeDp));
  if (!Number.isFinite(roundedInt) || roundedInt >= 1e18) {
    return absVal.toFixed(safeDp);
  }
  const digits = String(roundedInt);
  if (safeDp === 0) return digits;
  if (digits.length <= safeDp) {
    return '0.' + '0'.repeat(safeDp - digits.length) + digits;
  }
  const intPart = digits.slice(0, digits.length - safeDp);
  const fracPart = digits.slice(digits.length - safeDp);
  return intPart + '.' + fracPart;
}

/**
 * Format a number to fixed decimal places (`DECIMAL_PLACES` policy).
 * Normalizes `-0` to `'0.00'`.
 */
export function fmtDecimal(v, dp = 2, opts = {}) {
  const unicodeMinus = typeof opts === 'object' ? Boolean(opts.unicodeMinus) : false;
  if (typeof v !== 'number' || Number.isNaN(v)) return 'NaN';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : (unicodeMinus ? MINUS : '-') + '∞';
  if (Math.abs(v) < 1e-13) return roundDecimalAbs(0, dp);
  const isNeg = v < 0;
  const absStr = roundDecimalAbs(Math.abs(v), dp);
  return formatSignVal(absStr, isNeg, unicodeMinus);
}

/**
 * Format a number to `sig` significant figures (`SIGNIFICANT_FIGURES` policy),
 * producing standard positional notation for typical HKDSE ranges rather than
 * premature scientific notation (e.g. 1234 -> '1230' at 3 sf).
 */
export function fmtSigFig(v, sig = 3, opts = {}) {
  const unicodeMinus = typeof opts === 'object' ? Boolean(opts.unicodeMinus) : false;
  const safeSig = Math.max(1, Math.min(12, Math.trunc(sig)));
  if (typeof v !== 'number' || Number.isNaN(v)) return 'NaN';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : (unicodeMinus ? MINUS : '-') + '∞';
  if (Math.abs(v) < 1e-15) return '0';

  const isNeg = v < 0;
  const absVal = Math.abs(v);
  const expStr = absVal.toExponential(safeSig - 1);
  const [mantissaStr, expPart] = expStr.split('e');
  const exp = parseInt(expPart, 10);
  const digits = mantissaStr.replace('.', '');

  let absOut;
  if (exp >= -4 && exp < 9) {
    if (exp >= safeSig - 1) {
      absOut = digits + '0'.repeat(exp - (safeSig - 1));
    } else if (exp >= 0) {
      const splitIdx = exp + 1;
      absOut = digits.slice(0, splitIdx) + '.' + digits.slice(splitIdx);
    } else {
      absOut = '0.' + '0'.repeat(-exp - 1) + digits;
    }
  } else {
    absOut = expStr;
  }

  return formatSignVal(absOut, isNeg, unicodeMinus);
}

/**
 * Format a rational number as an exact reduced fraction `p/q` (`FRACTION` policy)
 * using continued fraction convergents. Falls back to `fmtNum` when irrational
 * within `tol`.
 */
export function fmtFraction(v, maxDen = 1000, tol = 1e-9, opts = {}) {
  const unicodeMinus = typeof opts === 'object' ? Boolean(opts.unicodeMinus) : false;
  if (typeof v !== 'number' || Number.isNaN(v)) return 'NaN';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : (unicodeMinus ? MINUS : '-') + '∞';
  if (Math.abs(v) < tol) return '0';

  const isNeg = v < 0;
  const x = Math.abs(v);

  let h1 = 1, h0 = 0;
  let k1 = 0, k0 = 1;
  let b = x;
  for (let iter = 0; iter < 64; iter++) {
    const a = Math.floor(b + 1e-15);
    const h2 = a * h1 + h0;
    const k2 = a * k1 + k0;
    if (k2 > maxDen) break;
    h0 = h1; h1 = h2;
    k0 = k1; k1 = k2;
    const frac = b - a;
    if (Math.abs(x - h1 / k1) <= tol) break;
    if (frac < 1e-15) break;
    b = 1 / frac;
  }

  if (k1 > 0 && k1 <= maxDen && Math.abs(x - h1 / k1) <= tol) {
    const g = gcdInt(h1, k1);
    const num = Math.round(h1 / g);
    const den = Math.round(k1 / g);
    const absStr = den === 1 ? String(num) : `${num}/${den}`;
    return formatSignVal(absStr, isNeg, unicodeMinus);
  }

  return fmtNum(v, { dp: 4, unicodeMinus });
}

/**
 * Clean general numeric display formatter respecting `PRECISION_POLICY`.
 * Never feeds rounded strings back into solvers.
 */
export function fmtNum(v, opts = {}) {
  const cfg = typeof opts === 'number' ? { dp: opts } : (opts || {});
  const policy = cfg.policy ?? PRECISION_POLICY.DECIMAL_PLACES;
  const dp = cfg.dp ?? 4;
  const sig = cfg.sigFigs ?? cfg.sig ?? 3;
  const trim = cfg.trimTrailingZeros ?? true;
  const unicodeMinus = Boolean(cfg.unicodeMinus);

  if (typeof v !== 'number' || Number.isNaN(v)) return 'NaN';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : (unicodeMinus ? MINUS : '-') + '∞';
  if (Math.abs(v) < 1e-12) return '0';

  if (policy === PRECISION_POLICY.FRACTION) {
    return fmtFraction(v, cfg.maxDen ?? 1000, cfg.tol ?? 1e-9, { unicodeMinus });
  }
  if (policy === PRECISION_POLICY.SIGNIFICANT_FIGURES) {
    return fmtSigFig(v, sig, { unicodeMinus });
  }
  if (policy === PRECISION_POLICY.EXACT) {
    if (Math.abs(v - Math.round(v)) < 1e-12) {
      return formatSignVal(String(Math.abs(Math.round(v))), v < 0, unicodeMinus);
    }
    const cleanExact = Number(v.toPrecision(12));
    return formatSignVal(String(Math.abs(cleanExact)), cleanExact < 0, unicodeMinus);
  }

  let s = fmtDecimal(v, dp, { unicodeMinus });
  if (trim && s.includes('.')) {
    s = s.replace(/\.?0+$/, '');
  }
  if (s === '-0' || s === `${MINUS}0`) return '0';
  return s;
}

/**
 * Format slope Δy / Δx as an exact reduced fraction string (e.g. `−3/4`, `2`, `0`),
 * returning `null` for vertical lines (`|dx| < EPS`) or non-finite inputs.
 */
export function formatFractionSlope(dy, dx, opts = {}) {
  const unicodeMinus = typeof opts === 'object' ? opts.unicodeMinus !== false : true;
  if (!Number.isFinite(dy) || !Number.isFinite(dx) || Math.abs(dx) < EPS) return null;
  if (Math.abs(dy) < EPS) return '0';

  const scales = [1, 2, 4, 10, 100];
  for (const sc of scales) {
    const sn = dy * sc;
    const sd = dx * sc;
    if (Math.abs(sn - Math.round(sn)) < 1e-7 && Math.abs(sd - Math.round(sd)) < 1e-7) {
      let n = Math.round(sn);
      let d = Math.round(sd);
      const g = gcdInt(n, d);
      n /= g;
      d /= g;
      if (d < 0) {
        n = -n;
        d = -d;
      }
      if (n === 0) return '0';
      const absStr = d === 1 ? String(Math.abs(n)) : `${Math.abs(n)}/${d}`;
      return formatSignVal(absStr, n < 0, unicodeMinus);
    }
  }
  return fmtFraction(dy / dx, 1000, 1e-9, { unicodeMinus });
}

function fmtCoefTerm(coef, varName, isFirst, opts = {}) {
  const absC = Math.abs(coef);
  const minus = opts.ascii ? '-' : MINUS;
  const valStr = opts.fraction ? fmtFraction(absC) : fmtNum(absC, { dp: opts.dp ?? 4 });
  const magStr = varName ? (Math.abs(absC - 1) < 1e-12 ? varName : `${valStr}${varName}`) : valStr;
  if (isFirst) {
    return coef < 0 ? `${minus}${magStr}` : magStr;
  }
  return coef < 0 ? ` ${minus} ${magStr}` : ` + ${magStr}`;
}

/**
 * Format general-form straight line `Ax + By + C = 0`.
 */
export function formatLinearGeneral(A, B, C, opts = {}) {
  if (!Number.isFinite(A) || !Number.isFinite(B) || !Number.isFinite(C)) return 'invalid';
  if (Math.hypot(A, B) < EPS) return 'invalid';

  const parts = [];
  if (Math.abs(A) >= EPS) parts.push(fmtCoefTerm(A, 'x', parts.length === 0, opts));
  if (Math.abs(B) >= EPS) parts.push(fmtCoefTerm(B, 'y', parts.length === 0, opts));
  if (Math.abs(C) >= EPS) parts.push(fmtCoefTerm(C, '', parts.length === 0, opts));
  if (parts.length === 0) return '0 = 0';
  return `${parts.join('')} = 0`;
}

/**
 * Reduce general-form line coefficients (A, B, C) cleanly:
 * - If integer/simple-rational up to scale [1, 2, 4, 8, 10], divide by GCD and normalize leading sign positive.
 * - Otherwise normalize by hypot(A, B) so irrational coefficients remain clean and readable.
 */
export function reduceLinearCoeffs(A, B, C) {
  if (![A, B, C].every(Number.isFinite)) return { A, B, C };
  const norm = Math.hypot(A, B);
  if (norm < EPS) return { A: 0, B: 0, C: cleanZero(C) };
  for (const sc of [1, 2, 4, 8, 10]) {
    const sA = A * sc;
    const sB = B * sc;
    const sC = C * sc;
    if (
      Math.abs(sA - Math.round(sA)) < 1e-6 &&
      Math.abs(sB - Math.round(sB)) < 1e-6 &&
      Math.abs(sC - Math.round(sC)) < 1e-6
    ) {
      let iA = Math.round(sA);
      let iB = Math.round(sB);
      let iC = Math.round(sC);
      const g = gcdInt(gcdInt(iA, iB), iC) || 1;
      iA /= g;
      iB /= g;
      iC /= g;
      const flip = iA < 0 || (iA === 0 && iB < 0);
      if (flip) { iA = -iA; iB = -iB; iC = -iC; }
      return { A: cleanZero(iA), B: cleanZero(iB), C: cleanZero(iC) };
    }
  }
  let nA = A / norm;
  let nB = B / norm;
  let nC = C / norm;
  const flip = nA < -EPS || (Math.abs(nA) <= EPS && nB < -EPS);
  if (flip) { nA = -nA; nB = -nB; nC = -nC; }
  return { A: cleanZero(nA), B: cleanZero(nB), C: cleanZero(nC) };
}

/**
 * Format slope-intercept straight line `y = mx + c` (or vertical `x = x0`).
 */
export function formatSlopeIntercept(m, c, opts = {}) {
  const minus = opts.ascii ? '-' : MINUS;
  if (m === null || m === undefined || !Number.isFinite(m)) {
    if (Number.isFinite(opts.x0)) {
      const xStr = opts.fraction ? fmtFraction(opts.x0, 1000, 1e-9, { unicodeMinus: !opts.ascii }) : fmtNum(opts.x0, { dp: opts.dp ?? 4, unicodeMinus: !opts.ascii });
      return `x = ${xStr}`;
    }
    return 'undefined (vertical)';
  }
  if (!Number.isFinite(c)) return 'invalid';

  const fmtVal = (v, uni = false) =>
    opts.fraction
      ? fmtFraction(v, 1000, 1e-9, { unicodeMinus: uni })
      : fmtNum(v, { dp: opts.dp ?? 4, unicodeMinus: uni });

  if (Math.abs(m) < EPS) {
    return `y = ${fmtVal(c, !opts.ascii)}`;
  }

  let mPart;
  if (Math.abs(Math.abs(m) - 1) < EPS) {
    mPart = m < 0 ? `${minus}x` : 'x';
  } else {
    mPart = `${fmtVal(m, !opts.ascii)}x`;
  }

  if (Math.abs(c) < EPS) return `y = ${mPart}`;
  const cSign = c > 0 ? '+' : minus;
  return `y = ${mPart} ${cSign} ${fmtVal(Math.abs(c), false)}`;
}

/**
 * Format vertex-form quadratic `y = a(x - h)^2 + k`.
 * Guards `|a| < 1e-9` (returns constant line `y = k` instead of fake parabola).
 */
export function formatQuadraticVertex(a, h, k, opts = {}) {
  const minus = opts.ascii ? '-' : MINUS;
  if (!Number.isFinite(a) || !Number.isFinite(h) || !Number.isFinite(k)) return 'invalid';

  const fmtVal = (v, uni = false) =>
    opts.fraction
      ? fmtFraction(v, 1000, 1e-9, { unicodeMinus: uni })
      : fmtNum(v, { dp: opts.dp ?? 4, unicodeMinus: uni });

  if (Math.abs(a) < EPS) {
    return `y = ${fmtVal(k, !opts.ascii)}`;
  }

  let aPrefix;
  if (Math.abs(a - 1) < EPS) aPrefix = '';
  else if (Math.abs(a + 1) < EPS) aPrefix = minus;
  else aPrefix = fmtVal(a, !opts.ascii);

  const sqCore =
    Math.abs(h) < EPS
      ? 'x²'
      : h > 0
        ? `(x ${minus} ${fmtVal(h, false)})²`
        : `(x + ${fmtVal(-h, false)})²`;

  const kPart =
    Math.abs(k) < EPS
      ? ''
      : k > 0
        ? ` + ${fmtVal(k, false)}`
        : ` ${minus} ${fmtVal(-k, false)}`;

  return `y = ${aPrefix}${sqCore}${kPart}`;
}

/**
 * Format general circle equation `k x^2 + k y^2 + D x + E y + F = 0` with clean signs.
 * When `k = 0`, returns the degenerate linear equation instead of silently coercing `k` to `1`.
 */
export function formatGeneralCircle(leadCoeff, D, E, F, opts = {}) {
  if (!Number.isFinite(leadCoeff) || !Number.isFinite(D) || !Number.isFinite(E) || !Number.isFinite(F)) {
    return 'invalid';
  }
  const minus = opts.ascii ? '-' : MINUS;
  if (Math.abs(leadCoeff) < EPS) {
    if (Math.hypot(D, E) >= EPS) return formatLinearGeneral(D, E, F, opts);
    return Math.abs(F) < EPS ? '0 = 0' : `${fmtNum(F, { dp: opts.dp ?? 2, unicodeMinus: !opts.ascii })} = 0`;
  }
  const absK = Math.abs(leadCoeff);
  const kMag = Math.abs(absK - 1) < EPS ? '' : fmtNum(absK, { dp: opts.dp ?? 2 });
  const parts = [
    leadCoeff < 0
      ? `${minus}${kMag}x² ${minus} ${kMag}y²`
      : `${kMag}x² + ${kMag}y²`,
  ];
  if (Math.abs(D) >= EPS) parts.push(fmtCoefTerm(D, 'x', false, opts));
  if (Math.abs(E) >= EPS) parts.push(fmtCoefTerm(E, 'y', false, opts));
  if (Math.abs(F) >= EPS) parts.push(fmtCoefTerm(F, '', false, opts));
  return `${parts.join('')} = 0`;
}

/* ============================================================================
 * 2. Station 0: Simultaneous Tariff Plans & Practical Domain
 * ============================================================================ */

export function solvePlans(rateA, baseB, rateB, x) {
  if (![rateA, baseB, rateB, x].every(Number.isFinite)) {
    return {
      yA: NaN,
      yB: NaN,
      diff: NaN,
      cheaper: 'invalid',
      domainValid: false,
      intersection: { x: null, y: null, classification: 'invalid' },
    };
  }

  const yA = cleanZero(rateA * x);
  const yB = cleanZero(baseB + rateB * x);
  const rawDiff = yA - yB;
  const diff = Math.abs(rawDiff) <= 1e-12 ? 0 : rawDiff;
  const cheaper = Math.abs(rawDiff) <= EPS ? 'tie' : rawDiff < 0 ? 'A' : 'B';
  const domainValid = x >= 0;

  const slopeDiff = rateA - rateB;
  let intersection;
  if (Math.abs(slopeDiff) <= EPS) {
    intersection = {
      x: null,
      y: null,
      classification: Math.abs(baseB) <= EPS ? 'coincident' : 'parallel',
    };
  } else {
    const ixRaw = baseB / slopeDiff;
    const ix = Math.abs(ixRaw) < 1e-12 ? 0 : cleanZero(ixRaw);
    const iyRaw = rateA * ix;
    const iy = Math.abs(iyRaw) < 1e-12 ? 0 : cleanZero(iyRaw);
    intersection = {
      x: ix,
      y: iy,
      classification: ix >= 0 ? 'valid_practical' : 'negative_algebraic_only',
    };
  }

  return {
    yA,
    yB,
    diff,
    cheaper,
    domainValid,
    intersection,
  };
}

/* ============================================================================
 * 3. Station 1 & 2: General-Form Straight Lines & Classification
 * ============================================================================ */

function buildLineObject(A, B, C) {
  const norm = Math.hypot(A, B);
  if (!Number.isFinite(norm) || norm < EPS || !Number.isFinite(C)) {
    return {
      valid: false,
      reason: 'degenerate_line',
      A: 0,
      B: 0,
      C: 0,
      slope: null,
      yIntercept: null,
      xIntercept: null,
      isVertical: false,
      isHorizontal: false,
    };
  }

  let cA = Math.abs(A) < 1e-12 ? 0 : cleanZero(A);
  let cB = Math.abs(B) < 1e-12 ? 0 : cleanZero(B);
  let cC = Math.abs(C) < 1e-12 ? 0 : cleanZero(C);

  if (cA < 0 || (cA === 0 && cB < 0)) {
    cA = cleanZero(-cA);
    cB = cleanZero(-cB);
    cC = cleanZero(-cC);
  }

  const isVertical = Math.abs(cB) < EPS;
  const isHorizontal = Math.abs(cA) < EPS;
  const slope = isVertical ? null : isHorizontal ? 0 : cleanZero(-cA / cB);
  const yIntercept = isVertical ? null : cleanZero(-cC / cB);
  const xIntercept = isHorizontal ? null : cleanZero(-cC / cA);

  return {
    valid: true,
    A: cA,
    B: cB,
    C: cC,
    slope,
    yIntercept,
    xIntercept,
    isVertical,
    isHorizontal,
  };
}

export function lineGeneralFromPoints(p1, p2) {
  if (
    !p1 ||
    !p2 ||
    !Number.isFinite(p1.x) ||
    !Number.isFinite(p1.y) ||
    !Number.isFinite(p2.x) ||
    !Number.isFinite(p2.y)
  ) {
    return {
      valid: false,
      reason: 'invalid_points',
      A: 0,
      B: 0,
      C: 0,
      slope: null,
      yIntercept: null,
      xIntercept: null,
      isVertical: false,
      isHorizontal: false,
    };
  }

  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  if (Math.hypot(dx, dy) < EPS) {
    return {
      valid: false,
      reason: 'coincident_points',
      A: 0,
      B: 0,
      C: 0,
      slope: null,
      yIntercept: null,
      xIntercept: null,
      isVertical: false,
      isHorizontal: false,
    };
  }

  // Vertical line normalized to x - x0 = 0
  if (Math.abs(dx) < EPS) {
    return verticalLine((p1.x + p2.x) / 2);
  }
  // Horizontal line normalized to y - y0 = 0
  if (Math.abs(dy) < EPS) {
    return buildLineObject(0, 1, -(p1.y + p2.y) / 2);
  }

  const A = dy;
  const B = -dx;
  const C = dx * p1.y - dy * p1.x;
  return buildLineObject(A, B, C);
}

export function lineGeneralFromSlopeIntercept(m, c) {
  if (!Number.isFinite(m) || !Number.isFinite(c)) {
    return {
      valid: false,
      reason: 'invalid_slope_intercept',
      A: 0,
      B: 0,
      C: 0,
      slope: null,
      yIntercept: null,
      xIntercept: null,
      isVertical: false,
      isHorizontal: false,
    };
  }
  if (Math.abs(m) < 1e-12) {
    return buildLineObject(0, 1, -c);
  }
  return buildLineObject(m, -1, c);
}

export function verticalLine(x0) {
  if (!Number.isFinite(x0)) {
    return {
      valid: false,
      reason: 'invalid_x0',
      A: 0,
      B: 0,
      C: 0,
      slope: null,
      yIntercept: null,
      xIntercept: null,
      isVertical: false,
      isHorizontal: false,
    };
  }
  return buildLineObject(1, 0, -x0);
}

export function perpendicularThroughPoint(line, pt) {
  const n = line ? Math.hypot(line.A, line.B) : 0;
  if (
    !line ||
    line.valid === false ||
    !Number.isFinite(n) ||
    n < EPS ||
    !Number.isFinite(line.C) ||
    !pt ||
    !Number.isFinite(pt.x) ||
    !Number.isFinite(pt.y)
  ) {
    return {
      valid: false,
      reason: 'invalid_input',
      A: 0,
      B: 0,
      C: 0,
      slope: null,
      yIntercept: null,
      xIntercept: null,
      isVertical: false,
      isHorizontal: false,
    };
  }
  return buildLineObject(line.B, -line.A, line.A * pt.y - line.B * pt.x);
}

export function classifyGeneralLines(L1, L2) {
  const n1 = L1 ? Math.hypot(L1.A, L1.B) : 0;
  const n2 = L2 ? Math.hypot(L2.A, L2.B) : 0;
  if (
    !L1 ||
    !L2 ||
    L1.valid === false ||
    L2.valid === false ||
    !Number.isFinite(n1) ||
    !Number.isFinite(n2) ||
    n1 < EPS ||
    n2 < EPS ||
    !Number.isFinite(L1.C) ||
    !Number.isFinite(L2.C)
  ) {
    return {
      valid: false,
      classification: 'invalid',
      solutionCount: 0,
      intersection: null,
      perpendicular: false,
    };
  }

  const normProd = n1 * n2;
  const dot = L1.A * L2.A + L1.B * L2.B;
  const perpendicular = Math.abs(dot) <= EPS * normProd;

  const det = L1.A * L2.B - L2.A * L1.B;
  if (Math.abs(det) <= EPS * normProd) {
    // Pick a point on L1 and test perpendicular distance to L2 (scale-invariant)
    let px = 0;
    let py = 0;
    if (Math.abs(L1.A) >= Math.abs(L1.B)) {
      px = -L1.C / L1.A;
    } else {
      py = -L1.C / L1.B;
    }
    const dist = Math.abs(L2.A * px + L2.B * py + L2.C) / n2;
    const isCoincident = dist <= EPS;
    return {
      valid: true,
      classification: isCoincident ? 'coincident' : 'parallel',
      solutionCount: isCoincident ? 'infinite' : 0,
      intersection: null,
      perpendicular: false,
    };
  }

  const ixRaw = (L1.B * L2.C - L2.B * L1.C) / det;
  const iyRaw = (L2.A * L1.C - L1.A * L2.C) / det;
  const ix = Math.abs(ixRaw) < 1e-12 ? 0 : cleanZero(ixRaw);
  const iy = Math.abs(iyRaw) < 1e-12 ? 0 : cleanZero(iyRaw);

  return {
    valid: true,
    classification: 'unique',
    solutionCount: 1,
    intersection: { x: ix, y: iy },
    perpendicular,
  };
}

/* ============================================================================
 * 4. Station 2: Quadratics, Garden Optimization & Discriminant
 * ============================================================================ */

export function analyzeGarden(fenceLen, x) {
  if (!Number.isFinite(fenceLen) || fenceLen <= 0 || !Number.isFinite(x)) {
    return {
      valid: false,
      reason: 'invalid_garden_params',
      width: NaN,
      length: NaN,
      area: NaN,
      domainStatus: 'out_of_domain',
      vertex: null,
      completedSquare: null,
    };
  }

  const half = fenceLen / 2;
  const h = fenceLen / 4;
  const k = (fenceLen * fenceLen) / 8;
  const width = cleanZero(x);
  const length = cleanZero(fenceLen - 2 * x);
  const area = cleanZero(width * length);

  let domainStatus;
  if (Math.abs(x) <= EPS || Math.abs(x - half) <= EPS) {
    domainStatus = 'boundary_zero';
  } else if (x > 0 && x < half) {
    domainStatus = 'valid';
  } else {
    domainStatus = 'out_of_domain';
  }

  return {
    valid: true,
    fenceLen,
    width,
    length,
    area,
    domainStatus,
    domainValid: domainStatus === 'valid',
    domainBounds: { min: 0, max: half },
    vertex: { x: h, y: k },
    completedSquare: { a: -2, h, k },
  };
}

export function analyzeParabola(a, h, k) {
  if (![a, h, k].every(Number.isFinite)) {
    return {
      isQuadratic: false,
      kind: 'invalid',
      yConst: null,
      vertex: null,
      axisX: null,
      opens: null,
    };
  }

  const cleanK = cleanZero(k);
  const cleanH = cleanZero(h);

  if (Math.abs(a) < EPS) {
    return {
      isQuadratic: false,
      kind: 'linear_degenerate',
      a: 0,
      yConst: cleanK,
      vertex: null,
      axisX: null,
      opens: null,
    };
  }

  const stdB = cleanZero(-2 * a * cleanH);
  const stdC = cleanZero(a * cleanH * cleanH + cleanK);

  return {
    isQuadratic: true,
    kind: 'parabola',
    a,
    h: cleanH,
    k: cleanK,
    vertex: { x: cleanH, y: cleanK },
    axisX: cleanH,
    opens: a > 0 ? 'up' : 'down',
    extremumType: a > 0 ? 'minimum' : 'maximum',
    standardForm: { a, b: stdB, c: stdC },
  };
}

export function solveQuadraticHorizontal(a, b, c, L) {
  if (![a, b, c, L].every(Number.isFinite)) {
    return {
      valid: false,
      isQuadratic: false,
      discriminant: NaN,
      classification: 'invalid',
      roots: [],
      points: [],
    };
  }

  const cPrime = c - L;

  // Guard degenerate linear case a === 0
  if (Math.abs(a) < EPS) {
    if (Math.abs(b) < EPS) {
      return {
        valid: true,
        isQuadratic: false,
        discriminant: null,
        classification: Math.abs(cPrime) < EPS ? 'coincident' : 'none',
        roots: [],
        points: [],
      };
    }
    const r = cleanZero(-cPrime / b);
    return {
      valid: true,
      isQuadratic: false,
      discriminant: null,
      classification: 'linear_unique',
      roots: [r],
      points: [{ x: r, y: cleanZero(L) }],
    };
  }

  const discriminant = cleanZero(b * b - 4 * a * cPrime);
  const scale = Math.max(1, b * b, Math.abs(4 * a * cPrime));
  const discTol = 1e-12 * scale;

  if (Math.abs(discriminant) <= discTol) {
    const r = cleanZero(-b / (2 * a));
    return {
      valid: true,
      isQuadratic: true,
      discriminant: 0,
      classification: 'tangent',
      roots: [r],
      points: [{ x: r, y: cleanZero(L) }],
    };
  }

  if (discriminant < 0) {
    return {
      valid: true,
      isQuadratic: true,
      discriminant,
      classification: 'none',
      roots: [],
      points: [],
    };
  }

  const sqrtD = Math.sqrt(discriminant);
  const r1 = cleanZero((-b - sqrtD) / (2 * a));
  const r2 = cleanZero((-b + sqrtD) / (2 * a));
  const roots = [r1, r2].sort((u, v) => u - v);
  const yL = cleanZero(L);

  return {
    valid: true,
    isQuadratic: true,
    discriminant,
    classification: 'two',
    roots,
    points: roots.map((rx) => ({ x: rx, y: yL })),
  };
}

/* ============================================================================
 * 5. Station 3: Non-Symmetric Function Families, Point Mapping & Order Puzzle
 * ============================================================================ */

export function evalFunctionFamily(family, x) {
  if (typeof x !== 'number' || !Number.isFinite(x)) return NaN;
  switch (family) {
    case 'quad':
      return cleanZero(x * x);
    case 'abs':
      return cleanZero(Math.abs(x));
    case 'cubic':
      return cleanZero(0.25 * x * x * x);
    case 'asym':
      // Defined for all real x; continuous at x = 0 with sharp corner
      // (left linear slope 0.5, right sqrt infinite initial slope -> asymmetric)
      return cleanZero(x < 0 ? 0.5 * x + 1.5 : 1.5 * Math.sqrt(x) + 1.5);
    default:
      throw new RangeError(`Unknown function family: ${String(family)}`);
  }
}

export function evalTransformedFamily(family, x, params = {}) {
  const { a = 1, b = 1, h = 0, k = 0 } = params;
  if (![x, a, b, h, k].every(Number.isFinite)) return NaN;
  return cleanZero(a * evalFunctionFamily(family, b * (x - h)) + k);
}

export function transformPoint(x0, y0, params = {}) {
  const { a = 1, b = 1, h = 0, k = 0 } = params;
  if (![x0, y0, a, b, h, k].every(Number.isFinite)) {
    return { valid: false, reason: 'non_finite_input', x: null, y: null };
  }
  if (Math.abs(b) < EPS) {
    return {
      valid: false,
      reason: 'zero_horizontal_scale',
      x: null,
      y: null,
      reflectX: a < 0,
      reflectY: false,
      horizFactor: null,
    };
  }

  const x = cleanZero(h + x0 / b);
  const y = cleanZero(a * y0 + k);
  return {
    valid: true,
    x,
    y,
    reflectX: a < 0,
    reflectY: b < 0,
    horizFactor: 1 / Math.abs(b),
    vertFactor: Math.abs(a),
  };
}

export function seqOrderTransforms(order = []) {
  let a = 1;
  let b = 1;
  let h = 0;
  let k = 0;

  for (const step of order) {
    if (step === 'r2') {
      h += 2;
    } else if (step === 'up3') {
      k += 3;
    } else if (step === 'str2') {
      a *= 2;
      k *= 2;
    } else if (step && typeof step === 'object') {
      if (step.type === 'translateX' && Number.isFinite(step.delta)) h += step.delta;
      else if (step.type === 'translateY' && Number.isFinite(step.delta)) k += step.delta;
      else if (step.type === 'scaleY' && Number.isFinite(step.factor)) {
        a *= step.factor;
        k *= step.factor;
      } else if (step.type === 'scaleX' && Number.isFinite(step.factor) && Math.abs(step.factor) >= EPS) {
        b *= step.factor;
        h /= step.factor;
      }
    }
  }

  a = cleanZero(a);
  b = cleanZero(b);
  h = cleanZero(h);
  k = cleanZero(k);

  return {
    a,
    b,
    h,
    k,
    A: a,
    H: h,
    K: k,
    matchesTarget223:
      Math.abs(a - 2) < 1e-9 &&
      Math.abs(b - 1) < 1e-9 &&
      Math.abs(h - 2) < 1e-9 &&
      Math.abs(k - 3) < 1e-9,
  };
}

/* ============================================================================
 * 6. Station 4: Logarithmic Linearization & Domain Validation
 * ============================================================================ */

export function validateLogPoint(x, y, base = 10, mode = 'semilog') {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(base)) {
    return { valid: false, u: null, v: null, reason: 'non_finite_input' };
  }
  if (base <= 0) {
    return { valid: false, u: null, v: null, reason: 'invalid_base_nonpositive' };
  }
  if (Math.abs(base - 1) <= EPS) {
    return { valid: false, u: null, v: null, reason: 'invalid_base_one' };
  }

  const needsLogX = mode === 'loglog' || mode === 'semilog_x' || mode === 'log_x';
  const needsLogY = mode !== 'linear' && mode !== 'semilog_x' && mode !== 'log_x';

  if (needsLogX && x <= 0 && needsLogY && y <= 0) {
    return { valid: false, u: null, v: null, reason: 'nonpositive_xy' };
  }
  if (needsLogX && x <= 0) {
    return { valid: false, u: null, v: null, reason: 'nonpositive_x' };
  }
  if (needsLogY && y <= 0) {
    return { valid: false, u: null, v: null, reason: 'nonpositive_y' };
  }

  const logBase = (val) => {
    if (base === 10) return Math.log10(val);
    if (base === 2) return Math.log2(val);
    return Math.log(val) / Math.log(base);
  };

  const u = cleanZero(needsLogX ? logBase(x) : x);
  const v = cleanZero(needsLogY ? logBase(y) : y);

  return { valid: true, u, v, reason: null };
}

export function analyzeLogDataset(datasetKind = 'power', base = 10, sx = 'lin', sy = 'lin', params = {}) {
  const kind = datasetKind === 'exp' ? 'exp' : 'power';
  const lx = sx === 'log';
  const ly = sy === 'log';
  const logMode = lx && ly ? 'loglog' : ly ? 'semilog' : lx ? 'semilog_x' : 'linear';

  const k = kind === 'exp'
    ? (Number.isFinite(params?.k) && params.k > 0 ? params.k : 3)
    : (Number.isFinite(params?.k) && params.k > 0 ? params.k : 2);
  const n = Number.isFinite(params?.n) && params.n > 0 ? params.n : 2;
  const aBase = Number.isFinite(params?.aBase) && params.aBase > 0 && Math.abs(params.aBase - 1) > EPS ? params.aBase : 2;

  const rawPts = kind === 'exp'
    ? [0, 1, 2, 3].map((x) => [x, cleanZero(k * Math.pow(aBase, x))])
    : [1, 3, 9].map((x) => [x, cleanZero(k * Math.pow(x, n))]);

  const validPoints = [];
  const invalidPoints = [];
  for (const [x, y] of rawPts) {
    const r = validateLogPoint(x, y, base, logMode);
    if (r.valid) validPoints.push({ x, y, u: r.u, v: r.v });
    else invalidPoints.push({ x, y, reason: r.reason });
  }

  const baseValid = Number.isFinite(base) && base > 0 && Math.abs(base - 1) > EPS;
  const isLinearized = baseValid && (kind === 'exp' ? !lx && ly : lx && ly);
  const lnB = baseValid ? Math.log(base) : NaN;
  const expectedSlope = !baseValid
    ? null
    : kind === 'exp'
      ? cleanZero(Math.log(aBase) / lnB)
      : cleanZero(n);
  const expectedIntercept = !baseValid
    ? null
    : cleanZero(Math.log(k) / lnB);

  return {
    datasetKind: kind,
    base,
    logMode,
    k,
    n: kind === 'power' ? n : null,
    aBase: kind === 'exp' ? aBase : null,
    validPoints,
    invalidPoints,
    isLinearized,
    expectedSlope,
    expectedIntercept,
  };
}

/* ============================================================================
 * 7. Station 5: Locus Evaluation (Perpendicular Bisector, Circle, Parallel, 2 Angle Bisectors)
 * ============================================================================ */

function formatCircleStdEq(h, k, r2) {
  const xPart =
    Math.abs(h) < EPS
      ? 'x²'
      : h > 0
        ? `(x ${MINUS} ${fmtNum(h)})²`
        : `(x + ${fmtNum(-h)})²`;
  const yPart =
    Math.abs(k) < EPS
      ? 'y²'
      : k > 0
        ? `(y ${MINUS} ${fmtNum(k)})²`
        : `(y + ${fmtNum(-k)})²`;
  return `${xPart} + ${yPart} = ${fmtNum(r2)}`;
}

function perpFootOnLine(P, L) {
  const nSq = L.A * L.A + L.B * L.B;
  if (nSq < EPS * EPS) return null;
  const t = (L.A * P.x + L.B * P.y + L.C) / nSq;
  return {
    x: cleanZero(P.x - L.A * t),
    y: cleanZero(P.y - L.B * t),
  };
}

export function evaluateLocus(mode, P, cfg = {}) {
  if (!P || !Number.isFinite(P.x) || !Number.isFinite(P.y)) {
    return { valid: false, mode, reason: 'invalid_point' };
  }
  const tol = cfg?.tol ?? 0.22;

  if (mode === 'bisector') {
    const A = cfg?.A ?? { x: 0, y: 0 };
    const B = cfg?.B ?? { x: 6, y: 0 };
    if (![A.x, A.y, B.x, B.y].every(Number.isFinite)) {
      return { valid: false, mode: 'bisector', reason: 'invalid_fixed_points' };
    }
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const PA = Math.hypot(P.x - A.x, P.y - A.y);
    const PB = Math.hypot(P.x - B.x, P.y - B.y);
    if (Math.hypot(dx, dy) < EPS) {
      return {
        valid: false,
        mode: 'bisector',
        wholePlane: true,
        reason: 'coincident_fixed_points',
        PA,
        PB,
        diff: 0,
        onLocus: true,
        line: null,
      };
    }

    const mx = (A.x + B.x) / 2;
    const my = (A.y + B.y) / 2;
    let rawLine;
    if (Math.abs(dy) < EPS) {
      rawLine = verticalLine(mx);
    } else if (Math.abs(dx) < EPS) {
      rawLine = buildLineObject(0, 1, -my);
    } else {
      const red = reduceLinearCoeffs(dx, dy, -(dx * mx + dy * my));
      rawLine = buildLineObject(red.A, red.B, red.C);
    }

    const slopeAB = Math.abs(dx) < EPS ? null : cleanZero(dy / dx);
    const slopeLabel = rawLine.isVertical
      ? formatSlopeIntercept(null, null, { x0: rawLine.xIntercept })
      : formatSlopeIntercept(rawLine.slope, rawLine.yIntercept);
    const diff = Math.abs(PA - PB);
    const slopeABFrac = formatFractionSlope(dy, dx);
    const perpSlopeFrac = formatFractionSlope(-dx, dy);
    return {
      valid: true,
      mode: 'bisector',
      wholePlane: false,
      PA,
      PB,
      ABLen: Math.hypot(dx, dy),
      diff,
      onLocus: diff <= tol,
      midpoint: { x: cleanZero(mx), y: cleanZero(my) },
      slopeAB,
      slopeABFrac,
      perpSlope: rawLine.slope,
      perpSlopeFrac,
      line: {
        A: rawLine.A,
        B: rawLine.B,
        C: rawLine.C,
        label: formatLinearGeneral(rawLine.A, rawLine.B, rawLine.C),
        slopeLabel,
        isVertical: rawLine.isVertical,
        isHorizontal: rawLine.isHorizontal,
      },
    };
  }

  if (mode === 'circle') {
    const A = cfg?.A ?? { x: 0, y: 0 };
    const r = cfg?.r ?? 3;
    if (![A.x, A.y, r].every(Number.isFinite)) {
      return { valid: false, mode: 'circle', reason: 'invalid_circle_params' };
    }
    const PA = Math.hypot(P.x - A.x, P.y - A.y);
    const diff = Math.abs(PA - r);
    if (r <= 0) {
      return {
        valid: false,
        mode: 'circle',
        reason: r === 0 ? 'zero_radius' : 'negative_radius',
        PA,
        diff,
        onLocus: false,
      };
    }
    const r2 = r * r;
    return {
      valid: true,
      mode: 'circle',
      center: { x: cleanZero(A.x), y: cleanZero(A.y) },
      r,
      PA,
      diff,
      onLocus: diff <= tol,
      stdEq: formatCircleStdEq(A.x, A.y, r2),
      generalEq: formatGeneralCircle(1, -2 * A.x, -2 * A.y, A.x * A.x + A.y * A.y - r2),
    };
  }

  if (mode === 'diameter') {
    const A = cfg?.A ?? { x: 0, y: 2 };
    const B = cfg?.B ?? { x: 6, y: 2 };
    if (![A.x, A.y, B.x, B.y].every(Number.isFinite)) {
      return { valid: false, mode: 'diameter', reason: 'invalid_endpoints' };
    }
    const chord = Math.hypot(B.x - A.x, B.y - A.y);
    if (chord < EPS) {
      return { valid: false, mode: 'diameter', reason: 'coincident_endpoints' };
    }
    const center = { x: cleanZero((A.x + B.x) / 2), y: cleanZero((A.y + B.y) / 2) };
    const r = chord / 2;
    const r2 = r * r;
    const PA = Math.hypot(P.x - A.x, P.y - A.y);
    const PB = Math.hypot(P.x - B.x, P.y - B.y);
    const distToCenter = Math.hypot(P.x - center.x, P.y - center.y);
    const diff = Math.abs(distToCenter - r);
    const isExcludedEndpoint = PA < 0.18 || PB < 0.18;
    const dotProduct = cleanZero((A.x - P.x) * (B.x - P.x) + (A.y - P.y) * (B.y - P.y));
    let angleDeg = null;
    if (PA > EPS && PB > EPS) {
      const cosA = dotProduct / (PA * PB);
      angleDeg = Math.acos(Math.max(-1, Math.min(1, cosA))) * (180 / Math.PI);
    }
    return {
      valid: true,
      mode: 'diameter',
      A: { x: cleanZero(A.x), y: cleanZero(A.y) },
      B: { x: cleanZero(B.x), y: cleanZero(B.y) },
      center,
      r,
      diameterLen: chord,
      PA,
      PB,
      dotProduct,
      angleDeg,
      distToCenter,
      diff,
      isExcludedEndpoint,
      onLocus: !isExcludedEndpoint && diff <= tol,
      stdEq: formatCircleStdEq(center.x, center.y, r2),
      generalEq: formatGeneralCircle(1, -2 * center.x, -2 * center.y, center.x * center.x + center.y * center.y - r2),
    };
  }

  if (mode === 'midline') {
    const L1 = cfg?.L1 ?? { A: 0, B: 1, C: -5 };
    const L2 = cfg?.L2 ?? { A: 0, B: 1, C: -1 };
    const n1 = L1 ? Math.hypot(L1.A, L1.B) : 0;
    const n2 = L2 ? Math.hypot(L2.A, L2.B) : 0;
    if (
      !L1 ||
      !L2 ||
      ![L1.A, L1.B, L1.C, L2.A, L2.B, L2.C].every(Number.isFinite) ||
      n1 < EPS ||
      n2 < EPS
    ) {
      return { valid: false, mode: 'midline', reason: 'degenerate_reference_line' };
    }
    const det = L1.A * L2.B - L2.A * L1.B;
    if (Math.abs(det) > 1e-7 * n1 * n2) {
      return { valid: false, mode: 'midline', reason: 'non_parallel_lines' };
    }

    const alignScale = Math.abs(L1.A) >= Math.abs(L1.B) ? L1.A / L2.A : L1.B / L2.B;
    const alignedC1 = L1.C;
    const alignedC2 = L2.C * alignScale;
    const d1 = Math.abs(L1.A * P.x + L1.B * P.y + L1.C) / n1;
    const d2 = Math.abs(L2.A * P.x + L2.B * P.y + L2.C) / n2;
    const gap = Math.abs(alignedC1 - alignedC2) / n1;
    if (gap <= EPS) {
      return {
        valid: false,
        mode: 'midline',
        wholePlane: true,
        reason: 'coincident_reference_lines',
        gap: 0,
        d1,
        d2,
        diff: 0,
        onLocus: true,
        line: null,
      };
    }
    const redMid = reduceLinearCoeffs(L1.A, L1.B, (alignedC1 + alignedC2) / 2);
    const midLine = buildLineObject(redMid.A, redMid.B, redMid.C);
    const diff = Math.abs(d1 - d2);
    const slopeLabel = midLine.isVertical
      ? formatSlopeIntercept(null, null, { x0: midLine.xIntercept })
      : formatSlopeIntercept(midLine.slope, midLine.yIntercept);

    return {
      valid: true,
      mode: 'midline',
      L1: { A: L1.A, B: L1.B, C: L1.C },
      L2: { A: L2.A, B: L2.B, C: L2.C },
      alignScale: cleanZero(alignScale),
      alignedC1: cleanZero(alignedC1),
      alignedC2: cleanZero(alignedC2),
      gap,
      d1,
      d2,
      diff,
      onLocus: diff <= tol,
      foot1: perpFootOnLine(P, L1),
      foot2: perpFootOnLine(P, L2),
      line: {
        A: midLine.A,
        B: midLine.B,
        C: midLine.C,
        label: formatLinearGeneral(midLine.A, midLine.B, midLine.C),
        slopeLabel,
        isVertical: midLine.isVertical,
        isHorizontal: midLine.isHorizontal,
      },
    };
  }

  if (mode === 'angle') {
    const L1 = cfg?.L1 ?? { A: 1, B: 0, C: 0 };
    const L2 = cfg?.L2 ?? { A: 0, B: 1, C: 0 };
    const n1 = Math.hypot(L1.A, L1.B);
    const n2 = Math.hypot(L2.A, L2.B);
    if (n1 < EPS || n2 < EPS) {
      return { valid: false, mode: 'angle', reason: 'degenerate_reference_line' };
    }

    const d1 = Math.abs(L1.A * P.x + L1.B * P.y + L1.C) / n1;
    const d2 = Math.abs(L2.A * P.x + L2.B * P.y + L2.C) / n2;
    const diff = Math.abs(d1 - d2);
    const foot1 = perpFootOnLine(P, L1);
    const foot2 = perpFootOnLine(P, L2);

    const det = L1.A * L2.B - L2.A * L1.B;
    if (Math.abs(det) <= EPS * n1 * n2) {
      // Parallel or coincident lines
      const u1A = L1.A / n1;
      const u1B = L1.B / n1;
      const u1C = L1.C / n1;
      const dot = u1A * (L2.A / n2) + u1B * (L2.B / n2);
      const sign = dot >= 0 ? 1 : -1;
      const u2C = sign * (L2.C / n2);
      if (Math.abs(u1C - u2C) <= EPS) {
        return {
          valid: false,
          mode: 'angle',
          wholePlane: true,
          parallelReference: true,
          reason: 'coincident_reference_lines',
          intersection: null,
          lines: [],
          d1,
          d2,
          diff: 0,
          foot1,
          foot2,
          onLocus: true,
        };
      }
      const redMid = reduceLinearCoeffs(u1A, u1B, (u1C + u2C) / 2);
      const midLine = buildLineObject(redMid.A, redMid.B, redMid.C);
      return {
        valid: true,
        mode: 'angle',
        parallelReference: true,
        intersection: null,
        lines: [{ A: midLine.A, B: midLine.B, C: midLine.C, label: formatLinearGeneral(midLine.A, midLine.B, midLine.C) }],
        d1,
        d2,
        diff,
        foot1,
        foot2,
        onLocus: diff <= tol,
      };
    }

    const intersection = {
      x: cleanZero((L1.B * L2.C - L2.B * L1.C) / det),
      y: cleanZero((L2.A * L1.C - L1.A * L2.C) / det),
    };

    // Standard axes shortcut preserves exact clean labels 'y = x' and 'y = -x'
    const isStdAxes =
      !cfg?.L1 &&
      !cfg?.L2;

    if (isStdAxes) {
      const dist0 = Math.abs(P.x - P.y) / Math.SQRT2;
      const dist1 = Math.abs(P.x + P.y) / Math.SQRT2;
      return {
        valid: true,
        mode: 'angle',
        parallelReference: false,
        intersection: { x: 0, y: 0 },
        acuteAngleDeg: 90,
        closerBranch: dist0 <= dist1 ? 0 : 1,
        lines: [
          { A: 1, B: -1, C: 0, label: 'y = x', dir: { x: Math.SQRT1_2, y: Math.SQRT1_2 } },
          { A: 1, B: 1, C: 0, label: 'y = -x', dir: { x: Math.SQRT1_2, y: -Math.SQRT1_2 } },
        ],
        d1,
        d2,
        diff,
        foot1,
        foot2,
        onLocus: diff <= tol,
      };
    }

    const r1 = reduceLinearCoeffs(L1.A / n1 - L2.A / n2, L1.B / n1 - L2.B / n2, L1.C / n1 - L2.C / n2);
    const r2 = reduceLinearCoeffs(L1.A / n1 + L2.A / n2, L1.B / n1 + L2.B / n2, L1.C / n1 + L2.C / n2);
    const b1 = buildLineObject(r1.A, r1.B, r1.C);
    const b2 = buildLineObject(r2.A, r2.B, r2.C);
    const b1Norm = Math.hypot(b1.A, b1.B) || 1;
    const b2Norm = Math.hypot(b2.A, b2.B) || 1;
    const dB1 = Math.abs(b1.A * P.x + b1.B * P.y + b1.C) / b1Norm;
    const dB2 = Math.abs(b2.A * P.x + b2.B * P.y + b2.C) / b2Norm;
    const cosAcute = Math.min(1, Math.max(0, Math.abs((L1.A * L2.A + L1.B * L2.B) / (n1 * n2))));
    const acuteAngleDeg = Math.acos(cosAcute) * (180 / Math.PI);
    return {
      valid: true,
      mode: 'angle',
      parallelReference: false,
      intersection,
      acuteAngleDeg,
      closerBranch: dB1 <= dB2 ? 0 : 1,
      lines: [
        { A: b1.A, B: b1.B, C: b1.C, label: formatLinearGeneral(b1.A, b1.B, b1.C), dir: { x: -b1.B / b1Norm, y: b1.A / b1Norm } },
        { A: b2.A, B: b2.B, C: b2.C, label: formatLinearGeneral(b2.A, b2.B, b2.C), dir: { x: -b2.B / b2Norm, y: b2.A / b2Norm } },
      ],
      d1,
      d2,
      diff,
      foot1,
      foot2,
      onLocus: diff <= tol,
    };
  }

  if (mode === 'parallel') {
    const refLine = cfg?.L ?? { A: 0, B: 1, C: -2 };
    const d = cfg?.d ?? 2;
    const norm = refLine ? Math.hypot(refLine.A, refLine.B) : 0;
    if (
      !refLine ||
      !Number.isFinite(refLine.A) ||
      !Number.isFinite(refLine.B) ||
      !Number.isFinite(refLine.C) ||
      !Number.isFinite(d) ||
      norm < EPS
    ) {
      return { valid: false, mode: 'parallel', reason: 'degenerate_reference_line' };
    }
    if (d <= 0) {
      return { valid: false, mode: 'parallel', reason: 'nonpositive_distance' };
    }

    const dist = Math.abs(refLine.A * P.x + refLine.B * P.y + refLine.C) / norm;
    const diff = Math.abs(dist - d);
    const L1 = buildLineObject(refLine.A, refLine.B, refLine.C - d * norm);
    const L2 = buildLineObject(refLine.A, refLine.B, refLine.C + d * norm);
    const dist0 = Math.abs(L1.A * P.x + L1.B * P.y + L1.C) / (Math.hypot(L1.A, L1.B) || 1);
    const dist1 = Math.abs(L2.A * P.x + L2.B * P.y + L2.C) / (Math.hypot(L2.A, L2.B) || 1);
    const verticalOffset = Math.abs(refLine.B) < EPS ? d : d * Math.hypot(1, -refLine.A / refLine.B);
    const fmtLineLabel = (L) =>
      L.isVertical ? formatSlopeIntercept(null, null, { x0: L.xIntercept }) : formatSlopeIntercept(L.slope, L.yIntercept);

    return {
      valid: true,
      mode: 'parallel',
      d,
      lineSeparation: cleanZero(2 * d),
      closerBranch: dist0 <= dist1 ? 0 : 1,
      dist,
      diff,
      onLocus: diff <= tol,
      foot: perpFootOnLine(P, refLine),
      verticalOffset,
      refLine: { A: refLine.A, B: refLine.B, C: refLine.C },
      lines: [
        { A: L1.A, B: L1.B, C: L1.C, label: fmtLineLabel(L1) },
        { A: L2.A, B: L2.B, C: L2.C, label: fmtLineLabel(L2) },
      ],
    };
  }

  if (mode === 'parabola') {
    const focus = cfg?.focus ?? { x: 3, y: 4 };
    const dirK = cfg?.dirK ?? 0;
    if (![focus.x, focus.y, dirK].every(Number.isFinite)) {
      return { valid: false, mode: 'parabola', reason: 'invalid_focus_or_directrix' };
    }
    const p = focus.y - dirK;
    if (Math.abs(p) < EPS) {
      return { valid: false, mode: 'parabola', reason: 'focus_on_directrix' };
    }
    const vertex = { x: cleanZero(focus.x), y: cleanZero((focus.y + dirK) / 2) };
    const a = 1 / (2 * p);
    const b = -focus.x / p;
    const c = (focus.x * focus.x + focus.y * focus.y - dirK * dirK) / (2 * p);
    const opens = p > 0 ? 'up' : 'down';
    const PA = Math.hypot(P.x - focus.x, P.y - focus.y);
    const dL = Math.abs(P.y - dirK);
    const diff = Math.abs(PA - dL);
    const yAtPx = a * P.x * P.x + b * P.x + c;
    const fmtQuadTerm = (coef, suffix, first) => {
      const absC = Math.abs(coef);
      if (absC < 1e-9) return '';
      const mag = suffix ? (Math.abs(absC - 1) < 1e-9 ? suffix : `${fmtNum(absC, { dp: 3 })}${suffix}`) : fmtNum(absC, { dp: 3 });
      if (first) return coef < 0 ? `${MINUS}${mag}` : mag;
      return coef < 0 ? ` ${MINUS} ${mag}` : ` + ${mag}`;
    };
    let stdBody = fmtQuadTerm(a, 'x²', true);
    stdBody += fmtQuadTerm(b, 'x', !stdBody);
    stdBody += fmtQuadTerm(c, '', !stdBody);
    const standardEq = `y = ${stdBody || '0'}`;
    return {
      valid: true,
      mode: 'parabola',
      focus: { x: cleanZero(focus.x), y: cleanZero(focus.y) },
      dirK: cleanZero(dirK),
      p: cleanZero(p),
      opens,
      axisOfSymmetry: cleanZero(focus.x),
      vertex,
      a,
      b,
      c,
      PA,
      dL,
      diff,
      onLocus: diff <= tol,
      foot: { x: P.x, y: cleanZero(dirK) },
      yAtPx,
      vertexEq: formatQuadraticVertex(a, vertex.x, vertex.y),
      standardEq,
    };
  }

  return { valid: false, mode, reason: 'unknown_locus_mode' };
}

/* ============================================================================
 * 8. Station 6: General Circle & Circle-Line Intersection
 * ============================================================================ */

export function analyzeGeneralCircle(D, E, F, leadCoeff = 1) {
  if (![D, E, F, leadCoeff].every(Number.isFinite)) {
    return {
      valid: false,
      reason: 'non_finite_input',
      status: 'invalid',
      center: null,
      r: null,
      q: null,
    };
  }
  if (Math.abs(leadCoeff) < EPS) {
    return {
      valid: false,
      reason: 'zero_leading_coefficient',
      status: 'invalid',
      center: null,
      r: null,
      q: null,
    };
  }

  const d = cleanZero(D / leadCoeff);
  const e = cleanZero(E / leadCoeff);
  const f = cleanZero(F / leadCoeff);
  const h = cleanZero(-d / 2);
  const k = cleanZero(-e / 2);
  const qRaw = (d * d + e * e) / 4 - f;
  const q = Math.abs(qRaw) <= EPS ? 0 : cleanZero(qRaw);

  let status;
  let r;
  if (qRaw > EPS) {
    status = 'real_circle';
    r = Math.sqrt(qRaw);
  } else if (Math.abs(qRaw) <= EPS) {
    status = 'point_circle';
    r = 0;
  } else {
    status = 'no_real_locus';
    r = null;
  }

  return {
    valid: true,
    leadCoeff,
    d,
    e,
    f,
    h,
    k,
    center: { x: h, y: k },
    q,
    rSquared: q,
    r,
    status,
  };
}

export function intersectCircleGeneralLine(circle, lineGeneral) {
  if (
    !circle ||
    !lineGeneral ||
    !Number.isFinite(circle.h) ||
    !Number.isFinite(circle.k) ||
    !Number.isFinite(circle.r) ||
    circle.r < 0 ||
    !Number.isFinite(lineGeneral.A) ||
    !Number.isFinite(lineGeneral.B) ||
    !Number.isFinite(lineGeneral.C)
  ) {
    return {
      valid: false,
      reason: 'invalid_circle_or_line',
      relation: 'invalid',
      points: [],
      d: NaN,
      discriminant: NaN,
      distanceAgreement: false,
    };
  }

  const { h, k, r } = circle;
  const { A, B, C } = lineGeneral;
  const normSq = A * A + B * B;
  const norm = Math.sqrt(normSq);
  if (norm < EPS) {
    return {
      valid: false,
      reason: 'degenerate_line',
      relation: 'invalid',
      points: [],
      d: NaN,
      discriminant: NaN,
      distanceAgreement: false,
    };
  }

  const signedDist = A * h + B * k + C;
  const d = Math.abs(signedDist) / norm;
  const t = -signedDist / normSq;
  const foot = { x: cleanZero(h + A * t), y: cleanZero(k + B * t) };

  // Algebraic substitution discriminant (solve along x when |B| >= |A|, else along y for vertical/steep lines)
  let qa, qb, qc;
  if (Math.abs(B) >= Math.abs(A)) {
    // Substitute y = (-A x - C) / B -> (B^2 + A^2) x^2 + ...
    const u = C + B * k;
    qa = normSq;
    qb = 2 * (A * u - h * B * B);
    qc = B * B * (h * h - r * r) + u * u;
  } else {
    // Substitute x = (-B y - C) / A -> (A^2 + B^2) y^2 + ... (handles vertical B = 0 directly)
    const v = C + A * h;
    qa = normSq;
    qb = 2 * (B * v - k * A * A);
    qc = A * A * (k * k - r * r) + v * v;
  }

  const rawDisc = qb * qb - 4 * qa * qc;
  const tolDist = EPS * Math.max(1, r);
  const diff = d - r;

  let relation;
  let points;
  let discriminant;

  if (Math.abs(diff) <= tolDist) {
    relation = 'tangent';
    discriminant = 0;
    points = [foot];
  } else if (diff < 0) {
    relation = 'secant';
    const r2MinusD2 = Math.max(0, r * r - d * d);
    discriminant = rawDisc > 0 ? rawDisc : 4 * Math.max(A * A, B * B) * normSq * r2MinusD2;
    const s = Math.sqrt(r2MinusD2);
    const ux = -B / norm;
    const uy = A / norm;
    const p1 = { x: cleanZero(foot.x - s * ux), y: cleanZero(foot.y - s * uy) };
    const p2 = { x: cleanZero(foot.x + s * ux), y: cleanZero(foot.y + s * uy) };
    points = [p1, p2].sort((p, q) => (Math.abs(p.x - q.x) > 1e-12 ? p.x - q.x : p.y - q.y));
  } else {
    relation = 'exterior';
    discriminant = rawDisc < 0 ? rawDisc : -4 * Math.max(A * A, B * B) * normSq * (d * d - r * r);
    points = [];
  }

  const distanceAgreement =
    (relation === 'secant' && d < r && discriminant > 0) ||
    (relation === 'tangent' && Math.abs(d - r) <= tolDist && discriminant === 0) ||
    (relation === 'exterior' && d > r && discriminant < 0);

  return {
    valid: true,
    d,
    r,
    discriminant,
    relation,
    points,
    foot,
    distanceAgreement,
  };
}

export function solveCircleLineTangent(cx, cy, r, lineKind = 'slope', slopeOrX = 1, side = 1) {
  if (![cx, cy, r, slopeOrX].every(Number.isFinite) || r < 0) {
    return { valid: false, reason: 'invalid_input' };
  }
  const sgn = side < 0 ? -1 : 1;
  if (lineKind === 'vertical') {
    const xVert = cleanZero(cx + sgn * r);
    const line = verticalLine(xVert);
    return { valid: true, lineKind: 'vertical', xVert, line };
  }
  const m = slopeOrX;
  const lineB = cleanZero((cy - m * cx) + sgn * r * Math.hypot(1, m));
  const line = lineGeneralFromSlopeIntercept(m, lineB);
  return { valid: true, lineKind: 'slope', m, lineB, line };
}

export function solveExternalTangents(circle, U) {
  if (
    !circle ||
    !U ||
    ![circle.h, circle.k, circle.r, U.x, U.y].every(Number.isFinite) ||
    circle.r <= EPS
  ) {
    return { valid: false, reason: 'invalid_circle_or_point' };
  }

  const dx = U.x - circle.h;
  const dy = U.y - circle.k;
  const d = Math.hypot(dx, dy);
  if (d <= circle.r + EPS) {
    return { valid: false, reason: 'point_not_outside', d, r: circle.r };
  }

  const tLen = Math.sqrt(Math.max(0, d * d - circle.r * circle.r));
  const base = Math.atan2(dy, dx);
  const alpha = Math.acos(Math.max(-1, Math.min(1, circle.r / d)));
  const a1 = base + alpha;
  const a2 = base - alpha;

  const V = {
    x: cleanZero(circle.h + circle.r * Math.cos(a1)),
    y: cleanZero(circle.k + circle.r * Math.sin(a1)),
  };
  const W = {
    x: cleanZero(circle.h + circle.r * Math.cos(a2)),
    y: cleanZero(circle.k + circle.r * Math.sin(a2)),
  };
  const circumCenter = {
    x: cleanZero((circle.h + U.x) / 2),
    y: cleanZero((circle.k + U.y) / 2),
  };
  const circumRadius = d / 2;
  const circumArea = Math.PI * circumRadius * circumRadius;

  return {
    valid: true,
    d,
    tLen,
    V,
    W,
    circumCenter,
    circumRadius,
    circumArea,
  };
}

/* ============================================================================
 * 9. Station 7: Triangle Four Centres (O, I, G, H) & Euler Line
 * ============================================================================ */

function angleAtRad(p, q, s) {
  const v1x = q.x - p.x;
  const v1y = q.y - p.y;
  const v2x = s.x - p.x;
  const v2y = s.y - p.y;
  const m = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y) || 1;
  const cosVal = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / m));
  return Math.acos(cosVal);
}

function classifyPointRelativeToTriangle(P, A, B, C) {
  const detT = (B.y - C.y) * (A.x - C.x) + (C.x - B.x) * (A.y - C.y);
  const u = ((B.y - C.y) * (P.x - C.x) + (C.x - B.x) * (P.y - C.y)) / detT;
  const v = ((C.y - A.y) * (P.x - C.x) + (A.x - C.x) * (P.y - C.y)) / detT;
  const w = 1 - u - v;
  const minBary = Math.min(u, v, w);
  const outside = minBary < -1e-9;
  const onBoundary = !outside && minBary <= 1e-9;
  return { outside, onBoundary, barycentric: { u, v, w } };
}

export function analyzeTriangleCentres(A, B, C) {
  if (
    !A ||
    !B ||
    !C ||
    ![A.x, A.y, B.x, B.y, C.x, C.y].every(Number.isFinite)
  ) {
    return { valid: false, reason: 'invalid_vertices' };
  }

  const area2 = Math.abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y));
  if (area2 < 1e-4) {
    return { valid: false, reason: 'collinear', area2 };
  }

  const la = Math.hypot(B.x - C.x, B.y - C.y);
  const lb = Math.hypot(C.x - A.x, C.y - A.y);
  const lc = Math.hypot(A.x - B.x, A.y - B.y);
  const perimeter = la + lb + lc;

  const G = {
    x: cleanZero((A.x + B.x + C.x) / 3),
    y: cleanZero((A.y + B.y + C.y) / 3),
  };

  const I = {
    x: cleanZero((la * A.x + lb * B.x + lc * C.x) / perimeter),
    y: cleanZero((la * A.y + lb * B.y + lc * C.y) / perimeter),
  };

  const denom = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
  if (Math.abs(denom) < 1e-12) {
    return { valid: false, reason: 'collinear', area2 };
  }

  const a2 = A.x * A.x + A.y * A.y;
  const b2 = B.x * B.x + B.y * B.y;
  const c2 = C.x * C.x + C.y * C.y;

  const O = {
    x: cleanZero((a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / denom),
    y: cleanZero((a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / denom),
  };

  const H = {
    x: cleanZero(A.x + B.x + C.x - 2 * O.x),
    y: cleanZero(A.y + B.y + C.y - 2 * O.y),
  };

  const R = Math.hypot(O.x - A.x, O.y - A.y);
  const r = area2 / perimeter;

  const rad = [angleAtRad(A, B, C), angleAtRad(B, A, C), angleAtRad(C, A, B)];
  const deg = rad.map((ang) => (ang * 180) / Math.PI);
  const minAngleDeg = Math.min(...deg);
  const maxAngleDeg = Math.max(...deg);
  const nearCollinear = minAngleDeg < 2 || maxAngleDeg > 176;

  let triangleType;
  if (Math.abs(maxAngleDeg - 90) < 1e-4) {
    triangleType = 'right';
  } else if (maxAngleDeg > 90) {
    triangleType = 'obtuse';
  } else {
    triangleType = 'acute';
  }

  const relO = classifyPointRelativeToTriangle(O, A, B, C);
  const relH = classifyPointRelativeToTriangle(H, A, B, C);
  const relI = classifyPointRelativeToTriangle(I, A, B, C);
  const relG = classifyPointRelativeToTriangle(G, A, B, C);

  const outside = {
    O: relO.outside,
    H: relH.outside,
    I: relI.outside,
    G: relG.outside,
  };
  const onBoundary = {
    O: relO.onBoundary,
    H: relH.onBoundary,
    I: relI.onBoundary,
    G: relG.onBoundary,
  };

  const ohDist = Math.hypot(O.x - H.x, O.y - H.y);
  const isEquilateral = ohDist < 1e-4;
  const eulerLineValid = !isEquilateral;
  const ogToGhRatio = isEquilateral ? null : '1:2';

  const ogDist = Math.hypot(G.x - O.x, G.y - O.y);
  const ghDist = Math.hypot(H.x - G.x, H.y - G.y);
  const hResidual = Math.hypot(H.x - (3 * G.x - 2 * O.x), H.y - (3 * G.y - 2 * O.y));

  return {
    valid: true,
    area2,
    area: area2 / 2,
    perimeter,
    sides: { a: la, b: lb, c: lc },
    O,
    I,
    G,
    H,
    R,
    r,
    angles: {
      rad,
      deg,
      A: deg[0],
      B: deg[1],
      C: deg[2],
      minAngleDeg,
      maxAngleDeg,
    },
    nearCollinear,
    triangleType,
    outside,
    onBoundary,
    isEquilateral,
    eulerLineValid,
    ogToGhRatio,
    eulerMetrics: isEquilateral
      ? null
      : {
          ogDist,
          ghDist,
          ratio: ogDist / ghDist,
          hResidual,
        },
  };
}

export function footOfPerpendicular(P, A, B) {
  if (!P || !A || !B || ![P.x, P.y, A.x, A.y, B.x, B.y].every(Number.isFinite)) {
    return { valid: false, reason: 'invalid_coordinates' };
  }
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < EPS * EPS) {
    return { valid: false, reason: 'degenerate_segment' };
  }
  const t = ((P.x - A.x) * dx + (P.y - A.y) * dy) / lenSq;
  const x = cleanZero(A.x + t * dx);
  const y = cleanZero(A.y + t * dy);
  const dist = Math.hypot(P.x - x, P.y - y);
  const onSegment = t >= -1e-9 && t <= 1 + 1e-9;
  return { valid: true, x, y, t, dist, onSegment };
}

/* ============================================================================
 * 10. Equal-Aspect Geometric Plot Guard (MAT-029)
 * ============================================================================ */

export function checkAspectEqual(sx, sy, tol = 1e-6) {
  if (!Number.isFinite(sx) || !Number.isFinite(sy) || sx <= 0 || sy <= 0) return false;
  return Math.abs(sx - sy) <= tol;
}
