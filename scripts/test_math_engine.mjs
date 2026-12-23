#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as MathEngineNS from '../src/mathEngine.js';
import {
  PRECISION_POLICY,
  cleanZero,
  fmtNum,
  fmtFraction,
  fmtDecimal,
  fmtSigFig,
  formatFractionSlope,
  formatLinearGeneral,
  formatSlopeIntercept,
  formatQuadraticVertex,
  formatGeneralCircle,
  solvePlans,
  lineGeneralFromPoints,
  lineGeneralFromSlopeIntercept,
  verticalLine,
  perpendicularThroughPoint,
  classifyGeneralLines,
  analyzeGarden,
  analyzeParabola,
  solveQuadraticHorizontal,
  evalFunctionFamily,
  evalTransformedFamily,
  transformPoint,
  seqOrderTransforms,
  validateLogPoint,
  analyzeLogDataset,
  sampleLogCurvePoint,
  parseMathRuns,
  parseRichMathRuns,
  toPlainMathText,
  formatPowerTerm,
  formatLogBase,
  evaluateLocus,
  sampleLocusKineticPose,
  samplePerpKineticPose,
  sampleCircleKineticPose,
  sampleCentresKineticPose,
  analyzeGeneralCircle,
  intersectCircleGeneralLine,
  solveCircleLineTangent,
  solveExternalTangents,
  analyzeTriangleCentres,
  footOfPerpendicular,
  checkAspectEqual,
  reduceLinearCoeffs,
} from '../src/mathEngine.js';

import { DSE_LOCUS_CARDS, GLOSSARY, LOCUS_QUICK_REF, PAST_PAPER_SLOTS, QUIZ_BANK, ROUTES, UI_TEXT } from '../src/mathmapBridge.js';
import { LONG_QUESTIONS, QUESTION_FIGURE_IDS, STATION_NOTES, TEACHER_HANDBOOK, getTeacherCue, renderQuestionFigure } from '../src/stationNotes.js';
import {
  STORAGE_KEY,
  STORAGE_SCHEMA_VERSION,
  buildDeepLink,
  clearProgress,
  loadProgress,
  parseDeepLink,
  saveProgress,
} from '../src/stateManager.js';
import { TOUR_TIMELINES, getTourCueAtTime, getTourTimeline } from '../src/tourTimeline.js';
import {
  solveTwoBoneArm,
  gestureEnvelope,
  computeHeadAngle,
  computeSmartDodge,
  clampTutorPosition,
  chooseOptimalTutorSpot,
  computeTutorMotion,
  computeBubblePlacement,
  TutorController,
} from '../src/tutorEngine.js';
import {
  resolveLabSubtitle,
  resolveTutorCue,
  SLIDER_NARRATION_KEYS,
  resolveSliderNarration,
  resolveTimelineNarration,
} from '../src/tutorCues.js';
import { SCENES } from '../src/scenes.js';
import {
  Plot,
  drawConditionPill,
  VIEW_MIN_ZOOM,
  VIEW_MAX_ZOOM,
  normalizeView,
  computeBaseViewport,
  applyViewportTransform,
  zoomViewAtPoint,
  computeFitView,
  isContentClipped,
} from '../src/plotEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_PATH = path.resolve(__dirname, '../src/mathEngine.js');

const tests = [];
function defineTest(id, name, fn) {
  tests.push({ id, name, fn });
}

function approx(actual, expected, tol = 1e-9, msg = '') {
  assert.ok(
    typeof actual === 'number' && Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${msg ? msg + ': ' : ''}expected ${expected} (±${tol}), got ${actual}`
  );
}

// MAT-001: PRECISION_POLICY completeness & zero-DOM / zero-window purity
defineTest('MAT-001', 'PRECISION_POLICY enum & zero-DOM pure module check', () => {
  const requiredPolicies = [
    'EXACT',
    'FRACTION',
    'SURD',
    'SYMBOLIC',
    'DECIMAL_PLACES',
    'SIGNIFICANT_FIGURES',
    'QUESTION_DEFINED',
  ];
  for (const key of requiredPolicies) {
    assert.equal(PRECISION_POLICY[key], key, `Missing PRECISION_POLICY.${key}`);
  }
  assert.ok(Object.isFrozen(PRECISION_POLICY), 'PRECISION_POLICY should be frozen');

  for (const rel of ['../src/mathEngine.js', '../src/tutorEngine.js', '../src/tutorCues.js']) {
    const filePath = path.resolve(__dirname, rel);
    const src = fs.readFileSync(filePath, 'utf8');
    // Strip comments before checking for DOM/browser identifiers
    const codeOnly = src
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    for (const forbidden of ['window', 'document', 'HTMLElement', 'localStorage', 'navigator']) {
      assert.ok(!new RegExp(`\\b${forbidden}\\b`).test(codeOnly), `${rel}: forbidden DOM reference found: ${forbidden}`);
    }
  }
});

// MAT-002: Numeric formatters (fmtNum, fmtDecimal, fmtSigFig, fmtFraction)
defineTest('MAT-002', 'Numeric display formatters & -0 / IEEE-754 cleanup', () => {
  assert.equal(fmtNum(-0), '0');
  assert.equal(fmtNum(1e-15), '0');
  assert.equal(fmtNum(0.1 + 0.2), '0.3');
  assert.equal(fmtNum(10, 2), '10');
  assert.equal(fmtNum(1 / 3, { policy: PRECISION_POLICY.FRACTION }), '1/3');
  assert.equal(fmtNum(9.8, { policy: PRECISION_POLICY.SIGNIFICANT_FIGURES, sigFigs: 3 }), '9.80');
  assert.equal(fmtNum(5, { policy: PRECISION_POLICY.EXACT }), '5');

  assert.equal(fmtDecimal(-0, 2), '0.00');
  assert.equal(fmtDecimal(-1e-14, 2), '0.00');
  assert.equal(fmtDecimal(1.005, 2), '1.01');
  assert.equal(fmtDecimal(3.1, 2), '3.10');

  assert.equal(fmtSigFig(1234, 3), '1230');
  assert.equal(fmtSigFig(0.004567, 3), '0.00457');
  assert.equal(fmtSigFig(-9.8, 3), '-9.80');
  assert.equal(fmtSigFig(0, 3), '0');

  assert.equal(fmtFraction(0.125), '1/8');
  assert.equal(fmtFraction(-2 / 3), '-2/3');
  assert.equal(fmtFraction(1.5), '3/2');
  assert.equal(fmtFraction(-4), '-4');
  assert.equal(fmtFraction(Math.SQRT2), '1.4142');
});

// MAT-003: Equation formatters & degenerate a = 0 display
defineTest('MAT-003', 'Equation formatters (general line, slope-intercept, quadratic vertex)', () => {
  assert.equal(formatLinearGeneral(2, -1, 3), '2x − y + 3 = 0');
  assert.equal(formatLinearGeneral(1, -1, 0), 'x − y = 0');
  assert.equal(formatLinearGeneral(1, 0, -3), 'x − 3 = 0');
  assert.equal(formatLinearGeneral(0, 1, -5), 'y − 5 = 0');
  assert.equal(formatLinearGeneral(0, 0, 4), 'invalid');

  assert.equal(formatSlopeIntercept(1, 2), 'y = x + 2');
  assert.equal(formatSlopeIntercept(-1, -3), 'y = −x − 3');
  assert.equal(formatSlopeIntercept(0, 5), 'y = 5');
  assert.equal(formatSlopeIntercept(null, null, { x0: 3 }), 'x = 3');

  assert.equal(formatQuadraticVertex(2, 3, -2), 'y = 2(x − 3)² − 2');
  assert.equal(formatQuadraticVertex(-2, -3, 7), 'y = −2(x + 3)² + 7');
  assert.equal(formatQuadraticVertex(1, 0, 0), 'y = x²');
  assert.equal(formatQuadraticVertex(0, 2, 5), 'y = 5');
});

// MAT-004: solvePlans practical intersection & cheaper plan comparisons
defineTest('MAT-004', 'solvePlans default tariff plans & valid practical intersection', () => {
  const at5 = solvePlans(100, 400, 60, 5);
  assert.equal(at5.yA, 500);
  assert.equal(at5.yB, 700);
  assert.equal(at5.diff, -200);
  assert.equal(at5.cheaper, 'A');
  assert.equal(at5.domainValid, true);
  assert.equal(at5.intersection.x, 10);
  assert.equal(at5.intersection.y, 1000);
  assert.equal(at5.intersection.classification, 'valid_practical');

  const at10 = solvePlans(100, 400, 60, 10);
  assert.equal(at10.yA, 1000);
  assert.equal(at10.yB, 1000);
  assert.equal(at10.diff, 0);
  assert.equal(at10.cheaper, 'tie');

  const at15 = solvePlans(100, 400, 60, 15);
  assert.equal(at15.cheaper, 'B');
  assert.equal(at15.diff, 200);
});

// MAT-005: solvePlans negative practical domain & algebraic-only intersection
defineTest('MAT-005', 'solvePlans practical domain x >= 0 vs negative algebraic intersection', () => {
  const negUsage = solvePlans(100, 400, 60, -2);
  assert.equal(negUsage.domainValid, false);
  assert.equal(negUsage.yA, -200);
  assert.equal(negUsage.yB, 280);

  // 60x = 400 + 100x -> x = -10, y = -600 (negative algebraic only)
  const negIx = solvePlans(60, 400, 100, 5);
  assert.equal(negIx.domainValid, true);
  assert.equal(negIx.intersection.x, -10);
  assert.equal(negIx.intersection.y, -600);
  assert.equal(negIx.intersection.classification, 'negative_algebraic_only');
});

// MAT-006: solvePlans parallel & coincident tariffs
defineTest('MAT-006', 'solvePlans parallel and coincident lines', () => {
  const par = solvePlans(100, 400, 100, 3);
  assert.equal(par.cheaper, 'A');
  assert.equal(par.intersection.x, null);
  assert.equal(par.intersection.y, null);
  assert.equal(par.intersection.classification, 'parallel');

  const co = solvePlans(100, 0, 100, 3);
  assert.equal(co.cheaper, 'tie');
  assert.equal(co.intersection.x, null);
  assert.equal(co.intersection.y, null);
  assert.equal(co.intersection.classification, 'coincident');
});

// MAT-007: General-form lines from points, slope-intercept, and verticalLine
defineTest('MAT-007', 'lineGeneralFromPoints, verticalLine, coincident & horizontal guards', () => {
  const same = lineGeneralFromPoints({ x: 2, y: 3 }, { x: 2, y: 3 });
  assert.equal(same.valid, false);

  const vert = lineGeneralFromPoints({ x: 3, y: -2 }, { x: 3, y: 5 });
  assert.equal(vert.valid, true);
  assert.equal(vert.B, 0);
  assert.equal(vert.slope, null);
  assert.equal(vert.isVertical, true);
  assert.equal(vert.xIntercept, 3);

  const v2 = verticalLine(-4);
  assert.equal(v2.valid, true);
  assert.equal(v2.A, 1);
  assert.equal(v2.B, 0);
  assert.equal(v2.C, 4);
  assert.equal(v2.slope, null);

  const horiz = lineGeneralFromPoints({ x: -1, y: 4 }, { x: 5, y: 4 });
  assert.equal(horiz.valid, true);
  assert.equal(horiz.A, 0);
  assert.equal(horiz.slope, 0);
  assert.equal(horiz.isHorizontal, true);
  assert.equal(horiz.yIntercept, 4);

  const si = lineGeneralFromSlopeIntercept(0.5, 1);
  assert.equal(si.valid, true);
  approx(si.slope, 0.5);
  approx(si.yIntercept, 1);
});

// MAT-008: classifyGeneralLines unique intersection & perpendicularity (incl. vertical ⊥ horizontal)
defineTest('MAT-008', 'classifyGeneralLines unique intersection & perpendicularity (A1*A2+B1*B2===0)', () => {
  const L1 = lineGeneralFromSlopeIntercept(0.5, 1);
  const L2 = lineGeneralFromSlopeIntercept(-2, 4);
  const res = classifyGeneralLines(L1, L2);
  assert.equal(res.classification, 'unique');
  assert.equal(res.solutionCount, 1);
  assert.equal(res.perpendicular, true);
  // 0.5x + 1 = -2x + 4 => 2.5x = 3 => x = 1.2, y = 1.6
  approx(res.intersection.x, 1.2);
  approx(res.intersection.y, 1.6);

  // Horizontal y = -2 perpendicular to vertical x = 3
  const H = lineGeneralFromSlopeIntercept(0, -2);
  const V = verticalLine(3);
  const hv = classifyGeneralLines(H, V);
  assert.equal(hv.classification, 'unique');
  assert.equal(hv.solutionCount, 1);
  assert.equal(hv.perpendicular, true);
  approx(hv.intersection.x, 3);
  approx(hv.intersection.y, -2);

  // Misconception check: m1 = 0.5, m2 = -0.5 is NOT perpendicular
  const L3 = lineGeneralFromSlopeIntercept(-0.5, 1);
  const nonPerp = classifyGeneralLines(L1, L3);
  assert.equal(nonPerp.classification, 'unique');
  assert.equal(nonPerp.perpendicular, false);
});

// MAT-009: classifyGeneralLines parallel vs coincident (incl. vertical & scaled equations)
defineTest('MAT-009', 'classifyGeneralLines parallel vs coincident classification', () => {
  const co = classifyGeneralLines(
    { A: 2, B: 3, C: -6 },
    { A: 4, B: 6, C: -12 }
  );
  assert.equal(co.classification, 'coincident');
  assert.equal(co.solutionCount, 'infinite');
  assert.equal(co.intersection, null);
  assert.equal(co.perpendicular, false);

  const par = classifyGeneralLines(
    { A: 2, B: 3, C: -5 },
    { A: 4, B: 6, C: -12 }
  );
  assert.equal(par.classification, 'parallel');
  assert.equal(par.solutionCount, 0);
  assert.equal(par.intersection, null);

  const parVert = classifyGeneralLines(verticalLine(2), verticalLine(5));
  assert.equal(parVert.classification, 'parallel');
  assert.equal(parVert.solutionCount, 0);
});

// MAT-010: analyzeGarden practical domain vs boundary vs algebraic extension
defineTest('MAT-010', 'analyzeGarden domainStatus, dimensions, and completing-the-square', () => {
  const opt = analyzeGarden(24, 6);
  assert.equal(opt.width, 6);
  assert.equal(opt.length, 12);
  assert.equal(opt.area, 72);
  assert.equal(opt.domainStatus, 'valid');
  assert.deepEqual(opt.vertex, { x: 6, y: 72 });
  assert.deepEqual(opt.completedSquare, { a: -2, h: 6, k: 72 });

  const b0 = analyzeGarden(24, 0);
  assert.equal(b0.domainStatus, 'boundary_zero');
  assert.equal(b0.area, 0);

  const b12 = analyzeGarden(24, 12);
  assert.equal(b12.domainStatus, 'boundary_zero');
  assert.equal(b12.area, 0);

  const neg = analyzeGarden(24, -1);
  assert.equal(neg.domainStatus, 'out_of_domain');
  assert.equal(neg.area, -26);

  const over = analyzeGarden(24, 13);
  assert.equal(over.domainStatus, 'out_of_domain');
  assert.equal(over.area, -26);
});

// MAT-011: analyzeParabola & degenerate a = 0 guard (V1 Bug #3)
defineTest('MAT-011', 'analyzeParabola standard & degenerate a = 0 linear guard', () => {
  const p = analyzeParabola(-2, 2, 3);
  assert.equal(p.isQuadratic, true);
  assert.deepEqual(p.vertex, { x: 2, y: 3 });
  assert.equal(p.axisX, 2);
  assert.equal(p.opens, 'down');

  const up = analyzeParabola(0.5, -1, -4);
  assert.equal(up.isQuadratic, true);
  assert.equal(up.opens, 'up');

  const deg0 = analyzeParabola(0, 2, 3);
  assert.deepEqual(
    {
      isQuadratic: deg0.isQuadratic,
      kind: deg0.kind,
      yConst: deg0.yConst,
      vertex: deg0.vertex,
      axisX: deg0.axisX,
    },
    {
      isQuadratic: false,
      kind: 'linear_degenerate',
      yConst: 3,
      vertex: null,
      axisX: null,
    }
  );

  const degTiny = analyzeParabola(1e-12, 2, -5);
  assert.equal(degTiny.isQuadratic, false);
  assert.equal(degTiny.kind, 'linear_degenerate');
  assert.equal(degTiny.yConst, -5);
  assert.equal(degTiny.vertex, null);
  assert.equal(degTiny.axisX, null);
});

// MAT-012: solveQuadraticHorizontal discriminant & sorted roots
defineTest('MAT-012', 'solveQuadraticHorizontal discriminant cases (two, tangent, none) & precision', () => {
  const two = solveQuadraticHorizontal(1, -4, 3, 0);
  assert.equal(two.discriminant, 4);
  assert.equal(two.classification, 'two');
  assert.deepEqual(two.roots, [1, 3]);

  const tan = solveQuadraticHorizontal(1, -4, 3, -1);
  assert.equal(tan.discriminant, 0);
  assert.equal(tan.classification, 'tangent');
  assert.deepEqual(tan.roots, [2]);

  const none = solveQuadraticHorizontal(1, -4, 3, -2);
  assert.equal(none.discriminant, -4);
  assert.equal(none.classification, 'none');
  assert.deepEqual(none.roots, []);

  // Negative leading coefficient (garden A = -2x^2 + 24x, L = 64 -> x = 4, 8)
  const gardenCut = solveQuadraticHorizontal(-2, 24, 0, 64);
  assert.equal(gardenCut.classification, 'two');
  assert.deepEqual(gardenCut.roots, [4, 8]);

  // Near-tangent must NOT prematurely snap to tangent
  const nearTan = solveQuadraticHorizontal(1, -4, 3, -1 + 1e-5);
  assert.equal(nearTan.classification, 'two');
  assert.equal(nearTan.roots.length, 2);
});

// MAT-013: evalFunctionFamily supporting quad, abs, cubic, and asymmetric piecewise
defineTest('MAT-013', 'evalFunctionFamily quad, abs, cubic, and continuous asymmetric family', () => {
  assert.equal(evalFunctionFamily('quad', -3), 9);
  assert.equal(evalFunctionFamily('abs', -3), 3);
  assert.equal(evalFunctionFamily('cubic', -2), -2);
  assert.equal(evalFunctionFamily('cubic', 2), 2);

  for (const x of [-10, -3, -1, -0.25, 0, 0.25, 1, 4, 9]) {
    const val = evalFunctionFamily('asym', x);
    assert.ok(Number.isFinite(val), `asym(${x}) must be finite`);
  }
  // Exact values & continuity at sharp corner x = 0
  assert.equal(evalFunctionFamily('asym', -3), 0);
  assert.equal(evalFunctionFamily('asym', 0), 1.5);
  assert.equal(evalFunctionFamily('asym', 1), 3);
  assert.equal(evalFunctionFamily('asym', 4), 4.5);
  approx(evalFunctionFamily('asym', -1e-14), evalFunctionFamily('asym', 0), 1e-9, 'left continuity at 0');
  approx(evalFunctionFamily('asym', 1e-14), evalFunctionFamily('asym', 0), 1e-6, 'right continuity at 0');

  // Strict asymmetry: f(-x) != f(x) and f(-x) != -f(x)
  for (const x of [1, 2, 4]) {
    const fx = evalFunctionFamily('asym', x);
    const fnx = evalFunctionFamily('asym', -x);
    assert.ok(Math.abs(fnx - fx) > 1e-3, `asym must not be even at x=${x}`);
    assert.ok(Math.abs(fnx + fx) > 1e-3, `asym must not be odd at x=${x}`);
  }
});

// MAT-014: transformPoint P(x0, y0) -> P'(h + x0/b, a*y0 + k) & b = 0 guard (V1 Bug #6)
defineTest('MAT-014', 'transformPoint mapping P->P\', reflections, and b=0 guard', () => {
  const mapped = transformPoint(4, 3, { a: -2, b: 2, h: 1, k: 5 });
  assert.equal(mapped.valid, true);
  assert.equal(mapped.x, 3);
  assert.equal(mapped.y, -1);
  assert.equal(mapped.reflectX, true);
  assert.equal(mapped.reflectY, false);
  assert.equal(mapped.horizFactor, 0.5);

  // Verify mapped point lies on transformed asymmetric curve y = a*f(b*(x-h)) + k
  const x0 = 4;
  const y0 = evalFunctionFamily('asym', x0);
  const pPrime = transformPoint(x0, y0, { a: 1.5, b: -0.5, h: 2, k: -1 });
  assert.equal(pPrime.valid, true);
  assert.equal(pPrime.reflectX, false);
  assert.equal(pPrime.reflectY, true);
  assert.equal(pPrime.horizFactor, 2);
  approx(evalTransformedFamily('asym', pPrime.x, { a: 1.5, b: -0.5, h: 2, k: -1 }), pPrime.y);

  const zeroB = transformPoint(4, 3, { a: 2, b: 0, h: 1, k: 5 });
  assert.equal(zeroB.valid, false);
  assert.equal(zeroB.reason, 'zero_horizontal_scale');
});

// MAT-015: seqOrderTransforms transformation sequence non-commutativity
defineTest('MAT-015', 'seqOrderTransforms card-ordering puzzle non-commutativity', () => {
  const good1 = seqOrderTransforms(['r2', 'str2', 'up3']);
  assert.deepEqual({ a: good1.a, h: good1.h, k: good1.k }, { a: 2, h: 2, k: 3 });
  assert.equal(good1.matchesTarget223, true);

  const good2 = seqOrderTransforms(['str2', 'r2', 'up3']);
  assert.deepEqual({ a: good2.a, h: good2.h, k: good2.k }, { a: 2, h: 2, k: 3 });
  assert.equal(good2.matchesTarget223, true);

  const wrong = seqOrderTransforms(['r2', 'up3', 'str2']);
  assert.deepEqual({ a: wrong.a, h: wrong.h, k: wrong.k }, { a: 2, h: 2, k: 6 });
  assert.equal(wrong.matchesTarget223, false);
});

// MAT-016: validateLogPoint valid log-log and semi-log conversions
defineTest('MAT-016', 'validateLogPoint valid loglog & semilog points (bases 10 and 2)', () => {
  const p1 = validateLogPoint(9, 162, 10, 'loglog');
  assert.equal(p1.valid, true);
  approx(p1.u, Math.log10(9), 1e-12);
  approx(p1.v, Math.log10(162), 1e-12);

  // Check slope of log(2x^2) between x=1 and x=9 equals 2
  const p0 = validateLogPoint(1, 2, 10, 'loglog');
  const slope = (p1.v - p0.v) / (p1.u - p0.u);
  approx(slope, 2, 1e-12);

  // Base 2 exact values
  const b2 = validateLogPoint(8, 2048, 2, 'loglog');
  assert.equal(b2.valid, true);
  assert.equal(b2.u, 3);
  assert.equal(b2.v, 11);

  // Semi-log permits x <= 0 as long as y > 0
  const semi = validateLogPoint(-2, 100, 10, 'semilog');
  assert.equal(semi.valid, true);
  assert.equal(semi.u, -2);
  assert.equal(semi.v, 2);
});

// MAT-017: validateLogPoint domain rejections (never coerce invalid log to 0)
defineTest('MAT-017', 'validateLogPoint domain guards (base<=0, base=1, y<=0, x<=0)', () => {
  const badCases = [
    validateLogPoint(2, 4, 0, 'loglog'),
    validateLogPoint(2, 4, -2, 'semilog'),
    validateLogPoint(2, 4, 1, 'loglog'),
    validateLogPoint(2, 0, 10, 'semilog'),
    validateLogPoint(2, -5, 10, 'loglog'),
    validateLogPoint(0, 4, 10, 'loglog'),
    validateLogPoint(-3, 4, 10, 'loglog'),
  ];
  for (const res of badCases) {
    assert.equal(res.valid, false, `Expected invalid for reason ${res.reason}`);
    assert.equal(res.u, null, 'Must never coerce invalid u to 0');
    assert.equal(res.v, null, 'Must never coerce invalid v to 0');
    assert.ok(typeof res.reason === 'string' && res.reason.length > 0);
  }
});

// MAT-018: evaluateLocus('bisector', ...) free dragging & coincident guard (V1 Bug #2)
defineTest('MAT-018', 'evaluateLocus bisector free point exploration & coincident A=B guard', () => {
  const A = { x: 0, y: 0 };
  const B = { x: 6, y: 0 };

  const on = evaluateLocus('bisector', { x: 3, y: 4 }, { A, B });
  assert.equal(on.valid, true);
  assert.equal(on.wholePlane, false);
  approx(on.PA, 5);
  approx(on.PB, 5);
  approx(on.diff, 0);
  assert.equal(on.onLocus, true);
  assert.equal(on.line.A, 1);
  assert.equal(on.line.B, 0);
  assert.equal(on.line.C, -3);

  // Off-locus point proves P is NOT locked onto x = 3
  const off = evaluateLocus('bisector', { x: 1, y: 4 }, { A, B });
  assert.equal(off.valid, true);
  approx(off.PA, Math.hypot(1, 4));
  approx(off.PB, Math.hypot(5, 4));
  assert.ok(off.diff > 2);
  assert.equal(off.onLocus, false);

  // Diagonal bisector check: A=(0,0), B=(4,4) -> x + y - 4 = 0
  const diag = evaluateLocus('bisector', { x: 1, y: 3 }, { A: { x: 0, y: 0 }, B: { x: 4, y: 4 } });
  assert.equal(diag.valid, true);
  assert.equal(diag.onLocus, true);
  approx(diag.line.A * 1 + diag.line.B * 3 + diag.line.C, 0);

  // Coincident A = B guard
  const coin = evaluateLocus('bisector', { x: 2, y: 5 }, { A: { x: 2, y: 2 }, B: { x: 2, y: 2 } });
  assert.equal(coin.valid, false);
  assert.equal(coin.wholePlane, true);
  assert.equal(coin.reason, 'coincident_fixed_points');
});

// MAT-019: evaluateLocus('circle') & evaluateLocus('angle') BOTH perpendicular bisectors (V1 Bug #2)
defineTest('MAT-019', 'evaluateLocus circle & BOTH perpendicular angle bisectors', () => {
  const cOn = evaluateLocus('circle', { x: 0, y: 3 }, { A: { x: 0, y: 0 }, r: 3 });
  assert.equal(cOn.valid, true);
  assert.equal(cOn.onLocus, true);
  approx(cOn.PA, 3);
  approx(cOn.diff, 0);

  const cOff = evaluateLocus('circle', { x: 4, y: 3 }, { A: { x: 0, y: 0 }, r: 3 });
  assert.equal(cOff.onLocus, false);
  approx(cOff.PA, 5);
  approx(cOff.diff, 2);

  const cBad = evaluateLocus('circle', { x: 0, y: 0 }, { A: { x: 0, y: 0 }, r: 0 });
  assert.equal(cBad.valid, false);

  const ang1 = evaluateLocus('angle', { x: 3, y: 3 });
  assert.equal(ang1.valid, true);
  assert.equal(ang1.lines.length, 2, 'Must return BOTH angle bisectors');
  assert.equal(ang1.lines[0].A, 1);
  assert.equal(ang1.lines[0].B, -1);
  assert.equal(ang1.lines[0].C, 0);
  assert.equal(ang1.lines[0].label, 'y = x');
  approx(Math.hypot(ang1.lines[0].dir.x, ang1.lines[0].dir.y), 1, 1e-9);
  assert.equal(ang1.lines[1].A, 1);
  assert.equal(ang1.lines[1].B, 1);
  assert.equal(ang1.lines[1].C, 0);
  assert.equal(ang1.lines[1].label, 'y = -x');
  approx(Math.hypot(ang1.lines[1].dir.x, ang1.lines[1].dir.y), 1, 1e-9);
  const perpCheck = classifyGeneralLines(ang1.lines[0], ang1.lines[1]);
  assert.equal(perpCheck.perpendicular, true);
  assert.equal(ang1.onLocus, true);

  // Point on second bisector y = -x MUST also satisfy |x| = |y|
  const ang2 = evaluateLocus('angle', { x: -3, y: 3 });
  assert.equal(ang2.d1, 3);
  assert.equal(ang2.d2, 3);
  assert.equal(ang2.diff, 0);
  assert.equal(ang2.onLocus, true);

  const angOff = evaluateLocus('angle', { x: 1, y: 4 });
  assert.equal(angOff.diff, 3);
  assert.equal(angOff.onLocus, false);

  // Generalized intersecting lines (3x - 4y = 0 and 4x + 3y = 0) -> bisectors 7x - y = 0 and x + 7y = 0
  const genAng1 = evaluateLocus('angle', { x: 7, y: -1 }, {
    L1: { A: 3, B: -4, C: 0 },
    L2: { A: 4, B: 3, C: 0 },
    tol: 1e-9,
  });
  assert.equal(genAng1.lines.length, 2);
  assert.equal(classifyGeneralLines(genAng1.lines[0], genAng1.lines[1]).perpendicular, true);
  assert.equal(genAng1.onLocus, true);
  approx(genAng1.d1, 5);
  approx(genAng1.d2, 5);

  const genAng2 = evaluateLocus('angle', { x: 1, y: 7 }, {
    L1: { A: 3, B: -4, C: 0 },
    L2: { A: 4, B: 3, C: 0 },
    tol: 1e-9,
  });
  assert.equal(genAng2.onLocus, true);
  approx(genAng2.d1, 5);
  approx(genAng2.d2, 5);
});

// MAT-020: analyzeGeneralCircle leading coefficient k != 1 & k = 0 guard
defineTest('MAT-020', 'analyzeGeneralCircle divides leading coeff k & guards k = 0', () => {
  // 2x^2 + 2y^2 - 8x + 12y - 10 = 0 => (x - 2)^2 + (y + 3)^2 = 18
  const c = analyzeGeneralCircle(-8, 12, -10, 2);
  assert.equal(c.valid, true);
  assert.equal(c.d, -4);
  assert.equal(c.e, 6);
  assert.equal(c.f, -5);
  assert.deepEqual(c.center, { x: 2, y: -3 });
  assert.equal(c.q, 18);
  assert.equal(c.status, 'real_circle');
  approx(c.r, Math.sqrt(18));

  const badK = analyzeGeneralCircle(-8, 12, -10, 0);
  assert.equal(badK.valid, false);
  assert.equal(badK.reason, 'zero_leading_coefficient');
});

// MAT-021: analyzeGeneralCircle 3-state r^2 > 0 vs r^2 = 0 vs r^2 < 0 (V1 Bug #4)
defineTest('MAT-021', 'analyzeGeneralCircle separates real_circle, point_circle (r^2=0), no_real_locus (r^2<0)', () => {
  // (x - 3)^2 + (y - 4)^2 = 25 - F => x^2 + y^2 - 6x - 8y + F = 0
  const realC = analyzeGeneralCircle(-6, -8, 0, 1);
  assert.equal(realC.status, 'real_circle');
  assert.equal(realC.q, 25);
  assert.equal(realC.r, 5);
  assert.deepEqual(realC.center, { x: 3, y: 4 });

  const pointC = analyzeGeneralCircle(-6, -8, 25, 1);
  assert.equal(pointC.status, 'point_circle');
  assert.equal(pointC.q, 0);
  assert.equal(pointC.r, 0);
  assert.deepEqual(pointC.center, { x: 3, y: 4 });

  const emptyC = analyzeGeneralCircle(-6, -8, 30, 1);
  assert.equal(emptyC.status, 'no_real_locus');
  assert.equal(emptyC.q, -5);
  assert.equal(emptyC.r, null);
});

// MAT-022: intersectCircleGeneralLine secant, tangent, exterior & d vs discriminant agreement
defineTest('MAT-022', 'intersectCircleGeneralLine secant, tangent, exterior & d/discriminant agreement', () => {
  const circle = { h: 0, k: 0, r: 5 };

  // Secant: y = x + 1 -> x - y + 1 = 0 -> (-4, -3) and (3, 4)
  const sec = intersectCircleGeneralLine(circle, lineGeneralFromSlopeIntercept(1, 1));
  assert.equal(sec.relation, 'secant');
  assert.equal(sec.distanceAgreement, true);
  assert.ok(sec.d < 5 && sec.discriminant > 0);
  assert.equal(sec.points.length, 2);
  approx(sec.points[0].x, -4);
  approx(sec.points[0].y, -3);
  approx(sec.points[1].x, 3);
  approx(sec.points[1].y, 4);

  // Tangent: y = x + sqrt(50)
  const tan = intersectCircleGeneralLine(circle, lineGeneralFromSlopeIntercept(1, Math.sqrt(50)));
  assert.equal(tan.relation, 'tangent');
  assert.equal(tan.distanceAgreement, true);
  approx(tan.d, 5);
  assert.equal(tan.discriminant, 0);
  assert.equal(tan.points.length, 1);
  approx(tan.points[0].x, -5 / Math.SQRT2);
  approx(tan.points[0].y, 5 / Math.SQRT2);

  // Exterior: y = x + 8
  const ext = intersectCircleGeneralLine(circle, lineGeneralFromSlopeIntercept(1, 8));
  assert.equal(ext.relation, 'exterior');
  assert.equal(ext.distanceAgreement, true);
  assert.ok(ext.d > 5 && ext.discriminant < 0);
  assert.equal(ext.points.length, 0);
});

// MAT-023: intersectCircleGeneralLine vertical (B=0) & horizontal (A=0) tangents/secants
defineTest('MAT-023', 'intersectCircleGeneralLine vertical (B=0) and horizontal (A=0) lines', () => {
  const circle = { h: 0, k: 0, r: 5 };

  const vTan = intersectCircleGeneralLine(circle, verticalLine(5));
  assert.equal(vTan.relation, 'tangent');
  assert.equal(vTan.distanceAgreement, true);
  assert.equal(vTan.points.length, 1);
  approx(vTan.points[0].x, 5);
  approx(vTan.points[0].y, 0);

  const vSec = intersectCircleGeneralLine(circle, verticalLine(3));
  assert.equal(vSec.relation, 'secant');
  assert.equal(vSec.distanceAgreement, true);
  assert.equal(vSec.points.length, 2);
  approx(vSec.points[0].x, 3);
  approx(vSec.points[0].y, -4);
  approx(vSec.points[1].x, 3);
  approx(vSec.points[1].y, 4);

  const hTan = intersectCircleGeneralLine(circle, lineGeneralFromSlopeIntercept(0, -5));
  assert.equal(hTan.relation, 'tangent');
  assert.equal(hTan.distanceAgreement, true);
  assert.equal(hTan.points.length, 1);
  approx(hTan.points[0].x, 0);
  approx(hTan.points[0].y, -5);

  const hExt = intersectCircleGeneralLine(circle, lineGeneralFromSlopeIntercept(0, 6));
  assert.equal(hExt.relation, 'exterior');
  assert.equal(hExt.distanceAgreement, true);
  assert.equal(hExt.points.length, 0);

  // Off-center circle (x - 3)^2 + (y - 4)^2 = 25 with vertical tangent x = 8 & horizontal tangent y = -1
  const offC = { h: 3, k: 4, r: 5 };
  const ovTan = intersectCircleGeneralLine(offC, verticalLine(8));
  assert.equal(ovTan.relation, 'tangent');
  assert.equal(ovTan.distanceAgreement, true);
  approx(ovTan.points[0].x, 8);
  approx(ovTan.points[0].y, 4);

  const ohTan = intersectCircleGeneralLine(offC, lineGeneralFromSlopeIntercept(0, -1));
  assert.equal(ohTan.relation, 'tangent');
  assert.equal(ohTan.distanceAgreement, true);
  approx(ohTan.points[0].x, 3);
  approx(ohTan.points[0].y, -1);
});

// MAT-024: analyzeTriangleCentres 6-8-10 right triangle exact O, I, G, H, R, r
defineTest('MAT-024', 'analyzeTriangleCentres exact O, I, G, H, R, r on 6-8-10 right triangle', () => {
  const res = analyzeTriangleCentres({ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 0, y: 8 });
  assert.equal(res.valid, true);
  assert.equal(res.triangleType, 'right');
  approx(res.O.x, 3);
  approx(res.O.y, 4);
  approx(res.R, 5);
  approx(res.H.x, 0);
  approx(res.H.y, 0);
  approx(res.G.x, 2);
  approx(res.G.y, 8 / 3);
  approx(res.I.x, 2);
  approx(res.I.y, 2);
  approx(res.r, 2);
  assert.deepEqual(res.outside, { O: false, H: false, I: false, G: false });
  assert.equal(res.onBoundary.O, true);
  assert.equal(res.onBoundary.H, true);
});

// MAT-025: analyzeTriangleCentres obtuse triangle pushes BOTH O & H outside (V1 Bug #5)
defineTest('MAT-025', 'analyzeTriangleCentres obtuse triangle marks BOTH O and H outside, I and G inside', () => {
  const obtuseCases = [
    [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: -2, y: 2 }],
    [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 1, y: 2 }],
    [{ x: -3, y: 0 }, { x: 3, y: 0 }, { x: 0.2, y: 1.5 }],
  ];
  for (const [A, B, C] of obtuseCases) {
    const res = analyzeTriangleCentres(A, B, C);
    assert.equal(res.valid, true);
    assert.equal(res.triangleType, 'obtuse');
    assert.equal(res.outside.O, true, 'Circumcentre O MUST be outside obtuse triangle');
    assert.equal(res.outside.H, true, 'Orthocentre H MUST be outside obtuse triangle');
    assert.equal(res.outside.I, false, 'Incentre I MUST stay inside');
    assert.equal(res.outside.G, false, 'Centroid G MUST stay inside');
  }
});

// MAT-026: analyzeTriangleCentres Euler line OG:GH = 1:2 & equilateral collapse (V1 Bug #5)
defineTest('MAT-026', 'analyzeTriangleCentres Euler line (H=3G-2O, 1:2) vs equilateral collapse', () => {
  const scalene = analyzeTriangleCentres({ x: 0, y: 0 }, { x: 7, y: 0 }, { x: 2, y: 5 });
  assert.equal(scalene.valid, true);
  assert.equal(scalene.isEquilateral, false);
  assert.equal(scalene.eulerLineValid, true);
  assert.equal(scalene.ogToGhRatio, '1:2');
  approx(scalene.H.x, 3 * scalene.G.x - 2 * scalene.O.x, 1e-12);
  approx(scalene.H.y, 3 * scalene.G.y - 2 * scalene.O.y, 1e-12);
  const og = Math.hypot(scalene.G.x - scalene.O.x, scalene.G.y - scalene.O.y);
  const gh = Math.hypot(scalene.H.x - scalene.G.x, scalene.H.y - scalene.G.y);
  approx(og / gh, 0.5, 1e-12, 'OG / GH ratio must equal 0.5');

  const eq = analyzeTriangleCentres({ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 3, y: 3 * Math.sqrt(3) });
  assert.equal(eq.valid, true);
  assert.equal(eq.triangleType, 'acute');
  assert.equal(eq.isEquilateral, true);
  assert.equal(eq.eulerLineValid, false);
  assert.equal(eq.ogToGhRatio, null);
  approx(eq.O.x, eq.H.x, 1e-9);
  approx(eq.O.y, eq.H.y, 1e-9);
  approx(eq.O.x, eq.I.x, 1e-9);
  approx(eq.O.y, eq.G.y, 1e-9);
});

// MAT-027: analyzeTriangleCentres collinear & near-collinear detection
defineTest('MAT-027', 'analyzeTriangleCentres collinear & near-collinear flags', () => {
  const col = analyzeTriangleCentres({ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 5, y: 5 });
  assert.equal(col.valid, false);
  assert.equal(col.reason, 'collinear');

  const near = analyzeTriangleCentres({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 0.05 });
  assert.equal(near.valid, true);
  assert.equal(near.nearCollinear, true);
  assert.ok(near.angles.minAngleDeg < 2 || near.angles.maxAngleDeg > 176);
});

// MAT-028: Full internal precision invariant (no premature rounding)
defineTest('MAT-028', 'Full internal IEEE-754 precision preserved across circle & quadratic solvers', () => {
  const circle = { h: 1.234567, k: -0.987654, r: 5.5 };
  const line = lineGeneralFromSlopeIntercept(0.75, 1.111111);
  const res = intersectCircleGeneralLine(circle, line);
  assert.equal(res.relation, 'secant');
  for (const pt of res.points) {
    const circleErr = Math.abs(Math.hypot(pt.x - circle.h, pt.y - circle.k) - circle.r);
    const lineErr = Math.abs(line.A * pt.x + line.B * pt.y + line.C) / Math.hypot(line.A, line.B);
    assert.ok(circleErr < 1e-12, `Premature rounding detected in circle residual: ${circleErr}`);
    assert.ok(lineErr < 1e-12, `Premature rounding detected in line residual: ${lineErr}`);
  }
});

// MAT-029: checkAspectEqual equal-aspect geometric plot guard (MAT-029)
defineTest('MAT-029', 'checkAspectEqual equal-aspect sx === sy enforcement', () => {
  assert.equal(checkAspectEqual(50, 50), true);
  assert.equal(checkAspectEqual(42.5, 42.5 + 1e-8), true);
  assert.equal(checkAspectEqual(50, 62), false);
  assert.equal(checkAspectEqual(0, 0), false);
  assert.equal(checkAspectEqual(-50, -50), false);
  assert.equal(checkAspectEqual(NaN, 50), false);
});

// MAT-030: Cross-module SSOT consistency with QUIZ_BANK in mathmapBridge.js
defineTest('MAT-030', 'SSOT engine answers QUIZ_BANK items consistently without hardcoding', () => {
  assert.equal(QUIZ_BANK.length, 24);

  // Q1: 2x - y + 3 = 0 perp to x + 2y - 4 = 0
  const q1 = classifyGeneralLines({ A: 2, B: -1, C: 3 }, { A: 1, B: 2, C: -4 });
  assert.equal(q1.perpendicular, true);
  const q1Trap = classifyGeneralLines({ A: 2, B: -1, C: 3 }, { A: 2, B: 1, C: -1 });
  assert.equal(q1Trap.perpendicular, false);

  // Q2: ax + 3y - 6 = 0 & 4x + 6y - 12 = 0 coincident => a = 2
  assert.equal(classifyGeneralLines({ A: 2, B: 3, C: -6 }, { A: 4, B: 6, C: -12 }).classification, 'coincident');
  assert.equal(classifyGeneralLines({ A: 1, B: 3, C: -6 }, { A: 4, B: 6, C: -12 }).classification, 'unique');

  // Q3: y = -2(x + 3)^2 + 7 => vertex (-3, 7), opens down
  const q3 = analyzeParabola(-2, -3, 7);
  assert.deepEqual(q3.vertex, { x: -3, y: 7 });
  assert.equal(q3.opens, 'down');

  // Q4: f(2(x - 3)) => h = 3, b = 2 => horizFactor = 0.5, right shift 3
  const q4 = transformPoint(4, 10, { a: 1, b: 2, h: 3, k: 0 });
  assert.equal(q4.horizFactor, 0.5);
  assert.equal(q4.x, 5); // 3 + 4/2

  // Q5: log2 y = 3 log2 x + 2 => y = 4 x^3 (at x=8, y=4*512=2048 => v=3*3+2=11)
  const q5 = validateLogPoint(8, 2048, 2, 'loglog');
  assert.equal(q5.valid, true);
  approx(q5.v, 3 * q5.u + 2, 1e-12);

  // Q7: 2x^2 + 2y^2 - 8x + 12y - 10 = 0 => center (2, -3)
  const q7 = analyzeGeneralCircle(-8, 12, -10, 2);
  assert.deepEqual(q7.center, { x: 2, y: -3 });

  // Q11: M(5,7), N(6,8), PM = MN = sqrt(2) => circle (x-5)^2 + (y-7)^2 = 2
  const q11 = evaluateLocus('circle', { x: 6, y: 8 }, { A: { x: 5, y: 7 }, r: Math.SQRT2, tol: 1e-9 });
  assert.equal(q11.onLocus, true);
});

// MAT-031: formatGeneralCircle formatting & leading coefficient preservation
defineTest('MAT-031', 'formatGeneralCircle formats k=1 and k=2 equations cleanly without double signs', () => {
  assert.equal(formatGeneralCircle(1, -6, -8, 0), 'x² + y² − 6x − 8y = 0');
  assert.equal(formatGeneralCircle(2, -8, 12, -10), '2x² + 2y² − 8x + 12y − 10 = 0');
  assert.equal(formatGeneralCircle(1, 0, -4, 4), 'x² + y² − 4y + 4 = 0');
});

// MAT-032: perpendicularThroughPoint oblique, horizontal, vertical & invalid guards
defineTest('MAT-032', 'perpendicularThroughPoint handles oblique, horizontal, vertical lines cleanly', () => {
  const ob = perpendicularThroughPoint({ A: 2, B: -1, C: 3, valid: true }, { x: 1, y: 5 });
  assert.equal(ob.valid, true);
  assert.equal(classifyGeneralLines({ A: 2, B: -1, C: 3 }, ob).perpendicular, true);
  approx(ob.A * 1 + ob.B * 5 + ob.C, 0);

  const hv = perpendicularThroughPoint({ A: 0, B: 1, C: -2, valid: true }, { x: 3, y: 4 });
  assert.equal(hv.isVertical, true);
  approx(hv.xIntercept, 3);

  const vv = perpendicularThroughPoint({ A: 1, B: 0, C: -3, valid: true }, { x: 3, y: 4 });
  assert.equal(vv.isHorizontal, true);
  approx(vv.yIntercept, 4);

  const inv = perpendicularThroughPoint({ A: 0, B: 0, C: 1 }, { x: 0, y: 0 });
  assert.equal(inv.valid, false);
});

// MAT-033: evaluateLocus('parallel', ...) pair of parallel lines & non-positive distance guard
defineTest('MAT-033', 'evaluateLocus parallel produces pair of equidistant parallel lines and rejects d<=0', () => {
  const bad = evaluateLocus('parallel', { x: 2, y: 4 }, { L: { A: 0, B: 1, C: -2 }, d: 0 });
  assert.equal(bad.valid, false);
  assert.equal(bad.reason, 'nonpositive_distance');

  const onUpper = evaluateLocus('parallel', { x: 1, y: 4 }, { L: { A: 0, B: 1, C: -2 }, d: 2, tol: 0.1 });
  assert.equal(onUpper.valid, true);
  assert.equal(onUpper.lines.length, 2);
  assert.equal(onUpper.onLocus, true);
  approx(onUpper.dist, 2);

  const labels = onUpper.lines.map((l) => l.label).sort();
  assert.deepEqual(labels, ['y = 0', 'y = 4']);

  const onLower = evaluateLocus('parallel', { x: 5, y: 0 }, { L: { A: 0, B: 1, C: -2 }, d: 2, tol: 0.1 });
  assert.equal(onLower.onLocus, true);
});

// MAT-034: analyzeLogDataset power vs exponential & x=0 guard on log-log
defineTest('MAT-034', 'analyzeLogDataset verifies semi-log vs log-log linearization and x=0 domain guard', () => {
  const expSemi = analyzeLogDataset('exp', 10, 'lin', 'log');
  assert.equal(expSemi.isLinearized, true);
  assert.equal(expSemi.validPoints.length, 4);
  assert.equal(expSemi.invalidPoints.length, 0);
  approx(expSemi.expectedSlope, Math.log10(2), 1e-12);
  approx(expSemi.expectedIntercept, Math.log10(3), 1e-12);

  const expLogLog = analyzeLogDataset('exp', 10, 'log', 'log');
  assert.equal(expLogLog.isLinearized, false);
  assert.equal(expLogLog.validPoints.length, 3);
  assert.equal(expLogLog.invalidPoints.length, 1);
  assert.equal(expLogLog.invalidPoints[0].x, 0);
  assert.equal(expLogLog.invalidPoints[0].reason, 'nonpositive_x');

  const powBase2 = analyzeLogDataset('power', 2, 'log', 'log');
  assert.equal(powBase2.isLinearized, true);
  approx(powBase2.expectedSlope, 2, 1e-12);
  approx(powBase2.expectedIntercept, 1, 1e-12);
});

// MAT-035: SSOT verification for new HKDSE Quiz questions q12-q15
defineTest('MAT-035', 'SSOT engine verifies HKDSE quiz items q12-q15 without hardcoding', () => {
  // Q12: 60x = 200 + 100x => x = -5 < 0 (negative algebraic only)
  const q12 = solvePlans(60, 200, 100, 5);
  assert.equal(q12.intersection.classification, 'negative_algebraic_only');
  approx(q12.intersection.x, -5);

  // Q13: y = 3 * 2^x on log10 y vs x
  const q13 = analyzeLogDataset('exp', 10, 'lin', 'log');
  assert.equal(q13.isLinearized, true);
  approx(q13.expectedSlope, Math.log10(2));
  approx(q13.expectedIntercept, Math.log10(3));

  // Q14: distance 2 from y = 2
  const q14 = evaluateLocus('parallel', { x: 0, y: 0 }, { L: { A: 0, B: 1, C: -2 }, d: 2, tol: 1e-9 });
  assert.equal(q14.onLocus, true);
  assert.equal(q14.lines.length, 2);

  // Q15: x^2 + y^2 = 25 tangent to x = 5 at (5, 0)
  const q15 = intersectCircleGeneralLine({ h: 0, k: 0, r: 5 }, verticalLine(5));
  assert.equal(q15.relation, 'tangent');
  assert.equal(q15.points.length, 1);
  approx(q15.points[0].x, 5);
  approx(q15.points[0].y, 0);
});

// MAT-036: footOfPerpendicular oblique, horizontal, obtuse extension & degenerate guards
defineTest('MAT-036', 'footOfPerpendicular computes exact perpendicular feet and onSegment flags', () => {
  const f1 = footOfPerpendicular({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 6, y: 0 });
  assert.equal(f1.valid, true);
  approx(f1.x, 3);
  approx(f1.y, 0);
  approx(f1.dist, 4);
  assert.equal(f1.onSegment, true);

  // Oblique segment AB from (0,0) to (4,4): foot of (4,0) is (2,2)
  const f2 = footOfPerpendicular({ x: 4, y: 0 }, { x: 0, y: 0 }, { x: 4, y: 4 });
  assert.equal(f2.valid, true);
  approx(f2.x, 2);
  approx(f2.y, 2);
  assert.equal(f2.onSegment, true);

  // Obtuse extension: C(-2.5, 5) onto AB (0,0)->(6,0) drops outside segment at x = -2.5
  const fOut = footOfPerpendicular({ x: -2.5, y: 5 }, { x: 0, y: 0 }, { x: 6, y: 0 });
  assert.equal(fOut.valid, true);
  approx(fOut.x, -2.5);
  approx(fOut.y, 0);
  assert.equal(fOut.onSegment, false);

  const fDeg = footOfPerpendicular({ x: 1, y: 1 }, { x: 2, y: 3 }, { x: 2, y: 3 });
  assert.equal(fDeg.valid, false);
  assert.equal(fDeg.reason, 'degenerate_segment');
});

// MAT-037: Triangle four centres verified with footOfPerpendicular (I equal dist r, H altitudes perpendicular)
defineTest('MAT-037', 'Triangle centres match footOfPerpendicular distances (I) and orthogonality (H)', () => {
  const A = { x: 0, y: 0 }, B = { x: 6, y: 0 }, C = { x: -2.5, y: 5 };
  const t = analyzeTriangleCentres(A, B, C);
  assert.equal(t.valid, true);
  assert.equal(t.triangleType, 'obtuse');

  for (const [P, Q] of [[A, B], [B, C], [C, A]]) {
    const fi = footOfPerpendicular(t.I, P, Q);
    assert.equal(fi.valid, true);
    approx(fi.dist, t.r, 1e-8, 'Incentre distance to side equals r');
    assert.equal(fi.onSegment, true);
  }

  const fA = footOfPerpendicular(A, B, C);
  const fB = footOfPerpendicular(B, A, C);
  const dotHA = (t.H.x - fA.x) * (C.x - B.x) + (t.H.y - fA.y) * (C.y - B.y);
  const dotHB = (t.H.x - fB.x) * (C.x - A.x) + (t.H.y - fB.y) * (C.y - A.y);
  approx(dotHA, 0, 1e-7, 'Altitude through A orthogonal to BC');
  approx(dotHB, 0, 1e-7, 'Altitude through B orthogonal to AC');
});

// MAT-038: buildDeepLink -> parseDeepLink lossless round-trip for V2.3 params
defineTest('MAT-038', 'buildDeepLink and parseDeepLink preserve preset, base, construct, selected, euler & speed', () => {
  const built = buildDeepLink({
    origin: 'https://www.unipluseducation.com',
    pathname: '/mathsmap/',
    sceneIdx: 8,
    beatIdx: 0,
    lang: 'en',
    teacher: true,
    theatre: false,
    paused: true,
    speed: 1.5,
    st: {
      activePreset: 's8-obtuse',
      phase: 'construct',
      active: 'H',
      constrStep: 4,
      euler: 0,
      selected: 3,
      base: 2,
    },
  });
  const url = new URL(built);
  const parsed = parseDeepLink(url.search, '', 10);
  assert.equal(parsed.sceneIdx, 8);
  assert.equal(parsed.beatIdx, 0);
  assert.equal(parsed.lang, 'en');
  assert.equal(parsed.preset, 's8-obtuse');
  assert.equal(parsed.teacher, true);
  assert.equal(parsed.paused, true);
  assert.equal(parsed.speed, 1.5);
  assert.equal(parsed.stateOverrides.phase, 'construct');
  assert.equal(parsed.stateOverrides.active, 'H');
  assert.equal(parsed.stateOverrides.constrStep, 4);
  assert.equal(parsed.stateOverrides.euler, 0);
  assert.equal(parsed.stateOverrides.selected, 3);
  assert.equal(parsed.stateOverrides.base, 2);

  // Invalid base like 7 coerces cleanly to 10; invalid speed ignored
  const badParsed = parseDeepLink('?base=7&speed=9&euler=2', '', 10);
  assert.equal(badParsed.stateOverrides.base, 10);
  assert.equal(badParsed.stateOverrides.euler, 1);
  assert.equal(badParsed.speed, null);
});

// MAT-039: QUIZ_BANK V3.1 HKDSE marking metadata completeness
defineTest('MAT-039', 'All 24 QUIZ_BANK items include F/NF level, marks, and bilingual markingPoints', () => {
  assert.equal(QUIZ_BANK.length, 24);
  for (const item of QUIZ_BANK) {
    assert.ok(item.level === 'F' || item.level === 'NF', `${item.id} invalid level`);
    assert.ok(typeof item.marks === 'string' && item.marks.length > 0, `${item.id} missing marks`);
    assert.ok(Array.isArray(item.markingPoints?.zh) && item.markingPoints.zh.length >= 1, `${item.id} missing zh markingPoints`);
    assert.ok(Array.isArray(item.markingPoints?.en) && item.markingPoints.en.length >= 1, `${item.id} missing en markingPoints`);
  }
});

// MAT-040: Tutor 2-Bone Planar IK geometry, reachability & outsideElbow side discipline
defineTest('MAT-040', 'solveTwoBoneArm conserves segment lengths, resolves exact targets, and clamps over-reach cleanly', () => {
  const sh = { x: 40, y: 200 };
  const target = { x: 56, y: 190 };
  const resR = solveTwoBoneArm(sh, target, 13, 13, 1);
  const resL = solveTwoBoneArm(sh, target, 13, 13, -1);
  assert.equal(resR.clamped, false);
  approx(Math.hypot(resR.elbow.x - sh.x, resR.elbow.y - sh.y), 13, 1e-6, 'upper bone length');
  approx(Math.hypot(resR.hand.x - resR.elbow.x, resR.hand.y - resR.elbow.y), 13, 1e-6, 'forearm length');
  approx(resR.hand.x, target.x, 1e-5, 'reached target x');
  approx(resR.hand.y, target.y, 1e-5, 'reached target y');
  assert.ok(resR.elbow.x >= resL.elbow.x, 'bendDir=1 keeps elbow outward/right compared to bendDir=-1');

  const far = solveTwoBoneArm(sh, { x: 250, y: 200 }, 13, 13, 1);
  assert.equal(far.clamped, true);
  assert.ok(Math.hypot(far.hand.x - sh.x, far.hand.y - sh.y) < 26.001, 'clamped within total limb reach');
});

// MAT-041: 4-stage gestureEnvelope & clamped rate-limited computeHeadAngle
defineTest('MAT-041', 'gestureEnvelope emits smooth anticipation->attack->hold->release->rest and head tracking stays clamped', () => {
  const gAnt = gestureEnvelope(0.05);
  assert.equal(gAnt.phase, 'anticipation');
  assert.equal(gAnt.weight, 0);
  assert.ok(gAnt.pullBack > 0);

  const gAtk1 = gestureEnvelope(0.13);
  const gAtk2 = gestureEnvelope(0.19);
  assert.equal(gAtk1.phase, 'attack');
  assert.ok(gAtk2.weight > gAtk1.weight, 'attack weight strictly rises');

  const gHold = gestureEnvelope(0.8);
  assert.equal(gHold.phase, 'hold');
  assert.equal(gHold.weight, 1);

  const gRel = gestureEnvelope(2.15);
  assert.equal(gRel.phase, 'release');
  assert.ok(gRel.weight > 0 && gRel.weight < 1);

  const gRest = gestureEnvelope(3.0);
  assert.equal(gRest.phase, 'rest');
  assert.equal(gRest.weight, 0);

  const gSust = gestureEnvelope(5.0, { sustained: true });
  assert.equal(gSust.phase, 'hold');
  assert.equal(gSust.weight, 1);

  const angClamped = computeHeadAngle({ x: 40, y: 200 }, { x: 45, y: 600 }, 0, 1.0, { maxDeg: 18, maxDegPerSec: 140 });
  assert.ok(Math.abs(angClamped) <= 18 + 1e-9, 'head angle stays inside ±18 deg');
  const angStep = computeHeadAngle({ x: 40, y: 200 }, { x: 400, y: 50 }, 0, 0.01, { maxDeg: 18, maxDegPerSec: 140 });
  assert.ok(Math.abs(angStep) <= 1.40001, 'rate limiter prevents snapping in single short frame');
});

// MAT-042: computeSmartDodge reacts smoothly to nearby handles / pointer drag
defineTest('MAT-042', 'computeSmartDodge steps aside and lowers opacity near bottom-left handles', () => {
  const base = { x: 46, y: 316 }; // head/torso ~ (46, 280)
  const far = computeSmartDodge(base, [{ x: 300, y: 120 }], null, { radius: 78 });
  assert.equal(far.offsetX, 0);
  assert.equal(far.opacity, 1);

  const near = computeSmartDodge(base, [{ x: 52, y: 284 }], null, { radius: 78 });
  assert.ok(near.offsetX < 0, 'tutor dodges slightly left away from near handle');
  assert.ok(near.opacity >= 0.28 && near.opacity < 0.6, 'tutor dims cleanly without disappearing');
});

// MAT-043: Zero-DOM SSOT resolveTutorCue coverage across S0-S9 and trap detection
defineTest('MAT-043', 'resolveTutorCue aligns strictly with mathEngine across all 10 stations in zh & en', () => {
  const s0Trap = resolveTutorCue('s0', { rateA: 60, baseB: 400, rateB: 100, x: 5 }, 'zh', null);
  assert.equal(s0Trap.cueId, 's0-neg-trap');
  assert.equal(s0Trap.trap, true);
  assert.equal(s0Trap.mood, 'warn');

  const s2Wait = resolveTutorCue('s2', { phase: 'q', qChoice: 0 }, 'zh', null);
  assert.equal(s2Wait.cueId, 's2-q-wait');
  assert.equal(s2Wait.mood, 'think');
  assert.equal(s2Wait.trap, false);

  const s2Par = resolveTutorCue('s2', { phase: 'q', qChoice: 1 }, 'en', null);
  assert.equal(s2Par.cueId, 's2-q-parallel');
  assert.equal(s2Par.trap, true);
  assert.equal(s2Par.mood, 'warn');

  const s2Ok = resolveTutorCue('s2', { phase: 'q', qChoice: 2 }, 'zh', null);
  assert.equal(s2Ok.cueId, 's2-perp-ok');
  assert.equal(s2Ok.mood, 'eureka');
  approx(s2Ok.worldTarget.x, 1.2, 1e-6, 'S2 B intersection x');
  approx(s2Ok.worldTarget.y, 1.6, 1e-6, 'S2 B intersection y');

  const s2Recip = resolveTutorCue('s2', { phase: 'q', qChoice: 3 }, 'en', null);
  assert.equal(s2Recip.cueId, 's2-q-pos-recip');
  assert.equal(s2Recip.trap, true);
  approx(s2Recip.worldTarget.x, 0, 1e-6, 'S2 C intersection x');
  approx(s2Recip.worldTarget.y, 1, 1e-6, 'S2 C intersection y');

  const s2Trap = resolveTutorCue('s2', { phase: 'perp', m2: -0.5 }, 'zh', null);
  assert.equal(s2Trap.cueId, 's2-sign-trap');
  assert.equal(s2Trap.trap, true);
  approx(s2Trap.worldTarget.x, 0, 1e-6, 'S2 perp trap intersection x');
  approx(s2Trap.worldTarget.y, 1, 1e-6, 'S2 perp trap intersection y');

  const s3Oob = resolveTutorCue('s3', { phase: 'garden', x: 12.5 }, 'en', null);
  assert.equal(s3Oob.cueId, 's3-garden-oob');
  assert.equal(s3Oob.trap, true);

  const s4OrderTrap = resolveTutorCue('s4', { phase: 'order', order: ['up3', 'str2', 'r2'] }, 'zh', null);
  assert.equal(s4OrderTrap.cueId, 's4-order-trap');
  assert.equal(s4OrderTrap.trap, true);

  const s5DomainTrap = resolveTutorCue('s5', { dataset: 'exp', sx: 'log', sy: 'log', base: 10 }, 'en', null);
  assert.equal(s5DomainTrap.cueId, 's5-domain-excluded');
  assert.equal(s5DomainTrap.trap, true);

  const s7Lead2 = resolveTutorCue('s7', { phase: 'general', leadCoeff: 2, D: -4, E: -6, F: -4 }, 'zh', null);
  assert.equal(s7Lead2.cueId, 's7-lead2-trap');
  assert.equal(s7Lead2.trap, true);

  const s7k0 = resolveTutorCue('s7', { phase: 'general', leadCoeff: 0 }, 'zh', null);
  assert.equal(s7k0.cueId, 's7-k0-trap');
  assert.equal(s7k0.trap, true);

  const s8Obtuse = resolveTutorCue('s8', { ax: 0, ay: 0, bx: 6, by: 0, cx: -1, cy: 2.5, active: 'H' }, 'en', null);
  assert.equal(s8Obtuse.trap, true);
  assert.equal(s8Obtuse.mood, 'warn');

  const s8Equil = resolveTutorCue('s8', { ax: 0, ay: 0, bx: 4, by: 0, cx: 2, cy: 2 * Math.sqrt(3) }, 'zh', null);
  assert.equal(s8Equil.cueId, 's8-equil');
  assert.equal(s8Equil.mood, 'eureka');

  const mockHandles = Array.from({ length: 10 }, (_, idx) => ({ id: idx, x: 100 + idx * 40, y: 180 + idx * 5 }));
  const s9Hover = resolveTutorCue('s9', { selected: 2 }, 'zh', null, { handles: mockHandles, hoverNode: 4 });
  assert.deepEqual(s9Hover.screenTarget, { x: mockHandles[4].x, y: mockHandles[4].y });

  for (const sid of ['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9']) {
    const cue = resolveTutorCue(sid, {}, 'zh', null, { handles: mockHandles });
    assert.ok(cue.title?.zh && cue.title?.en, `${sid} missing bilingual title`);
    assert.equal(cue.hints?.length, 2, `${sid} must provide 2 progressive hints`);
    assert.ok(cue.hints[0].zh && cue.hints[0].en && cue.hints[1].zh && cue.hints[1].en, `${sid} hints incomplete`);
    assert.ok(cue.teacherQuestion?.zh && cue.teacherQuestion?.en, `${sid} teacherQuestion incomplete`);
  }
});

// MAT-044: Deep Link tutor=0/1 allowlist round-trip
defineTest('MAT-044', 'Deep link tutor=0/1 allowlist serializes and parses cleanly', () => {
  const linkOff = buildDeepLink({
    origin: 'https://unipluseducation.com',
    pathname: '/mathsmap/',
    sceneIdx: 3,
    beatIdx: 1,
    lang: 'zh',
    tutor: false,
    paused: true,
  });
  const uOff = new URL(linkOff);
  assert.equal(uOff.searchParams.get('tutor'), '0');
  const pOff = parseDeepLink(uOff.search, '', 10);
  assert.equal(pOff.tutor, false);

  const pOn = parseDeepLink('?s=2&tutor=1', '', 10);
  assert.equal(pOn.tutor, true);

  const linkDef = buildDeepLink({ origin: 'https://unipluseducation.com', sceneIdx: 0, lang: 'en', tutor: true });
  const pDef = parseDeepLink(new URL(linkDef).search, '', 10);
  assert.equal(pDef.tutor, null);
});

// MAT-045: analyzeLogDataset custom params + default preservation
defineTest('MAT-045', 'analyzeLogDataset supports custom power/exp parameters while preserving defaults', () => {
  const defP = analyzeLogDataset('power', 10, 'log', 'log');
  approx(defP.expectedSlope, 2, 1e-9, 'default power slope n=2');
  approx(defP.expectedIntercept, Math.log10(2), 1e-9, 'default power intercept log10(2)');

  const custP = analyzeLogDataset('power', 10, 'log', 'log', { k: 3, n: 2.5 });
  approx(custP.expectedSlope, 2.5, 1e-9, 'custom power slope n=2.5');
  approx(custP.expectedIntercept, Math.log10(3), 1e-9, 'custom power intercept log10(3)');
  approx(custP.validPoints[1].y, 3 * Math.pow(custP.validPoints[1].x, 2.5), 1e-9, 'custom power point accuracy');

  const custE = analyzeLogDataset('exp', 10, 'lin', 'log', { k: 2, aBase: 3 });
  approx(custE.expectedSlope, Math.log10(3), 1e-9, 'custom exp slope log10(3)');
  approx(custE.expectedIntercept, Math.log10(2), 1e-9, 'custom exp intercept log10(2)');
  approx(custE.validPoints[2].y, 2 * Math.pow(3, custE.validPoints[2].x), 1e-9, 'custom exp point accuracy');
});

// MAT-046: solveCircleLineTangent exact Δ = 0 across slopes and vertical lines
defineTest('MAT-046', 'solveCircleLineTangent computes exact Δ=0 tangents across slopes and verticals', () => {
  for (const side of [1, -1]) {
    for (const slope of [-1.5, 0, 0.75, 2]) {
      const tan = solveCircleLineTangent(2, 3, 5, 'slope', slope, side);
      assert.equal(tan.valid, true, `valid tangent for slope=${slope}, side=${side}`);
      const hit = intersectCircleGeneralLine({ h: 2, k: 3, r: 5 }, tan.line);
      assert.equal(hit.relation, 'tangent', `circle-line intersection must be tangent for slope=${slope}`);
      assert.equal(hit.points.length, 1, 'tangent has exactly 1 contact point');
      approx(Math.hypot(hit.points[0].x - 2, hit.points[0].y - 3), 5, 1e-9, 'tangent contact lies on circle');
    }
    const vTan = solveCircleLineTangent(2, 3, 5, 'vertical', 0, side);
    assert.equal(vTan.valid, true);
    approx(vTan.xVert, side >= 0 ? 7 : -3, 1e-9, 'vertical tangent x = cx +- r');
    const vHit = intersectCircleGeneralLine({ h: 2, k: 3, r: 5 }, vTan.line);
    assert.equal(vHit.relation, 'tangent');
    approx(vHit.points[0].x, vTan.xVert, 1e-9);
    approx(vHit.points[0].y, 3, 1e-9);
  }
  assert.equal(solveCircleLineTangent(0, 0, -1, 'slope', 1, 1).valid, false, 'negative radius rejected');
  assert.equal(solveCircleLineTangent(0, 0, 0, 'slope', 1, 1).lineB, 0, 'point circle tangent passes through center');
});

// MAT-047: V2.6 Deep Link allowlist round-trip and invalid rejection
defineTest('MAT-047', 'V2.6 Deep Link allowlist supports view, tour, info, and expanded sliders cleanly', () => {
  const link = buildDeepLink({
    origin: 'https://unipluseducation.com',
    pathname: '/mathsmap/',
    sceneIdx: 6,
    lang: 'en',
    view: 'NF',
    tour: true,
    info: false,
    st: { m1: -1.5, c1: 3, fenceLen: 30, deltaK: 6, powerK: 4, powerN: 2.5, locusAngleDeg: 45, lineM: 0.75, mapFilter: 'NF' },
  });
  const parsed = parseDeepLink(new URL(link).search, '', 10);
  assert.equal(parsed.view, 'NF');
  assert.equal(parsed.tour, true);
  assert.equal(parsed.info, false);
  approx(parsed.stateOverrides.m1, -1.5, 1e-9);
  approx(parsed.stateOverrides.fenceLen, 30, 1e-9);
  approx(parsed.stateOverrides.locusAngleDeg, 45, 1e-9);
  assert.equal(parsed.stateOverrides.mapFilter, 'NF');

  const bad = parseDeepLink('?view=evil&tour=99&info=xyz&mapFilter=bad&c1=999&__proto__=1', '', 10);
  assert.equal(bad.view, null);
  assert.equal(bad.tour, false);
  assert.equal(bad.info, null);
  assert.equal(bad.stateOverrides.mapFilter, undefined);
  approx(bad.stateOverrides.c1, 8, 1e-9);
  assert.equal(Object.prototype.hasOwnProperty.call(bad.stateOverrides, '__proto__'), false);
  assert.equal(parseDeepLink('?c1=abc', '', 10).stateOverrides.c1, undefined);
});

// MAT-048: resolveTutorCue reacts dynamically to V2.6 editable scene parameters
defineTest('MAT-048', 'resolveTutorCue tracks custom c1, m1, fenceLen, deltaK, and lineM dynamically', () => {
  const s1Co = resolveTutorCue('s1', { m2: 1, c1: 3, c2: 3 }, 'zh', null);
  assert.equal(s1Co.cueId, 's1-coincident');

  const s2Perp = resolveTutorCue('s2', { m1: 2, m2: -0.5, x1: 0, y1: 0, x2: 2, y2: 4 }, 'zh', null);
  assert.equal(s2Perp.cueId, 's2-perp-ok');

  const s2NotTrap = resolveTutorCue('s2', { m1: 1, m2: -1, x1: 0, y1: 0, x2: 1, y2: 1 }, 'zh', null);
  assert.equal(s2NotTrap.cueId, 's2-perp-ok');

  const s3Custom = resolveTutorCue('s3', { phase: 'delta', deltaA: -1, deltaK: 6, L: 10 }, 'zh', null);
  assert.equal(s3Custom.trap, true);
  assert.equal(s3Custom.cueId, 's3-delta-none');

  const s3Tan = resolveTutorCue('s3', { phase: 'delta', deltaA: -1, deltaK: 6, L: 6 }, 'zh', null);
  assert.equal(s3Tan.cueId, 's3-delta-tan');

  const s3GardenMax = resolveTutorCue('s3', { phase: 'garden', fenceLen: 40, x: 10 }, 'zh', null);
  assert.equal(s3GardenMax.cueId, 's3-garden-max');

  const s7Tan = resolveTutorCue('s7', { phase: 'line', cx: 0, cy: 0, r: 5, lineM: 0, lineB: 5 }, 'en', null);
  assert.equal(s7Tan.cueId, 's7-line-tangent');
});

// MAT-049: V2.6 SCENES metadata completeness (1-10, F/NF/ALL, A-D modes, i-v presets, buildLabControls)
defineTest('MAT-049', 'All 10 SCENES satisfy V2.6 dockTitle, level, modes, presets, and buildLabControls contracts', () => {
  assert.equal(SCENES.length, 10, 'SCENES must have 10 stations');
  SCENES.forEach((sc, idx) => {
    assert.ok(['F', 'NF', 'ALL'].includes(sc.level), `${sc.id} level must be F, NF, or ALL`);
    assert.ok(sc.dockTitle?.zh && sc.dockTitle?.en, `${sc.id} missing bilingual dockTitle`);
    assert.ok(Array.isArray(sc.modes) && sc.modes.length >= 2 && sc.modes.length <= 7, `${sc.id} must define 2..7 modes`);
    sc.modes.forEach((m) => {
      assert.ok(m.id && m.label?.zh && m.label?.en, `${sc.id} mode ${m.id} missing label`);
      assert.equal(typeof m.isActive, 'function', `${sc.id} mode ${m.id} missing isActive`);
      assert.equal(typeof m.apply, 'function', `${sc.id} mode ${m.id} missing apply`);
    });
    assert.ok(Array.isArray(sc.presets) && sc.presets.length >= 3 && sc.presets.length <= 9, `${sc.id} presets count out of 3..9`);
    const pIds = new Set(sc.presets.map((p) => p.id));
    assert.equal(pIds.size, sc.presets.length, `${sc.id} duplicate preset IDs`);
    sc.presets.forEach((p) => {
      assert.ok(p.label?.zh && p.label?.en, `${sc.id} preset ${p.id} missing bilingual label`);
    });
    assert.equal(typeof sc.buildLabControls, 'function', `${sc.id} (${idx}) missing buildLabControls`);
  });
});

// MAT-050: resolveLabSubtitle SSOT dynamic updates for circle, locus, bilingual & Teacher Mode
defineTest('MAT-050', 'resolveLabSubtitle dynamically tracks s7/s6 presets and Teacher Mode without stale copy', () => {
  const s7 = SCENES[7];
  const s6 = SCENES[6];
  const stateFor = (sc, pid) => {
    const pr = sc.presets.find((p) => p.id === pid);
    assert.ok(pr, `Missing preset ${pid}`);
    return { ...sc.init(), ...pr.vals, activePreset: pid };
  };

  const stdZh = resolveLabSubtitle('s7', stateFor(s7, 's7-std'), 'zh');
  assert.ok(stdZh.includes('(3, 4)') && stdZh.includes('r = 5'), `Unexpected s7-std zh: ${stdZh}`);

  const lead2Zh = resolveLabSubtitle('s7', stateFor(s7, 's7-lead2'), 'zh');
  assert.ok(lead2Zh.includes('(2, -3)') && lead2Zh.includes('4.24'), `Unexpected s7-lead2 zh: ${lead2Zh}`);
  assert.ok(!lead2Zh.includes('(3, 4)') && !lead2Zh.includes('r = 5'), `Stale s7-std copy in s7-lead2: ${lead2Zh}`);

  const lead2En = resolveLabSubtitle('s7', stateFor(s7, 's7-lead2'), 'en');
  assert.ok(lead2En.includes('(2, -3)') && lead2En.includes('4.24'), `Unexpected s7-lead2 en: ${lead2En}`);

  const ptZh = resolveLabSubtitle('s7', stateFor(s7, 's7-point'), 'zh');
  assert.ok(ptZh.includes('點圓') && ptZh.includes('r² = 0'), `Unexpected s7-point zh: ${ptZh}`);

  const imagEn = resolveLabSubtitle('s7', stateFor(s7, 's7-imag'), 'en');
  assert.ok(imagEn.includes('No real locus') && imagEn.includes('< 0'), `Unexpected s7-imag en: ${imagEn}`);

  const tanZh = resolveLabSubtitle('s7', stateFor(s7, 's7-vert-tangent'), 'zh');
  assert.ok(tanZh.includes('相切') && tanZh.includes('(5, 0)'), `Unexpected s7-vert-tangent zh: ${tanZh}`);

  const s7Teacher = resolveLabSubtitle('s7', stateFor(s7, 's7-std'), 'zh', { teacherMode: true });
  assert.ok(s7Teacher.length > 8 && !s7Teacher.includes('(3, 4)') && !s7Teacher.includes('r = 5'), `Teacher prompt leaked answers: ${s7Teacher}`);

  const bisZh = resolveLabSubtitle('s6', stateFor(s6, 's6-bisector'), 'zh');
  assert.ok(bisZh.includes('PA = PB') || bisZh.includes('x = 3'), `Unexpected s6-bisector zh: ${bisZh}`);

  const cirEn = resolveLabSubtitle('s6', stateFor(s6, 's6-circle'), 'en');
  assert.ok(cirEn.includes('x² + y² = 9') && !cirEn.includes('PA = PB'), `Unexpected s6-circle en: ${cirEn}`);

  const angZh = resolveLabSubtitle('s6', stateFor(s6, 's6-angle'), 'zh');
  assert.ok(angZh.includes('一對互相垂直的角平分線'), `Unexpected s6-angle zh: ${angZh}`);

  const parEn = resolveLabSubtitle('s6', stateFor(s6, 's6-parallel'), 'en');
  assert.ok(parEn.includes('y = 4') && parEn.includes('y = 0') && !parEn.includes('PA = PB'), `Unexpected s6-parallel en: ${parEn}`);
});

// MAT-051: Option 1A Row 3 preset labels strip P1-P8 prefixes while keeping pedagogy metadata
defineTest('MAT-051', 'Option 1A Row 3 preset labels are prefix-free while retaining pedagogy P1-P8 metadata', () => {
  SCENES.forEach((sc) => {
    sc.presets.forEach((pr) => {
      assert.match(String(pr.pedagogy || ''), /^P[1-8]$/, `${sc.id}/${pr.id} missing P1-P8 pedagogy metadata`);
      assert.equal(/\bP[1-8]\b/.test(pr.label.zh), false, `${sc.id}/${pr.id} zh label must not contain Pn prefix: ${pr.label.zh}`);
      assert.equal(/\bP[1-8]\b/.test(pr.label.en), false, `${sc.id}/${pr.id} en label must not contain Pn prefix: ${pr.label.en}`);
    });
  });
});

// MAT-052: Deep link allowlist accepts ?scene= and ?station= aliases with strict s > scene > station > hash priority
defineTest('MAT-052', 'parseDeepLink supports scene/station aliases, precedence, clamping, and injection safety', () => {
  assert.equal(parseDeepLink('?scene=s3', '', 10).sceneIdx, 3);
  assert.equal(parseDeepLink('?scene=3', '', 10).sceneIdx, 3);
  assert.equal(parseDeepLink('?station=7', '', 10).sceneIdx, 7);
  assert.equal(parseDeepLink('?station=s8', '', 10).sceneIdx, 8);

  assert.equal(parseDeepLink('?s=2&scene=5&station=8', '#s9', 10).sceneIdx, 2);
  assert.equal(parseDeepLink('?scene=4&station=7', '#s9', 10).sceneIdx, 4);
  assert.equal(parseDeepLink('?station=6', '#s9', 10).sceneIdx, 6);
  assert.equal(parseDeepLink('', '#s8', 10).sceneIdx, 8);

  assert.equal(parseDeepLink('?scene=abc', '', 10).sceneIdx, null);
  assert.equal(parseDeepLink('?station=../7', '', 10).sceneIdx, null);
  assert.equal(parseDeepLink('?scene=-1', '', 10).sceneIdx, null);
  assert.equal(parseDeepLink('?station=99', '', 10).sceneIdx, 9);
});

// MAT-053: Bilingual UI_TEXT parity, Glossary symmetry, Exam Index verification status, and Quiz prefix format
defineTest('MAT-053', 'UI_TEXT keys match identically, GLOSSARY & PAST_PAPER_SLOTS honest metadata & QUIZ_BANK station naming', () => {
  const zhKeys = Object.keys(UI_TEXT.zh).sort();
  const enKeys = Object.keys(UI_TEXT.en).sort();
  assert.deepEqual(zhKeys, enKeys, 'UI_TEXT.zh and UI_TEXT.en must have identical key sets');

  assert.ok(GLOSSARY.some((g) => g.zh === '一對互相垂直的角平分線'), 'GLOSSARY bisector disambiguation missing');
  assert.ok(GLOSSARY.some((g) => g.en === 'Centroid (divides each median 2:1)'), 'GLOSSARY EN Centroid alignment missing');

  assert.ok(PAST_PAPER_SLOTS.length >= 9, 'PAST_PAPER_SLOTS must cover S0..S8');
  for (const slot of PAST_PAPER_SLOTS) {
    assert.ok(['intro', 'verified', 'pending'].includes(slot.verifiedStatus), `Invalid verifiedStatus on ${slot.id}`);
    assert.ok(typeof slot.verifiedRefs?.zh === 'string' && slot.verifiedRefs.zh.trim().length > 0, `Missing zh verifiedRefs on ${slot.id}`);
    assert.ok(typeof slot.verifiedRefs?.en === 'string' && slot.verifiedRefs.en.trim().length > 0, `Missing en verifiedRefs on ${slot.id}`);
    assert.equal(/[\u4e00-\u9fff]/.test(slot.verifiedRefs.en), false, `CJK leak in EN verifiedRefs on ${slot.id}: ${slot.verifiedRefs.en}`);
  }

  for (const q of QUIZ_BANK) {
    assert.ok(q.zh.q.startsWith('第 '), `Quiz ${q.id} zh question should start with "第 ": ${q.zh.q}`);
    assert.ok(q.en.q.startsWith('Station '), `Quiz ${q.id} en question should start with "Station ": ${q.en.q}`);
  }
});

// MAT-054: V2.8 Full 6-Type HKDSE Locus evaluation (diameter excl A/B, midline 2018 scale-alignment, oblique parallel, parabola, general bisector/angle)
defineTest('MAT-054', 'evaluateLocus computes all 6 HKDSE Locus types including diameter exclusion, 2018 midline & parabola', () => {
  // Type 1b: Diameter ∠APB = 90° excluding endpoints A, B
  const diamOn = evaluateLocus('diameter', { x: 3, y: 5 }, { A: { x: 0, y: 2 }, B: { x: 6, y: 2 } });
  assert.equal(diamOn.valid, true);
  assert.equal(diamOn.onLocus, true);
  approx(diamOn.angleDeg, 90, 1e-6);
  const diamAtA = evaluateLocus('diameter', { x: 0, y: 2 }, { A: { x: 0, y: 2 }, B: { x: 6, y: 2 } });
  assert.equal(diamAtA.isExcludedEndpoint, true);
  assert.equal(diamAtA.onLocus, false);

  // Type 3: 2018 P2 Q25 scale-aligned midline between 6x - 2y + 5 = 0 and 12x - 4y + 7 = 0 -> 24x - 8y + 17 = 0
  const mid2018 = evaluateLocus('midline', { x: 0, y: 17 / 8 }, {
    L1: { A: 6, B: -2, C: 5 },
    L2: { A: 12, B: -4, C: 7 },
  });
  assert.equal(mid2018.valid, true);
  assert.equal(mid2018.onLocus, true);
  approx(mid2018.line.A / mid2018.line.B, -3, 1e-6);
  approx(mid2018.line.C / mid2018.line.A, 17 / 24, 1e-6);

  // Type 2: Oblique parallel y = x + c +- 2*sqrt(2)
  const oblPar = evaluateLocus('parallel', { x: 0, y: 2 * Math.SQRT2 }, { L: { A: -1, B: 1, C: 0 }, d: 2 });
  assert.equal(oblPar.valid, true);
  assert.equal(oblPar.onLocus, true);
  approx(oblPar.verticalOffset, 2 * Math.SQRT2, 1e-6);

  // Type 6: SM16 Example Parabola A(8, 3), directrix y = -1 -> y = 0.125(x - 8)^2 + 1
  const para = evaluateLocus('parabola', { x: 12, y: 3 }, { focus: { x: 8, y: 3 }, dirK: -1 });
  assert.equal(para.valid, true);
  assert.equal(para.onLocus, true);
  approx(para.a, 0.125, 1e-9);
  assert.deepEqual(para.vertex, { x: 8, y: 1 });
});

// MAT-055: solveExternalTangents computes 2024 P1 Q17(b)(ii) concyclic UVWG circle on diameter GU
defineTest('MAT-055', 'solveExternalTangents resolves 2024 P1 Q17 concyclic area π*(GU/2)^2 > 100 and rejects interior U', () => {
  const G = { h: 3, k: -5, r: Math.sqrt(65) };
  const tan = solveExternalTangents(G, { x: 10, y: 4 });
  assert.equal(tan.valid, true);
  approx(tan.d, Math.sqrt(130), 1e-9);
  approx(tan.circumRadius, Math.sqrt(130) / 2, 1e-9);
  approx(tan.circumArea, Math.PI * 32.5, 1e-6);
  assert.ok(tan.circumArea > 100, `Expected 2024 P1 area > 100, got ${tan.circumArea}`);
  // Radius GV perpendicular to tangent UV & radius GW perpendicular to UW
  const dotV = (G.h - tan.V.x) * (10 - tan.V.x) + (G.k - tan.V.y) * (4 - tan.V.y);
  const dotW = (G.h - tan.W.x) * (10 - tan.W.x) + (G.k - tan.W.y) * (4 - tan.W.y);
  approx(dotV, 0, 1e-6);
  approx(dotW, 0, 1e-6);

  const inside = solveExternalTangents(G, { x: 3, y: -4 });
  assert.equal(inside.valid, false);
});

// MAT-056: V2.8 q16-q19 past-paper SSOT verification + all 24 quiz hints non-empty bilingual
defineTest('MAT-056', 'QUIZ_BANK q16-q19 verified via SSOT and all 24 items carry non-empty bilingual hints', () => {
  assert.equal(QUIZ_BANK.length, 24);
  for (const q of QUIZ_BANK) {
    assert.ok(typeof q.hint?.zh === 'string' && q.hint.zh.trim().length >= 8, `Missing zh hint on ${q.id}`);
    assert.ok(typeof q.hint?.en === 'string' && q.hint.en.trim().length >= 8, `Missing en hint on ${q.id}`);
  }
  // q16: 2016 P2 Q26 C on x - 2y = 0 with AC = BC, A(9,-2), B(-1,8) -> C(2,1)
  const q16 = evaluateLocus('bisector', { x: 2, y: 1 }, { A: { x: 9, y: -2 }, B: { x: -1, y: 8 }, tol: 1e-9 });
  assert.equal(q16.onLocus, true);
  // q17: 2017 P2 Q27 circle centre (3, 2) on x + 2y + k = 0 -> k = -7
  const q17c = analyzeGeneralCircle(-6, -4, -87, 1);
  assert.deepEqual({ h: q17c.h, k: q17c.k }, { h: 3, k: 2 });
  assert.equal(-(q17c.h + 2 * q17c.k), -7);
  // q19: 2023 P2 Q26 9x+12y-37=0 & 12x+16y+85=0 parallel midline
  const q19 = evaluateLocus('midline', { x: 1, y: -0.5 }, { L1: { A: 9, B: 12, C: -37 }, L2: { A: 12, B: 16, C: 85 } });
  assert.equal(q19.valid, true);
});

// MAT-057: LOCUS_QUICK_REF 6-row table, ROUTES R5, and all-verified s6/s7/s8 Exam Index metadata
defineTest('MAT-057', 'LOCUS_QUICK_REF has 6 mapped presets, ROUTES includes R5 [6,7,8], and s6-s8 Exam Index verified', () => {
  assert.equal(LOCUS_QUICK_REF.length, 6);
  const s6PresetIds = new Set(SCENES[6].presets.map((p) => p.id));
  for (const row of LOCUS_QUICK_REF) {
    assert.ok(s6PresetIds.has(row.presetId), `LOCUS_QUICK_REF invalid presetId: ${row.presetId}`);
    assert.ok(row.condZh && row.condEn && row.shapeZh && row.shapeEn && row.trapZh && row.trapEn && row.eq);
  }
  assert.equal(ROUTES.length, 5);
  assert.equal(ROUTES[4].id, 'R5');
  assert.deepEqual(ROUTES[4].nodes, [6, 7, 8]);
  for (const id of ['s6', 's7', 's8']) {
    const slot = PAST_PAPER_SLOTS.find((x) => x.id === id);
    assert.equal(slot?.verifiedStatus, 'verified', `${id} must have verifiedStatus='verified'`);
  }
});

// MAT-058: V2.8 resolveLabSubtitle & resolveTutorCue cover all new S6/S7/S8 modes and Teacher Mode hiding
defineTest('MAT-058', 'V2.8 cues and subtitles cover S6 diameter/midline/parabola, S7 cross presets, and S8 2019 incentre', () => {
  const s6 = SCENES[6];
  const s7 = SCENES[7];
  const s8 = SCENES[8];
  const stFor = (sc, pid) => ({ ...sc.init(), ...sc.presets.find((p) => p.id === pid).vals, activePreset: pid });

  const s6Diam = resolveLabSubtitle('s6', stFor(s6, 's6-diameter'), 'zh');
  assert.ok(s6Diam.includes('90°') && s6Diam.includes('剔除'), `s6-diameter subtitle fail: ${s6Diam}`);
  const s6Mid = resolveLabSubtitle('s6', stFor(s6, 's6-midline'), 'en');
  assert.ok(s6Mid.includes('2018') && s6Mid.includes('align'), `s6-midline subtitle fail: ${s6Mid}`);
  const s6Para = resolveLabSubtitle('s6', stFor(s6, 's6-parabola'), 'zh');
  assert.ok(s6Para.includes('拋物線') && s6Para.includes('(x − 3)²'), `s6-parabola subtitle fail: ${s6Para}`);

  const s7Tan = resolveLabSubtitle('s7', stFor(s7, 's7-tangent-2024'), 'en');
  assert.ok(s7Tan.includes('2024') && s7Tan.includes('102.1'), `s7-tangent-2024 subtitle fail: ${s7Tan}`);
  const s7Chord = resolveLabSubtitle('s7', stFor(s7, 's7-chord-2017'), 'zh');
  assert.ok(s7Chord.includes('2017') && s7Chord.includes('G(3, 2)'), `s7-chord-2017 subtitle fail: ${s7Chord}`);

  const s8In = resolveLabSubtitle('s8', stFor(s8, 's8-2019-incentre'), 'zh');
  assert.ok(s8In.includes('2019') && s8In.includes('8x − y − 60 = 0'), `s8-2019-incentre subtitle fail: ${s8In}`);
  const s8Cue = resolveTutorCue('s8', stFor(s8, 's8-2019-incentre'), 'en');
  assert.equal(s8Cue.cueId, 's8-2019-incentre');
});

// MAT-059: V2.9 clampTutorPosition safe bounds & mobile 390x844 WhatsApp 76px safe zone
defineTest('MAT-059', 'clampTutorPosition keeps tutor inside visible canvas and respects mobile 76px WhatsApp safe zone', () => {
  const autoDesk = clampTutorPosition({ x: 1200, y: 900 }, 960, 520, { compact: false, showInfo: true, forManualDrag: false });
  assert.ok(autoDesk.x <= 960 - 324, `desktop auto-stage intruded panelR: x=${autoDesk.x}`);
  assert.ok(autoDesk.y <= 520 - 88, `desktop bottom pad failed: y=${autoDesk.y}`);

  const dragDesk = clampTutorPosition({ x: 1200, y: -50 }, 960, 520, { compact: false, showInfo: true, forManualDrag: true });
  assert.ok(dragDesk.x > 960 - 60 && dragDesk.x < 960, `manual drag should reach right edge: x=${dragDesk.x}`);
  assert.ok(dragDesk.y >= 76, `manual drag top clamp failed: y=${dragDesk.y}`);
  approx(dragDesk.nx, dragDesk.x / 960, 1e-9, 'normalized nx');
  approx(dragDesk.ny, dragDesk.y / 520, 1e-9, 'normalized ny');

  const mobWA = clampTutorPosition({ x: 380, y: 830 }, 390, 844, { compact: true, forManualDrag: true });
  assert.ok(mobWA.y <= 844 - 88, `mobile WhatsApp 76px safe zone breached: y=${mobWA.y}`);
  assert.ok(mobWA.x >= 22 && mobWA.x <= 390 - 24, `mobile x bounds failed: x=${mobWA.x}`);
});

// MAT-060: V2.9 chooseOptimalTutorSpot avoids focal target, handles, .hud, panelR, subtitle & sets facing
defineTest('MAT-060', 'chooseOptimalTutorSpot picks non-occluding spot and correct auto-facing direction', () => {
  const leftTarget = { x: 180, y: 210 };
  const spotL = chooseOptimalTutorSpot(leftTarget, [{ x: 180, y: 210 }], 960, 520, { compact: false, showInfo: true });
  assert.ok(spotL.x <= 960 - 324, `spot must stay clear of panelR: ${spotL.x}`);
  assert.ok(Math.hypot(spotL.x - leftTarget.x, (spotL.y - 36 * 0.88) - leftTarget.y) >= 62, 'spot overlaps leftTarget');
  assert.ok(spotL.facing === 1 || spotL.facing === -1);

  const rightTarget = { x: 560, y: 220 };
  const spotR = chooseOptimalTutorSpot(rightTarget, [{ x: 560, y: 220 }], 960, 520, { compact: false, showInfo: true });
  assert.ok(spotR.x < rightTarget.x, 'tutor stages left of right-side target clear of panelR');
  assert.equal(spotR.facing, 1, 'tutor faces right toward rightTarget');

  const farLeftTarget = { x: 60, y: 400 };
  const spotFaceL = chooseOptimalTutorSpot(farLeftTarget, [{ x: 60, y: 400 }], 960, 520, { compact: false, showInfo: true });
  assert.ok(spotFaceL.x > farLeftTarget.x, 'tutor moves right of far-left target');
  assert.equal(spotFaceL.facing, -1, 'tutor faces left toward farLeftTarget');

  const mobSpot = chooseOptimalTutorSpot({ x: 195, y: 300 }, [{ x: 195, y: 300 }], 390, 844, { compact: true });
  assert.ok(mobSpot.x >= 22 && mobSpot.x <= 390 - 24, `mobile spot out of bounds: ${mobSpot.x}`);
  assert.ok(!(mobSpot.x > 390 - 82 && mobSpot.y > 844 - 86), 'mobile spot must stay out of WhatsApp zone');
});

// MAT-061: V2.9 computeTutorMotion semantic fly-in, hop, pop-in, land, and reducedMotion fallback
defineTest('MAT-061', 'computeTutorMotion animates fly-in, hop, pop-in, land, and respects reducedMotion', () => {
  const flyMid = computeTutorMotion({ type: 'fly-in', from: { x: -40, y: 200 }, to: { x: 120, y: 320 }, duration: 0.50 }, 0.18, false);
  assert.equal(flyMid.ghosts.length, 4, 'fly-in emits 4 neon trail ghosts');
  assert.ok(flyMid.airborne > 0.5 && flyMid.done === false);
  const flyEnd = computeTutorMotion({ type: 'fly-in', from: { x: -40, y: 200 }, to: { x: 120, y: 320 }, duration: 0.50 }, 0.55, false);
  assert.equal(flyEnd.done, true);
  approx(flyEnd.x, 120, 1e-6, 'fly-in arrives at target x');

  const hopCrouch = computeTutorMotion({ type: 'hop', from: { x: 80, y: 320 }, to: { x: 240, y: 320 }, duration: 0.48 }, 0.04, false);
  assert.ok(hopCrouch.scaleY < 1 && hopCrouch.scaleX > 1, 'hop starts with crouch anticipation');
  const hopApex = computeTutorMotion({ type: 'hop', from: { x: 80, y: 320 }, to: { x: 240, y: 320 }, duration: 0.48 }, 0.24, false);
  assert.ok(hopApex.y < 300 && hopApex.airborne > 0.8, 'hop arcs upward above baseline');
  const hopLand = computeTutorMotion({ type: 'hop', from: { x: 80, y: 320 }, to: { x: 240, y: 320 }, duration: 0.48 }, 0.44, false);
  assert.ok(hopLand.scaleY < 1 && hopLand.scaleX > 1, 'hop ends with landing squash');

  const popPeak = computeTutorMotion({ type: 'pop-in', from: { x: 100, y: 300 }, to: { x: 100, y: 300 }, duration: 0.34 }, 0.195, false);
  assert.ok(popPeak.scale > 1.08, `pop-in should overshoot 1.0: ${popPeak.scale}`);
  const popDone = computeTutorMotion({ type: 'pop-in', from: { x: 100, y: 300 }, to: { x: 100, y: 300 }, duration: 0.34 }, 0.40, false);
  approx(popDone.scale, 1.0, 1e-6, 'pop-in settles to scale 1.0');

  const landMid = computeTutorMotion({ type: 'land', from: { x: 200, y: 300 }, to: { x: 200, y: 300 }, duration: 0.18 }, 0.08, false);
  assert.ok(landMid.scaleX > 1 && landMid.scaleY < 1, 'land transition applies micro squash');

  const rm = computeTutorMotion({ type: 'fly-in', from: { x: -40, y: 200 }, to: { x: 120, y: 320 }, duration: 0.50 }, 0.09, true);
  assert.equal(rm.x, 120);
  assert.equal(rm.y, 320);
  assert.equal(rm.scale, 1);
  assert.equal(rm.tiltDeg, 0);
  assert.equal(rm.ghosts.length, 0);
  approx(rm.opacity, 0.5, 1e-6, 'reducedMotion uses gentle opacity fade');
});

// MAT-062: V2.9 computeBubblePlacement keeps bubbles inside canvas and clear of panelR
defineTest('MAT-062', 'computeBubblePlacement places bubble away from right edge, panelR, and focal point', () => {
  const bSize = { w: 220, h: 96 };
  const nearPanel = computeBubblePlacement({ x: 610, y: 380 }, bSize, { x: 400, y: 240 }, 960, 520, { compact: false, showInfo: true });
  assert.ok(nearPanel.x + bSize.w <= 960 - 308 + 1e-6, `bubble intruded desktop panelR: x+w=${nearPanel.x + bSize.w}`);
  assert.ok(nearPanel.x >= 8 && nearPanel.y >= 56, 'bubble stays inside canvas');
  assert.equal(nearPanel.side, 'left', 'right-side tutor opens bubble to the left');

  const nearLeft = computeBubblePlacement({ x: 54, y: 380 }, bSize, { x: 420, y: 240 }, 960, 520, { compact: false, showInfo: true });
  assert.equal(nearLeft.side, 'right', 'left-side tutor opens bubble to the right');
  assert.ok(nearLeft.x >= 8 && nearLeft.x + bSize.w <= 960 - 308 + 1e-6);

  const mobBubble = computeBubblePlacement({ x: 320, y: 710 }, { w: 230, h: 90 }, { x: 160, y: 380 }, 390, 844, { compact: true });
  assert.ok(mobBubble.x >= 8 && mobBubble.x + 230 <= 390 - 8 + 1e-6, `mobile bubble clipped: x=${mobBubble.x}`);
});

// MAT-063: V2.9 TutorController free-drag pinning, unpinToAuto, and Preference 1 resetScene restore
defineTest('MAT-063', 'TutorController supports drag pinning, unpinToAuto, and auto-restores on station switch (Pref 1)', () => {
  const ctrl = new TutorController();
  ctrl.pos = { x: 54, y: 380 };
  ctrl.lastW = 960;
  ctrl.lastH = 520;

  ctrl.beginDrag(54, 344);
  assert.equal(ctrl.mode, 'pinned');
  assert.equal(ctrl.dragging, true);
  ctrl.moveDrag(520, 260, 960, 520, { compact: false, showInfo: true });
  assert.equal(ctrl.mode, 'pinned');
  assert.ok(ctrl.pos.x > 450 && ctrl.pinnedNorm && ctrl.pinnedNorm.nx > 0.45);
  ctrl.endDrag();
  assert.equal(ctrl.dragging, false);
  assert.equal(ctrl.lastMotionType, 'land');

  ctrl.unpinToAuto('hop');
  assert.equal(ctrl.mode, 'auto');
  assert.equal(ctrl.pinnedNorm, null);
  assert.equal(ctrl.queuedStage, 'hop');

  // Re-pin then switch station -> Preference 1 auto-restores smart staging with fly-in
  ctrl.setManualPosition(600, 300, 960, 520, { compact: false, showInfo: true });
  assert.equal(ctrl.mode, 'pinned');
  ctrl.resetScene({ autoFlyIn: true });
  assert.equal(ctrl.mode, 'auto');
  assert.equal(ctrl.pinnedNorm, null);
  assert.equal(ctrl.queuedStage, 'fly-in');
  assert.equal(ctrl.sceneJustEntered, true);
});

// MAT-064: V3.0 Plot scale metadata (equal-aspect vs dual-scale) & bilingual UI_TEXT keys
defineTest('MAT-064', 'Plot records accurate gridCellX/Y, tickStepX/Y, isSquare, and UI_TEXT contains V3.0 keys', () => {
  const stub = {
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {},
    stroke() {}, fillText() {}, fill() {}, rect() {}, clip() {}, arcTo() {},
    closePath() {},
    measureText: () => ({ width: 20 }),
  };
  const eqPlot = new Plot(stub, 960, 450, -6, 6, -6, 6, { square: true, reserveRight: 290 });
  eqPlot.grid(12, 12).axes({ stepX: 2, stepY: 2 });
  assert.equal(eqPlot.isSquare, true);
  approx(eqPlot.sx, eqPlot.sy, 1e-9, 'equal-aspect sx === sy');
  approx(eqPlot.gridCellX, 1, 1e-9, 'equal-aspect gridCellX');
  approx(eqPlot.gridCellY, 1, 1e-9, 'equal-aspect gridCellY');
  assert.equal(eqPlot.tickStepX, 2);
  assert.equal(eqPlot.tickStepY, 2);

  const dualPlot = new Plot(stub, 960, 450, 0, 20, 0, 2400, { reserveRight: 290 });
  dualPlot.grid(10, 8).axes({ stepX: 2, stepY: 400 });
  assert.equal(dualPlot.isSquare, false);
  approx(dualPlot.gridCellX, 2, 1e-9, 'dual-scale gridCellX');
  approx(dualPlot.gridCellY, 300, 1e-9, 'dual-scale gridCellY');
  assert.equal(dualPlot.tickStepX, 2);
  assert.equal(dualPlot.tickStepY, 400);

  for (const key of ['playShort', 'pauseShort', 'replayShort', 'scaleEqualPrefix', 'scaleDualPrefix', 'scaleLogPrefix', 'scaleMapLabel', 'footerText']) {
    assert.ok(typeof UI_TEXT.zh[key] === 'string' && UI_TEXT.zh[key].length > 0, `UI_TEXT.zh missing ${key}`);
    assert.ok(typeof UI_TEXT.en[key] === 'string' && UI_TEXT.en[key].length > 0, `UI_TEXT.en missing ${key}`);
  }
  assert.ok(UI_TEXT.zh.footerText.includes('Uni+ Education') && UI_TEXT.en.footerText.includes('Uni+ Education'));
  for (const bad of ['tai-sura', 'github', '一個點嘅旅程.html']) {
    assert.ok(!UI_TEXT.zh.footerText.toLowerCase().includes(bad), `zh footerText leaked ${bad}`);
    assert.ok(!UI_TEXT.en.footerText.toLowerCase().includes(bad), `en footerText leaked ${bad}`);
  }
  assert.equal('shareBtn' in UI_TEXT.zh, false);
  assert.equal('shareCopyEmbed' in UI_TEXT.en, false);
});

// MAT-065: V3.1 formatFractionSlope reduced fractions, signs, zero, and vertical null
defineTest('MAT-065', 'formatFractionSlope reduces fractions, handles negatives/zero/decimals, and returns null for vertical', () => {
  assert.equal(formatFractionSlope(6, 8), '3/4');
  assert.equal(formatFractionSlope(-6, 8), '−3/4');
  assert.equal(formatFractionSlope(6, -8), '−3/4');
  assert.equal(formatFractionSlope(-6, -8), '3/4');
  assert.equal(formatFractionSlope(6, 3), '2');
  assert.equal(formatFractionSlope(0, 5), '0');
  assert.equal(formatFractionSlope(1.5, 2), '3/4');
  assert.equal(formatFractionSlope(5, 0), null);
});

// MAT-066: V3.1 enriched evaluateLocus bisector & diameter metrics
defineTest('MAT-066', 'evaluateLocus bisector & diameter expose ABLen, fraction slopes, diameterLen & dotProduct', () => {
  const bis = evaluateLocus('bisector', { x: 4, y: 5 }, { A: { x: 1, y: 2 }, B: { x: 5, y: 8 } });
  assert.equal(bis.valid, true);
  approx(bis.ABLen, Math.hypot(4, 6), 1e-9);
  assert.equal(bis.slopeABFrac, '3/2');
  assert.equal(bis.perpSlopeFrac, '−2/3');

  const bisH = evaluateLocus('bisector', { x: 3, y: 2 }, { A: { x: 1, y: 2 }, B: { x: 5, y: 2 } });
  assert.equal(bisH.slopeABFrac, '0');
  assert.equal(bisH.perpSlopeFrac, null);

  const bisV = evaluateLocus('bisector', { x: 2, y: 4 }, { A: { x: 2, y: 1 }, B: { x: 2, y: 7 } });
  assert.equal(bisV.slopeABFrac, null);
  assert.equal(bisV.perpSlopeFrac, '0');

  const diam = evaluateLocus('diameter', { x: 3, y: 5 }, { A: { x: 0, y: 2 }, B: { x: 6, y: 2 } });
  assert.equal(diam.valid, true);
  approx(diam.diameterLen, 6, 1e-9);
  approx(diam.dotProduct, 0, 1e-9);
  assert.equal(diam.onLocus, true);
  const excl = evaluateLocus('diameter', { x: 6, y: 2 }, { A: { x: 0, y: 2 }, B: { x: 6, y: 2 } });
  assert.equal(excl.isExcludedEndpoint, true);
  assert.equal(excl.onLocus, false);
});

// MAT-067: V3.1 enriched evaluateLocus parallel & angle branch metadata
defineTest('MAT-067', 'evaluateLocus parallel & angle expose lineSeparation, acuteAngleDeg, closerBranch & unit dir vectors', () => {
  const par = evaluateLocus('parallel', { x: 1, y: 5 }, { L: { A: 0, B: 1, C: -2 }, d: 2 });
  assert.equal(par.valid, true);
  approx(par.lineSeparation, 4, 1e-9);
  assert.equal(par.closerBranch, 0);

  const angStd = evaluateLocus('angle', { x: 3, y: 2.8 });
  assert.equal(angStd.valid, true);
  approx(angStd.acuteAngleDeg, 90, 1e-9);
  assert.equal(angStd.closerBranch, 0);
  for (const l of angStd.lines) {
    assert.ok(l.dir && Number.isFinite(l.dir.x) && Number.isFinite(l.dir.y));
    approx(Math.hypot(l.dir.x, l.dir.y), 1, 1e-9);
  }

  const angRot = evaluateLocus('angle', { x: -2, y: 2 }, {
    L1: { A: 0, B: 1, C: 0 },
    L2: { A: Math.sin(Math.PI / 3), B: -Math.cos(Math.PI / 3), C: 0 },
  });
  approx(angRot.acuteAngleDeg, 60, 1e-6);
  for (const l of angRot.lines) {
    approx(Math.hypot(l.dir.x, l.dir.y), 1, 1e-9);
  }
});

// MAT-068: V3.1 enriched evaluateLocus parabola opens-down & classic A(8,3), L: y=-1
defineTest('MAT-068', 'evaluateLocus parabola exposes axisOfSymmetry, standardEq, and handles opens-down & classic A(8,3)', () => {
  const down = evaluateLocus('parabola', { x: 3, y: 2 }, { focus: { x: 3, y: 0 }, dirK: 4 });
  assert.equal(down.valid, true);
  assert.ok(down.a < 0, 'Expected downward opening a < 0');
  approx(down.vertex.x, 3, 1e-9);
  approx(down.vertex.y, 2, 1e-9);
  approx(down.axisOfSymmetry, 3, 1e-9);
  assert.equal(down.onLocus, true);
  assert.ok(typeof down.standardEq === 'string' && down.standardEq.startsWith('y = '));

  const classic = evaluateLocus('parabola', { x: 0, y: 9 }, { focus: { x: 8, y: 3 }, dirK: -1, tol: 1e-9 });
  assert.equal(classic.valid, true);
  assert.equal(classic.onLocus, true);
  approx(classic.a, 0.125, 1e-9);
  assert.deepEqual(classic.vertex, { x: 8, y: 1 });
  approx(classic.axisOfSymmetry, 8, 1e-9);
  assert.ok(classic.standardEq.includes('0.125x²') && classic.standardEq.includes('9'), `Unexpected standardEq: ${classic.standardEq}`);
});

// MAT-069: V3.1 independent SSOT verification of q20-q24
defineTest('MAT-069', 'SSOT engine verifies added HKDSE Locus MC items q20-q24', () => {
  // q20: 2012 P2 Q24 circle centred (20,12), r=5
  assert.equal(evaluateLocus('circle', { x: 25, y: 12 }, { A: { x: 20, y: 12 }, r: 5, tol: 1e-9 }).onLocus, true);
  assert.equal(QUIZ_BANK.find((q) => q.id === 'q20_dse_2012_p2_q24')?.ans, 0);

  // q21: 2020 P2 Q25 intersection of 9x+4y-7=0 and 9x-4y+7=0 is fixed point (0, 7/4)
  const cls21 = classifyGeneralLines({ A: 9, B: 4, C: -7 }, { A: 9, B: -4, C: 7 });
  assert.equal(cls21.classification, 'unique');
  approx(cls21.intersection.x, 0, 1e-9);
  approx(cls21.intersection.y, 1.75, 1e-9);
  assert.equal(QUIZ_BANK.find((q) => q.id === 'q21_dse_2020_p2_q25')?.ans, 0);

  // q22: 2014 P2 Q24 2x+3y=5 & 4x+6y=7 parallel -> single midline
  const cls22 = classifyGeneralLines({ A: 2, B: 3, C: -5 }, { A: 4, B: 6, C: -7 });
  assert.equal(cls22.classification, 'parallel');
  assert.equal(QUIZ_BANK.find((q) => q.id === 'q22_dse_2014_p2_q24')?.ans, 3);

  // q23: 2015 P2 Q24 A(2,0), B(1,5) equidistant -> perpendicular bisector
  const bis23 = evaluateLocus('bisector', { x: 1.5, y: 2.5 }, { A: { x: 2, y: 0 }, B: { x: 1, y: 5 }, tol: 1e-9 });
  assert.equal(bis23.onLocus, true);
  assert.equal(QUIZ_BANK.find((q) => q.id === 'q23_dse_2015_p2_q24')?.ans, 0);

  // q24: 2013 P2 Q24 A(2,5), B(4,-1) -> x - 3y + 3 = 0
  const bis24 = evaluateLocus('bisector', { x: 3, y: 2 }, { A: { x: 2, y: 5 }, B: { x: 4, y: -1 }, tol: 1e-9 });
  assert.equal(bis24.onLocus, true);
  assert.equal(bis24.perpSlopeFrac, '1/3');
  approx(3 - 3 * 2 + 3, 0, 1e-9);
  assert.equal(QUIZ_BANK.find((q) => q.id === 'q24_dse_2013_p2_q24')?.ans, 0);
});

// MAT-070: V3.1 independent SSOT verification of Paper 1 long questions lq1-lq4
defineTest('MAT-070', 'SSOT engine verifies lq1 (1:1), lq2 (HK=10), lq3 (ONQR=276), and lq4 (r=4, I(8,4))', () => {
  // lq1: 2012 P1 Q14: L: x - 3y - 3 = 0, ell: x - 3y - 9 = 0 => midline x - 3y - 6 = 0 passes through Q(6,0)
  const lq1 = evaluateLocus('midline', { x: 6, y: 0 }, {
    L1: { A: 1, B: -3, C: -3 },
    L2: { A: 1, B: -3, C: -9 },
    tol: 1e-9,
  });
  assert.equal(lq1.valid, true);
  assert.equal(lq1.onLocus, true);

  // lq2: 2016 P1 Q10: A(5,7), B(13,1) -> 4x - 3y - 24 = 0, H(6,0), K(0,-8), HK=10, C=10pi>30
  const lq2 = evaluateLocus('bisector', { x: 6, y: 0 }, { A: { x: 5, y: 7 }, B: { x: 13, y: 1 }, tol: 1e-9 });
  assert.equal(lq2.onLocus, true);
  const hk = Math.hypot(6 - 0, 0 - (-8));
  approx(hk, 10, 1e-9);
  assert.ok(Math.PI * hk > 30);

  // lq3: 2025 P1 Q13: M(36,0), N(0,24), Q(18,12), R(10,0), area ONQR = 276
  const lq3 = evaluateLocus('bisector', { x: 10, y: 0 }, { A: { x: 36, y: 0 }, B: { x: 0, y: 24 }, tol: 1e-9 });
  assert.equal(lq3.onLocus, true);
  const areaONQR = 0.5 * 36 * 24 - 0.5 * (36 - 10) * 12;
  approx(areaONQR, 276, 1e-9);

  // lq4: 2019 P1 Q17: O(0,0), K(14,0), H(9,12) -> r=4, I(8,4), Gamma 8x - y - 60 = 0
  const tri = analyzeTriangleCentres({ x: 0, y: 0 }, { x: 14, y: 0 }, { x: 9, y: 12 });
  assert.equal(tri.valid, true);
  approx(tri.r, 4, 1e-9);
  approx(tri.I.x, 8, 1e-9);
  approx(tri.I.y, 4, 1e-9);
  approx(8 * tri.I.x - tri.I.y - 60, 0, 1e-9);
  approx(8 * 9 - 12 - 60, 0, 1e-9);
});

// MAT-071: V3.1 independent SSOT verification of lq5_parabola_classic
defineTest('MAT-071', 'SSOT engine verifies lq5_parabola_classic d(C, AB) = 8 with foot (4.8, 5.4)', () => {
  const f = footOfPerpendicular({ x: 0, y: -1 }, { x: 8, y: 3 }, { x: 0, y: 9 });
  assert.equal(f.valid, true);
  approx(f.dist, 8, 1e-9);
  approx(f.x, 4.8, 1e-9);
  approx(f.y, 5.4, 1e-9);
});

// MAT-072: V3.1 STATION_NOTES, LONG_QUESTIONS & QUESTION_FIGURE_IDS integrity
defineTest('MAT-072', 'STATION_NOTES (s0-s9 + 6 s6 subTypes), LONG_QUESTIONS (5), and 6 bilingual SVG figures validate', () => {
  for (let i = 0; i < 10; i++) {
    const sid = `s${i}`;
    assert.ok(STATION_NOTES[sid]?.title?.zh && STATION_NOTES[sid]?.title?.en, `Missing ${sid} bilingual title`);
  }
  assert.equal(STATION_NOTES.s6.subTypes.length, 6);
  assert.equal(LONG_QUESTIONS.length, 5);
  assert.equal(QUESTION_FIGURE_IDS.length, 6);
  for (const lq of LONG_QUESTIONS) {
    assert.ok(QUESTION_FIGURE_IDS.includes(lq.figureId), `${lq.id} unknown figureId`);
    assert.ok(lq.label?.zh && lq.label?.en && lq.steps?.zh?.length >= 1 && lq.steps?.en?.length >= 1);
  }
  for (const fid of QUESTION_FIGURE_IDS) {
    const zh = renderQuestionFigure(fid, 'zh');
    const en = renderQuestionFigure(fid, 'en');
    assert.ok(zh.svg.includes('<svg') && zh.svg.includes('role="img"') && zh.svg.includes('aria-label="'));
    assert.ok(en.svg.includes('<svg') && en.svg.includes('role="img"') && en.svg.includes('aria-label="'));
  }
});

// MAT-073: Hotfix guard — cleanZero export, static M.* audit, exhaustive 10-scene render/telemetry sweep, and S3 delta formatting
defineTest('MAT-073', 'cleanZero export, static M.* import audit, exhaustive 10-scene sweep, and S3 delta telemetry', () => {
  assert.equal(Object.is(cleanZero(-0), 0), true, 'cleanZero(-0) must return +0');
  assert.equal(Object.is(cleanZero(0), 0), true, 'cleanZero(0) must return +0');

  const srcDir = path.resolve(__dirname, '../src');
  const mKeys = new Set(Object.keys(MathEngineNS));
  for (const fname of fs.readdirSync(srcDir).filter((f) => f.endsWith('.js'))) {
    const txt = fs.readFileSync(path.join(srcDir, fname), 'utf8');
    if (!txt.includes("import * as M from './mathEngine.js'")) continue;
    for (const match of txt.matchAll(/\bM\.([A-Za-z0-9_]+)/g)) {
      assert.ok(mKeys.has(match[1]), `Unexported M.${match[1]} referenced in src/${fname}`);
    }
  }

  const stub = {
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {},
    fillText() {}, strokeText() {}, rect() {}, fillRect() {}, clearRect() {}, strokeRect() {},
    clip() {}, arc() {}, arcTo() {}, closePath() {}, setLineDash() {}, translate() {}, rotate() {}, scale() {},
    setTransform() {}, createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    quadraticCurveTo() {}, bezierCurveTo() {}, ellipse() {}, roundRect() {},
    measureText: (s) => ({ width: String(s || '').length * 7 }),
  };

  let sweepCount = 0;
  const runState = (sc, label, st) => {
    for (const lang of ['zh', 'en']) {
      for (const teacherMode of [false, true]) {
        sweepCount++;
        if (typeof sc.getTelemetry === 'function') sc.getTelemetry(st, lang, { teacherMode });
        sc.render(stub, 960, 480, st, 1.5, lang, { teacherMode, showInfo: true, loopFrac: 0.35 });
        resolveLabSubtitle(sc.id, st, lang, { teacherMode });
        resolveTutorCue(sc.id, st, lang, sc._p || null, { handles: sc._handles || [] });
      }
    }
  };

  for (const sc of SCENES) {
    runState(sc, 'init', sc.init());
    for (const mode of (sc.modes || [])) {
      const st = sc.init();
      mode.apply(st);
      runState(sc, `mode:${mode.id}`, st);
    }
    for (const pr of (sc.presets || [])) {
      const st = { ...sc.init(), ...(pr.vals || {}), activePreset: pr.id };
      runState(sc, `preset:${pr.id}`, st);
    }
    for (let bi = 0; bi < (sc.beats || []).length; bi++) {
      const st = sc.init();
      const b = sc.beats[bi];
      if (typeof b.enter === 'function') b.enter(st);
      runState(sc, `beat:${bi}`, st);
    }
  }
  assert.ok(sweepCount >= 400, `Expected comprehensive sweep count, got ${sweepCount}`);

  // Explicit S3 delta telemetry checks
  const s3 = SCENES[3];
  const t1 = s3.getTelemetry({ ...s3.init(), phase: 'delta', deltaA: 1, deltaK: -1, L: 2 }, 'zh').map((x) => x.t).join(' | ');
  assert.ok(t1.includes('y = (x − 2)² − 1') && t1.includes('Δ = 12'), `Unexpected S3 delta (1,-1,2): ${t1}`);

  const t2 = s3.getTelemetry({ ...s3.init(), phase: 'delta', deltaA: -1, deltaK: 0, L: 0 }, 'zh').map((x) => x.t).join(' | ');
  assert.ok(t2.includes('y = −(x − 2)²') && !t2.includes('+ 0') && t2.includes('Δ = 0'), `Unexpected S3 delta (-1,0,0): ${t2}`);

  const t3 = s3.getTelemetry({ ...s3.init(), phase: 'delta', deltaA: 0, deltaK: 3, L: 1 }, 'zh').map((x) => x.t).join(' | ');
  assert.ok(t3.includes('a = 0'), `Expected S3 delta linear guard for a=0: ${t3}`);
});

// MAT-074: formatGeneralCircle handles k = 0 degenerate linear & negative leading coeffs cleanly
defineTest('MAT-074', 'formatGeneralCircle k=0 degenerate linear & negative leading coeffs', () => {
  const k0 = formatGeneralCircle(0, -4, -6, -4);
  assert.ok(!k0.includes('x²') && !k0.includes('y²'), `k=0 must not emit x²/y²: ${k0}`);
  assert.equal(k0, '2x + 3y + 2 = 0', `Unexpected reduced k=0 linear eq: ${k0}`);

  const k0Const = formatGeneralCircle(0, 0, 0, 5);
  assert.equal(k0Const, '無軌跡（0 ≠ 5）');
  const k0Zero = formatGeneralCircle(0, 0, 0, 0);
  assert.equal(k0Zero, '0 = 0');

  const kNeg1 = formatGeneralCircle(-1, 2, -4, 1);
  assert.ok(kNeg1.startsWith('−x² − y²'), `Expected −x² − y² prefix for k=-1: ${kNeg1}`);
  const kNeg2 = formatGeneralCircle(-2, 4, 6, -8);
  assert.ok(kNeg2.startsWith('−2x² − 2y²'), `Expected −2x² − 2y² prefix for k=-2: ${kNeg2}`);
});

// MAT-075: reduceLinearCoeffs & coincident reference line wholePlane guards in evaluateLocus
defineTest('MAT-075', 'reduceLinearCoeffs, reduced locus equations & coincident wholePlane guards', () => {
  const red = reduceLinearCoeffs(6, 4, -26);
  assert.equal(red.A, 3);
  assert.equal(red.B, 2);
  assert.equal(red.C, -13);

  const bis = evaluateLocus('bisector', { x: 3, y: 2 }, { A: { x: 0, y: 0 }, B: { x: 6, y: 4 } });
  assert.equal(bis.valid, true);
  assert.equal(bis.line.A, 3);
  assert.equal(bis.line.B, 2);
  assert.equal(bis.line.C, -13);

  const mid = evaluateLocus('midline', { x: 0, y: 3 }, { L1: { A: 0, B: 1, C: 0 }, L2: { A: 0, B: 1, C: -6 } });
  assert.equal(mid.valid, true);
  assert.equal(mid.line.B, 1);
  assert.equal(mid.line.C, -3);

  const ang = evaluateLocus('angle', { x: 3, y: 3 }, { L1: { A: 3, B: -4, C: 0 }, L2: { A: 4, B: 3, C: 0 } });
  assert.equal(ang.valid, true);
  assert.equal(ang.lines.length, 2);
  assert.ok(Math.abs(ang.lines[0].A) === 7 || Math.abs(ang.lines[0].A) === 1, `Expected reduced angle bisector coeffs: ${JSON.stringify(ang.lines)}`);

  const midCoin = evaluateLocus('midline', { x: 1, y: 2 }, { L1: { A: 0, B: 1, C: -4 }, L2: { A: 0, B: 2, C: -8 } });
  assert.equal(midCoin.wholePlane, true);
  assert.equal(midCoin.reason, 'coincident_reference_lines');

  const angCoin = evaluateLocus('angle', { x: 1, y: 2 }, { L1: { A: 1, B: -1, C: 2 }, L2: { A: 2, B: -2, C: 4 } });
  assert.equal(angCoin.wholePlane, true);
  assert.equal(angCoin.reason, 'coincident_reference_lines');
});

// MAT-076: Storage schema v4 lang persistence & v2/v3 legacy key backward compatibility
defineTest('MAT-076', 'stateManager storage v4 lang persistence & legacy key compatibility', () => {
  assert.equal(STORAGE_KEY, 'uniplus_mathsmap_v4_progress');
  assert.equal(STORAGE_SCHEMA_VERSION, 4);
  const store = new Map();
  const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
      removeItem: (k) => { store.delete(k); },
    },
  });
  try {
    clearProgress();
    assert.equal(loadProgress(['s0'], 24), null);

    // Save v4 with lang: 'en'
    assert.equal(saveProgress({ s0: 'visited' }, [1, null], { lang: 'en' }), true);
    const loaded1 = loadProgress(['s0'], 2);
    assert.equal(loaded1.version, 4);
    assert.equal(loaded1.lang, 'en');
    assert.equal(loaded1.mastery.s0, 'visited');
    assert.equal(loaded1.quizAnswers[0], 1);

    // Subsequent save omitting opts.lang preserves saved lang: 'en'
    assert.equal(saveProgress({ s0: 'mastered' }, [1, 2]), true);
    const loaded2 = loadProgress(['s0'], 2);
    assert.equal(loaded2.version, 4);
    assert.equal(loaded2.lang, 'en');
    assert.equal(loaded2.mastery.s0, 'mastered');
    assert.equal(loaded2.quizAnswers[1], 2);

    // Backward-compat read of legacy v2 key without version/lang
    store.delete(STORAGE_KEY);
    store.set('uniplus_point_journey_v2_progress', JSON.stringify({ mastery: { s0: 'explored' }, quizAnswers: [3] }));
    const loadedLegacy = loadProgress(['s0'], 2);
    assert.equal(loadedLegacy.version, 2);
    assert.equal(loadedLegacy.lang, null);
    assert.equal(loadedLegacy.mastery.s0, 'explored');
    assert.equal(loadedLegacy.quizAnswers[0], 3);
    assert.equal(loadedLegacy.quizAnswers[1], null);
  } finally {
    if (prevDesc) Object.defineProperty(globalThis, 'localStorage', prevDesc);
    else delete globalThis.localStorage;
  }
});

// MAT-077: Apollonius circle PA = k·PB exact fractions & smooth collapse at k = 1
defineTest('MAT-077', 'evaluateLocus apollonius PA = k·PB exact centre/r² & k=1 bisector collapse', () => {
  const A = { x: 2, y: 0 };
  const B = { x: 1, y: 5 };
  const apo = evaluateLocus('apollonius', { x: 2, y: 0 }, { A, B, k: 2 });
  assert.equal(apo.valid, true);
  assert.equal(apo.shape, 'circle');
  assert.equal(apo.isPerpBisector, false);
  approx(apo.center.x, 2 / 3, 1e-12);
  approx(apo.center.y, 20 / 3, 1e-12);
  approx(apo.r2, 104 / 9, 1e-12);
  assert.ok(apo.stdFracEq.includes('2/3') && apo.stdFracEq.includes('20/3') && apo.stdFracEq.includes('104/9'), `Unexpected stdFracEq: ${apo.stdFracEq}`);

  // Verify a point on the Apollonius circle has PA = 2·PB
  const testPt = { x: apo.center.x + apo.r, y: apo.center.y };
  const apoOn = evaluateLocus('apollonius', testPt, { A, B, k: 2 });
  assert.equal(apoOn.onLocus, true);
  approx(apoOn.PA, 2 * apoOn.PB, 1e-10);

  // Smooth collapse to perpendicular bisector at k = 1
  const bis = evaluateLocus('apollonius', { x: 4, y: 3 }, { A, B, k: 1 });
  assert.equal(bis.valid, true);
  assert.equal(bis.shape, 'line');
  assert.equal(bis.isPerpBisector, true);
  assert.equal(bis.onLocus, true);
  assert.equal(bis.line.label, 'x − 5y + 11 = 0');

  // Guard nonpositive ratio k <= 0
  const badK = evaluateLocus('apollonius', { x: 0, y: 0 }, { A, B, k: 0 });
  assert.equal(badK.valid, false);
  assert.equal(badK.reason, 'nonpositive_ratio');
});

// MAT-078: V4.0 deep-link ?beat=<1-based>, ?still=1, locusRatio & showAlgProof
defineTest('MAT-078', 'parseDeepLink supports ?beat=1-based, ?still=1, locusRatio & showAlgProof', () => {
  const parsed = parseDeepLink('?s=6&beat=2&still=1&locusRatio=2&showAlgProof=1', '', 10);
  assert.equal(parsed.sceneIdx, 6);
  assert.equal(parsed.beatIdx, 1);
  assert.equal(parsed.paused, true);
  assert.equal(parsed.stateOverrides.locusRatio, 2);
  assert.equal(parsed.stateOverrides.showAlgProof, true);

  // Clamp out-of-range locusRatio to [0.5, 3]
  const clamped = parseDeepLink('?s=6&mode=apollonius&locusRatio=9', '', 10);
  assert.equal(clamped.stateOverrides.mode, 'apollonius');
  assert.equal(clamped.stateOverrides.locusRatio, 3);
  const clampedLow = parseDeepLink('?s=6&locusRatio=0.1', '', 10);
  assert.equal(clampedLow.stateOverrides.locusRatio, 0.5);
});

// MAT-079: V4.0 12 Verified DSE Locus Cards (6/4/1/1) & 10-Station Teacher Handbook
defineTest('MAT-079', 'DSE_LOCUS_CARDS (12, 6/4/1/1) & TEACHER_HANDBOOK s0–s9 bilingual integrity', () => {
  assert.equal(DSE_LOCUS_CARDS.length, 12);
  const famCounts = { bisector: 0, circle: 0, angle: 0, mid: 0 };
  for (const c of DSE_LOCUS_CARDS) {
    assert.ok(Object.prototype.hasOwnProperty.call(famCounts, c.fam), `Unknown card fam: ${c.fam}`);
    famCounts[c.fam]++;
    assert.ok(c.cond?.zh && c.cond?.en && c.answer?.zh && c.answer?.en);
    assert.ok(c.steps?.zh?.length >= 1 && c.steps?.en?.length >= 1);
    assert.ok(c.source?.zh && c.source?.en && c.teacher?.zh && c.teacher?.en);
  }
  assert.deepEqual(famCounts, { bisector: 6, circle: 4, angle: 1, mid: 1 });

  for (let i = 0; i < 10; i++) {
    const sid = `s${i}`;
    const hb = TEACHER_HANDBOOK[sid];
    assert.ok(hb, `Missing TEACHER_HANDBOOK.${sid}`);
    assert.ok(hb.flow.length >= 3, `TEACHER_HANDBOOK.${sid}.flow < 3`);
    assert.ok(hb.board.length > 10, `TEACHER_HANDBOOK.${sid}.board empty`);
    assert.equal(hb.exits.length, 3, `TEACHER_HANDBOOK.${sid}.exits !== 3`);
    assert.ok(getTeacherCue(sid, 0, {}, 'zh').length > 4);
    assert.ok(getTeacherCue(sid, 0, {}, 'en').length > 4);
  }
  assert.ok(getTeacherCue('s6', 0, { activePreset: 's6-dse2015' }, 'zh').includes('A/B/C/D'));
  assert.ok(getTeacherCue('s6', 0, { mode: 'apollonius' }, 'en').includes('Apollonius'));
});

// MAT-080: Tightened locus onLocus checks (bisector distToLine, Apollonius ratioDiff & exact presets)
defineTest('MAT-080', 'evaluateLocus rejects off-locus points and accepts exact bisector/Apollonius/angle points', () => {
  // User bug screenshot case: A(0,0), B(6,0), P(3.29, 6.62) must NOT be marked onLocus
  const offBis = evaluateLocus('bisector', { x: 3.29, y: 6.62 }, { A: { x: 0, y: 0 }, B: { x: 6, y: 0 }, tol: 0.02 });
  assert.equal(offBis.valid, true);
  assert.equal(offBis.onLocus, false);
  approx(offBis.distToLine, 0.29, 1e-9, 'distToLine for (3.29, 6.62) to x = 3');

  const offBisDefault = evaluateLocus('bisector', { x: 3.29, y: 6.62 }, { A: { x: 0, y: 0 }, B: { x: 6, y: 0 } });
  assert.equal(offBisDefault.onLocus, false, 'default tol must reject (3.29, 6.62)');

  const onBis = evaluateLocus('bisector', { x: 3, y: 6.62 }, { A: { x: 0, y: 0 }, B: { x: 6, y: 0 }, tol: 0.02 });
  assert.equal(onBis.valid, true);
  assert.equal(onBis.onLocus, true);
  approx(onBis.distToLine, 0, 1e-12, 'distToLine for exact (3, 6.62)');

  // Apollonius k=2: old (3.8, 7.5) rejected, exact (4, 6) accepted
  const A = { x: 2, y: 0 };
  const B = { x: 1, y: 5 };
  const offApo = evaluateLocus('apollonius', { x: 3.8, y: 7.5 }, { A, B, k: 2, tol: 0.02 });
  assert.equal(offApo.valid, true);
  assert.equal(offApo.onLocus, false);
  assert.ok(offApo.ratioDiff > 0.02, 'off-locus Apollonius ratioDiff must exceed tol');

  const onApo = evaluateLocus('apollonius', { x: 4, y: 6 }, { A, B, k: 2, tol: 0.02 });
  assert.equal(onApo.valid, true);
  assert.equal(onApo.onLocus, true);
  approx(onApo.ratio, 2, 1e-12, 'exact Apollonius k=2 ratio');

  // Apollonius k=0.5 exact (3, 5/3)
  const onApoHalf = evaluateLocus('apollonius', { x: 3, y: 5 / 3 }, { A, B, k: 0.5, tol: 0.02 });
  assert.equal(onApoHalf.valid, true);
  assert.equal(onApoHalf.onLocus, true);
  approx(onApoHalf.ratio, 0.5, 1e-12, 'exact Apollonius k=0.5 ratio');
});

// MAT-081: Widescreen 1:1 viewport math, zoom/pan aspect invariance, cursor anchor & fit/clip
defineTest('MAT-081', 'Viewport helpers maintain widescreen sx === sy, anchor zoom invariance, fit & clip detection', () => {
  const area = { x: 74, y: 70, w: 720, h: 320 };
  const base = computeBaseViewport(-7, 7, -7, 7, area, true);
  assert.ok(base.x0 <= -7 && base.x1 >= 7 && base.y0 <= -7 && base.y1 >= 7, 'requested box inside base viewport');
  approx(area.w / (base.x1 - base.x0), area.h / (base.y1 - base.y0), 1e-9, 'widescreen base sx === sy');
  assert.ok(base.x1 - base.x0 > base.y1 - base.y0, 'world X expands to fill wide rectangle');

  for (const z of [VIEW_MIN_ZOOM, 0.5, 1, 1.8, 3.5, VIEW_MAX_ZOOM]) {
    const tr = applyViewportTransform(base, { zoom: z, panX: 2.3, panY: -1.7 });
    approx(area.w / (tr.x1 - tr.x0), area.h / (tr.y1 - tr.y0), 1e-9, `zoom=${z} keeps sx === sy`);
  }
  assert.equal(normalizeView({ zoom: 0.01 }).zoom, VIEW_MIN_ZOOM);
  assert.equal(normalizeView({ zoom: 99 }).zoom, VIEW_MAX_ZOOM);

  const stub = {
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {},
    stroke() {}, fillText() {}, fill() {}, rect() {}, clip() {}, arcTo() {},
    closePath() {},
    measureText: () => ({ width: 20 }),
  };
  const plot0 = new Plot(stub, 1280, 450, -7, 7, -7, 7, { square: true, reserveRight: 290, view: { zoom: 1.4, panX: 1, panY: -0.5 } });
  const qx = plot0.a.x + plot0.a.w * 0.73;
  const qy = plot0.a.y + plot0.a.h * 0.29;
  const wxBefore = plot0.invX(qx);
  const wyBefore = plot0.invY(qy);
  const nextV = zoomViewAtPoint(plot0, { zoom: 1.4, panX: 1, panY: -0.5 }, 1.6, qx, qy);
  const plot1 = new Plot(stub, 1280, 450, -7, 7, -7, 7, { square: true, reserveRight: 290, view: nextV });
  approx(plot1.invX(qx), wxBefore, 1e-9, 'cursor-anchor world X invariant');
  approx(plot1.invY(qy), wyBefore, 1e-9, 'cursor-anchor world Y invariant');

  // Zoomed-in circle r=5.5 clips; computeFitView restores full visibility
  const circleBounds = { x0: -5.5, x1: 5.5, y0: -5.5, y1: 5.5 };
  const plotZoomed = new Plot(stub, 1280, 450, -7, 7, -7, 7, { square: true, reserveRight: 290, view: { zoom: 2.2, panX: 0, panY: 0 } });
  assert.equal(isContentClipped(plotZoomed, circleBounds), true, 'zoom=2.2 must clip r=5.5');
  const fitV = computeFitView(plotZoomed, circleBounds, 0.14);
  const plotFit = new Plot(stub, 1280, 450, -7, 7, -7, 7, { square: true, reserveRight: 290, view: fitV });
  assert.equal(isContentClipped(plotFit, circleBounds), false, 'fit view must include entire r=5.5 circle');
  approx(plotFit.sx, plotFit.sy, 1e-9, 'fit view preserves equal aspect');
});

// MAT-082: S0-S8 export valid getContentBounds(st) & bilingual zoom UI_TEXT keys
defineTest('MAT-082', 'S0-S8 provide finite getContentBounds and UI_TEXT has matching bilingual zoom keys', () => {
  for (let i = 0; i < 9; i++) {
    const sc = SCENES[i];
    assert.equal(typeof sc.getContentBounds, 'function', `${sc.id} missing getContentBounds`);
    const b = sc.getContentBounds(sc.init());
    assert.ok([b.x0, b.x1, b.y0, b.y1].every(Number.isFinite), `${sc.id} bounds contain non-finite value`);
    assert.ok(b.x0 < b.x1 && b.y0 < b.y1, `${sc.id} invalid bounds order: ${JSON.stringify(b)}`);
  }
  const zoomKeys = ['zoomOut', 'zoomIn', 'zoomReset', 'zoomFit', 'zoomGroupAria', 'zoomFitTip', 'zoomResetTip'];
  for (const k of zoomKeys) {
    assert.ok(typeof UI_TEXT.zh[k] === 'string' && UI_TEXT.zh[k].length > 0, `UI_TEXT.zh missing ${k}`);
    assert.ok(typeof UI_TEXT.en[k] === 'string' && UI_TEXT.en[k].length > 0, `UI_TEXT.en missing ${k}`);
  }
});

// MAT-083: sampleLocusKineticPose covers all 8 S6 sub-modes + kinetic Plot primitives
defineTest('MAT-083', 'sampleLocusKineticPose validates all 8 sub-modes & Plot kinetic primitives run cleanly', () => {
  const us = [0.05, 0.25, 0.45, 0.65, 0.85];
  const bounds = { x0: -3, x1: 10, y0: -4, y1: 9 };
  const cases = [
    { name: 'bisector', mode: 'bisector', cfg: { A: { x: 2, y: 0 }, B: { x: 1, y: 5 }, tol: 0.02 } },
    { name: 'apollonius_k2', mode: 'apollonius', cfg: { A: { x: 2, y: 0 }, B: { x: 1, y: 5 }, k: 2, tol: 0.02 }, bounds: { x0: -3, x1: 7, y0: -1, y1: 11 } },
    { name: 'apollonius_k1', mode: 'apollonius', cfg: { A: { x: 2, y: 0 }, B: { x: 1, y: 5 }, k: 1, tol: 0.02 }, bounds: { x0: -3, x1: 7, y0: -1, y1: 11 } },
    { name: 'circle', mode: 'circle', cfg: { A: { x: 0, y: 0 }, r: 3, tol: 0.02 }, bounds: { x0: -7, x1: 7, y0: -7, y1: 7 } },
    { name: 'diameter', mode: 'diameter', cfg: { A: { x: 0, y: 2 }, B: { x: 6, y: 2 }, tol: 0.02 } },
    { name: 'parallel', mode: 'parallel', cfg: { L: { A: 0, B: 1, C: -2 }, d: 2, tol: 0.02 } },
    { name: 'midline', mode: 'midline', cfg: { L1: { A: 0.5, B: -1, C: 5 }, L2: { A: 0.5, B: -1, C: -1 }, tol: 0.02 } },
    { name: 'parabola_up', mode: 'parabola', cfg: { focus: { x: 3, y: 4 }, dirK: 0, tol: 0.02 } },
    { name: 'parabola_down', mode: 'parabola', cfg: { focus: { x: 3, y: 1 }, dirK: 5, tol: 0.02 } },
    { name: 'angle', mode: 'angle', cfg: { L1: { A: 0, B: 1, C: 0 }, L2: { A: 1, B: 0, C: 0 }, tol: 0.02 } },
  ];

  for (const tc of cases) {
    const poses = us.map((u) => sampleLocusKineticPose(tc.mode, tc.cfg, u, tc.bounds || bounds));
    for (let i = 0; i < poses.length; i++) {
      const pose = poses[i];
      assert.equal(pose.valid, true, `${tc.name}@${us[i]} invalid`);
      assert.ok(Number.isFinite(pose.P.x) && Number.isFinite(pose.P.y), `${tc.name}@${us[i]} non-finite P`);
      assert.ok(typeof pose.conditionText === 'string' && pose.conditionText.length > 0, `${tc.name} missing conditionText`);
      assert.equal(pose.ev.valid, true, `${tc.name}@${us[i]} ev invalid`);
      if (!(tc.mode === 'diameter' && pose.nearEndpoint)) {
        assert.equal(pose.ev.onLocus, true, `${tc.name}@${us[i]} not onLocus: ${JSON.stringify(pose.ev)}`);
      }
    }
    if (tc.name === 'bisector') {
      const midX = 1.5;
      assert.ok(poses.some((p) => p.P.x < midX) && poses.some((p) => p.P.x > midX), 'bisector must cross both sides of midpoint M');
    }
    if (tc.name === 'apollonius_k1') {
      assert.equal(poses[0].isPerpBisector, true, 'apollonius k=1 must collapse to perp bisector');
    }
    if (tc.name === 'parallel' || tc.name === 'angle') {
      assert.equal(poses[1].branchIdx, 0, `${tc.name}@0.25 must be branch 0`);
      assert.equal(poses[3].branchIdx, 1, `${tc.name}@0.65 must be branch 1`);
    }
  }

  // Test kinetic Plot primitives cleanly on minimal canvas stub
  const stub = {
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {},
    stroke() {}, fillText() {}, fill() {}, rect() {}, clip() {}, arcTo() {},
    closePath() {}, arc() {}, setLineDash() {},
    measureText: () => ({ width: 48 }),
  };
  const pl = new Plot(stub, 960, 450, -7, 7, -7, 7, { square: true, reserveRight: 290 });
  pl.arc(0, 0, 4, '#ffd58a', { startAngle: -1.1, sweepAngle: Math.PI * 1.2, w: 3, glow: 8 });
  pl.seg(0, 0, 4, 4, '#ffd58a', { progress: 0.6, w: 3, glow: 8 });
  pl.kineticDot(2, 2, { label: 'P' });
  pl.kineticDot(0, 2, { hollow: true, label: 'P (≠A,B)' });
  const pill = drawConditionPill(stub, 'PA = PB', pl.a, { compact: false });
  assert.ok(pill && pill.x >= pl.a.x && pill.y >= pl.a.y && pill.x + pill.w <= pl.a.x + pl.a.w, 'condition pill must clamp inside plot area');
});

// MAT-084: samplePerpKineticPose covers S2 perp (trap + 90 lock, m1=0, m1=1, hvPair), twopoint, and mc
defineTest('MAT-084', 'samplePerpKineticPose validates S2 perp dial, sign-flip trap, special m1, hvPair, twopoint, and mc', () => {
  const trap = samplePerpKineticPose('perp', { m1: 0.5, hvPair: false }, 0.24);
  assert.equal(trap.valid, true);
  assert.equal(trap.atTrap, true, 'u=0.24 must dwell at sign-flip trap m2=-m1');
  assert.equal(trap.isPerp, false);
  approx(trap.m2, -0.5, 1e-6);

  const lock = samplePerpKineticPose('perp', { m1: 0.5, hvPair: false }, 0.70);
  assert.equal(lock.valid, true);
  assert.equal(lock.isPerp, true, 'u=0.70 must lock at perpendicular');
  approx(lock.prod, -1, 1e-6);
  approx(lock.angleDeg, 90, 1e-4);

  const startTrap = samplePerpKineticPose('perp', { m1: 0.5, hvPair: false, startAtTrap: true }, 0.0);
  assert.equal(startTrap.atTrap, true, 'startAtTrap must start directly at trap on u=0');

  const m0 = samplePerpKineticPose('perp', { m1: 0, hvPair: false }, 0.65);
  assert.equal(m0.valid, true);
  assert.equal(m0.m2, null, 'm1=0 perp must be vertical (m2=null)');
  assert.equal(m0.isPerp, true);

  const m1One = samplePerpKineticPose('perp', { m1: 1, hvPair: false }, 0.65);
  assert.equal(m1One.valid, true);
  assert.equal(m1One.isPerp, true);
  assert.equal(m1One.atTrap, false, 'm1=1 has no distinct sign-flip trap');
  approx(m1One.prod, -1, 1e-6);

  const hv0 = samplePerpKineticPose('perp', { hvPair: true }, 0.2);
  const hv1 = samplePerpKineticPose('perp', { hvPair: true }, 0.85);
  assert.equal(hv0.locked, false);
  assert.equal(hv1.locked, true);

  const tp0 = samplePerpKineticPose('twopoint', { P1: { x: -2, y: 1 }, P2: { x: 4, y: 4 } }, 0.3);
  const tp1 = samplePerpKineticPose('twopoint', { P1: { x: -2, y: 1 }, P2: { x: 4, y: 4 } }, 0.85);
  assert.equal(tp0.valid, true);
  assert.equal(tp0.perpLocked, false);
  assert.equal(tp1.perpLocked, true);

  const mc = samplePerpKineticPose('mc', { m: 60, c: 400 }, 0.5);
  assert.equal(mc.valid, true);
  approx(mc.P.y, 60 * mc.P.x + 400, 1e-6);
});

// MAT-085: sampleCircleKineticPose covers S7 chord2017, tangent2024, line slope/vertical, and general 4 states
defineTest('MAT-085', 'sampleCircleKineticPose validates chord2017, tangent2024, line tangency dwell, and general states', () => {
  for (const u of [0.0, 0.25, 0.5, 0.75, 0.95]) {
    const ch = sampleCircleKineticPose('cross', { crossKind: 'chord2017', chordAngA: 0.45, chordAngB: 2.35 }, u);
    assert.equal(ch.valid, true, `chord2017@${u} invalid`);
    assert.equal(ch.bisectorPassesG, true, `chord2017@${u} bisector must pass G(3,2)`);

    const tg = sampleCircleKineticPose('cross', { crossKind: 'tangent2024', extUx: 10, extUy: 4 }, u);
    assert.equal(tg.valid, true, `tangent2024@${u} invalid`);
    assert.equal(tg.tan.valid, true);
    const uv = Math.hypot(tg.U.x - tg.tan.V.x, tg.U.y - tg.tan.V.y);
    const uw = Math.hypot(tg.U.x - tg.tan.W.x, tg.U.y - tg.tan.W.y);
    approx(uv, uw, 1e-6, `tangent2024@${u} UV must equal UW`);
  }

  const tg0 = sampleCircleKineticPose('cross', { crossKind: 'tangent2024', extUx: 10, extUy: 4 }, 0);
  approx(tg0.U.x, 10, 1e-6);
  approx(tg0.U.y, 4, 1e-6);

  const lnExt = sampleCircleKineticPose('line', { lineKind: 'slope', lineM: 1, lineB: 3 }, 0.0);
  const lnTan = sampleCircleKineticPose('line', { lineKind: 'slope', lineM: 1, lineB: 3 }, 0.45);
  const lnSec = sampleCircleKineticPose('line', { lineKind: 'slope', lineM: 1, lineB: 3 }, 0.78);
  assert.equal(lnExt.res.relation, 'exterior');
  assert.equal(lnTan.atTangent, true);
  assert.equal(lnSec.res.relation, 'secant');

  const vtTan = sampleCircleKineticPose('line', { lineKind: 'vertical', xVert: 5 }, 0.45);
  assert.equal(vtTan.atTangent, true);
  approx(vtTan.xVert, 5, 1e-6);

  assert.equal(sampleCircleKineticPose('general', { D: -6, E: -8, F: 0, leadCoeff: 1 }, 0.25).status, 'real_circle');
  assert.equal(sampleCircleKineticPose('general', { D: -6, E: -8, F: 25, leadCoeff: 1 }, 0.25).status, 'point_circle');
  assert.equal(sampleCircleKineticPose('general', { D: -6, E: -8, F: 29, leadCoeff: 1 }, 0.25).status, 'no_real_locus');
  assert.equal(sampleCircleKineticPose('general', { D: -4, E: -6, F: -4, leadCoeff: 0 }, 0.25).status, 'invalid');
});

// MAT-086: sampleCentresKineticPose + Plot.angleArc & Plot.longLine progress on minimal stub
defineTest('MAT-086', 'sampleCentresKineticPose covers swing/equilateral/2019/construct & Plot.angleArc/longLine progress', () => {
  const acuteBase = { ax: 0, ay: 0, bx: 7, by: 0, cx: 3, cy: 6.5, phase: 'free' };
  const sAc = sampleCentresKineticPose(acuteBase, 0.0);
  const sRt = sampleCentresKineticPose(acuteBase, 0.36);
  const sOb = sampleCentresKineticPose(acuteBase, 0.68);
  assert.equal(sAc.isAcute, true);
  assert.equal(sRt.atRight, true);
  assert.equal(sOb.isObtuse, true);
  assert.equal(sOb.t.outside.O, true);
  assert.equal(sOb.t.outside.H, true);
  assert.equal(sOb.t.outside.I, false);
  assert.equal(sOb.t.outside.G, false);

  const eq = sampleCentresKineticPose({ ax: 0, ay: 0, bx: 6, by: 0, cx: 3, cy: 3 * Math.sqrt(3), phase: 'free' }, 0.4);
  assert.equal(eq.mode, 'equilateral');
  assert.equal(eq.t.isEquilateral, true);

  const dse = sampleCentresKineticPose({ ax: 0, ay: 0, bx: 14, by: 0, cx: 9, cy: 12, show2019Bisector: true, phase: 'free' }, 0.6);
  assert.equal(dse.mode, 'dse2019');
  assert.equal(dse.bisectorReveal, 1);
  assert.equal(dse.radiusReveal, 1);
  assert.ok(dse.incircleSweep > 0);

  const con = sampleCentresKineticPose({ ...acuteBase, phase: 'construct', stepLocked: false }, 0.32);
  assert.equal(con.mode, 'construct');
  assert.ok(con.step >= 1 && con.step <= 7);
  assert.ok(con.stepProgress > 0 && con.stepProgress < 1, `expected mid-stroke progress, got ${con.stepProgress}`);

  const stub = {
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {},
    stroke() {}, fillText() {}, fill() {}, rect() {}, clip() {}, arcTo() {},
    closePath() {}, arc() {}, setLineDash() {},
    measureText: () => ({ width: 32 }),
  };
  const pl = new Plot(stub, 960, 450, -6, 6, -6, 6, { square: true, reserveRight: 290 });
  pl.longLine(0, 1, 1, 0.5, '#ffd58a', { progress: 0.6, dash: [5, 5], glow: 8 });
  pl.longLine(0, 0, 1, 1, '#8ce2b0', { progress: 0.5, ray: true });
  pl.angleArc(0, 1, Math.atan(0.5), Math.atan(-0.5), 1.35, '#ff9c86', { fill: 'rgba(255,156,134,.16)', label: '53.1°' });
});

defineTest('MAT-087', 'parseMathRuns, toPlainMathText, formatPowerTerm, formatLogBase & sampleLogCurvePoint (V4.2)', () => {
  const runs = parseMathRuns('y = 2 · x^{2.5} + log_{10}(y)');
  assert.deepEqual(runs, [
    { text: 'y = 2 · x', script: null },
    { text: '2.5', script: 'sup' },
    { text: ' + log', script: null },
    { text: '10', script: 'sub' },
    { text: '(y)', script: null },
  ]);
  assert.deepEqual(parseMathRuns(''), []);
  assert.deepEqual(parseMathRuns('plain text'), [{ text: 'plain text', script: null }]);
  assert.equal(toPlainMathText('y = 2x^{2}'), 'y = 2x²');
  assert.equal(toPlainMathText('log_{10}(y)'), 'log₁₀(y)');
  assert.equal(toPlainMathText('y = 2x^{2.5}'), 'y = 2x^(2.5)');
  assert.equal(formatPowerTerm(2, 2, { dot: true }), '2 · x^{2}');
  assert.equal(formatPowerTerm(2, 2.5), '2x^{2.5}');
  assert.equal(formatLogBase(10), 'log_{10}');
  assert.equal(formatLogBase(2), 'log_{2}');

  // Linear, semilog, semilog_x, and loglog curve sampling
  const pLin = sampleLogCurvePoint('power', 10, 'lin', 'lin', { k: 2, n: 2 }, 3);
  assert.equal(pLin.valid, true);
  assert.equal(pLin.v, 18);

  const pSemi = sampleLogCurvePoint('power', 10, 'lin', 'log', { k: 2, n: 2 }, 3);
  assert.equal(pSemi.valid, true);
  assert.ok(Math.abs(pSemi.v - Math.log10(18)) < 1e-12);
  const pSemiMid = sampleLogCurvePoint('power', 10, 'lin', 'log', { k: 2, n: 2 }, 5);
  const pSemiEnd = sampleLogCurvePoint('power', 10, 'lin', 'log', { k: 2, n: 2 }, 9);
  const pSemiStart = sampleLogCurvePoint('power', 10, 'lin', 'log', { k: 2, n: 2 }, 1);
  // Concave up vs straight line? Actually log10(2x^2) vs x is concave DOWN (above chord)!
  const chordAt5 = pSemiStart.v + ((pSemiEnd.v - pSemiStart.v) * (5 - 1)) / (9 - 1);
  assert.ok(pSemiMid.v > chordAt5 + 0.1, `expected concave-down curve above chord, got ${pSemiMid.v} vs ${chordAt5}`);

  const pLogLog = sampleLogCurvePoint('power', 10, 'log', 'log', { k: 2, n: 2.5 }, Math.log10(4));
  assert.equal(pLogLog.valid, true);
  assert.ok(Math.abs(pLogLog.v - Math.log10(2 * Math.pow(4, 2.5))) < 1e-12);

  // Domain guards
  assert.equal(sampleLogCurvePoint('power', 10, 'lin', 'log', { k: 2, n: 2 }, 0).valid, false);
  assert.equal(sampleLogCurvePoint('power', 10, 'lin', 'log', { k: 2, n: 2 }, -1).valid, false);
  assert.equal(sampleLogCurvePoint('exp', 10, 'log', 'log', { k: 3, aBase: 2 }, 0.3).valid, true);
  assert.equal(sampleLogCurvePoint('exp', 1, 'lin', 'log', { k: 3, aBase: 2 }, 1).valid, false);
});

defineTest('MAT-088', 'All 56 sliderCtrl keys mapped & dynamic slider/timeline narration (V4.3)', () => {
  const scenesSrc = fs.readFileSync(path.resolve(__dirname, '../src/scenes.js'), 'utf8');
  const allKeys = new Set(Object.values(SLIDER_NARRATION_KEYS).flat());
  const bareCaret = /[A-Za-z0-9\u4e00-\u9fff]\^(?!\{)/;
  const bareLog = /\blog_(?!\{)(?:[A-Z0-9$])/;

  // Static audit: every sliderCtrl({ ... }) call declares a key (or helper shorthand key)
  const calls = scenesSrc.match(/sliderCtrl\(\{[\s\S]{0,60}/g) || [];
  assert.equal(calls.length, 56, `expected 56 sliderCtrl calls, found ${calls.length}`);
  for (const snippet of calls) {
    const mKey = snippet.match(/sliderCtrl\(\{\s*(?:key:\s*'([^']+)'|key\b)/);
    assert.ok(mKey, `sliderCtrl missing key in: ${snippet.replace(/\s+/g, ' ')}`);
    if (mKey[1]) {
      assert.ok(allKeys.has(mKey[1]), `slider key "${mKey[1]}" missing from SLIDER_NARRATION_KEYS`);
    }
  }

  // Test every station & every slider key in zh and en
  for (const [sceneId, keys] of Object.entries(SLIDER_NARRATION_KEYS)) {
    const sc = SCENES.find((s) => s.id === sceneId);
    assert.ok(sc, `missing scene ${sceneId}`);
    for (const sk of keys) {
      const st = sc.init();
      for (const lang of ['zh', 'en']) {
        const msg = resolveSliderNarration(sceneId, sk, st, lang);
        assert.ok(msg && msg.length >= 6, `empty slider narration ${sceneId}.${sk} (${lang})`);
        assert.ok(!/\bNaN\b|\bundefined\b/.test(msg), `bad value in ${sceneId}.${sk} (${lang}): ${msg}`);
        assert.ok(!bareCaret.test(msg), `bare ^ in ${sceneId}.${sk} (${lang}): ${msg}`);
        assert.ok(!bareLog.test(msg), `bare log_ in ${sceneId}.${sk} (${lang}): ${msg}`);
      }
    }
  }

  // S5 decimal exponent preserves raised ^{2.5} and lowered _{10}
  const s5 = SCENES.find((s) => s.id === 's5');
  const s5St = { ...s5.init(), dataset: 'power', powerK: 2, powerN: 2.5, sx: 'lin', sy: 'log', base: 10 };
  const s5SlZh = resolveSliderNarration('s5', 'powerN', s5St, 'zh');
  assert.ok(s5SlZh.includes('2x^{2.5}') && s5SlZh.includes('log_{10}'), `s5 slider markup fail: ${s5SlZh}`);
  const s5TlEn = resolveTimelineNarration('s5', s5St, 'en', { loopFrac: 0.25 });
  assert.ok(s5TlEn.includes('2x^{2.5}') && s5TlEn.includes('log_{10}'), `s5 timeline markup fail: ${s5TlEn}`);

  // Timeline narration across ALL 10 stations s0..s9 at 0.08, 0.50, 0.90
  for (const sc of SCENES) {
    for (const lang of ['zh', 'en']) {
      const st = sc.init();
      const seq = [0.08, 0.50, 0.90].map((f) => resolveTimelineNarration(sc.id, st, lang, { loopFrac: f }));
      for (const s of seq) {
        assert.ok(s && s.length >= 6, `empty timeline narration ${sc.id} (${lang})`);
        assert.ok(!/\bNaN\b|\bundefined\b/.test(s), `bad value in timeline ${sc.id} (${lang}): ${s}`);
        assert.ok(!bareCaret.test(s), `bare ^ in timeline ${sc.id} (${lang}): ${s}`);
        assert.ok(!bareLog.test(s), `bare log_ in timeline ${sc.id} (${lang}): ${s}`);
      }
      if (['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's9'].includes(sc.id)) {
        assert.ok(new Set(seq).size >= 2, `expected dynamic stage variation on ${sc.id} (${lang}): ${JSON.stringify(seq)}`);
      }
    }
  }

  // Priority routing: Teacher Mode > activeSlider > loopFrac
  const s7 = SCENES.find((s) => s.id === 's7');
  const s7St = s7.init();
  const tmMsg = resolveLabSubtitle('s7', s7St, 'zh', { teacherMode: true, activeSlider: { key: 'F' }, loopFrac: 0.5 });
  assert.ok(tmMsg.includes('課堂提問'), `Teacher Mode must win priority: ${tmMsg}`);
  const slMsg = resolveLabSubtitle('s7', s7St, 'zh', { activeSlider: { key: 'F' }, loopFrac: 0.5 });
  assert.ok(slMsg.includes('調整 F'), `activeSlider must win over loopFrac: ${slMsg}`);

  // Exact live distance assertions for S6 bisector & parabola (guards PA/PB/dL keys)
  const s6 = SCENES.find((s) => s.id === 's6');
  const s6Bis = resolveSliderNarration('s6', 'px', { ...s6.init(), px: 3, py: -2.4 }, 'zh');
  assert.ok(s6Bis.includes('PA = 3.84') && s6Bis.includes('PB = 3.84'), `s6 bisector live PA/PB fail: ${s6Bis}`);
  const s6Para = resolveSliderNarration('s6', 'px', { ...s6.init(), mode: 'parabola', locusFocusX: 3, locusFocusY: 4, locusDirK: 0, px: 3, py: 2 }, 'zh');
  assert.ok(s6Para.includes('焦距 = 2') && s6Para.includes('準線距 = 2') && !s6Para.includes('= —'), `s6 parabola live dist fail: ${s6Para}`);
});

// MAT-089: V4.4 subtitle stability/quantization, √3 angle bisectors, locusMethod alias normalization, LQ markingPoints, Apollonius ZH hint
defineTest('MAT-089', 'V4.4 narration stability/quantization, √3 bisectors, locusMethod aliases, LQ markingPoints & Apollonius ZH hint', () => {
  const s0 = SCENES.find((s) => s.id === 's0');
  const s2 = SCENES.find((s) => s.id === 's2');
  const s6 = SCENES.find((s) => s.id === 's6');
  const s7 = SCENES.find((s) => s.id === 's7');
  const s8 = SCENES.find((s) => s.id === 's8');

  // Auto-play (!isScrubbing) must remain rock-steady across nearby frames
  const s0a = resolveTimelineNarration('s0', s0.init(), 'zh', { loopFrac: 0.14, isScrubbing: false });
  const s0b = resolveTimelineNarration('s0', s0.init(), 'zh', { loopFrac: 0.155, isScrubbing: false });
  assert.equal(s0a, s0b, `s0 auto-play subtitle flickered: "${s0a}" vs "${s0b}"`);
  assert.ok(!/\$301\./.test(s0a), `s0 auto-play subtitle leaked floating cost: ${s0a}`);

  const s2St = { ...s2.init(), phase: 'perp' };
  const s2a = resolveTimelineNarration('s2', s2St, 'zh', { loopFrac: 0.42, isScrubbing: false });
  const s2b = resolveTimelineNarration('s2', s2St, 'zh', { loopFrac: 0.44, isScrubbing: false });
  assert.equal(s2a, s2b, `s2 auto-play subtitle flickered: "${s2a}" vs "${s2b}"`);

  const s7Line = { ...s7.init(), phase: 'line' };
  assert.equal(
    resolveTimelineNarration('s7', s7Line, 'zh', { loopFrac: 0.42, isScrubbing: false }),
    resolveTimelineNarration('s7', s7Line, 'zh', { loopFrac: 0.44, isScrubbing: false }),
    's7 line auto-play subtitle flickered',
  );
  const s7Tan = { ...s7.init(), phase: 'cross', crossKind: 'tangent2024' };
  assert.equal(
    resolveTimelineNarration('s7', s7Tan, 'zh', { loopFrac: 0.42, isScrubbing: false }),
    resolveTimelineNarration('s7', s7Tan, 'zh', { loopFrac: 0.44, isScrubbing: false }),
    's7 tangent2024 auto-play subtitle flickered',
  );
  const s8Obt = { ...s8.init(), ax: 0, ay: 0, bx: 4, by: 0, cx: -3, cy: 4 };
  assert.equal(
    resolveTimelineNarration('s8', s8Obt, 'zh', { loopFrac: 0.62, isScrubbing: false }),
    resolveTimelineNarration('s8', s8Obt, 'zh', { loopFrac: 0.64, isScrubbing: false }),
    's8 obtuse auto-play subtitle flickered',
  );

  // Scrubbing s0 quantizes x to 0.5 GB increments so displayed cost matches x identically
  const s0Scrub = resolveTimelineNarration('s0', s0.init(), 'zh', { loopFrac: 0.15066, isScrubbing: true });
  assert.ok(s0Scrub.includes('x = 3 GB') && s0Scrub.includes('$300') && s0Scrub.includes('$580') && !s0Scrub.includes('$301'), `s0 scrub quantization mismatch: ${s0Scrub}`);

  // 60° intersecting lines through origin emit exact √3 surd labels
  const ang60 = evaluateLocus('angle', { x: 1, y: 1 }, {
    L1: { A: 0, B: 1, C: 0 },
    L2: { A: Math.sqrt(3), B: -1, C: 0 },
  });
  assert.equal(ang60.valid, true);
  const angLbls = ang60.lines.map((l) => l.label).join(' | ');
  assert.ok(angLbls.includes('√3') && !angLbls.includes('0.866'), `Expected √3 surd labels at 60°, got: ${angLbls}`);

  // locusMethod enum alias normalization
  assert.equal(parseDeepLink('?s=6&locusMethod=dist').stateOverrides.locusMethod, 'dist');
  assert.equal(parseDeepLink('?s=6&locusMethod=algebra').stateOverrides.locusMethod, 'dist');
  assert.equal(parseDeepLink('?s=6&locusMethod=geom').stateOverrides.locusMethod, 'geo');

  // All 5 Paper 1 long questions include bilingual markingPoints
  assert.equal(LONG_QUESTIONS.length, 5);
  for (const lq of LONG_QUESTIONS) {
    assert.ok(Array.isArray(lq.markingPoints?.zh) && lq.markingPoints.zh.length >= 1, `missing zh markingPoints on ${lq.id}`);
    assert.ok(Array.isArray(lq.markingPoints?.en) && lq.markingPoints.en.length >= 1, `missing en markingPoints on ${lq.id}`);
  }

  // P1-7 Apollonius ZH hint wording fix
  const apCue = resolveTutorCue('s6', { ...s6.init(), mode: 'apollonius', locusRatio: 2 }, 'zh');
  const apStr = JSON.stringify(apCue);
  assert.ok(apStr.includes('係數同為') && apStr.includes('唔會對消') && !apStr.includes('係數唔相等對消'), `Unexpected Apollonius ZH cue: ${apStr}`);
});

// MAT-090: V4.5 TOUR_TIMELINES match audio/manifest.json, cover [0, durationSec] contiguously, clean markup & zero telemetry errors
defineTest('MAT-090', 'V4.5 TOUR_TIMELINES durations match manifest, contiguous cues, clean markup & valid cumulative scene telemetry', () => {
  const manifestPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'audio', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const durByTrack = new Map();
  for (const t of manifest.tracks || []) {
    if (t.track === 'tour_zh' || t.track === 'tour_en') {
      durByTrack.set(`${t.sceneId}:${t.track === 'tour_en' ? 'en' : 'zh'}`, t.durationSec);
    }
  }
  const bareCaret = /[A-Za-z0-9\u4e00-\u9fff]\^(?!\{)/;
  const bareLog = /\blog_(?!\{)(?:[A-Z0-9$])/;

  assert.equal(Object.keys(TOUR_TIMELINES).length, 10, 'TOUR_TIMELINES must define all 10 stations');
  for (const sc of SCENES) {
    for (const lang of ['zh', 'en']) {
      const tl = getTourTimeline(sc.id, lang);
      const expectedDur = durByTrack.get(`${sc.id}:${lang}`);
      assert.ok(expectedDur > 1, `missing manifest duration for ${sc.id}:${lang}`);
      approx(tl.durationSec, expectedDur, 0.01, `durationSec mismatch on ${sc.id}:${lang}`);
      assert.ok(Array.isArray(tl.cues) && tl.cues.length >= 3, `expected >= 3 cues on ${sc.id}:${lang}`);
      assert.equal(tl.cues[0].tStart, 0, `first cue must start at 0 on ${sc.id}:${lang}`);
      approx(tl.cues[tl.cues.length - 1].tEnd, tl.durationSec, 0.01, `last cue must end at durationSec on ${sc.id}:${lang}`);

      const st = sc.init();
      for (let i = 0; i < tl.cues.length; i++) {
        const c = tl.cues[i];
        assert.ok(c.tEnd > c.tStart, `non-positive cue duration on ${sc.id}:${lang}[${i}]`);
        if (i > 0) {
          approx(c.tStart, tl.cues[i - 1].tEnd, 1e-6, `gap/overlap between cues ${i - 1} and ${i} on ${sc.id}:${lang}`);
        }
        assert.ok(typeof c.subtitle === 'string' && c.subtitle.trim().length >= 8, `short/empty subtitle on ${sc.id}:${lang}[${i}]`);
        assert.ok(!/\bNaN\b|\bundefined\b/.test(c.subtitle), `bad token in subtitle ${sc.id}:${lang}[${i}]: ${c.subtitle}`);
        assert.ok(!bareCaret.test(c.subtitle), `bare ^ in subtitle ${sc.id}:${lang}[${i}]: ${c.subtitle}`);
        assert.ok(!bareLog.test(c.subtitle), `bare log_ in subtitle ${sc.id}:${lang}[${i}]: ${c.subtitle}`);
        if (c.set && typeof c.set === 'object') Object.assign(st, c.set);
        const tele = sc.getTelemetry(st, lang, { teacherMode: false });
        assert.ok(Array.isArray(tele) && tele.length >= 1, `empty telemetry on ${sc.id}:${lang}[${i}]`);
        for (const row of tele) {
          const scrubbed = String(row?.t || '')
            .replace(/m[₁₂] undefined/gi, '')
            .replace(/slope undefined/gi, '')
            .replace(/locus undefined/gi, '');
          assert.ok(!/\bNaN\b|\bundefined\b/.test(scrubbed), `bad telemetry on ${sc.id}:${lang}[${i}]: ${row?.t}`);
        }
        const mid = (c.tStart + c.tEnd) / 2;
        const hit = getTourCueAtTime(sc.id, lang, mid);
        assert.equal(hit.index, i, `getTourCueAtTime missed cue ${i} at ${mid} on ${sc.id}:${lang}`);
      }
      assert.equal(getTourCueAtTime(sc.id, lang, 0).index, 0);
      assert.equal(getTourCueAtTime(sc.id, lang, tl.durationSec).index, tl.cues.length - 1);
    }
  }
});

// MAT-091: V4.6 parseRichMathRuns AST, toPlainMathText flattening, HKDSE vertical proofs & UI_TEXT keys
defineTest('MAT-091', 'V4.6 parseRichMathRuns AST, proofParts/proofRows schema, zero raw underscores & V4.6 UI_TEXT keys', () => {
  const ast = parseRichMathRuns('m_{L} = \\frac{−1 + (−3)}{2} = \\sqrt{x^{2} + y^{2}}');
  assert.ok(ast.some((n) => n.type === 'sub' && n.text === 'L'), 'Expected _{L} sub node');
  assert.ok(ast.some((n) => n.type === 'frac' && Array.isArray(n.num) && Array.isArray(n.den)), 'Expected \\frac node');
  assert.ok(ast.some((n) => n.type === 'sqrt' && Array.isArray(n.body) && n.body.some((c) => c.type === 'sup' && c.text === '2')), 'Expected nested \\sqrt{...^{2}} node');

  const plain = toPlainMathText('r = \\frac{\\sqrt{x^{2} + 9}}{2}');
  assert.ok(plain.includes('√(') && plain.includes('/') && !plain.includes('\\frac') && !plain.includes('\\sqrt'), `Bad plain math: ${plain}`);

  const rawUndRe = /\b(?:m_(?:[A-Za-zΓ⊥]+)|M_(?:[A-Z]{2})|[xy]_M)\b/;
  const checkRow = (row, ctx) => {
    assert.ok(row && typeof row.expr === 'string' && row.expr.trim().length > 0, `${ctx}: missing expr`);
    const blob = `${row.op || ''} ${row.expr || ''} ${row.reason || ''} ${row.mark || ''}`;
    assert.ok(!/\bNaN\b|\bundefined\b/.test(blob), `${ctx}: NaN/undefined in "${blob}"`);
    assert.ok(!rawUndRe.test(blob), `${ctx}: raw underscore in "${blob}"`);
    const bareCaret = /[A-Za-z0-9\u4e00-\u9fff]\^(?!\{)/;
    assert.ok(!bareCaret.test(row.expr), `${ctx}: bare caret in "${row.expr}"`);
  };

  assert.equal(LONG_QUESTIONS.length, 5);
  for (const lq of LONG_QUESTIONS) {
    for (const lng of ['zh', 'en']) {
      const parts = lq.proofParts && lq.proofParts[lng];
      assert.ok(Array.isArray(parts) && parts.length >= 1, `LQ ${lq.id}.${lng} missing proofParts`);
      parts.forEach((pt, pi) => {
        assert.ok(pt.part && Array.isArray(pt.rows) && pt.rows.length >= 1, `LQ ${lq.id}.${lng}[${pi}] invalid`);
        pt.rows.forEach((r, ri) => checkRow(r, `LQ ${lq.id}.${lng}[${pi}].rows[${ri}]`));
      });
    }
  }

  assert.equal(DSE_LOCUS_CARDS.length, 12);
  for (const card of DSE_LOCUS_CARDS) {
    for (const lng of ['zh', 'en']) {
      const rows = card.proofRows && card.proofRows[lng];
      assert.ok(Array.isArray(rows) && rows.length >= 1, `DSE card ${card.id}.${lng} missing proofRows`);
      rows.forEach((r, ri) => checkRow(r, `DSE ${card.id}.${lng}[${ri}]`));
    }
  }

  assert.equal(QUIZ_BANK.length, 24);
  for (const q of QUIZ_BANK) {
    for (const lng of ['zh', 'en']) {
      const rows = q.proofRows && q.proofRows[lng];
      assert.ok(Array.isArray(rows) && rows.length >= 1, `Quiz ${q.id}.${lng} missing proofRows`);
      rows.forEach((r, ri) => checkRow(r, `Quiz ${q.id}.${lng}[${ri}]`));
    }
  }

  const reqKeys = [
    'icoTour', 'icoQuiz', 'icoNotes', 'icoGlossary', 'icoTeacher', 'icoTelemetry', 'icoTheatre',
    'viewAllShort', 'viewFShort', 'viewNFShort',
    'consoleTipToSliders', 'consoleTipToHidden', 'consoleTipToFull',
    'consoleLabelFull', 'consoleLabelSliders', 'consoleLabelHidden', 'zoomToggleAria',
  ];
  for (const k of reqKeys) {
    assert.ok(UI_TEXT.zh[k] && UI_TEXT.en[k], `Missing V4.6 UI_TEXT key ${k}`);
  }
  assert.equal(parseDeepLink('?console=sliders', '', 10).consoleMode, 'sliders');
  assert.equal(parseDeepLink('?console=hidden', '', 10).consoleMode, 'hidden');
  assert.equal(parseDeepLink('?console=invalid', '', 10).consoleMode, null);
});

let passed = 0;
let failed = 0;
for (const t of tests) {
  try {
    t.fn();
    console.log(`PASS ${t.id}: ${t.name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL ${t.id}: ${t.name}\n  -> ${err.stack || err.message}`);
    failed++;
  }
}

console.log(`\nSummary: ${passed}/${tests.length} passed, ${failed} failed.`);
process.exit(failed === 0 && passed === tests.length && tests.length >= 91 ? 0 : 1);
