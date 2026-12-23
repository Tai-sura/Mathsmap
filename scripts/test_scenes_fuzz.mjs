// Node runtime fuzz & dynamic-bounds regression test across all 10 UniplusMathsmap scenes.
import { SCENES } from '../src/scenes.js';

function mkCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return new Proxy({}, {
    get(_t, prop) {
      if (prop === 'measureText') return (s) => ({ width: String(s || '').length * 7 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => grad;
      return noop;
    },
    set() { return true; },
  });
}

function mkClassList() {
  const s = new Set();
  return {
    add(...xs) { xs.forEach((x) => s.add(x)); },
    remove(...xs) { xs.forEach((x) => s.delete(x)); },
    toggle(x, force) {
      if (force === undefined) {
        if (s.has(x)) { s.delete(x); return false; }
        s.add(x); return true;
      }
      if (force) s.add(x); else s.delete(x);
      return Boolean(force);
    },
    contains(x) { return s.has(x); },
  };
}

function mkEl(tag) {
  const attrs = {};
  const listeners = {};
  const style = {
    _props: {},
    setProperty(k, v) { this._props[k] = String(v); },
    getPropertyValue(k) { return this._props[k] || ''; },
  };
  return {
    tagName: String(tag).toUpperCase(),
    nodeType: 1,
    isConnected: true,
    children: [],
    className: '',
    textContent: '',
    value: '',
    min: '',
    max: '',
    step: '',
    style,
    dataset: {},
    getContext: () => mkCtx(),
    setAttribute(k, v) { attrs[k] = String(v); this[k] = String(v); },
    getAttribute(k) { return attrs[k]; },
    append(...kids) {
      for (const k of kids) {
        if (k == null) continue;
        if (Array.isArray(k)) this.children.push(...k);
        else this.children.push(k);
      }
    },
    addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
    dispatch(ev) { (listeners[ev] || []).forEach((fn) => fn()); },
    classList: mkClassList(),
    querySelectorAll() { return []; },
  };
}

globalThis.document = {
  createElement: mkEl,
  createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
};
globalThis.window = {
  innerWidth: 1440,
  innerHeight: 900,
  matchMedia: () => ({ matches: false }),
};

function collectRanges(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (node.tagName === 'INPUT' && node.type === 'range') out.push(node);
  if (Array.isArray(node.children)) {
    for (const ch of node.children) collectRanges(ch, out);
  }
  return out;
}

function collectSubBtns(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (node.tagName === 'BUTTON' && node.dataset?.s6Subpreset) out.push(node);
  if (Array.isArray(node.children)) {
    for (const ch of node.children) collectSubBtns(ch, out);
  }
  return out;
}

function mkApi(st) {
  return {
    get st() { return st; },
    lang: 'zh-HK',
    teacherMode: false,
    set(k, v) { st[k] = v; },
    explore() {},
    check() {},
    refresh() {},
    replayLoop() {},
    feedback() {},
    skip() {},
    jumpBeat() {},
    startScene() {},
  };
}

const failures = [];
let slidersTested = 0;
let rendersTested = 0;
let outOfRange = 0;

function runFrameCheck(sc, st, label) {
  for (const kDemo of [false, true]) {
    st.kineticDemo = kDemo;
    for (const loopFrac of [0, 0.25, 0.5, 0.75, 0.99]) {
      try {
        if (sc.getTelemetry) sc.getTelemetry(st, 'zh-HK', { teacherMode: false });
        if (sc.getContentBounds) sc.getContentBounds(st);
        sc.render(mkCtx(), 1440, 800, st, 2.5, 'zh-HK', {
          teacherMode: false,
          showInfo: true,
          loopFrac,
          playing: true,
          isUserDraggingMath: false,
          reducedMotion: false,
          view: { zoom: 1, panX: 0, panY: 0, autoFit: false, expanded: true },
        });
        rendersTested += 1;
      } catch (e) {
        failures.push({
          where: `${label} kDemo=${kDemo} loop=${loopFrac}`,
          err: `${e.name}: ${e.message}`,
          stack: (e.stack || '').split('\n')[1]?.trim(),
        });
      }
    }
  }
}

// 1. Sweep all 10 scenes x presets x modes x S6 sub-presets x all slider extreme values
for (const sc of SCENES) {
  const configs = [{ name: 'init', apply: () => {} }];
  for (const pr of sc.presets || []) {
    configs.push({ name: `preset:${pr.id}`, apply: (st) => Object.assign(st, pr.vals) });
  }
  for (const m of sc.modes || []) {
    configs.push({ name: `mode:${m.id}`, apply: (st) => m.apply(st) });
  }

  for (const cfg of configs) {
    const st = sc.init();
    cfg.apply(st);
    const label = `${sc.id}/${cfg.name}`;
    let root;
    try {
      root = sc.buildLabControls ? sc.buildLabControls(mkApi(st)) : null;
    } catch (e) {
      failures.push({ where: `buildLabControls ${label}`, err: `${e.name}: ${e.message}` });
      continue;
    }
    const ranges = collectRanges(root);
    for (const r of ranges) {
      slidersTested += 1;
      const mn = Number(r.min);
      const mx = Number(r.max);
      const val = Number(r.value);
      const name = r['aria-label'] || r.getAttribute('aria-label') || '?';
      if (val < mn - 1e-6 || val > mx + 1e-6) {
        outOfRange += 1;
        failures.push({ where: `${label} slider[${name}]`, err: `PRESET_OUT_OF_RANGE val=${val} [${mn}, ${mx}]` });
      }
      const testVals = new Set([mn, mx]);
      for (const s of [-1, 0, 1, 2, 3, 4, 6]) {
        if (s >= mn && s <= mx) testVals.add(s);
      }
      const saved = structuredClone(st);
      for (const tv of testVals) {
        Object.assign(st, structuredClone(saved));
        const rNode = sc.buildLabControls(mkApi(st));
        const r2 = collectRanges(rNode).find((x) => (x['aria-label'] || x.getAttribute('aria-label')) === name);
        if (!r2) continue;
        r2.value = String(tv);
        try {
          r2.dispatch('input');
        } catch (e) {
          failures.push({ where: `${label} onInput[${name}=${tv}]`, err: `${e.name}: ${e.message}` });
          continue;
        }
        runFrameCheck(sc, st, `${label} slider[${name}=${tv}]`);
      }
      Object.assign(st, saved);
    }
  }
}

// 2. Sweep S6 sub-presets explicitly
{
  const s6 = SCENES.find((s) => s.id === 's6');
  for (const m of s6.modes) {
    const stBase = s6.init();
    m.apply(stBase);
    const root = s6.buildLabControls(mkApi(stBase));
    const subs = collectSubBtns(root);
    for (const btn of subs) {
      const st = s6.init();
      m.apply(st);
      const r2 = s6.buildLabControls(mkApi(st));
      const b2 = collectSubBtns(r2).find((x) => x.dataset.s6Subpreset === btn.dataset.s6Subpreset);
      if (b2 && typeof b2.onclick === 'function') {
        b2.onclick();
        runFrameCheck(s6, st, `s6/sub:${btn.dataset.s6Subpreset}`);
      }
    }
  }
}

// 3. Explicit degenerate geometric states (crash immunity)
const degenCases = [
  ['s6', { mode: 'bisector', locusAx: 6, locusAy: 2, locusBx: 6, locusBy: 2, px: 3, py: 4 }],
  ['s6', { mode: 'diameter', locusAx: 6, locusAy: 2, locusBx: 6, locusBy: 2, px: 3, py: 4 }],
  ['s6', { mode: 'diameter', locusAx: 0, locusAy: 2, locusBx: 0, locusBy: 2, px: 0, py: 2 }],
  ['s6', { mode: 'apollonius', locusAx: 0, locusAy: 2, locusBx: 0, locusBy: 2, locusRatio: 2, px: 3, py: 4 }],
  ['s6', { mode: 'apollonius', locusAx: 0, locusAy: 2, locusBx: 6, locusBy: 2, locusRatio: 1, px: 3, py: 4 }],
  ['s6', { mode: 'parabola', locusFocusX: 3, locusFocusY: 2, locusDirK: 2, px: 3, py: 4 }],
  ['s6', { mode: 'midline', locusC1: 2, locusC2: 2, locusM: 0.5, px: 3, py: 4 }],
  ['s6', { mode: 'circle', locusR: 0, locusAx: 0, locusAy: 0, px: 0, py: 0 }],
  ['s6', { mode: 'angle', locusAngleDeg: 0, px: 1, py: 1 }],
  ['s6', { mode: 'angle', locusAngleDeg: 180, px: 1, py: 1 }],
  ['s7', { mode: 'general', leadCoeff: 0, D: -6, E: -8, F: 0 }],
  ['s7', { mode: 'chord2017', chordAngA: 1.0, chordAngB: 1.0 }],
  ['s7', { mode: 'tangent2024', extX: 2, extY: -1, extUx: 2, extUy: -1 }],
  ['s8', { ax: 0, ay: 0, bx: 6, by: 0, cx: 3, cy: 0 }],
  ['s8', { ax: 0, ay: 0, bx: 0, by: 0, cx: 3, cy: 4 }],
  ['s3', { mode: 'garden', phase: 'garden', fenceLen: 12, x: 14 }],
  ['s3', { mode: 'vertex', phase: 'vertex', a: 0, h: 2, k: 3 }],
  ['s2', { phase: 'twopoint', x1: 2, y1: 3, x2: 2, y2: 3 }],
  ['s2', { phase: 'perp', m1: 0, m2: 0 }],
  ['s1', { m1: 0, c1: 2, m2: 0, c2: 2 }],
];
for (const [id, patch] of degenCases) {
  const sc = SCENES.find((s) => s.id === id);
  const st = { ...sc.init(), ...patch };
  runFrameCheck(sc, st, `DEGEN:${id}:${JSON.stringify(patch)}`);
}

// 4. Targeted dynamic-bounds & coincident-guard assertions
{
  // S3: Fence P 24 -> 40 -> 12 updates Width x max & clamps st.x & --pct
  const s3 = SCENES.find((s) => s.id === 's3');
  const st = s3.init();
  const root = s3.buildLabControls(mkApi(st));
  const ranges = collectRanges(root);
  const sX = ranges.find((r) => (r['aria-label'] || r.getAttribute('aria-label')).includes('闊度 x'));
  const sFence = ranges.find((r) => (r['aria-label'] || r.getAttribute('aria-label')).includes('總圍欄 P'));
  if (!sX || !sFence) {
    failures.push({ where: 'assert:s3', err: 'Missing S3 sliders' });
  } else {
    sFence.value = '40'; sFence.dispatch('input');
    if (Number(sX.max) < 22) failures.push({ where: 'assert:s3', err: `Expected sX.max >= 22, got ${sX.max}` });
    sX.value = '18'; sX.dispatch('input');
    sFence.value = '12'; sFence.dispatch('input');
    if (Number(sX.max) !== 13) failures.push({ where: 'assert:s3', err: `Expected sX.max === 13, got ${sX.max}` });
    if (st.x !== 13) failures.push({ where: 'assert:s3', err: `Expected clamped st.x === 13, got ${st.x}` });
    if (sX.style.getPropertyValue('--pct') !== '100%') {
      failures.push({ where: 'assert:s3', err: `Expected --pct === 100%, got ${sX.style.getPropertyValue('--pct')}` });
    }
  }
}
{
  // S0: Plan A=80, BaseB=700, Plan B=60 => break-even 35 GB => Usage x max >= 35
  const s0 = SCENES.find((s) => s.id === 's0');
  const st = s0.init();
  const root = s0.buildLabControls(mkApi(st));
  const ranges = collectRanges(root);
  const sX = ranges.find((r) => (r['aria-label'] || r.getAttribute('aria-label')).includes('用量 x'));
  const sA = ranges.find((r) => (r['aria-label'] || r.getAttribute('aria-label')).includes('Plan A'));
  const sBase = ranges.find((r) => (r['aria-label'] || r.getAttribute('aria-label')).includes('月費'));
  const sB = ranges.find((r) => (r['aria-label'] || r.getAttribute('aria-label')).includes('Plan B 每'));
  sA.value = '80'; sA.dispatch('input');
  sBase.value = '700'; sBase.dispatch('input');
  sB.value = '60'; sB.dispatch('input');
  if (Number(sX.max) < 35) failures.push({ where: 'assert:s0', err: `Expected sX.max >= 35, got ${sX.max}` });
}
{
  // S6: diameter sliding B.x onto A.x=0 guards B !== A and telemetry stays valid
  const s6 = SCENES.find((s) => s.id === 's6');
  const st = s6.init();
  Object.assign(st, s6.presets.find((p) => p.id === 's6-diameter').vals);
  const root = s6.buildLabControls(mkApi(st));
  const sBx = collectRanges(root).find((r) => (r['aria-label'] || r.getAttribute('aria-label')) === 'B.x');
  sBx.value = '0'; sBx.dispatch('input');
  if (Math.hypot(st.locusBx - st.locusAx, st.locusBy - st.locusAy) < 0.49) {
    failures.push({ where: 'assert:s6-diameter', err: `B coincided with A: (${st.locusBx},${st.locusBy})` });
  }
  const tel = s6.getTelemetry(st, 'zh-HK', {});
  if (!tel.some((l) => l.t.includes('excl. A,B') || l.t.includes('除 A, B'))) {
    failures.push({ where: 'assert:s6-diameter', err: `Unexpected telemetry: ${JSON.stringify(tel)}` });
  }
}
{
  // S7: chord2017 max === 6.28 and slider guard prevents angA === angB
  const s7 = SCENES.find((s) => s.id === 's7');
  const st = s7.init();
  Object.assign(st, s7.presets.find((p) => p.id === 's7-chord-2017').vals);
  const root = s7.buildLabControls(mkApi(st));
  const sA = collectRanges(root).find((r) => (r['aria-label'] || r.getAttribute('aria-label')) === 'θ_A');
  if (Number(sA.max) !== 6.28) failures.push({ where: 'assert:s7-chord', err: `Expected θ_A max 6.28, got ${sA.max}` });
  sA.value = String(st.chordAngB); sA.dispatch('input');
  if (Math.abs(st.chordAngA - st.chordAngB) < 0.14) {
    failures.push({ where: 'assert:s7-chord', err: `θ_A collided with θ_B: ${st.chordAngA} vs ${st.chordAngB}` });
  }
}
{
  // S8: presets restore showAll: 1 after s8-2019-incentre
  const s8 = SCENES.find((s) => s.id === 's8');
  const st = s8.init();
  Object.assign(st, s8.presets.find((p) => p.id === 's8-2019-incentre').vals);
  Object.assign(st, s8.presets.find((p) => p.id === 's8-right').vals);
  if (st.showAll !== 1) failures.push({ where: 'assert:s8-showAll', err: `Expected showAll === 1, got ${st.showAll}` });
}

const ok = failures.length === 0;
console.log(JSON.stringify({
  ok,
  slidersTested,
  rendersTested,
  outOfRange,
  failuresCount: failures.length,
  failures: failures.slice(0, 20),
}, null, 2));
process.exit(ok ? 0 : 1);
