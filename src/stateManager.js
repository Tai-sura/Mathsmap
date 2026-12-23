/**
 * Uni+ State Separation, SessionStateStack, Mastery Tracking & Whitelisted Deep Links
 * Explicitly rejects unvalidated JSON.parse URL overrides (Blacklist Rule / Security).
 */

export const MASTERY_RANK = {
  unvisited: 0,
  visited: 1,
  explored: 2,
  understood: 3,
  applied: 4,
  mastered: 5,
};

export function upgradeMastery(map, sceneId, level) {
  const cur = map[sceneId] || 'unvisited';
  if ((MASTERY_RANK[level] || 0) > (MASTERY_RANK[cur] || 0)) {
    map[sceneId] = level;
  }
  return map[sceneId];
}

export class SessionStateStack {
  constructor() {
    this.stack = [];
  }

  push(layerKind, snapshotObj) {
    this.stack.push({
      layerKind,
      snapshot: JSON.parse(JSON.stringify(snapshotObj)),
    });
  }

  pop(layerKind) {
    for (let i = this.stack.length - 1; i >= 0; i--) {
      if (!layerKind || this.stack[i].layerKind === layerKind) {
        const [item] = this.stack.splice(i, 1);
        return item.snapshot;
      }
    }
    return null;
  }

  has(layerKind) {
    return this.stack.some((s) => s.layerKind === layerKind);
  }

  clear() {
    this.stack.length = 0;
  }
}

const NUMERIC_ALLOWLIST = {
  x: [-20, 40],
  rateA: [10, 300],
  baseB: [0, 1200],
  rateB: [10, 300],
  m1: [-6, 6],
  c1: [-8, 8],
  m2: [-8, 8],
  c2: [-12, 12],
  x0: [-10, 10],
  x1: [-6, 6],
  y1: [-6, 6],
  x2: [-6, 6],
  y2: [-6, 6],
  fenceLen: [12, 40],
  deltaA: [-3, 3],
  deltaK: [-6, 6],
  powerK: [0.5, 12],
  powerN: [0.5, 4],
  expK: [0.5, 12],
  expA: [1.5, 6],
  locusAx: [-6, 10],
  locusAy: [-6, 10],
  locusBx: [-4, 10],
  locusBy: [-6, 10],
  locusR: [1, 6],
  locusD: [0.5, 5],
  locusRefK: [-3, 6],
  locusM: [-3, 3],
  locusC1: [-6, 8],
  locusC2: [-6, 8],
  locusOx: [-4, 8],
  locusOy: [-4, 8],
  locusAngleDeg: [20, 150],
  locusFocusX: [-4, 9],
  locusFocusY: [-4, 8],
  locusDirK: [-4, 6],
  locusRatio: [0.5, 3],
  extUx: [-10, 18],
  extUy: [-14, 12],
  chordAngA: [-7, 7],
  chordAngB: [-7, 7],
  lineM: [-4, 4],
  refX: [-5, 5],
  m: [5, 200],
  c: [-50, 1000],
  a: [-5, 5],
  b: [-5, 5],
  h: [-8, 8],
  k: [-8, 12],
  L: [-10, 12],
  D: [-20, 20],
  E: [-20, 20],
  F: [-20, 35],
  leadCoeff: [-5, 5],
  lineB: [-12, 12],
  xVert: [-10, 10],
  px: [-10, 16],
  py: [-10, 14],
  ax: [-8, 16],
  ay: [-8, 16],
  bx: [-8, 16],
  by: [-8, 16],
  cx: [-8, 16],
  cy: [-8, 16],
  constrStep: [0, 7],
  base: [2, 10],
  selected: [1, 5],
  euler: [0, 1],
};

const ENUM_ALLOWLIST = {
  phase: ['mc', 'perp', 'q', 'twopoint', 'garden', 'vertex', 'delta', 'build', 'order', 'general', 'line', 'cross', 'free', 'construct', 'constraint'],
  mode: ['bisector', 'circle', 'diameter', 'parallel', 'midline', 'angle', 'parabola', 'apollonius'],
  locusMethod: ['geo', 'dist', 'geom', 'algebra'],
  crossKind: ['chord2017', 'tangent2024'],
  dataset: ['power', 'exp'],
  family: ['quad', 'abs', 'cubic', 'asym'],
  sx: ['lin', 'log'],
  sy: ['lin', 'log'],
  active: ['O', 'I', 'G', 'H'],
  lineKind: ['slope', 'vertical'],
  mapFilter: ['all', 'F', 'NF'],
};

const BOOL_ALLOWLIST = ['hvPair', 'snapToLocus', 'hideIntersection', 'showPerp', 'showFullLocus', 'show2019Bisector', 'showAlgProof'];

export const STORAGE_KEY = 'uniplus_mathsmap_v4_progress';
const LEGACY_STORAGE_KEY = 'uniplus_point_journey_v2_progress';
export const STORAGE_SCHEMA_VERSION = 4;

export function loadProgress(sceneIds = [], quizLen = 24) {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

    const version = Number.isInteger(parsed.version) ? parsed.version : 2;
    const lang = parsed.lang === 'en' ? 'en' : (parsed.lang === 'zh' ? 'zh' : null);

    const mastery = {};
    const validIds = new Set(sceneIds);
    if (parsed.mastery && typeof parsed.mastery === 'object' && !Array.isArray(parsed.mastery)) {
      for (const id of Object.keys(parsed.mastery)) {
        if (!validIds.has(id)) continue;
        const lvl = parsed.mastery[id];
        if (typeof lvl === 'string' && Object.prototype.hasOwnProperty.call(MASTERY_RANK, lvl)) {
          mastery[id] = lvl;
        }
      }
    }

    const quizAnswers = Array(quizLen).fill(null);
    if (Array.isArray(parsed.quizAnswers)) {
      const nCopy = Math.min(parsed.quizAnswers.length, quizLen);
      for (let i = 0; i < nCopy; i++) {
        const a = parsed.quizAnswers[i];
        if (a === 0 || a === 1 || a === 2 || a === 3) quizAnswers[i] = a;
      }
    }
    return { version, lang, mastery, quizAnswers };
  } catch (_) {
    return null;
  }
}

export function saveProgress(mastery, quizAnswers, opts = {}) {
  try {
    if (typeof localStorage === 'undefined') return false;
    const safeMastery = {};
    if (mastery && typeof mastery === 'object') {
      for (const [k, v] of Object.entries(mastery)) {
        if (typeof v === 'string' && Object.prototype.hasOwnProperty.call(MASTERY_RANK, v)) {
          safeMastery[k] = v;
        }
      }
    }
    const safeAnswers = Array.isArray(quizAnswers)
      ? quizAnswers.map((v) => (v === 0 || v === 1 || v === 2 || v === 3 ? v : null))
      : [];
    let safeLang = opts.lang === 'en' ? 'en' : (opts.lang === 'zh' ? 'zh' : null);
    if (!safeLang) {
      try {
        const prev = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (prev && (prev.lang === 'en' || prev.lang === 'zh')) safeLang = prev.lang;
      } catch (_) {}
    }
    const payload = { version: STORAGE_SCHEMA_VERSION, mastery: safeMastery, quizAnswers: safeAnswers };
    if (safeLang) payload.lang = safeLang;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (_) {
    return false;
  }
}

export function clearProgress() {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch (_) {
    return false;
  }
}

function parseStationParam(raw, sceneCount) {
  if (typeof raw !== 'string') return null;
  const m = /^\s*s?(\d+)\s*$/i.exec(raw);
  if (!m) return null;
  const si = parseInt(m[1], 10);
  return Number.isFinite(si) ? clampInt(si, 0, sceneCount - 1) : null;
}

/**
 * Strictly parses whitelisted query and hash parameters.
 * Rejects unvalidated JSON URL state overrides.
 */
export function parseDeepLink(searchStr = '', hashStr = '', sceneCount = 10) {
  const out = {
    sceneIdx: null,
    beatIdx: null,
    lang: null,
    preset: null,
    view: null,
    tour: false,
    info: null,
    teacher: false,
    theatre: false,
    consoleMode: null,
    tutor: null,
    paused: false,
    subFull: false,
    quiz: false,
    glossary: false,
    speed: null,
    stateOverrides: {},
  };

  const hashMatch = /^#?s?(\d+)(?:[b.-](\d+))?/.exec(hashStr || '');
  if (hashMatch) {
    out.sceneIdx = clampInt(parseInt(hashMatch[1], 10), 0, sceneCount - 1);
    if (hashMatch[2] != null) {
      out.beatIdx = clampInt(parseInt(hashMatch[2], 10), 0, 30);
      out.paused = true;
    }
  }

  const q = new URLSearchParams(searchStr || '');
  const qScene = parseStationParam(q.get('s'), sceneCount)
    ?? parseStationParam(q.get('scene'), sceneCount)
    ?? parseStationParam(q.get('station'), sceneCount);
  if (qScene != null) out.sceneIdx = qScene;
  if (q.has('b')) {
    const bi = parseInt(q.get('b'), 10);
    if (Number.isFinite(bi)) out.beatIdx = clampInt(bi, 0, 30);
  } else if (q.has('beat')) {
    const beat1 = parseInt(q.get('beat'), 10);
    if (Number.isFinite(beat1)) out.beatIdx = clampInt(beat1 - 1, 0, 30);
  }
  const lang = q.get('lang');
  if (lang === 'zh' || lang === 'zh-HK') out.lang = 'zh';
  else if (lang === 'en') out.lang = 'en';

  const preset = q.get('preset');
  if (preset && /^[a-z0-9_-]{2,40}$/i.test(preset)) out.preset = preset;

  const view = q.get('view');
  if (view === 'all' || view === 'F' || view === 'NF') out.view = view;

  const cMode = q.get('console');
  if (cMode === 'full' || cMode === 'sliders' || cMode === 'hidden') out.consoleMode = cMode;

  if (q.has('speed')) {
    const sp = Number(q.get('speed'));
    if (sp === 0.5 || sp === 1 || sp === 1.5 || sp === 2) out.speed = sp;
  }

  if (q.get('tour') === '1') out.tour = true;
  if (q.get('info') === '0') out.info = false;
  else if (q.get('info') === '1') out.info = true;
  if (q.get('teacher') === '1') out.teacher = true;
  if (q.get('theatre') === '1') out.theatre = true;
  if (q.get('tutor') === '0') out.tutor = false;
  else if (q.get('tutor') === '1') out.tutor = true;
  if (q.get('paused') === '1' || q.get('still') === '1' || q.get('still') === 'true') out.paused = true;
  if (q.get('sub') === '1') out.subFull = true;
  if (q.get('quiz') === '1') out.quiz = true;
  if (q.get('glossary') === '1') out.glossary = true;

  for (const [key, [min, max]] of Object.entries(NUMERIC_ALLOWLIST)) {
    if (!q.has(key)) continue;
    const val = Number(q.get(key));
    if (Number.isFinite(val)) {
      let clamped = Math.max(min, Math.min(max, val));
      if (key === 'base') clamped = clamped === 2 ? 2 : 10;
      else if (key === 'euler') clamped = clamped >= 0.5 ? 1 : 0;
      else if (key === 'selected') clamped = clampInt(clamped, 1, 5);
      else if (key === 'constrStep') clamped = clampInt(clamped, 1, 7);
      else if (key === 'leadCoeff' && Math.abs(clamped) < 1e-9) clamped = 1;
      out.stateOverrides[key] = clamped;
    }
  }

  for (const [key, allowed] of Object.entries(ENUM_ALLOWLIST)) {
    if (!q.has(key)) continue;
    let val = q.get(key);
    if (allowed.includes(val)) {
      if (key === 'locusMethod') {
        if (val === 'geom') val = 'geo';
        else if (val === 'algebra') val = 'dist';
      }
      out.stateOverrides[key] = val;
    }
  }

  for (const key of BOOL_ALLOWLIST) {
    if (!q.has(key)) continue;
    const v = q.get(key);
    if (v === '1' || v === 'true') out.stateOverrides[key] = true;
    else if (v === '0' || v === 'false') out.stateOverrides[key] = false;
  }

  return out;
}

export function buildDeepLink({ origin = '', pathname = '/', sceneIdx, beatIdx, lang, view, tour, info, teacher, theatre, tutor, paused, speed, st }) {
  const q = new URLSearchParams();
  q.set('s', String(sceneIdx));
  if (beatIdx != null) q.set('b', String(beatIdx));
  q.set('lang', lang === 'en' ? 'en' : 'zh-HK');
  if (view === 'F' || view === 'NF') q.set('view', view);
  if (tour) q.set('tour', '1');
  if (info === false) q.set('info', '0');
  if (st && typeof st.activePreset === 'string' && /^[a-z0-9_-]{2,40}$/i.test(st.activePreset)) {
    q.set('preset', st.activePreset);
  }
  if (teacher) q.set('teacher', '1');
  if (theatre) q.set('theatre', '1');
  if (tutor === false) q.set('tutor', '0');
  if (paused) q.set('paused', '1');
  if (speed && [0.5, 1.5, 2].includes(speed)) q.set('speed', String(speed));
  if (st && typeof st === 'object') {
    for (const key of Object.keys(ENUM_ALLOWLIST)) {
      if (typeof st[key] === 'string' && ENUM_ALLOWLIST[key].includes(st[key])) {
        q.set(key, st[key]);
      }
    }
    for (const key of Object.keys(NUMERIC_ALLOWLIST)) {
      if (typeof st[key] === 'number' && Number.isFinite(st[key])) {
        q.set(key, String(Math.round(st[key] * 1000) / 1000));
      }
    }
    for (const key of BOOL_ALLOWLIST) {
      if (typeof st[key] === 'boolean') {
        q.set(key, st[key] ? '1' : '0');
      }
    }
  }
  return `${origin}${pathname}?${q.toString()}`;
}

function clampInt(n, min, max) {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}
