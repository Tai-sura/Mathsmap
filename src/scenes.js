/**
 * Uni+ `一個點嘅旅程` V2 — Bilingual Scene Definitions (s0..s9)
 * All math derives strictly from `src/mathEngine.js` (SSOT).
 * Fixes all 8 real V1 bugs and deeply upgrades MVP 1 (s0,s1,s2), MVP 2 (s3), and MVP 3 (s6,s7,s8).
 */
import * as M from './mathEngine.js';
import { PAL, Plot, bg, dot, drawAlgebraCard, drawConditionPill, drawStamp, fmtN, neon, panelR, txt } from './plotEngine.js';
import { ROUTES, S8_CONSTRUCT_STEPS } from './mathmapBridge.js';

function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) {
    for (const k in attrs) {
      const v = attrs[k];
      if (k === 'cls') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'style' && v && typeof v === 'object') {
        for (const sk in v) {
          if (sk.startsWith('--')) e.style.setProperty(sk, v[sk]);
          else e.style[sk] = v[sk];
        }
      } else if (k.startsWith('on') && typeof v === 'function') {
        e.addEventListener(k.slice(2), v);
      } else if (v !== false && v != null) {
        e.setAttribute(k, v === true ? '' : String(v));
      }
    }
  }
  const add = (kid) => {
    if (kid == null) return;
    if (Array.isArray(kid)) kid.forEach(add);
    else e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  };
  kids.forEach(add);
  return e;
}

function niceExpandBound(val, step, span, isMax, hardMin, hardMax) {
  const safeStep = Number.isFinite(step) && step > 0 ? step : 0.5;
  const grid = Math.max(safeStep, 0.5);
  const pad = span <= 10 ? Math.max(1, safeStep * 2) : Math.max(2, safeStep * 4);
  if (isMax) {
    let next = Math.ceil((val + pad * 0.5) / grid) * grid;
    if (next < val) next = Math.ceil(val / safeStep) * safeStep;
    if (Number.isFinite(hardMax)) next = Math.min(hardMax, Math.max(next, Math.min(hardMax, val)));
    return Math.round(next * 1000) / 1000;
  }
  let next = Math.floor((val - pad * 0.5) / grid) * grid;
  if (next > val) next = Math.floor(val / safeStep) * safeStep;
  if (Number.isFinite(hardMin)) next = Math.max(hardMin, Math.min(next, Math.max(hardMin, val)));
  return Math.round(next * 1000) / 1000;
}

function sliderCtrl(o) {
  const fmt = o.fmt || ((v) => M.fmtNum(v, { dp: 2 }));
  const stepNum = Number(o.step);
  const hardMin = o.hardMin !== undefined ? Number(o.hardMin) : -1000;
  const hardMax = o.hardMax !== undefined ? Number(o.hardMax) : 1000;
  const lbl = el('span', { cls: 'slabel', text: o.label });
  const out = el('span', { cls: 'sval' });
  const head = el('div', { cls: 'slider-head' }, lbl, out);
  const initMin = Math.min(Number(o.min), Number.isFinite(Number(o.value)) ? Number(o.value) : Number(o.min));
  const initMax = Math.max(Number(o.max), Number.isFinite(Number(o.value)) ? Number(o.value) : Number(o.max));
  const input = el('input', {
    type: 'range',
    min: initMin,
    max: initMax,
    step: o.step,
    value: o.value,
    'aria-label': o.ariaLabel || o.label,
  });
  let userInteracting = false;
  let lastLiveVal = NaN;
  let lastLiveText = '';
  const syncPct = (v) => {
    const mn = Number(input.min);
    const mx = Number(input.max);
    const span = Math.max(1e-9, mx - mn);
    const pct = Math.max(0, Math.min(100, ((Number(v) - mn) / span) * 100));
    input.style.setProperty('--pct', `${pct}%`);
  };
  const endInteract = () => { userInteracting = false; };
  input.addEventListener('pointerdown', () => { userInteracting = true; });
  input.addEventListener('pointerup', endInteract);
  input.addEventListener('pointercancel', endInteract);
  input.addEventListener('change', endInteract);
  input.addEventListener('input', () => {
    const v = parseFloat(input.value);
    out.textContent = fmt(v);
    syncPct(v);
    lastLiveVal = v;
    lastLiveText = '';
    o.onInput(v);
    if (o.key && typeof input.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      input.dispatchEvent(new CustomEvent('mathsmap:slider', {
        bubbles: true,
        detail: { key: o.key, label: o.label, value: v },
      }));
    }
  });
  const initV = parseFloat(input.value);
  out.textContent = fmt(initV);
  syncPct(initV);
  const wrap = el('label', { cls: 'slider' }, head, input);
  if (o.key) wrap.dataset.sliderKey = o.key;

  const expandFor = (v) => {
    let mn = Number(input.min);
    let mx = Number(input.max);
    const span = Math.max(1, mx - mn);
    if (v < mn) {
      mn = niceExpandBound(v, stepNum, span, false, hardMin, hardMax);
      input.min = String(mn);
    }
    if (v > mx) {
      mx = niceExpandBound(v, stepNum, span, true, hardMin, hardMax);
      input.max = String(mx);
    }
    return { mn, mx };
  };

  return {
    wrap,
    input,
    out,
    setBounds(min, max, opts = {}) {
      const nextMin = Number(min);
      const nextMax = Number(max);
      input.min = String(nextMin);
      input.max = String(nextMax);
      let cur = opts.value !== undefined ? Number(opts.value) : parseFloat(input.value);
      if (!Number.isFinite(cur)) cur = nextMin;
      if (opts.clamp) cur = Math.max(nextMin, Math.min(nextMax, cur));
      input.value = String(cur);
      out.textContent = fmt(cur);
      syncPct(cur);
      lastLiveVal = cur;
      lastLiveText = '';
      return cur;
    },
    set(v, opts = {}) {
      const num = Number(v);
      if (!Number.isFinite(num)) return;
      if (opts.expand) expandFor(num);
      input.value = String(num);
      out.textContent = fmt(num);
      syncPct(num);
      lastLiveVal = num;
      lastLiveText = '';
    },
    setKineticLive(active, v, opts = {}) {
      const isLive = Boolean(active);
      const wasLive = wrap.classList.contains('kinetic-live');
      if (wasLive !== isLive) wrap.classList.toggle('kinetic-live', isLive);
      if (!isLive) {
        lastLiveVal = NaN;
        lastLiveText = '';
        return;
      }
      if (userInteracting) return;
      const num = Number(v);
      if (!Number.isFinite(num)) {
        if (opts.displayText && opts.displayText !== lastLiveText) {
          out.textContent = opts.displayText;
          lastLiveText = opts.displayText;
        }
        return;
      }
      if (wasLive && Math.abs(num - lastLiveVal) < 1e-4 && (opts.displayText || '') === lastLiveText) return;
      let mn = Number(input.min);
      let mx = Number(input.max);
      if (opts.expand) {
        const b = expandFor(num);
        mn = b.mn;
        mx = b.mx;
      }
      const displayVal = opts.clampDisplay ? Math.max(mn, Math.min(mx, num)) : num;
      input.value = String(displayVal);
      out.textContent = opts.displayText !== undefined ? opts.displayText : fmt(num);
      syncPct(displayVal);
      lastLiveVal = num;
      lastLiveText = opts.displayText || '';
    },
  };
}

function choiceBtn(label, onClick, opt = {}) {
  return el('button', {
    cls: 'btn ' + (opt.cls || ''),
    text: label,
    style: opt.color ? { '--bc': opt.color } : null,
    onclick: onClick,
  });
}

function makeKineticToggle(sceneObj, btnId, api) {
  const st = api.st;
  const lang = api.lang;
  const kineticOn = st.kineticDemo !== false;
  const kineticBtn = choiceBtn(
    kineticOn
      ? (lang === 'en' ? 'Kinetic Demo: ON' : '動態示範：開')
      : (lang === 'en' ? 'Kinetic Demo: OFF' : '動態示範：關'),
    () => {
      st.kineticDemo = !(st.kineticDemo !== false);
      if (st.kineticDemo && typeof api.replayLoop === 'function') api.replayLoop();
      else if (!st.kineticDemo && typeof sceneObj._clearKineticSliderLive === 'function') sceneObj._clearKineticSliderLive(st);
      api.refresh();
    },
    { cls: kineticOn ? 'on' : '', color: 'var(--amber)' }
  );
  kineticBtn.id = btnId;
  sceneObj._kineticBtn = { btn: kineticBtn, lang };
  sceneObj._syncKineticBtn = () => {
    const ref = sceneObj._kineticBtn;
    if (!ref?.btn?.isConnected) return;
    const curSt = sceneObj._st || st;
    const on = curSt.kineticDemo !== false;
    ref.btn.classList.toggle('on', on);
    ref.btn.textContent = on
      ? (ref.lang === 'en' ? 'Kinetic Demo: ON' : '動態示範：開')
      : (ref.lang === 'en' ? 'Kinetic Demo: OFF' : '動態示範：關');
    if (!on && typeof sceneObj._clearKineticSliderLive === 'function') sceneObj._clearKineticSliderLive(null);
  };
  return kineticBtn;
}

function presetBar(presets, api, onSelect) {
  if (!presets || !presets.length) return null;
  const lang = api.lang;
  return el(
    'div',
    { cls: 'preset-row' },
    el('span', { cls: 'slabel', text: lang === 'en' ? 'Presets:' : '預設：' }),
    presets.map((pr) =>
      el('button', {
        cls: 'seg' + (api.st.activePreset === pr.id ? ' on' : ''),
        'data-preset-id': pr.id,
        text: pr.label[lang],
        onclick: () => {
          api.set('activePreset', pr.id);
          onSelect(pr);
          api.explore();
          api.check();
          api.refresh();
        },
      })
    )
  );
}

/* ============================================================================
 * 0 | Opening: Two Tariff Plans
 * ============================================================================ */
const S0 = {
  id: 's0',
  level: 'F',
  chapter: { zh: '第 1 站', en: 'Station 1' },
  short: { zh: '收費', en: 'Plans' },
  dockTitle: { zh: '收費交點', en: 'Plans' },
  title: { zh: '兩個 Plan 嘅戰爭（實物定義域 x ≥ 0）', en: 'Battle of Two Mobile Plans (Domain x ≥ 0)' },
  isGeometric: false,
  modes: [
    {
      id: 'A',
      label: { zh: '實物比價', en: 'Cost Compare' },
      isActive: (st) => !st.hideIntersection,
      apply: (st) => { st.hideIntersection = false; },
    },
    {
      id: 'B',
      label: { zh: '隱藏交點預測', en: 'Hide & Predict' },
      isActive: (st) => Boolean(st.hideIntersection),
      apply: (st) => { st.hideIntersection = true; },
    },
  ],
  presets: [
    { id: 's0-default', pedagogy: 'P1', label: { zh: '標準 (10 GB 打和)', en: 'Standard (10 GB Tie)' }, vals: { rateA: 100, baseB: 400, rateB: 60, x: 10, hideIntersection: false } },
    { id: 's0-predict', pedagogy: 'P3', label: { zh: '隱藏交點預測', en: 'Hide Intersection' }, vals: { rateA: 100, baseB: 400, rateB: 60, x: 4, hideIntersection: true } },
    { id: 's0-parallel', pedagogy: 'P2', label: { zh: '平行方案 (永不打和)', en: 'Parallel (No Tie)' }, vals: { rateA: 80, baseB: 400, rateB: 80, x: 8, hideIntersection: false } },
    { id: 's0-neg', pedagogy: 'P4', label: { zh: '負數交點陷阱', en: 'Negative x Trap' }, vals: { rateA: 60, baseB: 200, rateB: 100, x: 5, hideIntersection: false } },
  ],
  init() {
    return {
      x: 4,
      rateA: 100,
      baseB: 400,
      rateB: 60,
      pA: 1,
      pB: 1,
      showX: 1,
      hideIntersection: false,
      choice: 0,
      activePreset: null,
      mood: 'idle',
    };
  },
  beats: [
    { say: { zh: '你有冇諗過，兩張電訊收費表可以畫成兩條直線？', en: 'Ever noticed two phone tariff plans form two straight lines?' }, dur: 3.8, set: { mood: 'think', x: 2, pA: 1, pB: 1 } },
    { say: { zh: 'Plan A：$100 × 用量（GB）；Plan B：$400 + $60 × 用量。', en: 'Plan A: $100x; Plan B: $400 + $60x.' }, dur: 3.8, set: { pA: 1, pB: 1 } },
    { say: { zh: '試下拖動用量 x：邊個用量兩個 Plan 一樣價？亦可以改月費睇負數陷阱！', en: 'Drag usage x to find where both plans cost the same (remember x ≥ 0!).' }, dur: 999, ctrl: 'usage', wait: 'hit10', mood: 'think' },
    { say: { zh: '交叉點係 (10 GB, $1000)——就係聯立方程嘅解。', en: 'Intersection (10 GB, $1000) is the simultaneous solution.' }, dur: 4.0, set: { showX: 1, hideIntersection: false } },
    { say: { zh: '小預測：邊一句正確描述兩條線？', en: 'Quick Check: Which statement describes the two plans?' }, dur: 999, ctrl: 'predict', wait: 'predict', mood: 'think' },
    { say: { zh: '100x = 400 + 60x ⇒ x = 10（記住現實用量 [[x ≥ 0]]，負數交點唔適用）。', en: '100x = 400 + 60x ⇒ x = 10 (always check practical domain [[x ≥ 0]]!).' }, dur: 4.8, set: { mood: 'happy' } },
  ],
  ints: {
    hit10: {
      goal: (st) => {
        const res = M.solvePlans(st.rateA, st.baseB, st.rateB, st.x);
        return res.intersection.classification === 'valid_practical' && Math.abs(st.x - res.intersection.x) < 0.15;
      },
      hint: { zh: '拖用量滑桿，令 Plan A 與 Plan B 打和', en: 'Drag usage slider until Plan A equals Plan B' },
      doneSay: { zh: '打和喇！兩個 Plan 喺交叉點價錢完全相同。', en: 'Break-even reached! Both plans cost the exact same at the intersection.' },
      doneDur: 3.8,
    },
    predict: {
      goal: (st) => st.choice === 3,
      hint: { zh: '睇清楚兩條線喺某個用量點樣相遇', en: 'Look at how the two lines cross at a specific usage' },
      doneSay: { zh: '啱：交叉嗰點就係聯立方程嘅解。', en: 'Correct: the intersection point is the simultaneous solution.' },
      doneDur: 3.4,
    },
  },
  buildLabControls(api) {
    return S0.ctrls.usage(api);
  },
  ctrls: {
    usage(api) {
      const lang = api.lang;
      const st = api.st;
      const info = el('span', { cls: 'mini' });
      const upd = () => {
        const res = M.solvePlans(st.rateA, st.baseB, st.rateB, st.x);
        const cheaperStr =
          res.cheaper === 'tie'
            ? lang === 'en' ? 'Tie!' : '打和！'
            : lang === 'en'
              ? `Plan ${res.cheaper} cheaper by $${M.fmtNum(Math.abs(res.diff), { dp: 0 })}`
              : `Plan ${res.cheaper} 平 $${M.fmtNum(Math.abs(res.diff), { dp: 0 })}`;
        info.textContent = `A: $${Math.round(res.yA)} · B: $${Math.round(res.yB)} (${cheaperStr})`;
      };
      const sX = sliderCtrl({
        key: 'x',label: lang === 'en' ? 'Usage x (GB)' : '用量 x (GB)',
        min: 0, max: 20, step: 0.25, value: st.x, hardMin: 0, hardMax: 80,
        fmt: (v) => `${fmtN(v)} GB`,
        onInput: (v) => { api.set('x', v); upd(); api.explore(); api.check(); },
      });
      const syncUsageXRange = () => {
        const res = M.solvePlans(st.rateA, st.baseB, st.rateB, st.x);
        const ix = res.intersection.classification === 'valid_practical' ? res.intersection.x : 10;
        const targetMax = Math.max(20, Math.min(80, Math.ceil(Math.max(st.x ?? 0, ix * 1.25) / 5) * 5));
        const clampedX = sX.setBounds(0, targetMax, { value: st.x, clamp: true });
        if (clampedX !== st.x) st.x = clampedX;
      };
      const sRateA = sliderCtrl({
        key: 'rateA',label: lang === 'en' ? 'Plan A $/GB' : 'Plan A 每 GB',
        min: 20, max: 160, step: 10, value: st.rateA,
        fmt: (v) => `$${fmtN(v)}`,
        onInput: (v) => { api.set('rateA', v); syncUsageXRange(); upd(); api.explore(); api.check(); },
      });
      const sBase = sliderCtrl({
        key: 'baseB',label: lang === 'en' ? 'Plan B Base' : 'Plan B 月費',
        min: 0, max: 700, step: 50, value: st.baseB,
        fmt: (v) => `$${fmtN(v)}`,
        onInput: (v) => { api.set('baseB', v); syncUsageXRange(); upd(); api.explore(); api.check(); },
      });
      const sRateB = sliderCtrl({
        key: 'rateB',label: lang === 'en' ? 'Plan B $/GB' : 'Plan B 每 GB',
        min: 20, max: 140, step: 10, value: st.rateB,
        fmt: (v) => `$${fmtN(v)}`,
        onInput: (v) => { api.set('rateB', v); syncUsageXRange(); upd(); api.explore(); api.check(); },
      });
      syncUsageXRange();
      upd();
      return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, sX.wrap, sRateA.wrap, sBase.wrap, sRateB.wrap, info));
    },
    predict(api) {
      const lang = api.lang;
      const opts = lang === 'en'
        ? ['Plan A is always more expensive', 'Plan B is always more expensive', 'They cost the same at one specific usage']
        : ['A 永遠貴過 B', 'B 永遠貴過 A', '兩個 Plan 喺某個用量價錢一樣'];
      return el('div', { cls: 'choices' }, opts.map((t, i) =>
        choiceBtn(t, () => {
          api.set('choice', i + 1);
          if (i + 1 !== 3) api.feedback(lang === 'en' ? 'Look where the two lines cross!' : '再睇下兩條線喺邊度相遇？', 'bad');
          else api.feedback(lang === 'en' ? 'Correct! The crossing point is the solution.' : '啱！交叉點就係答案。', 'good');
          api.check();
          api.refresh();
        }, { cls: api.st.choice === i + 1 ? 'on' : '' })
      ));
    },
  },
  getTelemetry(st, lang) {
    const res = M.solvePlans(st.rateA, st.baseB, st.rateB, st.x);
    const inter = res.intersection;
    const lines = [
      { t: `Plan A: y = ${fmtN(st.rateA)}x`, color: PAL.amber, size: 15, bold: true, mono: true },
      { t: `Plan B: y = ${fmtN(st.baseB)} + ${fmtN(st.rateB)}x`, color: PAL.pink, size: 15, bold: true, mono: true },
      {
        t: `x=${fmtN(st.x)} GB: A=$${Math.round(res.yA)} | B=$${Math.round(res.yB)}`,
        color: PAL.cyan, size: 13, bold: true, mono: true,
      },
      {
        t: res.cheaper === 'tie'
          ? (lang === 'en' ? 'Break-even (diff = $0)' : '兩者打和（差額 $0）')
          : (lang === 'en' ? `Cheaper: Plan ${res.cheaper} (Δ=$${Math.round(Math.abs(res.diff))})` : `較平：Plan ${res.cheaper}（慳 $${Math.round(Math.abs(res.diff))}）`),
        color: PAL.green, size: 13, bold: true,
      },
    ];
    if (st.hideIntersection) {
      lines.push({ t: lang === 'en' ? 'Intersection hidden — predict x!' : '交點已隱藏 — 請先預測！', color: PAL.amber, size: 13, bold: true });
    } else if (inter.classification === 'negative_algebraic_only') {
      lines.push({
        t: lang === 'en' ? `Algebraic x=${fmtN(inter.x)} < 0 (invalid for x≥0!)` : `代數交點 x=${fmtN(inter.x)} < 0（不符 x≥0！）`,
        color: PAL.amber, size: 12.5, bold: true,
      });
    } else if (inter.classification === 'valid_practical') {
      lines.push({
        t: lang === 'en' ? `Break-even: (${fmtN(inter.x)} GB, $${fmtN(inter.y)})` : `打和點：(${fmtN(inter.x)} GB, $${fmtN(inter.y)})`,
        color: PAL.green, size: 13, bold: true, mono: true,
      });
    } else {
      lines.push({
        t: inter.classification === 'coincident' ? (lang === 'en' ? 'Same tariff (coincident)' : '完全同價（重合）') : (lang === 'en' ? 'Parallel (never tie)' : '斜率相同（永不打和）'),
        color: PAL.violet, size: 13, bold: true,
      });
    }
    return lines;
  },
  getContentBounds(st) {
    const res = M.solvePlans(st.rateA, st.baseB, st.rateB, st.x);
    const ix = res.intersection.classification === 'valid_practical' ? res.intersection.x : 10;
    const xMax = Math.max(20, Math.min(80, Math.max(st.x ?? 0, ix) * 1.15));
    const iy = res.intersection.classification === 'valid_practical' ? res.intersection.y : 1000;
    const yMax = Math.max(2400, Math.min(12000, Math.max(res.yA ?? 0, res.yB ?? 0, iy) * 1.15));
    return { x0: 0, x1: xMax, y0: 0, y1: yMax };
  },
  render(c, W, H, st, _time, lang, opts = {}) {
    bg(c, W, H, { time: _time, reducedMotion: opts.reducedMotion });
    const compact = W < 860;
    const hideInfo = opts.showInfo === false;
    const p = (this._p = new Plot(c, W, H, 0, 20, 0, 2400, { reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
    p.grid(10, 8).axes({ xLabel: lang === 'en' ? 'Usage (GB)' : '用量（GB）', yLabel: lang === 'en' ? 'Fee ($)' : '月費（$）', stepX: 2, stepY: 400 });
    const res = M.solvePlans(st.rateA, st.baseB, st.rateB, st.x);
    p.line(st.rateA, 0, PAL.amber, { progress: st.pA, w: 3, label: 'A', labelX: 4 });
    p.line(st.rateB, st.baseB, PAL.pink, { progress: st.pB, w: 3, label: 'B', labelX: 16 });
    const scanMin = Math.max(0, p.x0);
    const scanMax = Math.max(scanMin + 0.1, p.x1);
    const scanX = scanMin + (opts.loopFrac ?? 0) * (scanMax - scanMin);
    if (scanX > scanMin + 0.05) {
      const scanA = st.rateA * scanX;
      const scanB = st.baseB + st.rateB * scanX;
      p.seg(scanX, Math.max(0, p.y0), scanX, Math.max(scanA, scanB), 'rgba(34,211,238,.28)', { dash: [3, 4], w: 1.3 });
      p.pulseDot(scanX, scanA, 'rgba(251,191,36,.72)', 3.8, 10);
      p.pulseDot(scanX, scanB, 'rgba(244,114,182,.72)', 3.8, 10);
    }
    p.seg(st.x, 0, st.x, Math.max(res.yA, res.yB), 'rgba(148,180,220,.42)', { dash: [4, 6], w: 1.6 });
    p.dot(st.x, res.yA, PAL.amber, 5.5);
    p.dot(st.x, res.yB, PAL.pink, 5.5);
    if (!st.hideIntersection && st.showX > 0 && res.intersection.classification === 'valid_practical') {
      const ix = res.intersection.x;
      const iy = res.intersection.y;
      if (p.isInside(ix, iy, 6)) p.pulseDot(ix, iy, PAL.green, 7, 18);
      p.dot(ix, iy, PAL.green, 5.5, { label: `(${fmtN(ix)} GB, $${fmtN(iy)})`, dx: -12, dy: -16, align: 'right', pill: true });
    } else if (res.intersection.classification === 'negative_algebraic_only') {
      txt(c, lang === 'en' ? 'No break-even for x ≥ 0 (algebraic x < 0)' : 'x ≥ 0 範圍內無打和點（代數交點為負）', p.a.x + p.a.w / 2, p.a.y + 22, {
        size: compact ? 12 : 14, color: PAL.amber, align: 'center', bold: true, pill: true, clampRect: p.a,
      });
    }
    panelR(c, W, 80, this.getTelemetry(st, lang), { hidden: hideInfo });
  },
};

/* ============================================================================
 * 1 | Prologue: Simultaneous Equations + Vertical Line Ax+By+C=0
 * ============================================================================ */
const S1 = {
  id: 's1',
  level: 'F',
  chapter: { zh: '第 2 站', en: 'Station 2' },
  short: { zh: '聯立', en: 'Simult.' },
  dockTitle: { zh: '聯立三態', en: 'Simult.' },
  title: { zh: '聯立方程：一般式 Ax + By + C = 0 三結局', en: 'Simultaneous Equations: General Form Ax + By + C = 0' },
  isGeometric: true,
  modes: [
    {
      id: 'A',
      label: { zh: '斜截式 L₂', en: 'Slope-Int L₂' },
      isActive: (st) => st.lineKind !== 'vertical',
      apply: (st) => { st.lineKind = 'slope'; },
    },
    {
      id: 'B',
      label: { zh: '垂直線 x=x₀', en: 'Vertical x=x₀' },
      isActive: (st) => st.lineKind === 'vertical',
      apply: (st) => { st.lineKind = 'vertical'; },
    },
  ],
  presets: [
    { id: 's1-int', pedagogy: 'P1', label: { zh: '相交 (1解)', en: 'Intersect (1)' }, vals: { lineKind: 'slope', c1: 2, m2: -1, c2: 4, x0: 2 } },
    { id: 's1-par', pedagogy: 'P2', label: { zh: '平行 (無解)', en: 'Parallel (0)' }, vals: { lineKind: 'slope', c1: 2, m2: 1, c2: -2, x0: 2 } },
    { id: 's1-coincident', pedagogy: 'P3', label: { zh: '重合 (∞解)', en: 'Coincident (∞)' }, vals: { lineKind: 'slope', c1: 2, m2: 1, c2: 2, x0: 2 } },
    { id: 's1-vert', pedagogy: 'P4', label: { zh: '垂直線 x = 3', en: 'Vertical x = 3' }, vals: { lineKind: 'vertical', c1: 2, m2: 1, c2: 2, x0: 3 } },
  ],
  init() {
    return {
      lineKind: 'slope',
      c1: 2,
      m2: -1,
      c2: 4,
      x0: 3,
      seenInt: false,
      seenPar: false,
      seenCo: false,
      choice: 0,
      activePreset: 's1-int',
      mood: 'idle',
    };
  },
  beats: [
    { say: { zh: '第一條線 y = x + c₁（一般式 x − y + c₁ = 0），自由調較兩條線參數！', en: 'Line L₁: y = x + c₁ (x − y + c₁ = 0) — adjust L₁ and L₂ freely!' }, dur: 3.6 },
    { say: { zh: '試齊相交、平行、重合三種結局，亦可以切換垂直線 x = k！', en: 'Try intersecting, parallel, coincident, or vertical line x = k!' }, dur: 999, ctrl: 'line2', wait: 'three', mood: 'think' },
    { say: { zh: '平行（斜率相同、截距不同）嘅時候，聯立方程有幾個解？', en: 'When two distinct lines are parallel, how many solutions exist?' }, dur: 999, ctrl: 'predict', wait: 'predict', mood: 'think' },
    { say: { zh: '0 個解——平行線永遠唔相交。一般式 [[Ax + By + C = 0]] 連垂直線 x = k 都處理到！', en: '0 solutions! General form [[Ax + By + C = 0]] also handles vertical lines x = k cleanly.' }, dur: 4.2, set: { mood: 'happy' } },
  ],
  ints: {
    three: {
      goal: (st) => st.seenInt && st.seenPar && st.seenCo,
      hint: { zh: '試齊相交、平行、重合三種結局（可撳預設或拖滑桿）', en: 'Trigger unique, parallel, and coincident cases' },
      doneSay: { zh: '三結局齊全：相交一點、平行無解、重合無限多解。', en: 'All 3 outcomes seen: unique, parallel (0), and coincident (infinite).' },
      doneDur: 4.0,
    },
    predict: {
      goal: (st) => st.choice === 2,
      hint: { zh: '兩條平行線會唔會相交？', en: 'Can two distinct parallel lines ever cross?' },
      doneSay: { zh: '啱：0 個解（無解）。', en: 'Correct: 0 solutions.' },
      doneDur: 3.4,
    },
  },
  buildLabControls(api) {
    return S1.ctrls.line2(api);
  },
  ctrls: {
    line2(api) {
      const st = api.st;
      const recordStatus = () => {
        const L1 = M.lineGeneralFromSlopeIntercept(1, st.c1 ?? 2);
        const L2 = st.lineKind === 'vertical' ? M.verticalLine(st.x0) : M.lineGeneralFromSlopeIntercept(st.m2, st.c2);
        const res = M.classifyGeneralLines(L1, L2);
        if (res.classification === 'unique') st.seenInt = true;
        if (res.classification === 'parallel') st.seenPar = true;
        if (res.classification === 'coincident') st.seenCo = true;
        api.explore();
        api.check();
      };
      const sC1 = sliderCtrl({
        key: 'c1',label: 'L₁ c₁', min: -4, max: 4, step: 0.5, value: st.c1 ?? 2,
        onInput: (v) => { st.c1 = v; recordStatus(); },
      });
      if (st.lineKind === 'vertical') {
        const sX0 = sliderCtrl({
          key: 'x0',label: 'L₂ x₀', min: -5, max: 5, step: 0.5, value: st.x0,
          onInput: (v) => { st.x0 = v; recordStatus(); },
        });
        return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, sC1.wrap, sX0.wrap));
      }
      const ms = sliderCtrl({ key: 'm2',label: 'L₂ m₂', min: -4, max: 4, step: 0.5, value: st.m2, onInput: (v) => { st.m2 = v; recordStatus(); } });
      const cs = sliderCtrl({ key: 'c2',label: 'L₂ c₂', min: -4, max: 4, step: 0.5, value: st.c2, onInput: (v) => { st.c2 = v; recordStatus(); } });
      return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, sC1.wrap, ms.wrap, cs.wrap));
    },
    predict(api) {
      const lang = api.lang;
      const opts = lang === 'en' ? ['1 solution', '0 solutions (None)', 'Infinitely many solutions'] : ['1 個解', '0 個解（無解）', '無限多個解'];
      return el('div', { cls: 'choices' }, opts.map((t, i) =>
        choiceBtn(t, () => {
          api.set('choice', i + 1);
          if (i + 1 !== 2) api.feedback(lang === 'en' ? 'Parallel lines never intersect!' : '平行線永遠唔會相交！', 'bad');
          else api.feedback(lang === 'en' ? 'Correct: 0 solutions.' : '啱：0 個解。', 'good');
          api.check();
          api.refresh();
        }, { cls: api.st.choice === i + 1 ? 'on' : '' })
      ));
    },
  },
  getTelemetry(st, lang) {
    const c1 = st.c1 ?? 2;
    const L1 = M.lineGeneralFromSlopeIntercept(1, c1);
    const L2 = st.lineKind === 'vertical' ? M.verticalLine(st.x0) : M.lineGeneralFromSlopeIntercept(st.m2, st.c2);
    const res = M.classifyGeneralLines(L1, L2);
    const l2Str = st.lineKind === 'vertical' ? `x = ${fmtN(st.x0)}` : M.formatSlopeIntercept(st.m2, st.c2);
    const statusLabel =
      res.classification === 'unique'
        ? (lang === 'en' ? `1 intersection: (${fmtN(res.intersection.x)}, ${fmtN(res.intersection.y)})` : `相交一點：(${fmtN(res.intersection.x)}, ${fmtN(res.intersection.y)})`)
        : res.classification === 'parallel'
          ? (lang === 'en' ? 'Parallel (0 solutions)' : '平行（無解）')
          : (lang === 'en' ? 'Coincident (Infinite solutions)' : '重合（無限多解）');
    const col = res.classification === 'unique' ? PAL.green : res.classification === 'parallel' ? PAL.amber : PAL.violet;
    return [
      { t: `L₁: ${M.formatSlopeIntercept(1, c1)}  (${M.formatLinearGeneral(L1.A, L1.B, L1.C)})`, color: PAL.cyan, size: 13.5, bold: true, mono: true },
      { t: `L₂: ${l2Str}  (${M.formatLinearGeneral(L2.A, L2.B, L2.C)})`, color: PAL.pink, size: 13.5, bold: true, mono: true },
      { t: statusLabel, color: col, size: 14, bold: true },
      { t: res.perpendicular ? (lang === 'en' ? 'Perpendicular (A₁A₂+B₁B₂=0) ✓' : '兩線垂直 ✓') : 'Ax + By + C = 0', color: res.perpendicular ? PAL.green : PAL.dim, size: 12.5, bold: true },
    ];
  },
  getContentBounds(st) {
    const c1 = st.c1 ?? 2;
    const L1 = M.lineGeneralFromSlopeIntercept(1, c1);
    const L2 = st.lineKind === 'vertical' ? M.verticalLine(st.x0) : M.lineGeneralFromSlopeIntercept(st.m2, st.c2);
    const res = M.classifyGeneralLines(L1, L2);
    let x0 = -6, x1 = 6, y0 = -6, y1 = 6;
    if (res.classification === 'unique' && res.intersection && Number.isFinite(res.intersection.x) && Number.isFinite(res.intersection.y)) {
      const ix = Math.max(-40, Math.min(40, res.intersection.x));
      const iy = Math.max(-40, Math.min(40, res.intersection.y));
      x0 = Math.min(x0, ix); x1 = Math.max(x1, ix);
      y0 = Math.min(y0, iy); y1 = Math.max(y1, iy);
    }
    return { x0, x1, y0, y1 };
  },
  render(c, W, H, st, _time, lang, opts = {}) {
    bg(c, W, H, { time: _time, reducedMotion: opts.reducedMotion });
    const compact = W < 860;
    const hideInfo = opts.showInfo === false;
    const p = (this._p = new Plot(c, W, H, -6, 6, -6, 6, { square: true, reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
    p.grid(12, 12).axes({ stepX: 2, stepY: 2 });
    const c1 = st.c1 ?? 2;
    const L1 = M.lineGeneralFromSlopeIntercept(1, c1);
    const L2 = st.lineKind === 'vertical' ? M.verticalLine(st.x0) : M.lineGeneralFromSlopeIntercept(st.m2, st.c2);
    p.generalLine(L1.A, L1.B, L1.C, PAL.cyan, { w: 3, label: 'L₁' });
    p.generalLine(L2.A, L2.B, L2.C, PAL.pink, { w: 3, label: 'L₂' });
    const res = M.classifyGeneralLines(L1, L2);
    const loopT = opts.loopFrac ?? 0;
    const pulseS = p.x0 + loopT * (p.x1 - p.x0);
    const pulseY = p.y1 - loopT * (p.y1 - p.y0);
    p.pulseDot(pulseS, pulseS + c1, 'rgba(34,211,238,.78)', 4.2, 12);
    if (st.lineKind === 'vertical') {
      p.pulseDot(st.x0, pulseY, 'rgba(244,114,182,.78)', 4.2, 12);
    } else {
      p.pulseDot(pulseS, st.m2 * pulseS + st.c2, 'rgba(244,114,182,.78)', 4.2, 12);
    }
    if (res.classification === 'unique') {
      p.dot(res.intersection.x, res.intersection.y, PAL.green, 6.5, {
        label: `(${fmtN(res.intersection.x)}, ${fmtN(res.intersection.y)})`, dx: 10, dy: -14,
      });
    } else {
      txt(
        c,
        res.classification === 'parallel'
          ? (lang === 'en' ? 'Parallel: 0 solutions' : '平行：無解')
          : (lang === 'en' ? 'Coincident: ∞ solutions' : '重合：無限多解'),
        p.a.x + p.a.w / 2, p.a.y + 24,
        { size: 15, color: res.classification === 'parallel' ? PAL.amber : PAL.violet, align: 'center', bold: true, pill: true, clampRect: p.a }
      );
    }
    panelR(c, W, 80, this.getTelemetry(st, lang), { hidden: hideInfo });
  },
};

/* ============================================================================
 * 2 | Station 1: Straight Lines, Rise/Run & Perpendicularity
 * ============================================================================ */
const S2 = {
  id: 's2',
  level: 'F',
  chapter: { zh: '第 3 站', en: 'Station 3' },
  short: { zh: '直線', en: 'Lines' },
  dockTitle: { zh: '直線垂直', en: 'Lines' },
  title: { zh: '直線：斜率 Rise/Run 與垂直條件 m₁m₂ = −1', en: 'Straight Lines: Slope & Perpendicularity m₁m₂ = −1' },
  isGeometric(st) { return st ? st.phase !== 'mc' : true; },
  modes: [
    {
      id: 'A',
      label: { zh: '斜率與截距', en: 'Slope & Intercept' },
      isActive: (st) => st.phase === 'mc',
      apply: (st) => { st.phase = 'mc'; },
    },
    {
      id: 'B',
      label: { zh: '垂直條件', en: 'Perp. m₁m₂=−1' },
      isActive: (st) => st.phase === 'perp' || st.phase === 'q',
      apply: (st) => { st.phase = 'perp'; st.hvPair = false; },
    },
    {
      id: 'C',
      label: { zh: '兩點式與垂線', en: '2-Point & Perp.' },
      isActive: (st) => st.phase === 'twopoint',
      apply: (st) => { st.phase = 'twopoint'; },
    },
  ],
  presets: [
    { id: 's2-perp', pedagogy: 'P1', label: { zh: '垂直 m₂=−2', en: 'Perp m₂=−2' }, vals: { phase: 'perp', m1: 0.5, m2: -2, hvPair: false } },
    { id: 's2-trap', pedagogy: 'P3', label: { zh: '只加負號陷阱', en: 'Sign-Flip Trap' }, vals: { phase: 'perp', m1: 0.5, m2: -0.5, hvPair: false } },
    { id: 's2-hv', pedagogy: 'P4', label: { zh: '水平⊥垂直線', en: 'Horiz ⊥ Vert' }, vals: { phase: 'perp', hvPair: true } },
    { id: 's2-twopoint', pedagogy: 'P7', label: { zh: '兩點式與垂線', en: '2-Point & Perp.' }, vals: { phase: 'twopoint', x1: -2, y1: 1, x2: 4, y2: 4, showPerp: true, moved2pt: false } },
  ],
  init() {
    return {
      phase: 'mc',
      m: 40,
      c: 500,
      m1: 0.5,
      m2: -0.5,
      hvPair: false,
      qChoice: 0,
      x1: 0,
      y1: 1,
      x2: 4,
      y2: 3,
      showPerp: false,
      moved2pt: false,
      kineticDemo: true,
      activePreset: null,
      mood: 'idle',
    };
  },
  beats: [
    { say: { zh: '仲記得 Plan B 嘅月費公式嗎？m 係斜率，c 係 y-截距。', en: 'Recall Plan B: m is the slope (rate), c is the y-intercept.' }, dur: 3.0, set: { phase: 'mc' } },
    { say: { zh: '拖動 m 同 c 砌返 y = 60x + 400（留意 Rise/Run 斜率三角形）。', en: 'Set m = 60 and c = 400 to match y = 60x + 400.' }, dur: 999, ctrl: 'mc', wait: 'planB', mood: 'think' },
    { say: { zh: '兩條線幾時會垂直？睇清楚 m₁ × m₂！', en: 'When are two lines perpendicular? Watch m₁ × m₂!' }, dur: 3.4, set: { phase: 'perp', hvPair: false, m1: 0.5, m2: -0.5, mood: 'think' } },
    { say: { zh: '自由調整 m₁ 同 m₂，令乘積 [[m₁ × m₂ = −1]]。', en: 'Adjust m₁ and m₂ until product [[m₁ × m₂ = −1]].' }, dur: 999, ctrl: 'm2', wait: 'perp', mood: 'think' },
    { say: { zh: '小測試：邊條線與 y = 0.5x + 1 垂直？（選後畫布即時畫出！）', en: 'Quick Check: Which line is ⊥ to y = 0.5x + 1? (Plots live on selection!)' }, dur: 999, ctrl: 'q', wait: 'q', set: { phase: 'q', qChoice: 0 }, mood: 'think' },
    { say: { zh: '喺畫布直接拖動 P₁ 同 P₂（或下面四個坐標滑桿）！睇斜率分數、一般式同過 P₁ 垂線！', en: 'Drag P₁ & P₂ (or use coordinate sliders below) to see fraction slope & ⊥ through P₁!' }, dur: 999, ctrl: 'twopoint', wait: 'twoPointMoved', set: { phase: 'twopoint', showPerp: true, moved2pt: false }, mood: 'think' },
    { say: { zh: '0.5 × (−2) = −1！一般式 Ax+By+C=0 兼顧水平、垂直同過已知點垂線。', en: '0.5 × (−2) = −1! General form handles vertical lines and perpendiculars through any point.' }, dur: 4.4, set: { mood: 'happy' } },
  ],
  ints: {
    planB: {
      goal: (st) => Math.abs(st.m - 60) < 0.1 && Math.abs(st.c - 400) < 0.1,
      hint: { zh: '將 m 調到 60、c 調到 400', en: 'Set m = 60 and c = 400' },
      doneSay: { zh: 'm = 60 係每 GB 斜率；c = 400 係起跑截距。', en: 'm = 60 is the rate per GB; c = 400 is the y-intercept.' },
      doneDur: 3.8,
    },
    perp: {
      goal: (st) => st.hvPair || Math.abs((st.m1 ?? 0.5) * st.m2 + 1) < 0.06,
      hint: { zh: '令 m₁ × m₂ = −1（例如 m₁=0.5, m₂=−2）', en: 'Make m₁ × m₂ = −1 (e.g. m₁=0.5, m₂=−2)' },
      doneSay: { zh: '垂直條件：m₁m₂ = −1，唔係「加個負號」咁簡單！', en: 'Perpendicularity requires m₁m₂ = −1, not just negating the slope!' },
      doneDur: 3.8,
    },
    q: {
      goal: (st) => st.qChoice === 2,
      hint: { zh: '揀一條斜率與 0.5 相乘等於 −1 嘅直線', en: 'Pick the line whose slope times 0.5 equals −1' },
      doneSay: { zh: '啱！B：0.5 × (−2) = −1，直角記號即時亮起。', en: 'Correct! B gives 0.5 × (−2) = −1 and shows the right-angle square.' },
      doneDur: 3.8,
    },
    twoPointMoved: {
      goal: (st) => Boolean(st.moved2pt),
      hint: { zh: '喺畫布拖動 P₁ 或 P₂（或調節坐標滑桿）', en: 'Drag P₁ / P₂ on canvas or move coordinate sliders' },
      doneSay: { zh: '兩點定一線，分數斜率、一般式同過 P₁ 垂線全部同步算出！', en: 'Two points lock the line: fraction slope, general form & ⊥ line all update!' },
      doneDur: 3.8,
    },
  },
  buildLabControls(api) {
    const st = api.st;
    if (st.phase === 'q') return S2.ctrls.q(api);
    if (st.phase === 'twopoint') return S2.ctrls.twopoint(api);
    if (st.phase === 'perp') return S2.ctrls.m2(api);
    return S2.ctrls.mc(api);
  },
  ctrls: {
    mc(api) {
      const lang = api.lang;
      S2._m2Slider = null;
      S2._syncKineticSliders = null;
      S2._clearKineticSliderLive = null;
      const ms = sliderCtrl({
        key: 'm',label: lang === 'en' ? 'm (slope)' : 'm (斜率)',
        min: 20, max: 120, step: 5, value: api.st.m,
        onInput: (v) => { api.set('m', v); api.explore(); api.check(); },
      });
      const cs = sliderCtrl({
        key: 'c',label: lang === 'en' ? 'c (y-intercept)' : 'c (截距)',
        min: 0, max: 800, step: 50, value: api.st.c,
        onInput: (v) => { api.set('c', v); api.explore(); api.check(); },
      });
      const kBtn = makeKineticToggle(S2, 'btn-s2-kinetic', api);
      return el('div', { cls: 'row' }, ms.wrap, cs.wrap, kBtn);
    },
    m2(api) {
      if (api.st.phase === 'twopoint') return S2.ctrls.twopoint(api);
      const lang = api.lang;
      const st = api.st;
      const s1 = sliderCtrl({
        key: 'm1',label: lang === 'en' ? 'L₁ slope m₁' : 'L₁ 斜率 m₁',
        min: -3, max: 3, step: 0.25, value: st.m1 ?? 0.5,
        onInput: (v) => { st.hvPair = false; st.m1 = v; api.explore(); api.check(); },
      });
      const s2 = sliderCtrl({
        key: 'm2',label: lang === 'en' ? 'L₂ slope m₂' : 'L₂ 斜率 m₂',
        min: -4, max: 4, step: 0.05, value: st.m2,
        onInput: (v) => {
          st.hvPair = false;
          st.m2 = v;
          st.kineticDemo = false;
          S2._syncKineticBtn?.();
          S2._clearKineticSliderLive?.(null);
          api.explore();
          api.check();
        },
      });
      S2._m2Slider = s2;
      S2._clearKineticSliderLive = (restoreSt) => {
        s2.setKineticLive(false);
        if (restoreSt && s2.input.isConnected && Number.isFinite(restoreSt.m2)) {
          s2.set(Math.max(-4, Math.min(4, restoreSt.m2)));
        }
      };
      S2._syncKineticSliders = (pose, curSt) => {
        const active = Boolean(curSt && curSt.kineticDemo !== false && curSt.phase === 'perp' && !curSt.hvPair && pose?.valid && pose.phase === 'perp');
        if (active && s2.input.isConnected) {
          if (pose.m2 === null) s2.setKineticLive(true, NaN, { displayText: '∞' });
          else s2.setKineticLive(true, pose.m2, { clampDisplay: true });
        } else {
          s2.setKineticLive(false);
        }
      };
      const hvBtn = choiceBtn(
        lang === 'en' ? 'Horiz ⊥ Vert Pair' : '水平⊥垂直特例',
        () => {
          st.hvPair = !st.hvPair;
          if (st.hvPair) st.activePreset = 's2-hv';
          api.explore();
          api.check();
          api.refresh();
        },
        { cls: st.hvPair ? 'on' : '', color: 'var(--violet)' }
      );
      const kBtn = makeKineticToggle(S2, 'btn-s2-kinetic', api);
      return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, s1.wrap, s2.wrap, hvBtn, kBtn));
    },
    twopoint(api) {
      if (api.st.phase === 'perp') return S2.ctrls.m2(api);
      const lang = api.lang;
      const st = api.st;
      S2._m2Slider = null;
      S2._syncKineticSliders = null;
      S2._clearKineticSliderLive = null;
      const stopKinetic = () => { st.kineticDemo = false; S2._syncKineticBtn?.(); };
      const mkPtSlider = (lbl, key) => {
        const cur = st[key] ?? 0;
        return sliderCtrl({
          key,label: lbl,
          min: Math.min(-5, Math.floor(cur - 1)),
          max: Math.max(5, Math.ceil(cur + 1)),
          step: 0.5, value: cur, hardMin: -30, hardMax: 30,
          onInput: (v) => { st[key] = v; st.moved2pt = true; stopKinetic(); syncR(); api.explore(); api.check(); },
        });
      };
      const sx1 = mkPtSlider('P₁ x₁', 'x1');
      const sy1 = mkPtSlider('P₁ y₁', 'y1');
      const sx2 = mkPtSlider('P₂ x₂', 'x2');
      const sy2 = mkPtSlider('P₂ y₂', 'y2');
      S2._coordSliders = { x1: sx1, y1: sy1, x2: sx2, y2: sy2 };
      const perpBtn = choiceBtn(
        st.showPerp
          ? (lang === 'en' ? '⊥ Line via P₁: ON' : '過 P₁ 垂線：開')
          : (lang === 'en' ? '⊥ Line via P₁: OFF' : '過 P₁ 垂線：關'),
        () => {
          st.showPerp = !st.showPerp;
          api.explore();
          api.check();
          api.refresh();
        },
        { cls: st.showPerp ? 'on' : '', color: 'var(--pink)' }
      );
      const kBtn = makeKineticToggle(S2, 'btn-s2-kinetic', api);
      const readout = el('span', {
        cls: 'mini',
        text: `${lang === 'en' ? 'Drag points:' : '可拖點：'} P₁(${fmtN(st.x1)},${fmtN(st.y1)}) · P₂(${fmtN(st.x2)},${fmtN(st.y2)})`,
      });
      function syncR() {
        readout.textContent = `${lang === 'en' ? 'Drag points:' : '可拖點：'} P₁(${fmtN(st.x1)},${fmtN(st.y1)}) · P₂(${fmtN(st.x2)},${fmtN(st.y2)})`;
      }
      S2._readoutEl = readout;
      S2._readoutLang = lang;
      return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, sx1.wrap, sy1.wrap, sx2.wrap, sy2.wrap, perpBtn, kBtn, readout));
    },
    q(api) {
      const lang = api.lang;
      const opts = ['A: y = 0.5x − 3', 'B: y = −2x + 4', 'C: y = 2x + 1'];
      return el('div', { cls: 'choices' }, opts.map((t, i) =>
        choiceBtn(t, () => {
          api.st.activePreset = null;
          api.set('phase', 'q');
          api.set('qChoice', i + 1);
          if (i + 1 !== 2) api.feedback(lang === 'en' ? 'Multiply 0.5 by that slope — is it −1?' : '計下 0.5 × 呢條線嘅 m 係咪 −1？', 'bad');
          else api.feedback(lang === 'en' ? 'Right! 0.5 × (−2) = −1 (90°).' : '啱：0.5 × (−2) = −1（90°）。', 'good');
          api.check();
          api.refresh();
        }, { cls: api.st.qChoice === i + 1 ? 'on' : '' })
      ));
    },
  },
  hit(px, py) {
    if (!this._st || this._st.phase !== 'twopoint' || !this._handles) return null;
    for (const h of this._handles) {
      if (Math.hypot(px - h.x, py - h.y) < 30) return { id: h.id };
    }
    return null;
  },
  drag(id, px, py) {
    const p = this._p, st = this._st;
    if (!p || !st || st.phase !== 'twopoint') return;
    const minX = Math.min(-5, Math.ceil((p.x0 + 0.3) * 2) / 2);
    const maxX = Math.max(5, Math.floor((p.x1 - 0.3) * 2) / 2);
    const minY = Math.min(-5, Math.ceil((p.y0 + 0.3) * 2) / 2);
    const maxY = Math.max(5, Math.floor((p.y1 - 0.3) * 2) / 2);
    const wx = Math.max(minX, Math.min(maxX, Math.round(p.invX(px) * 2) / 2));
    const wy = Math.max(minY, Math.min(maxY, Math.round(p.invY(py) * 2) / 2));
    if (id === 'P1') { st.x1 = wx; st.y1 = wy; }
    else if (id === 'P2') { st.x2 = wx; st.y2 = wy; }
    st.moved2pt = true;
    st.kineticDemo = false;
    if (typeof S2._syncKineticBtn === 'function') S2._syncKineticBtn();
    if (S2._coordSliders) {
      if (S2._coordSliders.x1?.input?.isConnected) S2._coordSliders.x1.set(st.x1, { expand: true });
      if (S2._coordSliders.y1?.input?.isConnected) S2._coordSliders.y1.set(st.y1, { expand: true });
      if (S2._coordSliders.x2?.input?.isConnected) S2._coordSliders.x2.set(st.x2, { expand: true });
      if (S2._coordSliders.y2?.input?.isConnected) S2._coordSliders.y2.set(st.y2, { expand: true });
    }
    if (S2._readoutEl && S2._readoutEl.isConnected) {
      const l = S2._readoutLang || 'zh';
      S2._readoutEl.textContent = `${l === 'en' ? 'Drag points:' : '可拖點：'} P₁(${fmtN(st.x1)},${fmtN(st.y1)}) · P₂(${fmtN(st.x2)},${fmtN(st.y2)})`;
    }
  },
  getTelemetry(st, lang, opts = {}) {
    if (st.phase === 'mc') {
      const ok = Math.abs(st.m - 60) < 0.1 && Math.abs(st.c - 400) < 0.1;
      return [
        { t: 'y = mx + c', color: PAL.dim, size: 13, bold: true, mono: true },
        { t: M.formatSlopeIntercept(st.m, st.c), color: PAL.cyan, size: 17, bold: true, mono: true },
        {
          t: ok
            ? 'Plan B ✓'
            : opts.teacherMode
              ? (lang === 'en' ? 'Teacher Mode: Target hidden' : '教師模式：目標已隱藏')
              : (lang === 'en' ? 'Target: y = 60x + 400' : '目標：y = 60x + 400'),
          color: ok ? PAL.green : PAL.amber, size: 13, bold: true,
        },
      ];
    }
    if (st.phase === 'twopoint') {
      const P1 = { x: st.x1 ?? 0, y: st.y1 ?? 1 };
      const P2 = { x: st.x2 ?? 4, y: st.y2 ?? 3 };
      const L = M.lineGeneralFromPoints(P1, P2);
      if (!L.valid) {
        return [
          { t: `P₁(${fmtN(P1.x)}, ${fmtN(P1.y)}) = P₂(${fmtN(P2.x)}, ${fmtN(P2.y)})`, color: PAL.amber, size: 13.5, bold: true, mono: true },
          { t: lang === 'en' ? 'Coincident points — drag apart for line!' : '兩點重合！請拉開 P₁ 與 P₂ 確定直線', color: PAL.pink, size: 13.5, bold: true },
        ];
      }
      const frac = L.isVertical ? '' : M.fmtFraction(L.slope);
      const slopeLabel = L.isVertical
        ? (lang === 'en' ? 'm undefined (vertical)' : '斜率無定義（垂直線）')
        : frac !== fmtN(L.slope)
          ? `m = ${frac} (${fmtN(L.slope)})`
          : `m = ${fmtN(L.slope)}`;
      const eqLabel = L.isVertical ? `x = ${fmtN(L.xIntercept)}` : M.formatSlopeIntercept(L.slope, L.yIntercept);
      const lines = [
        { t: `P₁(${fmtN(P1.x)},${fmtN(P1.y)}) · P₂(${fmtN(P2.x)},${fmtN(P2.y)})`, color: PAL.cyan, size: 13, bold: true, mono: true },
        { t: `${slopeLabel}  |  ${eqLabel}`, color: PAL.green, size: 13.5, bold: true, mono: true },
        { t: M.formatLinearGeneral(L.A, L.B, L.C), color: PAL.white, size: 13.5, bold: true, mono: true },
      ];
      if (st.showPerp) {
        const perp = M.perpendicularThroughPoint(L, P1);
        if (perp.valid) {
          lines.push({
            t: `⊥ (P₁): ${M.formatLinearGeneral(perp.A, perp.B, perp.C)}`,
            color: PAL.pink, size: 13, bold: true, mono: true,
          });
        }
      }
      return lines;
    }
    if (st.hvPair) {
      return [
        { t: 'L₁: y = 2  (m₁ = 0)', color: PAL.cyan, size: 14, bold: true, mono: true },
        { t: lang === 'en' ? 'L₂: x = 1  (m₂ undefined)' : 'L₂：x = 1（斜率無定義）', color: PAL.pink, size: 14, bold: true, mono: true },
        { t: 'A₁A₂ + B₁B₂ = 0 ⇒ ⊥ ✓', color: PAL.green, size: 13.5, bold: true },
      ];
    }
    const ds = (opts.demoState && opts.demoState.phase === 'perp' && !opts.demoState.hvPair && st.phase === 'perp' && !st.hvPair)
      ? opts.demoState
      : null;
    const m1 = st.phase === 'q' ? 0.5 : (ds ? ds.m1 : (st.m1 ?? 0.5));
    const m2 = st.phase === 'q'
      ? (st.qChoice === 1 ? 0.5 : st.qChoice === 2 ? -2 : st.qChoice === 3 ? 2 : st.m2)
      : (ds ? ds.m2 : st.m2);
    const c2 = st.phase === 'q' ? (st.qChoice === 1 ? -3 : st.qChoice === 2 ? 4 : 1) : 1;
    const L1 = M.lineGeneralFromSlopeIntercept(m1, 1);
    const L2 = m2 === null ? M.verticalLine(0) : M.lineGeneralFromSlopeIntercept(m2, c2);
    const cls = M.classifyGeneralLines(L1, L2);
    const prod = m2 === null ? null : m1 * m2;
    const l2Label = m2 === null
      ? (lang === 'en' ? 'L₂: x = 0 (m₂ undefined)' : 'L₂：x = 0（斜率無定義）')
      : (st.phase === 'q' && !st.qChoice ? (lang === 'en' ? 'L₂: Pick an option below' : 'L₂：請揀下方選項') : `L₂: ${M.formatSlopeIntercept(m2, c2)}`);
    const prodLabel = m2 === null
      ? (lang === 'en' ? 'A₁A₂ + B₁B₂ = 0 (vertical)' : 'm₁ = 0 ⊥ 垂直線')
      : (st.phase === 'q' && !st.qChoice
          ? (lang === 'en' ? 'm₁ × m₂ = ? (pick an option)' : 'm₁ × m₂ = ?（請先揀選項）')
          : `m₁ × m₂ = ${fmtN(m1)} × ${fmtN(m2)} = ${fmtN(prod)}`);
    const isPerpLive = ds ? ds.isPerp : cls.perpendicular;
    const atTrapLive = ds ? ds.atTrap : false;
    return [
      { t: `L₁: ${M.formatSlopeIntercept(m1, 1)}`, color: PAL.gold, size: 15, bold: true, mono: true },
      { t: l2Label, color: isPerpLive ? PAL.green : atTrapLive ? PAL.pink : PAL.blue, size: 15, bold: true, mono: true },
      { t: prodLabel, color: isPerpLive ? PAL.green : atTrapLive ? PAL.pink : PAL.amber, size: 14, bold: true, mono: true },
      {
        t: isPerpLive
          ? (lang === 'en' ? 'Perpendicular (90°) ✓' : '垂直 (90°) ✓')
          : atTrapLive
            ? (lang === 'en' ? `Trap: m₂ = −m₁ (${fmtN(ds.angleDeg)}° ≠ 90°)` : `陷阱：只加負號 (${fmtN(ds.angleDeg)}° ≠ 90°)`)
            : (lang === 'en' ? 'Need m₁m₂ = −1' : '垂直條件：m₁m₂ = −1'),
        color: isPerpLive ? PAL.green : atTrapLive ? PAL.pink : PAL.dim,
        size: 13,
        bold: true,
      },
    ];
  },
  getContentBounds(st) {
    if (st.phase === 'mc') {
      const c = st.c ?? 400;
      const m = st.m ?? 60;
      return { x0: 0, x1: 20, y0: 0, y1: Math.max(2400, Math.min(10000, Math.max(c, m * 20 + c) * 1.1)) };
    }
    let x0 = -6, x1 = 6, y0 = -6, y1 = 6;
    if (st.phase === 'twopoint') {
      for (const pt of [{ x: st.x1 ?? 0, y: st.y1 ?? 1 }, { x: st.x2 ?? 4, y: st.y2 ?? 3 }]) {
        x0 = Math.min(x0, pt.x); x1 = Math.max(x1, pt.x);
        y0 = Math.min(y0, pt.y); y1 = Math.max(y1, pt.y);
      }
      return { x0, x1, y0, y1 };
    }
    if (!st.hvPair) {
      const m1 = st.phase === 'q' ? 0.5 : (st.m1 ?? 0.5);
      const hasLine2 = st.phase !== 'q' || st.qChoice > 0;
      if (hasLine2) {
        const m2 = st.phase === 'q' ? (st.qChoice === 1 ? 0.5 : st.qChoice === 2 ? -2 : 2) : st.m2;
        const c2 = st.phase === 'q' ? (st.qChoice === 1 ? -3 : st.qChoice === 2 ? 4 : 1) : 1;
        const cls = M.classifyGeneralLines(M.lineGeneralFromSlopeIntercept(m1, 1), M.lineGeneralFromSlopeIntercept(m2, c2));
        if (cls.intersection && Number.isFinite(cls.intersection.x) && Number.isFinite(cls.intersection.y)) {
          const ix = Math.max(-40, Math.min(40, cls.intersection.x));
          const iy = Math.max(-40, Math.min(40, cls.intersection.y));
          x0 = Math.min(x0, ix); x1 = Math.max(x1, ix);
          y0 = Math.min(y0, iy); y1 = Math.max(y1, iy);
        }
      }
    }
    return { x0, x1, y0, y1 };
  },
  render(c, W, H, st, _time, lang, opts = {}) {
    bg(c, W, H, { time: _time, reducedMotion: opts.reducedMotion });
    this._st = st;
    this._handles = [];
    this._lastKineticPose = null;
    const compact = W < 860;
    const hideInfo = opts.showInfo === false;
    const loopT = opts.loopFrac ?? 0;
    const isKinetic =
      st.kineticDemo !== false &&
      st.phase !== 'q' &&
      !opts.reducedMotion &&
      !opts.teacherMode &&
      !opts.isUserDraggingMath &&
      (opts.playing !== false || loopT > 0.001 || Boolean(opts.isScrubbing));

    if (st.phase === 'mc') {
      const p = (this._p = new Plot(c, W, H, 0, 20, 0, 2400, { reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
      p.grid(10, 8).axes({ xLabel: 'x (GB)', yLabel: 'y ($)', stepX: 2, stepY: 400 });
      p.dashed((x) => 60 * x + 400, 'rgba(244,114,182,.48)');
      const pose = isKinetic ? M.samplePerpKineticPose('mc', { m: st.m, c: st.c }, loopT) : null;
      if (pose?.valid) this._lastKineticPose = pose;
      p.line(st.m, st.c, pose?.valid ? PAL.gold : PAL.cyan, { w: 3, glow: pose?.valid ? 8 : 0 });
      const xA = 4, xB = 10, yA = st.m * xA + st.c, yB = st.m * xB + st.c;
      const triP = pose?.valid ? pose.triReveal : 1;
      if (triP > 0.01) {
        p.seg(xA, yA, xB, yA, PAL.amber, { dash: [4, 4], w: 1.8, progress: Math.min(1, triP * 1.4) });
        if (triP > 0.35) {
          p.seg(xB, yA, xB, yB, PAL.green, { dash: [4, 4], w: 1.8, progress: Math.min(1, (triP - 0.35) / 0.65) });
        }
      }
      p.label(`${lang === 'en' ? 'Run' : '橫距'} = 6`, (xA + xB) / 2, yA, { dy: 14, size: 11.5, color: PAL.amber, align: 'center', pill: true });
      p.label(`${lang === 'en' ? 'Rise' : '縱距'} = ${fmtN(yB - yA)}`, xB, (yA + yB) / 2, { dx: 8, size: 11.5, color: PAL.green, pill: true });
      if (pose?.valid) {
        p.kineticDot(pose.P.x, pose.P.y, { r: 7 });
        drawConditionPill(c, M.formatSlopeIntercept(st.m, st.c), p.a, { compact });
      } else {
        const lx = Math.max(0, p.x0) + loopT * Math.max(0.1, p.x1 - Math.max(0, p.x0));
        p.pulseDot(lx, st.m * lx + st.c, PAL.cyan, 4.5, 14);
      }
      p.dot(0, st.c, PAL.amber, 6, { label: `c = ${fmtN(st.c)}`, dx: 10, dy: -12 });
      panelR(c, W, 80, this.getTelemetry(st, lang, opts), { hidden: hideInfo });
      return;
    }

    const p = (this._p = new Plot(c, W, H, -6, 6, -6, 6, { square: true, reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
    p.grid(12, 12).axes({ stepX: 2, stepY: 2 });

    if (st.phase === 'twopoint') {
      const P1 = { x: st.x1 ?? 0, y: st.y1 ?? 1 };
      const P2 = { x: st.x2 ?? 4, y: st.y2 ?? 3 };
      const L = M.lineGeneralFromPoints(P1, P2);
      if (L.valid) {
        const pose = isKinetic ? M.samplePerpKineticPose('twopoint', { P1, P2 }, loopT) : null;
        if (pose?.valid) this._lastKineticPose = pose;
        if (pose?.valid) {
          p.generalLine(L.A, L.B, L.C, 'rgba(255,213,138,.26)', { dash: [6, 6], w: 1.6 });
          p.seg(P1.x, P1.y, pose.P.x, pose.P.y, PAL.gold, { w: 3.2, glow: 10 });
          p.kineticDot(pose.P.x, pose.P.y, { r: 7 });
        } else {
          p.generalLine(L.A, L.B, L.C, PAL.cyan, { w: 3, label: 'L' });
          const pxT = P1.x + (P2.x - P1.x) * loopT;
          const pyT = P1.y + (P2.y - P1.y) * loopT;
          p.pulseDot(pxT, pyT, 'rgba(34,211,238,.78)', 4.5, 12);
        }
        if (!L.isVertical && !L.isHorizontal) {
          p.seg(P1.x, P1.y, P2.x, P1.y, PAL.amber, { dash: [4, 4], w: 1.6 });
          p.seg(P2.x, P1.y, P2.x, P2.y, PAL.green, { dash: [4, 4], w: 1.6 });
          p.label(`Δx=${fmtN(P2.x - P1.x)}`, (P1.x + P2.x) / 2, P1.y, { dy: 14, size: 11, color: PAL.amber, align: 'center', pill: true });
          p.label(`Δy=${fmtN(P2.y - P1.y)}`, P2.x, (P1.y + P2.y) / 2, { dx: 8, size: 11, color: PAL.green, pill: true });
        }
        if (st.showPerp) {
          const perp = M.perpendicularThroughPoint(L, P1);
          if (perp.valid) {
            if (pose?.valid) {
              p.longLine(P1.x, P1.y, -perp.B, perp.A, PAL.pink, { dash: [6, 5], w: 2.5, progress: pose.perpReveal, glow: 8 });
              if (pose.perpLocked) {
                const n1 = Math.hypot(-L.B, L.A) || 1;
                const n2 = Math.hypot(-perp.B, perp.A) || 1;
                p.rightAngle(P1.x, P1.y, { x: -L.B / n1, y: L.A / n1 }, { x: -perp.B / n2, y: perp.A / n2 }, PAL.green, 0.58);
              }
            } else {
              p.generalLine(perp.A, perp.B, perp.C, PAL.pink, { dash: [6, 5], w: 2.5, label: 'L⊥' });
              const n1 = Math.hypot(-L.B, L.A) || 1;
              const n2 = Math.hypot(-perp.B, perp.A) || 1;
              p.rightAngle(P1.x, P1.y, { x: -L.B / n1, y: L.A / n1 }, { x: -perp.B / n2, y: perp.A / n2 }, PAL.green, 0.55);
            }
          }
        }
        if (pose?.valid) {
          const mTxt = L.isVertical ? (lang === 'en' ? 'm undef.' : '斜率無定義') : `m = ${M.fmtFraction(L.slope)}`;
          drawConditionPill(c, st.showPerp ? `${mTxt}  |  L ⊥ L⊥ (90°)` : `${mTxt}  |  ${pose.conditionText}`, p.a, { compact });
        }
      } else {
        txt(c, lang === 'en' ? 'P₁ = P₂ (drag points apart)' : '兩點重合（請拉開 P₁ 與 P₂）', p.a.x + p.a.w / 2, p.a.y + 24, { size: 14, color: PAL.pink, align: 'center', bold: true, pill: true, clampRect: p.a });
      }
      p.dot(P1.x, P1.y, PAL.green, 7.5, { label: `P₁(${fmtN(P1.x)},${fmtN(P1.y)})`, dx: 8, dy: -12, glow: 14 });
      p.dot(P2.x, P2.y, PAL.amber, 7.5, { label: `P₂(${fmtN(P2.x)},${fmtN(P2.y)})`, dx: 8, dy: 14, glow: 14 });
      this._handles = [
        { id: 'P1', x: p.X(P1.x), y: p.Y(P1.y) },
        { id: 'P2', x: p.X(P2.x), y: p.Y(P2.y) },
      ];
      panelR(c, W, 80, this.getTelemetry(st, lang, opts), { hidden: hideInfo });
      return;
    }

    if (st.hvPair) {
      const pose = isKinetic ? M.samplePerpKineticPose('perp', { hvPair: true }, loopT) : null;
      if (pose?.valid) this._lastKineticPose = pose;
      if (pose?.valid) {
        p.longLine(1, 2, 1, 0, PAL.gold, { w: 3, progress: pose.p1, glow: 10 });
        p.longLine(1, 2, 0, 1, PAL.blue, { w: 3, progress: pose.p2, glow: 10 });
        p.label('y = 2', 3.6, 2, { dy: -14, size: 12, color: PAL.gold, align: 'center', pill: true });
        if (pose.p2 > 0.25) p.label('x = 1', 1, -2.5, { dx: 14, size: 12, color: PAL.blue, align: 'left', pill: true });
        if (pose.locked) {
          p.rightAngle(1, 2, { x: 1, y: 0 }, { x: 0, y: 1 }, PAL.green, 0.65);
          p.dot(1, 2, PAL.green, 6, { glow: 16 });
        }
        drawConditionPill(c, 'y = 2 ⊥ x = 1 (90° ✓)', p.a, { compact });
      } else {
        const L1 = M.lineGeneralFromSlopeIntercept(0, 2);
        const L2 = M.verticalLine(1);
        p.generalLine(L1.A, L1.B, L1.C, PAL.cyan, { w: 3, label: 'y = 2' });
        p.generalLine(L2.A, L2.B, L2.C, PAL.pink, { w: 3, label: 'x = 1' });
        p.dot(1, 2, PAL.green, 5.5);
        p.rightAngle(1, 2, { x: 1, y: 0 }, { x: 0, y: 1 }, PAL.green, 0.55);
      }
      this._syncKineticSliders?.(null, st);
      panelR(c, W, 80, this.getTelemetry(st, lang, opts), { hidden: hideInfo });
      return;
    }

    const m1 = st.phase === 'q' ? 0.5 : (st.m1 ?? 0.5);
    const pose = (isKinetic && st.phase === 'perp')
      ? M.samplePerpKineticPose('perp', { m1, m2: st.m2, hvPair: false, startAtTrap: st.activePreset === 's2-trap' }, loopT)
      : null;
    if (pose?.valid) this._lastKineticPose = pose;

    if (pose?.valid) {
      const u1 = { x: Math.cos(pose.ang1), y: Math.sin(pose.ang1) };
      const u2 = { x: Math.cos(pose.ang2), y: Math.sin(pose.ang2) };
      const uPerp = { x: Math.cos(pose.angPerp), y: Math.sin(pose.angPerp) };
      // Subtle perpendicular target guide
      p.longLine(0, 1, uPerp.x, uPerp.y, 'rgba(140,226,176,.22)', { dash: [5, 6], w: 1.5 });
      // Fixed L1 in warm gold
      p.longLine(0, 1, u1.x, u1.y, PAL.gold, { w: 3.0, glow: 8 });
      p.label('L₁', u1.x * 4.6, 1 + u1.y * 4.6, { dy: 16, size: 12.5, color: PAL.gold, align: 'center', pill: true });
      // Rotating L2 dial needle
      const l2Col = pose.isPerp ? PAL.green : pose.atTrap ? PAL.pink : PAL.blue;
      p.longLine(0, 1, u2.x, u2.y, l2Col, { w: pose.isPerp ? 3.2 : 2.8, glow: pose.isPerp ? 14 : 9 });
      const dialX = u2.x * 3.2;
      const dialY = 1 + u2.y * 3.2;
      p.kineticDot(dialX, dialY, { r: 7, label: 'L₂', dx: u2.x >= 0 ? 12 : -12, dy: -12, align: u2.x >= 0 ? 'left' : 'right' });

      if (pose.isPerp) {
        p.rightAngle(0, 1, u1, u2, PAL.green, 0.72);
        c.save();
        c.beginPath(); c.rect(p.a.x - 2, p.a.y - 2, p.a.w + 4, p.a.h + 4); c.clip();
        c.strokeStyle = PAL.green;
        c.lineWidth = 1.6;
        c.globalAlpha = 0.55 + 0.25 * Math.sin(_time * 5);
        c.beginPath();
        c.arc(p.X(0), p.Y(1), 15 + Math.sin(_time * 5) * 3, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      } else {
        p.angleArc(0, 1, pose.ang1, pose.ang2, 1.35, pose.atTrap ? PAL.pink : PAL.blue, {
          fill: pose.atTrap ? 'rgba(255,156,134,.16)' : 'rgba(156,201,255,.13)',
          label: `${fmtN(pose.angleDeg)}°`,
          size: 11.5,
        });
      }
      p.dot(0, 1, pose.isPerp ? PAL.green : PAL.cream, 5.5, { glow: 10 });
      const pillText = pose.isPerp
        ? (pose.m2 === null
            ? (lang === 'en' ? 'm₁ = 0 ⊥ vertical (90° ✓)' : 'm₁ = 0 ⊥ 垂直線 (90° ✓)')
            : (lang === 'en' ? 'm₁ × m₂ = −1 (90° ✓)' : 'm₁ × m₂ = −1（垂直 90° ✓）'))
        : pose.atTrap
          ? (lang === 'en'
              ? `Trap m₂=−m₁: m₁m₂=${fmtN(pose.prod)} (${fmtN(pose.angleDeg)}°)`
              : `陷阱 m₂=−m₁：m₁m₂=${fmtN(pose.prod)} ≠ −1 (${fmtN(pose.angleDeg)}°)`)
          : pose.conditionText;
      drawConditionPill(c, pillText, p.a, { compact, size: compact ? 13 : 16 });
      this._syncKineticSliders?.(pose, st);
      panelR(c, W, 80, this.getTelemetry(st, lang, { ...opts, demoState: pose }), { hidden: hideInfo });
      return;
    }

    const L1 = M.lineGeneralFromSlopeIntercept(m1, 1);
    p.generalLine(L1.A, L1.B, L1.C, PAL.cyan, { w: 3, label: 'L₁' });
    const hasLine2 = st.phase !== 'q' || st.qChoice > 0;
    if (hasLine2) {
      const m2 = st.phase === 'q' ? (st.qChoice === 1 ? 0.5 : st.qChoice === 2 ? -2 : 2) : st.m2;
      const c2 = st.phase === 'q' ? (st.qChoice === 1 ? -3 : st.qChoice === 2 ? 4 : 1) : 1;
      const L2 = M.lineGeneralFromSlopeIntercept(m2, c2);
      p.generalLine(L2.A, L2.B, L2.C, PAL.pink, { w: 3, label: 'L₂' });
      const cls = M.classifyGeneralLines(L1, L2);
      if (cls.intersection) {
        p.dot(cls.intersection.x, cls.intersection.y, PAL.green, 5.5);
        if (cls.perpendicular) {
          const n1 = Math.hypot(1, m1), n2 = Math.hypot(1, m2);
          p.rightAngle(cls.intersection.x, cls.intersection.y, { x: 1 / n1, y: m1 / n1 }, { x: 1 / n2, y: m2 / n2 }, PAL.green, 0.55);
        }
      }
    }
    this._syncKineticSliders?.(null, st);
    panelR(c, W, 80, this.getTelemetry(st, lang, opts), { hidden: hideInfo });
  },
};

/* ============================================================================
 * 3 | Station 2: Quadratics, Garden PiP + Practical Domain + a=0 Guard
 * ============================================================================ */
const S3 = {
  id: 's3',
  level: 'F',
  chapter: { zh: '第 4 站', en: 'Station 4' },
  short: { zh: '二次', en: 'Quadratic' },
  dockTitle: { zh: '二次頂點', en: 'Quadratic' },
  title: { zh: '二次函數：花園 PiP、定義域與頂點', en: 'Quadratics: Garden PiP, Domain & Vertex' },
  isGeometric: false,
  modes: [
    {
      id: 'A',
      label: { zh: '花園 PiP', en: 'Garden PiP' },
      isActive: (st) => st.phase === 'garden',
      apply: (st) => { st.phase = 'garden'; },
    },
    {
      id: 'B',
      label: { zh: '頂點式', en: 'Vertex Form' },
      isActive: (st) => st.phase === 'vertex',
      apply: (st) => { st.phase = 'vertex'; },
    },
    {
      id: 'C',
      label: { zh: '判別式 Δ', en: 'Discriminant Δ' },
      isActive: (st) => st.phase === 'delta',
      apply: (st) => { st.phase = 'delta'; },
    },
  ],
  presets: [
    { id: 's3-garden', pedagogy: 'P1', label: { zh: '花園同步 PiP', en: 'Garden PiP' }, vals: { phase: 'garden', x: 3, fenceLen: 24 } },
    { id: 's3-max', pedagogy: 'P2', label: { zh: '最大面積 x=6', en: 'Max Area x=6' }, vals: { phase: 'garden', x: 6, fenceLen: 24, showFactor: 1 } },
    { id: 's3-domain', pedagogy: 'P3', label: { zh: '超出定義域 x=12.5', en: 'Domain Trap x=12.5' }, vals: { phase: 'garden', x: 12.5, fenceLen: 24 } },
    { id: 's3-vertex', pedagogy: 'P2', label: { zh: '頂點 (2, 3)', en: 'Vertex (2, 3)' }, vals: { phase: 'vertex', a: -1, h: 2, k: 3 } },
    { id: 's3-a0', pedagogy: 'P4', label: { zh: '退化直線 a=0', en: 'Degenerate a=0' }, vals: { phase: 'vertex', a: 0, h: 2, k: 3 } },
  ],
  init() {
    return {
      phase: 'garden',
      x: 3,
      fenceLen: 24,
      trace: [],
      showEq: 1,
      showFactor: 1,
      a: 1,
      h: -1,
      k: 0,
      L: 2,
      deltaA: 1,
      deltaK: -1,
      activePreset: 's3-garden',
      mood: 'idle',
    };
  },
  beats: [
    { say: { zh: '去圍一個靠牆長方形花園：總圍欄 P m，闊 x，長 P − 2x。', en: 'Fencing a rectangular garden against a wall: total fence P, width x.' }, dur: 3.8, set: { phase: 'garden', showEq: 1 } },
    { say: { zh: '拖動闊度 x 或總圍欄長度：睇實實物花園點樣同面積拋物線同步連動！', en: 'Drag width x or fence length P: watch the real garden PiP sync with A(x)!' }, dur: 999, ctrl: 'gx', wait: 'maxArea', mood: 'think' },
    { say: { zh: '試下整出開口向下、頂點喺 (2, 3) 嘅拋物線（試拖 a=0 睇退化情況）。', en: 'Build a downward parabola with vertex (2, 3) — also try a = 0!' }, dur: 999, ctrl: 'vertex', wait: 'vertexGoal', mood: 'think', set: { phase: 'vertex', a: 1, h: -1, k: 0 } },
    { say: { zh: '判別式 Δ：拖水平線 y = L 或按「一鍵相切」驗證 [[Δ = 0]]！', en: 'Discriminant Δ: drag y = L or click Analytic Tangent ([[Δ = 0]])!' }, dur: 999, ctrl: 'delta', wait: 'tangent', mood: 'think', set: { phase: 'delta', L: 2 } },
    { say: { zh: '配方法頂點、定義域同判別式——同一條拋物線嘅三大工具。', en: 'Completing the square, domain, and discriminant all describe one curve.' }, dur: 4.0, set: { mood: 'happy' } },
  ],
  ints: {
    maxArea: {
      goal: (st) => {
        const optX = (st.fenceLen ?? 24) / 4;
        return Math.abs(st.x - optX) < 0.05;
      },
      hint: { zh: '拖動闊度 x 到面積最高點 (P/4)', en: 'Drag width x to maximum area (P/4)' },
      doneSay: { zh: '達到頂點最大面積！正喺 0 與 P/2 正中間。', en: 'Vertex reached! Maximum area sits strictly halfway between x = 0 and P/2.' },
      doneDur: 4.0,
    },
    vertexGoal: {
      goal: (st) => st.a < -0.05 && Math.abs(st.h - 2) < 0.05 && Math.abs(st.k - 3) < 0.05,
      hint: { zh: '設定 a < 0、h = 2、k = 3', en: 'Set a < 0, h = 2, k = 3' },
      doneSay: { zh: 'y = a(x − h)² + k：頂點 (h, k) = (2, 3)，開口向下。', en: 'y = a(x − h)² + k puts vertex at (2, 3), opening downwards.' },
      doneDur: 4.0,
    },
    tangent: {
      goal: (st) => {
        const dA = st.deltaA ?? 1;
        const dK = st.deltaK ?? -1;
        return Math.abs(dA) > 1e-6 && Math.abs(st.L - dK) < 0.05;
      },
      hint: { zh: '拖水平線至頂點高度 L = k（或按一鍵解析相切）', en: 'Move y = L to vertex height (or click Analytic Tangent)' },
      doneSay: { zh: '相切：Δ = 0，只有一個交點 (2, k)。', en: 'Tangent: Δ = 0 with a single point of contact (2, k).' },
      doneDur: 4.0,
    },
  },
  buildLabControls(api) {
    const st = api.st;
    if (st.phase === 'vertex') return S3.ctrls.vertex(api);
    if (st.phase === 'delta') return S3.ctrls.delta(api);
    return S3.ctrls.gx(api);
  },
  ctrls: {
    gx(api) {
      const lang = api.lang;
      const st = api.st;
      const P = st.fenceLen ?? 24;
      const maxSliderX = Math.max(13, Math.ceil(P / 2) + 2);
      const info = el('span', { cls: 'mini' });
      const upd = () => {
        const g = M.analyzeGarden(st.fenceLen ?? 24, st.x);
        info.textContent = `L=${fmtN(g.length)}m · A=${fmtN(g.area)}m²`;
      };
      const sX = sliderCtrl({
        key: 'x',label: lang === 'en' ? 'Width x (m)' : '闊度 x (m)',
        min: -1, max: maxSliderX, step: 0.5, value: st.x,
        fmt: (v) => `${fmtN(v)} m`,
        onInput: (v) => {
          st.x = v;
          const maxW = (st.fenceLen ?? 24) / 2;
          const k = Math.round(v * 10) / 10;
          if (v >= 0 && v <= maxW && !st.trace.includes(k)) st.trace.push(k);
          upd();
          api.explore();
          api.check();
        },
      });
      const sFence = sliderCtrl({
        key: 'fenceLen',label: lang === 'en' ? 'Fence P (m)' : '總圍欄 P (m)',
        min: 12, max: 40, step: 2, value: P,
        fmt: (v) => `${fmtN(v)} m`,
        onInput: (v) => {
          st.fenceLen = v;
          st.trace = [];
          const nextMaxX = Math.max(13, Math.ceil(v / 2) + 2);
          st.x = sX.setBounds(-1, nextMaxX, { value: st.x, clamp: true });
          upd();
          api.explore();
          api.check();
        },
      });
      upd();
      return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, sX.wrap, sFence.wrap, info));
    },
    vertex(api) {
      const st = api.st;
      const a = sliderCtrl({ key: 'a',label: 'a', min: -2, max: 2, step: 0.5, value: st.a, onInput: (v) => { st.a = v; api.explore(); api.check(); } });
      const h = sliderCtrl({ key: 'h',label: 'h', min: -4, max: 4, step: 0.5, value: st.h, onInput: (v) => { st.h = v; api.explore(); api.check(); } });
      const k = sliderCtrl({ key: 'k',label: 'k', min: -4, max: 8, step: 0.5, value: st.k, onInput: (v) => { st.k = v; api.explore(); api.check(); } });
      return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, a.wrap, h.wrap, k.wrap));
    },
    delta(api) {
      const lang = api.lang;
      const st = api.st;
      const sL = sliderCtrl({ key: 'L',label: 'y = L', min: -4, max: 6, step: 0.25, value: st.L, fmt: (v) => `L = ${fmtN(v)}`, onInput: (v) => { st.L = v; api.explore(); api.check(); } });
      const sA = sliderCtrl({ key: 'deltaA',label: lang === 'en' ? 'Coeff a' : '開口 a', min: -2, max: 2, step: 0.5, value: st.deltaA ?? 1, onInput: (v) => { st.deltaA = v; api.explore(); api.check(); } });
      const sK = sliderCtrl({ key: 'deltaK',label: lang === 'en' ? 'Vertex y (k)' : '頂點 y (k)', min: -3, max: 3, step: 0.5, value: st.deltaK ?? -1, onInput: (v) => { st.deltaK = v; api.explore(); api.check(); } });
      const snapBtn = choiceBtn(lang === 'en' ? '✨ Analytic Tangent (Δ = 0)' : '✨ 一鍵解析相切 (Δ = 0)', () => {
        if (Math.abs(st.deltaA ?? 1) < 1e-6) st.deltaA = 1;
        st.L = st.deltaK ?? -1;
        api.explore();
        api.check();
        api.refresh();
      }, { cls: Math.abs(st.L - (st.deltaK ?? -1)) < 0.02 && Math.abs(st.deltaA ?? 1) > 1e-6 ? 'on' : '', color: 'var(--amber)' });
      return el('div', { cls: 'row' }, sL.wrap, sA.wrap, sK.wrap, snapBtn);
    },
  },
  getTelemetry(st, lang) {
    if (st.phase === 'garden') {
      const P = st.fenceLen ?? 24;
      const maxW = P / 2;
      const optX = P / 4;
      const maxA = (P * P) / 8;
      const g = M.analyzeGarden(P, st.x);
      return [
        { t: `A = x(${fmtN(P)} − 2x) = −2(x − ${fmtN(optX)})² + ${fmtN(maxA)}`, color: PAL.amber, size: 13.5, bold: true, mono: true },
        { t: `x = ${fmtN(g.width)} m, L = ${fmtN(g.length)} m, A = ${fmtN(g.area)} m²`, color: PAL.cyan, size: 13.5, bold: true, mono: true },
        {
          t: g.domainStatus === 'valid'
            ? (lang === 'en' ? `Domain 0 < x < ${fmtN(maxW)}: Valid Garden ✓` : `實物定義域 0 < x < ${fmtN(maxW)}：成立 ✓`)
            : g.domainStatus === 'boundary_zero'
              ? (lang === 'en' ? `Boundary x=0 or ${fmtN(maxW)}: Zero area!` : `邊界 x=0 或 ${fmtN(maxW)}：面積為零！`)
              : (lang === 'en' ? 'Out of domain! Cannot form garden' : '超出定義域！無法圍成花園'),
          color: g.domainStatus === 'valid' ? PAL.green : PAL.pink, size: 13, bold: true,
        },
        { t: lang === 'en' ? `Vertex (${fmtN(optX)}, ${fmtN(maxA)}) = Max Area` : `頂點 (${fmtN(optX)}, ${fmtN(maxA)})＝最大面積`, color: PAL.green, size: 13, bold: true },
      ];
    }
    if (st.phase === 'vertex') {
      const pInfo = M.analyzeParabola(st.a, st.h, st.k);
      if (!pInfo.isQuadratic) {
        return [
          { t: M.formatQuadraticVertex(st.a, st.h, st.k), color: PAL.pink, size: 17, bold: true, mono: true },
          { t: lang === 'en' ? 'a = 0: Degenerate horizontal line (no vertex!)' : 'a = 0 退化為水平直線（非拋物線，無頂點！）', color: PAL.pink, size: 13, bold: true },
        ];
      }
      return [
        { t: M.formatQuadraticVertex(st.a, st.h, st.k), color: PAL.cyan, size: 17, bold: true, mono: true },
        { t: lang === 'en' ? `Vertex (${fmtN(st.h)}, ${fmtN(st.k)}) · Axis x=${fmtN(st.h)}` : `頂點 (${fmtN(st.h)}, ${fmtN(st.k)}) · 對稱軸 x=${fmtN(st.h)}`, color: PAL.amber, size: 13.5, bold: true },
        { t: lang === 'en' ? `Opens ${pInfo.opens} (${pInfo.extremumType})` : `開口${pInfo.opens === 'up' ? '向上（極小值）' : '向下（極大值）'}`, color: PAL.dim, size: 13, bold: true },
      ];
    }
    const dA = st.deltaA ?? 1;
    const dK = st.deltaK ?? -1;
    if (Math.abs(dA) < 1e-9) {
      return [
        { t: `y = ${fmtN(dK)}   |   y = ${fmtN(st.L)}`, color: PAL.pink, size: 14, bold: true, mono: true },
        { t: lang === 'en' ? 'a = 0: Linear equation (no Δ!)' : 'a = 0 退化為直線（無法用二次判別式！）', color: PAL.pink, size: 13.5, bold: true },
      ];
    }
    const dB = -4 * dA;
    const dC = 4 * dA + dK;
    const qRes = M.solveQuadraticHorizontal(dA, dB, dC, st.L);
    const col = qRes.classification === 'two' ? PAL.green : qRes.classification === 'tangent' ? PAL.amber : PAL.pink;
    return [
      { t: `${M.formatQuadraticVertex(dA, 2, dK)}  |  y = ${fmtN(st.L)}`, color: PAL.cyan, size: 13.5, bold: true, mono: true },
      { t: `Δ = ${fmtN(qRes.discriminant)}`, color: col, size: 16, bold: true, mono: true },
      {
        t: qRes.classification === 'two'
          ? (lang === 'en' ? '2 Intersections (Δ > 0)' : '2 個交點（Δ > 0）')
          : qRes.classification === 'tangent'
            ? (lang === 'en' ? '1 Tangent Point (Δ = 0)' : '1 個切點（Δ = 0）')
            : (lang === 'en' ? '0 Real Intersections (Δ < 0)' : '0 個實數交點（Δ < 0）'),
        color: col, size: 13.5, bold: true,
      },
    ];
  },
  getContentBounds(st) {
    if (st.phase === 'garden') {
      const P = st.fenceLen ?? 24;
      const maxW = P / 2;
      const maxA = (P * P) / 8;
      const g = M.analyzeGarden(P, st.x);
      return {
        x0: Math.min(-1, g.width ?? 0),
        x1: Math.max(maxW + 2.5, (g.width ?? 0) + 1),
        y0: Math.min(-Math.max(18, maxA * 0.22), g.area ?? 0),
        y1: Math.max(84, maxA * 1.18),
      };
    }
    if (st.phase === 'vertex') {
      const h = st.h ?? 0;
      const k = st.k ?? 0;
      return {
        x0: Math.min(-6, h - 2),
        x1: Math.max(6, h + 2),
        y0: Math.min(-6, k - 2),
        y1: Math.max(12, k + 2),
      };
    }
    const dA = st.deltaA ?? 1;
    const dK = st.deltaK ?? -1;
    const L = st.L ?? 0;
    let x0 = -2, x1 = 6, y0 = Math.min(-4, dK - 2, L - 1), y1 = Math.max(8, dK + 2, L + 1);
    if (Math.abs(dA) >= 1e-9) {
      const qRes = M.solveQuadraticHorizontal(dA, -4 * dA, 4 * dA + dK, L);
      for (const pt of qRes.points) {
        x0 = Math.min(x0, pt.x - 1);
        x1 = Math.max(x1, pt.x + 1);
      }
    }
    return { x0: Math.max(-40, x0), x1: Math.min(40, x1), y0: Math.max(-60, y0), y1: Math.min(60, y1) };
  },
  render(c, W, H, st, _time, lang, opts = {}) {
    bg(c, W, H, { time: _time, reducedMotion: opts.reducedMotion });
    const compact = W < 860;
    const hideInfo = opts.showInfo === false;
    const loopT = opts.loopFrac ?? 0;
    if (st.phase === 'garden') {
      const P = st.fenceLen ?? 24;
      const maxW = P / 2;
      const optX = P / 4;
      const maxA = (P * P) / 8;
      const g = M.analyzeGarden(P, st.x);
      const stacked = W < 540 || (W < 860 && H > 500);
      let garden, area;
      if (stacked) {
        garden = { x: 14, y: 82, w: W - 28, h: 82 };
        area = { x: 38, y: 186, w: W - 58, h: Math.max(120, H - 186 - 74) };
      } else {
        const rightRes = (W < 860 || hideInfo) ? 24 : 388;
        const gW = W < 860 ? Math.min(220, Math.round(W * 0.34)) : 300;
        const compY = H < 250 ? 44 : 74;
        garden = { x: 24, y: W < 860 ? compY : 84, w: gW, h: Math.max(100, H - (W < 860 ? (compY + 48) : 180)) };
        area = {
          x: garden.x + garden.w + 34,
          y: W < 860 ? compY : 74,
          w: Math.max(200, W - (garden.x + garden.w + 34) - rightRes),
          h: Math.max(100, H - (W < 860 ? (compY + 58) : 186)),
        };
      }
      const wallY = garden.y + 16;
      c.save();
      c.strokeStyle = 'rgba(148,180,220,.65)';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(garden.x, wallY); c.lineTo(garden.x + garden.w, wallY); c.stroke();
      txt(c, lang === 'en' ? `Wall (${fmtN(P)}m fence)` : `牆（總圍欄 ${fmtN(P)} m）`, stacked ? garden.x + 4 : garden.x + garden.w - 4, wallY - 11, {
        size: 11.5, color: PAL.dim, align: stacked ? 'left' : 'right', pill: true,
      });
      c.restore();

      const sc = Math.min((garden.w - 30) / P, (garden.h - 42) / maxW);
      const scanWidth = Math.max(0.4, Math.min(maxW - 0.4, loopT * maxW));
      const scanLen = P - 2 * scanWidth;
      if (scanLen > 0) {
        const gWpx = scanLen * sc, gHpx = scanWidth * sc;
        const gRx = garden.x + 15 + ((garden.w - 30) - gWpx) / 2;
        c.save();
        c.setLineDash([4, 4]);
        c.strokeStyle = 'rgba(251,191,36,.45)';
        c.lineWidth = 1.4;
        c.strokeRect(gRx, wallY, gWpx, gHpx);
        c.restore();
      }
      if (g.domainStatus === 'valid') {
        const wPx = g.length * sc, hPx = g.width * sc;
        const rx = garden.x + 15 + ((garden.w - 30) - wPx) / 2;
        c.save();
        c.fillStyle = 'rgba(34,211,238,.12)';
        c.fillRect(rx, wallY, wPx, hPx);
        c.strokeStyle = PAL.cyan; c.lineWidth = 2.5;
        c.shadowColor = PAL.cyan; c.shadowBlur = 10;
        c.strokeRect(rx, wallY, wPx, hPx);
        c.restore();
        txt(c, `L=${fmtN(g.length)}m · x=${fmtN(g.width)}m · A=${fmtN(g.area)}m²`, garden.x + garden.w / 2, Math.min(garden.y + garden.h - 8, wallY + hPx + 14), { size: 12, color: PAL.cyan, align: 'center', bold: true, pill: true });
      } else {
        txt(c, lang === 'en' ? `Invalid Garden (need 0 < x < ${fmtN(maxW)})` : `非有效花園（須滿足 0 < x < ${fmtN(maxW)}）`, garden.x + garden.w / 2, wallY + 42, { size: 13, color: PAL.pink, align: 'center', bold: true, pill: true });
      }

      const p = (this._p = new Plot(c, W, H, -1, maxW + 2.5, -Math.max(18, maxA * 0.22), Math.max(84, maxA * 1.18), { area, view: opts.view }));
      p.grid(14, 9).axes({ xLabel: 'x (m)', yLabel: 'A (m²)', stepX: maxW > 14 ? 4 : 2, stepY: maxA > 120 ? 40 : 20 });
      p.dashed((x) => x * (P - 2 * x), 'rgba(244,114,182,.55)', { xMin: p.x0, xMax: 0 });
      p.dashed((x) => x * (P - 2 * x), 'rgba(244,114,182,.55)', { xMin: maxW, xMax: p.x1 });
      p.curve((x) => x * (P - 2 * x), PAL.amber, { xMin: 0, xMax: maxW, w: 3 });
      p.pulseDot(scanWidth, scanWidth * (P - 2 * scanWidth), 'rgba(251,191,36,.78)', 4, 10);
      for (const k of st.trace) p.dot(k, k * (P - 2 * k), 'rgba(34,211,238,.6)', 3);
      p.dot(g.width, g.area, g.domainStatus === 'valid' ? PAL.green : PAL.pink, 6.5);
      p.dot(optX, maxA, PAL.green, 5.5, { label: `(${fmtN(optX)}, ${fmtN(maxA)})`, dx: 8, dy: -14 });
      panelR(c, W, 80, this.getTelemetry(st, lang), { hidden: hideInfo });
      return;
    }

    if (st.phase === 'vertex') {
      const p = (this._p = new Plot(c, W, H, -6, 6, -6, 12, { reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
      p.grid(12, 9).axes({ stepX: 1, stepY: 2 });
      p.dashed((x) => x * x, 'rgba(148,163,184,.35)');
      const pInfo = M.analyzeParabola(st.a, st.h, st.k);
      if (!pInfo.isQuadratic) {
        p.generalLine(0, 1, -st.k, PAL.pink, { w: 3, label: `y = ${fmtN(st.k)}` });
        txt(c, lang === 'en' ? 'a = 0 → Degenerate Line (No Vertex)' : 'a = 0 → 退化直線（無頂點）', p.a.x + p.a.w / 2, p.a.y + 24, { size: 14, color: PAL.pink, align: 'center', bold: true, pill: true, clampRect: p.a });
      } else {
        p.curve((x) => st.a * (x - st.h) * (x - st.h) + st.k, PAL.cyan, { w: 3 });
        p.seg(st.h, p.y0, st.h, p.y1, 'rgba(244,114,182,.5)', { dash: [5, 6], w: 1.4 });
        const symDx = 0.4 + loopT * 2.4;
        const symY = st.a * symDx * symDx + st.k;
        if (symY >= p.y0 && symY <= p.y1) {
          p.seg(st.h - symDx, symY, st.h + symDx, symY, 'rgba(251,191,36,.35)', { dash: [3, 3], w: 1.2 });
          p.pulseDot(st.h - symDx, symY, 'rgba(34,211,238,.75)', 3.8, 10);
          p.pulseDot(st.h + symDx, symY, 'rgba(34,211,238,.75)', 3.8, 10);
        }
        p.dot(st.h, st.k, PAL.amber, 6, { label: `(${fmtN(st.h)}, ${fmtN(st.k)})`, dx: 10, dy: -14 });
      }
      panelR(c, W, 80, this.getTelemetry(st, lang), { hidden: hideInfo });
      return;
    }

    const dA = st.deltaA ?? 1;
    const dK = st.deltaK ?? -1;
    const p = (this._p = new Plot(c, W, H, -2, 6, -4, 8, { reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
    p.grid(8, 12).axes({ stepX: 1, stepY: 2 });
    if (Math.abs(dA) < 1e-9) {
      p.generalLine(0, 1, -dK, PAL.cyan, { w: 3, label: `y = ${fmtN(dK)}` });
    } else {
      p.curve((x) => dA * (x - 2) * (x - 2) + dK, PAL.cyan, { w: 3 });
    }
    p.generalLine(0, 1, -st.L, PAL.pink, { w: 2.4 });
    p.pulseDot(p.x0 + loopT * (p.x1 - p.x0), st.L, 'rgba(244,114,182,.75)', 4, 10);
    if (Math.abs(dA) >= 1e-9) {
      const qRes = M.solveQuadraticHorizontal(dA, -4 * dA, 4 * dA + dK, st.L);
      for (const pt of qRes.points) {
        p.dot(pt.x, pt.y, qRes.classification === 'tangent' ? PAL.amber : PAL.green, 6.5, qRes.classification === 'tangent' ? { label: `(2, ${fmtN(dK)})`, dx: 10, dy: -14 } : {});
      }
    }
    panelR(c, W, 80, this.getTelemetry(st, lang), { hidden: hideInfo });
  },
};

/* ============================================================================
 * 4 | Station 3: Function Transformations + Asymmetric Family + Point Mapping
 * ============================================================================ */
const S4 = {
  id: 's4',
  level: 'NF',
  chapter: { zh: '第 5 站', en: 'Station 5' },
  short: { zh: '變換', en: 'Transform' },
  dockTitle: { zh: '函數變換', en: 'Transform' },
  title: { zh: '圖像變換：點映射 P → P′ 與非對稱函數比較', en: 'Transformations: Point Mapping P → P′ & Non-Symmetric Curves' },
  isGeometric: false,
  modes: [
    {
      id: 'A',
      label: { zh: '點映射 P→P′', en: 'Map P → P′' },
      isActive: (st) => st.phase !== 'order',
      apply: (st) => { st.phase = 'build'; },
    },
    {
      id: 'B',
      label: { zh: '變換次序挑戰', en: 'Transform Order' },
      isActive: (st) => st.phase === 'order',
      apply: (st) => { st.phase = 'order'; },
    },
  ],
  presets: [
    { id: 's4-quad', pedagogy: 'P1', label: { zh: 'f(x)=x²', en: 'f(x)=x²' }, vals: { phase: 'build', family: 'quad', a: 1, b: 1, h: 0, k: 0 } },
    { id: 's4-abs', pedagogy: 'P2', label: { zh: 'f(x)=|x|', en: 'f(x)=|x|' }, vals: { phase: 'build', family: 'abs', a: 1, b: 2, h: 1, k: -1 } },
    { id: 's4-asym', pedagogy: 'P3', label: { zh: '★ 非對稱函數 (水平≠垂直)', en: '★ Asymmetric (Horiz ≠ Vert)' }, vals: { phase: 'build', family: 'asym', a: 1, b: 2, h: 1, k: 0 } },
    { id: 's4-cubic', pedagogy: 'P7', label: { zh: 'f(x)=x³/4', en: 'f(x)=x³/4' }, vals: { phase: 'build', family: 'cubic', a: 1, b: 1, h: 0, k: 0, refX: 2 } },
    { id: 's4-hv-compare', pedagogy: 'P2', label: { zh: '水平 vs 垂直縮放', en: 'Horiz vs Vert Scale' }, vals: { phase: 'build', family: 'asym', a: 2, b: 2, h: 0, k: 0, refX: 2 } },
  ],
  init() {
    return { phase: 'build', family: 'asym', a: 1, b: 1, h: 0, k: 0, order: [], refX: 4, activePreset: null, mood: 'idle' };
  },
  beats: [
    { say: { zh: '揀選非對稱函數，先真正分清水平縮放 1/b 同垂直縮放 a！', en: 'Use an asymmetric function + Point Mapping P → P′ to distinguish horizontal vs vertical scaling!' }, dur: 3.8, set: { phase: 'build', family: 'asym', a: 1, b: 1, h: 0, k: 0 } },
    { say: { zh: '拖動 a, b, h, k（或直接拖點 P）：觀察 [[P → P′]] = (h + x₀/b, a·y₀ + k)！', en: 'Adjust a, b, h, k (or drag P!) and trace [[P → P′]] = (h + x₀/b, a·y₀ + k)!' }, dur: 999, ctrl: 'build', wait: 'buildGoal', mood: 'think' },
    { say: { zh: '再試排次序：由 y = x² 變去 y = 2(x − 2)² + 3，三步點排？', en: 'Now order the 3 steps from y = x² to y = 2(x − 2)² + 3:' }, dur: 999, ctrl: 'order', wait: 'orderGoal', set: { phase: 'order', order: [] }, mood: 'think' },
    { say: { zh: '點映射 P → P′ 令每次平移、縮放與反射都一目了然！', en: 'Point mapping P → P′ makes scaling, reflection & translation crystal clear!' }, dur: 4.0, set: { mood: 'happy' } },
  ],
  ints: {
    buildGoal: {
      goal: (st) => Math.abs(st.a - 2) < 0.05 && Math.abs(st.b - 1) < 0.05 && Math.abs(st.h - 2) < 0.05 && Math.abs(st.k + 2) < 0.05,
      hint: { zh: '嘗試設定 a = 2, b = 1, h = 2, k = −2', en: 'Set a = 2, b = 1, h = 2, k = −2' },
      doneSay: { zh: '搞掂！留意水平移動 h 係反號，縮放 b 係除數 1/b。', en: 'Done! Horizontal shift uses x − h and scaling compresses by 1/b.' },
      doneDur: 4.0,
    },
    orderGoal: {
      goal: (st) => st.order.length === 3 && M.seqOrderTransforms(st.order).matchesTarget223,
      hint: { zh: '三張卡各撳一次，令「向上 3」擺最後', en: 'Order all 3 cards so Shift Up 3 comes last' },
      doneSay: { zh: '啱！「向上 3」一定要擺喺「垂直拉長 2」之後。', en: 'Correct! Vertical shift +3 must follow vertical stretch ×2.' },
      doneDur: 4.0,
    },
  },
  buildLabControls(api) {
    return api.st.phase === 'order' ? S4.ctrls.order(api) : S4.ctrls.build(api);
  },
  ctrls: {
    build(api) {
      const lang = api.lang;
      const st = api.st;
      const famGroup = el(
        'div', { cls: 'seg-group' },
        [
          ['asym', lang === 'en' ? 'Asym' : '非對稱'],
          ['quad', 'x²'],
          ['abs', '|x|'],
          ['cubic', 'x³/4'],
        ].map(([f, lbl]) =>
          el('button', {
            cls: 'seg' + ((st.family || 'asym') === f ? ' on' : ''),
            text: lbl,
            onclick: () => {
              const famMap = { quad: 's4-quad', abs: 's4-abs', cubic: 's4-cubic', asym: 's4-asym' };
              st.activePreset = famMap[f] || st.activePreset;
              st.family = f;
              api.explore();
              api.check();
              api.refresh();
            },
          })
        )
      );
      const a = sliderCtrl({ key: 'a',label: lang === 'en' ? 'a (vert)' : 'a (垂直)', min: -2, max: 2, step: 0.5, value: st.a, onInput: (v) => { st.a = v; api.explore(); api.check(); } });
      const b = sliderCtrl({ key: 'b',label: lang === 'en' ? 'b (horiz)' : 'b (1/b)', min: -2, max: 2, step: 0.5, value: st.b, onInput: (v) => { st.b = v; api.explore(); api.check(); } });
      const h = sliderCtrl({ key: 'h',label: 'h (x)', min: -4, max: 4, step: 0.5, value: st.h, onInput: (v) => { st.h = v; api.explore(); api.check(); } });
      const k = sliderCtrl({ key: 'k',label: 'k (y)', min: -4, max: 4, step: 0.5, value: st.k, onInput: (v) => { st.k = v; api.explore(); api.check(); } });
      const curRef = st.refX ?? 4;
      const sRef = sliderCtrl({
        key: 'refX',label: lang === 'en' ? 'Point P.x' : '取樣點 P.x',
        min: Math.min(-5, Math.floor(curRef - 1)),
        max: Math.max(5, Math.ceil(curRef + 1)),
        step: 0.5, value: curRef, hardMin: -30, hardMax: 30,
        onInput: (v) => { st.refX = v; api.explore(); api.check(); },
      });
      S4._refSlider = sRef;
      return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, famGroup, a.wrap, b.wrap, h.wrap, k.wrap, sRef.wrap));
    },
    order(api) {
      const lang = api.lang;
      const st = api.st;
      const cards = [
        { key: 'r2', label: lang === 'en' ? 'Right 2' : '右移 2', color: 'var(--cyan)' },
        { key: 'up3', label: lang === 'en' ? 'Up 3' : '向上 3', color: 'var(--pink)' },
        { key: 'str2', label: lang === 'en' ? 'Stretch Y ×2' : '垂直拉長 2', color: 'var(--amber)' },
      ];
      const orderStr = st.order.length
        ? st.order.map((key) => (cards.find((c) => c.key === key) || {}).label || key).join(' → ')
        : '—';
      const btns = cards.map((cd) =>
        choiceBtn(cd.label, () => {
          if (st.order.includes(cd.key) || st.order.length >= 3) return;
          st.order = st.order.concat(cd.key);
          const r = M.seqOrderTransforms(st.order);
          if (st.order.length === 3 && !r.matchesTarget223) {
            api.feedback(lang === 'en' ? `Result ${M.formatQuadraticVertex(r.A, r.H, r.K)} — wrong order!` : `砌出 ${M.formatQuadraticVertex(r.A, r.H, r.K)} — 次序唔啱！`, 'bad');
          } else api.feedback('', '');
          api.explore();
          api.check();
          api.refresh();
        }, { color: cd.color, cls: st.order.includes(cd.key) ? 'used' : '' })
      );
      const resetBtn = choiceBtn(lang === 'en' ? 'Reset Order' : '重排', () => { st.order = []; api.feedback('', ''); api.refresh(); }, { color: 'var(--dim)' });
      return el('div', { cls: 'row' }, el('span', { cls: 'mini', text: orderStr }), btns, resetBtn);
    },
  },
  hit(px, py) {
    if (!this._st || this._st.phase === 'order' || !this._handles) return null;
    for (const h of this._handles) {
      if (Math.hypot(px - h.x, py - h.y) < 30) return { id: h.id };
    }
    return null;
  },
  drag(_id, px, _py) {
    const p = this._p, st = this._st;
    if (!p || !st || st.phase === 'order') return;
    const minX = Math.min(-5, Math.ceil((p.x0 + 0.3) * 2) / 2);
    const maxX = Math.max(5, Math.floor((p.x1 - 0.3) * 2) / 2);
    st.refX = Math.max(minX, Math.min(maxX, Math.round(p.invX(px) * 2) / 2));
    if (S4._refSlider?.input?.isConnected) S4._refSlider.set(st.refX, { expand: true });
  },
  getTelemetry(st, lang, opts = {}) {
    if (st.phase === 'order') {
      const r = M.seqOrderTransforms(st.order);
      return [
        { t: M.formatQuadraticVertex(r.A, r.H, r.K), color: r.matchesTarget223 ? PAL.green : PAL.cyan, size: 16, bold: true, mono: true },
        {
          t: r.matchesTarget223
            ? (lang === 'en' ? 'Target 2(x−2)²+3 ✓' : '達成 2(x−2)²+3 ✓')
            : opts.teacherMode
              ? (lang === 'en' ? 'Teacher Mode: Target hidden' : '教師模式：目標已隱藏')
              : (lang === 'en' ? 'Target: y = 2(x − 2)² + 3' : '目標：y = 2(x − 2)² + 3'),
          color: r.matchesTarget223 ? PAL.green : PAL.amber, size: 13, bold: true,
        },
      ];
    }
    const x0 = st.refX ?? 4;
    const y0 = M.evalFunctionFamily(st.family, x0);
    const mapped = M.transformPoint(x0, y0, st);
    const famLabel = lang === 'en' ? st.family : ({ quad: '二次', abs: '絕對值', asym: '非對稱', cubic: '三次' }[st.family] || st.family);
    const refTags = [];
    if (mapped.reflectX) refTags.push(lang === 'en' ? 'Reflect X' : '沿 x 軸反射');
    if (mapped.reflectY) refTags.push(lang === 'en' ? 'Reflect Y' : '沿 y 軸反射');
    const goalText = opts.teacherMode
      ? (lang === 'en' ? 'Teacher Mode: Target hidden' : '教師模式：目標已隱藏')
      : (lang === 'en' ? 'Goal: a=2, b=1, h=2, k=−2' : '目標：a=2, b=1, h=2, k=−2');
    refTags.push(goalText);
    return [
      { t: `y = a·f(b(x − h)) + k  [${famLabel}]`, color: PAL.dim, size: 13, bold: true, mono: true },
      { t: `a=${fmtN(st.a)}, b=${fmtN(st.b)}, h=${fmtN(st.h)}, k=${fmtN(st.k)}`, color: PAL.cyan, size: 14, bold: true, mono: true },
      mapped.valid
        ? { t: `P(${fmtN(x0)}, ${fmtN(y0)}) → P′(${fmtN(mapped.x)}, ${fmtN(mapped.y)})`, color: PAL.green, size: 13.5, bold: true, mono: true }
        : { t: lang === 'en' ? 'b = 0 collapses horizontal axis!' : 'b = 0 水平方向無意義！', color: PAL.pink, size: 13, bold: true },
      {
        t: refTags.join(' · '),
        color: PAL.amber, size: 12.5, bold: true,
      },
    ];
  },
  getContentBounds(st) {
    let x0 = -8, x1 = 8, y0 = -8, y1 = 12;
    if (st.phase === 'order') {
      const r = M.seqOrderTransforms(st.order);
      if (Number.isFinite(r.H) && Number.isFinite(r.K)) {
        const rx = Math.max(-40, Math.min(40, r.H));
        const ry = Math.max(-40, Math.min(40, r.K));
        x0 = Math.min(x0, rx - 2); x1 = Math.max(x1, rx + 2);
        y0 = Math.min(y0, ry - 2); y1 = Math.max(y1, ry + 2);
      }
    } else {
      const xRef = st.refX ?? 4;
      const yRef = M.evalFunctionFamily(st.family, xRef);
      const mapped = M.transformPoint(xRef, yRef, st);
      if (Number.isFinite(xRef) && Number.isFinite(yRef)) {
        x0 = Math.min(x0, Math.max(-40, xRef - 1)); x1 = Math.max(x1, Math.min(40, xRef + 1));
        y0 = Math.min(y0, Math.max(-40, yRef - 1)); y1 = Math.max(y1, Math.min(40, yRef + 1));
      }
      if (mapped.valid && Number.isFinite(mapped.x) && Number.isFinite(mapped.y)) {
        x0 = Math.min(x0, Math.max(-40, mapped.x - 1)); x1 = Math.max(x1, Math.min(40, mapped.x + 1));
        y0 = Math.min(y0, Math.max(-40, mapped.y - 1)); y1 = Math.max(y1, Math.min(40, mapped.y + 1));
      }
    }
    return { x0, x1, y0, y1 };
  },
  render(c, W, H, st, _time, lang, opts = {}) {
    bg(c, W, H, { time: _time, reducedMotion: opts.reducedMotion });
    this._st = st;
    this._handles = [];
    const compact = W < 860;
    const hideInfo = opts.showInfo === false;
    const loopT = opts.loopFrac ?? 0;
    const p = (this._p = new Plot(c, W, H, -8, 8, -8, 12, { reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
    p.grid(16, 10).axes({ stepX: 2, stepY: 2 });
    if (st.phase === 'order') {
      const r = M.seqOrderTransforms(st.order);
      p.dashed((x) => x * x, 'rgba(148,163,184,.4)');
      p.curve((x) => r.A * (x - r.H) * (x - r.H) + r.K, PAL.cyan, { w: 3 });
      p.dot(r.H, r.K, PAL.amber, 6, { label: `(${fmtN(r.H)}, ${fmtN(r.K)})`, dx: 10, dy: -14 });
    } else {
      p.dashed((x) => M.evalFunctionFamily(st.family, x), 'rgba(148,163,184,.45)');
      const x0 = st.refX ?? 4;
      const y0 = M.evalFunctionFamily(st.family, x0);
      const mapped = M.transformPoint(x0, y0, st);
      if (mapped.valid) {
        p.curve((x) => M.evalTransformedFamily(st.family, x, st), PAL.cyan, { w: 3 });
        p.dot(x0, y0, PAL.dim, 6.5, { label: `P(${fmtN(x0)}, ${fmtN(y0)})`, dx: 8, dy: -12 });
        p.seg(x0, y0, mapped.x, mapped.y, PAL.green, { dash: [4, 5], w: 1.6 });
        const pulseX = x0 + (mapped.x - x0) * loopT;
        const pulseY = y0 + (mapped.y - y0) * loopT;
        p.pulseDot(pulseX, pulseY, 'rgba(52,211,153,.88)', 4.5, 14);
        p.dot(mapped.x, mapped.y, PAL.green, 7, { label: `P′(${fmtN(mapped.x)}, ${fmtN(mapped.y)})`, dx: 8, dy: 14 });
      } else {
        p.dot(x0, y0, PAL.dim, 6.5, { label: `P(${fmtN(x0)}, ${fmtN(y0)})`, dx: 8, dy: -12 });
        txt(c, lang === 'en' ? 'b = 0 invalid for horizontal scaling' : 'b = 0 時無法進行水平變換', p.a.x + p.a.w / 2, p.a.y + 24, { size: 15, color: PAL.pink, align: 'center', bold: true, pill: true, clampRect: p.a });
      }
      this._handles = [{ id: 'P', x: p.X(x0), y: p.Y(y0) }];
    }
    panelR(c, W, 80, this.getTelemetry(st, lang, opts), { hidden: hideInfo });
  },
};

/* ============================================================================
 * 5 | Station 4: Logarithmic Linearization (with Base 10 vs Base 2 & Domain)
 * ============================================================================ */
const S5 = {
  id: 's5',
  level: 'NF',
  chapter: { zh: '第 6 站', en: 'Station 6' },
  short: { zh: '對數', en: 'Log' },
  dockTitle: { zh: '對數直線', en: 'Log' },
  title: { zh: '對數直線化：小心底數與正數定義域', en: 'Log Linearization: Check Base & Positive Domain' },
  isGeometric: false,
  modes: [
    {
      id: 'A',
      label: { zh: '線性 (x, y)', en: 'Linear (x, y)' },
      isActive: (st) => st.sx === 'lin' && st.sy === 'lin',
      apply: (st) => { st.sx = 'lin'; st.sy = 'lin'; },
    },
    {
      id: 'B',
      label: { zh: '半對數 (x, log y)', en: 'Semilog (x, log y)' },
      isActive: (st) => st.sx === 'lin' && st.sy === 'log',
      apply: (st) => { st.sx = 'lin'; st.sy = 'log'; },
    },
    {
      id: 'C',
      label: { zh: '雙對數 (log x, log y)', en: 'Log-Log' },
      isActive: (st) => st.sx === 'log' && st.sy === 'log',
      apply: (st) => { st.sx = 'log'; st.sy = 'log'; },
    },
  ],
  presets: [
    { id: 's5-linear', pedagogy: 'P1', label: { zh: '原始曲線', en: 'Linear Axes' }, vals: { dataset: 'power', sx: 'lin', sy: 'lin', base: 10, powerK: 2, powerN: 2, expK: 3, expA: 2 } },
    { id: 's5-loglog', pedagogy: 'P2', label: { zh: '雙對數 log₁₀', en: 'Log-Log (base 10)' }, vals: { dataset: 'power', sx: 'log', sy: 'log', base: 10, powerK: 2, powerN: 2 } },
    { id: 's5-base2', pedagogy: 'P3', label: { zh: '換底數 log₂', en: 'Base 2 (log₂)' }, vals: { dataset: 'power', sx: 'log', sy: 'log', base: 2, powerK: 2, powerN: 2 } },
    { id: 's5-exp-semilog', pedagogy: 'P4', label: { zh: '指數半對數 y=3·2ˣ', en: 'Exp Semilog y=3·2ˣ' }, vals: { dataset: 'exp', sx: 'lin', sy: 'log', base: 10, expK: 3, expA: 2 } },
    { id: 's5-domain-trap', pedagogy: 'P3', label: { zh: '定義域 x=0 陷阱', en: 'x=0 Domain Trap' }, vals: { dataset: 'exp', sx: 'log', sy: 'log', base: 10, expK: 3, expA: 2 } },
  ],
  init() {
    return { dataset: 'power', sx: 'lin', sy: 'lin', base: 10, powerK: 2, powerN: 2, expK: 3, expA: 2, choice: 0, activePreset: 's5-linear', mood: 'idle' };
  },
  beats: [
    { say: { zh: '三點來自冪函數 y = k·xⁿ。雙軸轉做 log 拉直佢！亦可以切換指數 y=k·aˣ！', en: 'Points follow power law y = k·xⁿ. Switch axes to log, or toggle Exp y = k·aˣ!' }, dur: 999, ctrl: 'axes', wait: 'straight', mood: 'think' },
    { say: { zh: '留意！試下切換底數 log₁₀ 同 log₂，或者調整係數 k 與次數 n／底數 a！', en: 'Try switching base 10 vs 2, or varying k, exponent n / base a!' }, dur: 4.4 },
    { say: { zh: '小預測：若數據係 y = k·aˣ，邊種對數圖會成直線？', en: 'Quick Check: For y = k·aˣ, which plot becomes a straight line?' }, dur: 999, ctrl: 'q1', wait: 'q1', mood: 'think' },
    { say: { zh: 'log y = (log a)x + log k：對 x 畫直線！[[真數必須 > 0]]（x=0 喺 log x 會被自動剔除）。', en: 'log y vs x is linear! Always enforce [[arguments > 0]] (x = 0 is excluded if log x is applied).' }, dur: 4.0, set: { mood: 'happy' } },
  ],
  ints: {
    straight: {
      goal: (st) => (st.dataset === 'exp' ? (st.sx === 'lin' && st.sy === 'log') : (st.sx === 'log' && st.sy === 'log')),
      hint: { zh: '將冪函數雙軸轉 log，或將指數函數轉做半對數 (x線性, y取log)', en: 'Use log-log for power law, or semilog (linear x, log y) for exponential' },
      doneSay: { zh: '直線化成功！斜率與截距同模型方程式完全對應。', en: 'Linearized! Slope and intercept match the logarithmic equation.' },
      doneDur: 3.8,
    },
    q1: {
      goal: (st) => st.choice === 1,
      hint: { zh: '對指數函數 y = k·aˣ 取對數會變乜？', en: 'Take log on both sides of y = k·aˣ' },
      doneSay: { zh: '啱：log y 對 x。', en: 'Correct: log y vs x.' },
      doneDur: 3.6,
    },
  },
  buildLabControls(api) {
    return S5.ctrls.axes(api);
  },
  ctrls: {
    axes(api) {
      const lang = api.lang;
      const st = api.st;
      const ds = st.dataset || 'power';
      const dsGroup = el(
        'div', { cls: 'seg-group' },
        el('span', { cls: 'slabel', text: lang === 'en' ? 'Data' : '數據' }),
        [
          ['power', lang === 'en' ? 'Power y=kxⁿ' : '冪 y=kxⁿ'],
          ['exp', lang === 'en' ? 'Exp y=k·aˣ' : '指數 y=k·aˣ'],
        ].map(([d, lbl]) =>
          el('button', {
            cls: 'seg' + (ds === d ? ' on' : ''),
            text: lbl,
            onclick: () => { st.activePreset = null; api.set('dataset', d); api.explore(); api.check(); api.refresh(); },
          })
        )
      );
      const baseGroup = el(
        'div', { cls: 'seg-group' },
        el('span', { cls: 'slabel', text: lang === 'en' ? 'Base' : '底數' }),
        [10, 2].map((b) =>
          el('button', {
            cls: 'seg' + (st.base === b ? ' on' : ''),
            text: `log${b === 10 ? '₁₀' : '₂'}`,
            onclick: () => { api.set('base', b); api.explore(); api.refresh(); },
          })
        )
      );
      if (ds === 'exp') {
        const sK = sliderCtrl({ key: 'expK',label: 'k', min: 1, max: 10, step: 0.5, value: st.expK ?? 3, onInput: (v) => { st.expK = v; api.explore(); api.check(); } });
        const sA = sliderCtrl({ key: 'expA',label: lang === 'en' ? 'Base a' : '底數 a', min: 1.5, max: 4.5, step: 0.5, value: st.expA ?? 2, onInput: (v) => { st.expA = v; api.explore(); api.check(); } });
        return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, dsGroup, baseGroup, sK.wrap, sA.wrap));
      }
      const sK = sliderCtrl({ key: 'powerK',label: 'k', min: 1, max: 10, step: 0.5, value: st.powerK ?? 2, onInput: (v) => { st.powerK = v; api.explore(); api.check(); } });
      const sN = sliderCtrl({ key: 'powerN',label: lang === 'en' ? 'Power n' : '冪次 n', min: 0.5, max: 3.5, step: 0.5, value: st.powerN ?? 2, onInput: (v) => { st.powerN = v; api.explore(); api.check(); } });
      return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, dsGroup, baseGroup, sK.wrap, sN.wrap));
    },
    q1(api) {
      const lang = api.lang;
      const opts = lang === 'en' ? ['log y vs x', 'log y vs log x'] : ['log y 對 x', 'log y 對 log x'];
      return el('div', { cls: 'choices' }, opts.map((t, i) =>
        choiceBtn(t, () => {
          api.set('choice', i + 1);
          if (i + 1 !== 1) api.feedback(lang === 'en' ? 'log-log is for power law y = kxⁿ.' : 'log-log 係冪函數 y = kxⁿ 先啱。', 'bad');
          else api.feedback(lang === 'en' ? 'Correct: log y = (log a)x + log k.' : '啱：log y = (log a)x + log k。', 'good');
          api.check();
          api.refresh();
        }, { cls: api.st.choice === i + 1 ? 'on' : '' })
      ));
    },
  },
  getTelemetry(st, lang) {
    const b = st.base || 10;
    const ds = st.dataset || 'power';
    const lp = ds === 'exp' ? { k: st.expK ?? 3, aBase: st.expA ?? 2 } : { k: st.powerK ?? 2, n: st.powerN ?? 2 };
    const info = M.analyzeLogDataset(ds, b, st.sx, st.sy, lp);
    const lb = M.formatLogBase(b);
    const lines = [
      {
        t: ds === 'exp'
          ? `y = ${fmtN(lp.k)} · ${fmtN(lp.aBase)}^{x}  (y > 0)`
          : `y = ${M.formatPowerTerm(lp.k, lp.n, { dot: true })}  (x > 0, y > 0)`,
        color: PAL.white, size: 14, bold: true, mono: true,
      },
      {
        t: ds === 'exp'
          ? `${lb}(y) = ${lb}(${fmtN(lp.aBase)})·x + ${lb}(${fmtN(lp.k)})`
          : `${lb}(y) = ${fmtN(lp.n)}·${lb}(x) + ${lb}(${fmtN(lp.k)})`,
        color: PAL.dim, size: 13, bold: true, mono: true,
      },
    ];
    if (info.isLinearized) {
      const mStr = M.fmtNum(info.expectedSlope, { dp: 3 });
      const cStr = M.fmtNum(info.expectedIntercept, { dp: 3 });
      lines.push({
        t: ds === 'exp'
          ? (lang === 'en' ? `Linear (semilog)! m=${mStr}, c=${cStr} → k=${fmtN(lp.k)}, a=${fmtN(lp.aBase)}` : `半對數拉直！斜率=${mStr}, 截距=${cStr} ⇒ k=${fmtN(lp.k)}, a=${fmtN(lp.aBase)}`)
          : (lang === 'en' ? `Linear (log-log)! m=${mStr}, c=${cStr} → k=${fmtN(lp.k)}` : `雙對數拉直！斜率=${mStr}, 截距=${cStr} ⇒ k=${fmtN(lp.k)}`),
        color: PAL.green, size: 13, bold: true, mono: true,
      });
    } else {
      lines.push({
        t: ds === 'exp'
          ? (lang === 'en' ? 'Set x=linear, y=log to straighten!' : '設 x=線性、y=log 拉直指數曲線！')
          : (lang === 'en' ? 'Switch BOTH axes to log to straighten!' : '將 x、y 軸都轉做 log 拉直！'),
        color: PAL.amber, size: 13, bold: true,
      });
    }
    if (info.invalidPoints && info.invalidPoints.length > 0) {
      const badList = info.invalidPoints.map((pt) => `(${pt.x}, ${pt.y})`).join(', ');
      lines.push({
        t: lang === 'en' ? `Domain guard: excluded ${badList} (log x≤0)` : `定義域保護：已剔除 ${badList}（x≤0 無定義）`,
        color: PAL.pink, size: 12.5, bold: true,
      });
    }
    return lines;
  },
  getContentBounds(st) {
    const lx = st.sx === 'log', ly = st.sy === 'log';
    const b = st.base || 10;
    const ds = st.dataset || 'power';
    const lp = ds === 'exp' ? { k: st.expK ?? 3, aBase: st.expA ?? 2 } : { k: st.powerK ?? 2, n: st.powerN ?? 2 };
    const info = M.analyzeLogDataset(ds, b, st.sx, st.sy, lp);
    const maxValidY = info.validPoints.reduce((acc, pt) => Math.max(acc, pt.y), 10);
    const maxValidV = info.validPoints.reduce((acc, pt) => Math.max(acc, pt.v), 1);
    const minU = ds === 'exp' ? (lx ? -0.3 : -0.4) : (lx ? -0.2 : 0);
    const maxU = ds === 'exp' ? (lx ? (b === 2 ? 2.5 : 0.9) : 4.6) : (lx ? (b === 2 ? 3.5 : 1.1) : 10);
    const minV = ds === 'exp' ? (ly ? -0.1 : 0) : (ly ? -0.2 : 0);
    const maxV = ly ? Math.max(b === 2 ? 8 : 2.5, maxValidV * 1.18) : Math.max(ds === 'exp' ? 52 : 185, maxValidY * 1.15);
    return { x0: minU, x1: maxU, y0: minV, y1: maxV };
  },
  render(c, W, H, st, _time, lang, opts = {}) {
    bg(c, W, H, { time: _time, reducedMotion: opts.reducedMotion });
    const compact = W < 860;
    const hideInfo = opts.showInfo === false;
    const loopT = opts.loopFrac ?? 0;
    const lx = st.sx === 'log', ly = st.sy === 'log';
    const b = st.base || 10;
    const bSub = b === 2 ? '₂' : '₁₀';
    const ds = st.dataset || 'power';
    const lp = ds === 'exp' ? { k: st.expK ?? 3, aBase: st.expA ?? 2 } : { k: st.powerK ?? 2, n: st.powerN ?? 2 };
    const info = M.analyzeLogDataset(ds, b, st.sx, st.sy, lp);

    const { x0: minU, x1: maxU, y0: minV, y1: maxV } = this.getContentBounds(st);
    const p = (this._p = new Plot(c, W, H, minU, maxU, minV, maxV, { reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
    p.grid(10, 8).axes({ xLabel: lx ? `log${bSub} x` : 'x', yLabel: ly ? `log${bSub} y` : 'y' });
    const vp = info.validPoints;
    if (info.isLinearized && vp.length >= 2) {
      const L = M.lineGeneralFromPoints({ x: vp[0].u, y: vp[0].v }, { x: vp[vp.length - 1].u, y: vp[vp.length - 1].v });
      if (L.valid) {
        p.generalLine(L.A, L.B, L.C, PAL.green, { w: 2.8 });
        const scanU = vp[0].u + (vp[vp.length - 1].u - vp[0].u) * loopT;
        const scanV = vp[0].v + (vp[vp.length - 1].v - vp[0].v) * loopT;
        p.pulseDot(scanU, scanV, 'rgba(52,211,153,.9)', 4.5, 14);
      }
      if (!info.invalidPoints.length) {
        drawConditionPill(
          c,
          lang === 'en'
            ? (ds === 'exp' ? 'Linearized: Semi-Log Line ✓' : 'Linearized: Log-Log Line ✓')
            : (ds === 'exp' ? '已拉直：半對數直線 ✓' : '已拉直：雙對數直線 ✓'),
          p.a,
          { compact, size: compact ? 12 : 14 }
        );
      }
    } else {
      const uMin = lx
        ? Math.max(p.x0, vp.length ? vp[0].u - 0.15 : -0.2)
        : (ds === 'power' ? Math.max(0.08, p.x0) : Math.max(0, p.x0));
      const uMax = Math.min(p.x1, lx ? (ds === 'exp' ? Math.log(12) / Math.log(b) : p.x1) : (ds === 'exp' ? 18 : 40));
      const curveCol = (lx || ly) ? 'rgba(255,213,138,.82)' : 'rgba(110,212,232,.68)';
      p.dashed(
        (u) => {
          const s = M.sampleLogCurvePoint(ds, b, st.sx, st.sy, lp, u);
          return s.valid ? s.v : NaN;
        },
        curveCol,
        { xMin: uMin, xMax: uMax, w: (lx || ly) ? 2.4 : 2.1, dash: (lx || ly) ? [7, 6] : [5, 7] }
      );
      if (vp.length >= 2) {
        const scanU = vp[0].u + (vp[vp.length - 1].u - vp[0].u) * loopT;
        const scanPt = M.sampleLogCurvePoint(ds, b, st.sx, st.sy, lp, scanU);
        if (scanPt.valid) {
          p.pulseDot(scanPt.u, scanPt.v, (lx || ly) ? 'rgba(255,213,138,.92)' : 'rgba(155,238,255,.85)', 4.5, 13);
        }
      }
      if (!info.invalidPoints.length) {
        const pillMsg = (!lx && !ly)
          ? (lang === 'en' ? 'Original Curve (Linear Axes)' : '原始曲線（未取對數）')
          : (lang === 'en'
              ? (ds === 'exp' ? 'Still Curved — Switch to Semi-Log!' : 'Still Curved — Switch to Log-Log!')
              : (ds === 'exp' ? '未拉直：雙對數下仍為曲線（試轉半對數）' : '未拉直：半對數下仍為曲線（試轉雙對數）'));
        drawConditionPill(c, pillMsg, p.a, { compact, size: compact ? 11.5 : 13.5 });
      }
    }
    vp.forEach((pt, idx) => {
      const isLast = idx === vp.length - 1;
      const lbl = (!lx && !ly)
        ? `(${fmtN(pt.x)}, ${fmtN(pt.y)})`
        : (!lx && ly)
          ? `(${fmtN(pt.x)}, ${fmtN(pt.y)}) · log${bSub}y=${fmtN(pt.v)}`
          : (lx && !ly)
            ? `(${fmtN(pt.x)}, ${fmtN(pt.y)}) · log${bSub}x=${fmtN(pt.u)}`
            : `(${fmtN(pt.x)}, ${fmtN(pt.y)}) → (${fmtN(pt.u)}, ${fmtN(pt.v)})`;
      const nearRight = pt.u > p.x0 + 0.70 * (p.x1 - p.x0);
      let dx, dy, align;
      if (lx && ly) {
        // Keep log-log labels below-right of the rising curve so adjacent points preserve full vertical spacing,
        // and flip near-right points above-left so they never clip the right edge or collide downward.
        if (nearRight) { dx = -10; dy = -14; align = 'right'; }
        else { dx = 10; dy = 16; align = 'left'; }
      } else {
        const flipRight = isLast || nearRight;
        dx = flipRight ? -10 : 10;
        dy = flipRight ? 18 : -14;
        align = flipRight ? 'right' : 'left';
      }
      p.dot(pt.u, pt.v, PAL.cyan, 6.5, {
        label: lbl,
        dx,
        dy,
        align,
        size: compact ? 10.5 : 11.5,
        pill: true,
      });
    });
    if (info.invalidPoints.length > 0) {
      const badList = info.invalidPoints.map((pt) => `(${pt.x}, ${pt.y})`).join(', ');
      txt(
        c,
        lang === 'en' ? `Domain guard: excluded ${badList} (x ≤ 0 undefined for log x)` : `正數定義域保護：已剔除 ${badList}（log x 須 x > 0）`,
        p.a.x + p.a.w / 2,
        p.a.y + 22,
        { size: compact ? 11 : 13, color: PAL.pink, align: 'center', bold: true, pill: true, clampRect: p.a }
      );
    }
    panelR(c, W, 80, this.getTelemetry(st, lang), { hidden: hideInfo });
  },
};

/* ============================================================================
 * 6 | Station 5: Locus — Free Dragging, Dual Bisectors & Full Parameter Sliders
 * ============================================================================ */
function resolveS6Config(st) {
  const mode = st.mode || 'bisector';
  if (mode === 'bisector') {
    return {
      A: { x: st.locusAx ?? 0, y: st.locusAy ?? 0 },
      B: { x: st.locusBx ?? 6, y: st.locusBy ?? 0 },
      tol: 0.02,
    };
  }
  if (mode === 'circle') {
    return {
      A: { x: st.locusAx ?? 0, y: st.locusAy ?? 0 },
      r: st.locusR ?? 3,
      tol: 0.02,
    };
  }
  if (mode === 'diameter') {
    return {
      A: { x: st.locusAx ?? 0, y: st.locusAy ?? 2 },
      B: { x: st.locusBx ?? 6, y: st.locusBy ?? 2 },
      tol: 0.02,
    };
  }
  if (mode === 'parallel') {
    const m = st.locusM ?? 0;
    const refK = st.locusRefK ?? 2;
    return {
      L: M.lineGeneralFromSlopeIntercept(m, refK),
      d: st.locusD ?? 2,
      tol: 0.02,
    };
  }
  if (mode === 'midline') {
    const m = st.locusM ?? 0.5;
    const c1 = st.locusC1 ?? 5;
    const c2 = st.locusC2 ?? -1;
    return {
      L1: M.lineGeneralFromSlopeIntercept(m, c1),
      L2: M.lineGeneralFromSlopeIntercept(m, c2),
      tol: 0.02,
    };
  }
  if (mode === 'angle') {
    const Ox = st.locusOx ?? 0;
    const Oy = st.locusOy ?? 0;
    const a1Deg = st.locusA1Deg ?? 0;
    const angDeg = st.locusAngleDeg ?? 90;
    if (Math.abs(a1Deg) < 1e-6 && Math.abs(angDeg - 90) < 1e-6 && Math.abs(Ox) < 1e-6 && Math.abs(Oy) < 1e-6) {
      return { tol: 0.02 };
    }
    const r1 = (a1Deg * Math.PI) / 180;
    const r2 = ((a1Deg + angDeg) * Math.PI) / 180;
    const a1 = Math.sin(r1), b1 = -Math.cos(r1);
    const a2 = Math.sin(r2), b2 = -Math.cos(r2);
    return {
      L1: { A: a1, B: b1, C: -(a1 * Ox + b1 * Oy) },
      L2: { A: a2, B: b2, C: -(a2 * Ox + b2 * Oy) },
      tol: 0.02,
    };
  }
  if (mode === 'apollonius') {
    return {
      A: { x: st.locusAx ?? 2, y: st.locusAy ?? 0 },
      B: { x: st.locusBx ?? 1, y: st.locusBy ?? 5 },
      k: st.locusRatio ?? 2,
      tol: 0.02,
    };
  }
  return {
    focus: { x: st.locusFocusX ?? 3, y: st.locusFocusY ?? 4 },
    dirK: st.locusDirK ?? 0,
    tol: 0.02,
  };
}

const S6 = {
  id: 's6',
  level: 'NF',
  chapter: { zh: '第 7 站', en: 'Station 7' },
  short: { zh: '軌跡', en: 'Locus' },
  dockTitle: { zh: '軌跡六型', en: '6 Loci' },
  title: { zh: '軌跡：HKDSE 6 大軌跡 ＋ Apollonius 圓（拖點發現）', en: 'Locus: 6 Core HKDSE Loci + Apollonius Circle' },
  isGeometric: true,
  modes: [
    {
      id: 'A',
      label: { zh: '垂平線 PA=PB', en: 'PA = PB' },
      isActive: (st) => st.mode === 'bisector',
      apply: (st) => { st.mode = 'bisector'; st.px = 1.5; st.py = 3.2; st.trail = []; st.seenBis = true; st.kineticDemo = true; },
    },
    {
      id: 'B',
      label: { zh: '圓 / 直徑 90°', en: 'Circle / 90°' },
      isActive: (st) => st.mode === 'circle' || st.mode === 'diameter',
      apply: (st) => {
        if (st.mode !== 'circle' && st.mode !== 'diameter') st.mode = 'circle';
        if (st.mode === 'circle') {
          st.px = (st.locusAx ?? 0) + (st.locusR ?? 3);
          st.py = st.locusAy ?? 0;
          st.seenCircle = true;
        } else {
          st.px = 3;
          st.py = 5;
          st.seenDiameter = true;
        }
        st.trail = [];
        st.kineticDemo = true;
      },
    },
    {
      id: 'C',
      label: { zh: '定距兩平行線', en: '2 Parallel d' },
      isActive: (st) => st.mode === 'parallel',
      apply: (st) => { st.mode = 'parallel'; st.px = 3; st.py = (st.locusRefK ?? 2) + (st.locusD ?? 2); st.trail = []; st.seenPar = true; st.kineticDemo = true; },
    },
    {
      id: 'D',
      label: { zh: '兩平行線中線', en: 'Midline L₁∥L₂' },
      isActive: (st) => st.mode === 'midline',
      apply: (st) => {
        st.mode = 'midline';
        const m = st.locusM ?? 0.5;
        const cMid = ((st.locusC1 ?? 5) + (st.locusC2 ?? -1)) / 2;
        st.px = 2;
        st.py = m * 2 + cMid;
        st.trail = [];
        st.seenMid = true;
        st.kineticDemo = true;
      },
    },
    {
      id: 'E',
      label: { zh: '雙角平分線', en: '2 Bisectors' },
      isActive: (st) => st.mode === 'angle',
      apply: (st) => { st.mode = 'angle'; st.px = 2.5; st.py = -2.5; st.trail = []; st.seenAngle = true; st.kineticDemo = true; },
    },
    {
      id: 'F',
      label: { zh: '拋物線焦準', en: 'Parabola' },
      isActive: (st) => st.mode === 'parabola',
      apply: (st) => {
        st.mode = 'parabola';
        st.px = st.locusFocusX ?? 3;
        st.py = ((st.locusFocusY ?? 4) + (st.locusDirK ?? 0)) / 2;
        st.trail = [];
        st.seenParabola = true;
        st.kineticDemo = true;
      },
    },
    {
      id: 'G',
      label: { zh: 'Apollonius PA=k·PB', en: 'Apollonius PA=k·PB' },
      isActive: (st) => st.mode === 'apollonius',
      apply: (st) => {
        st.mode = 'apollonius';
        st.locusAx = 2;
        st.locusAy = 0;
        st.locusBx = 1;
        st.locusBy = 5;
        st.locusRatio = 2;
        st.px = 4;
        st.py = 6;
        st.trail = [];
        st.showFullLocus = true;
        st.kineticDemo = true;
      },
    },
  ],
  presets: [
    { id: 's6-bisector', pedagogy: 'P1', label: { zh: 'PA = PB (垂平線)', en: 'PA = PB (Bisector)' }, vals: { mode: 'bisector', px: 1.5, py: 3.5, locusAx: 0, locusAy: 0, locusBx: 6, locusBy: 0, showAlgProof: false, trail: [], seenBis: true, kineticDemo: true } },
    { id: 's6-circle', pedagogy: 'P2', label: { zh: 'PA = 3 (圓)', en: 'PA = 3 (Circle)' }, vals: { mode: 'circle', px: 3, py: 0, locusAx: 0, locusAy: 0, locusR: 3, trail: [], seenCircle: true, kineticDemo: true } },
    { id: 's6-diameter', pedagogy: 'P3', label: { zh: '★ 直徑 ∠APB=90° (除 A,B)', en: '★ Diameter ∠APB=90° (excl. A,B)' }, vals: { mode: 'diameter', px: 3, py: 5, locusAx: 0, locusAy: 2, locusBx: 6, locusBy: 2, trail: [], seenDiameter: true, kineticDemo: true } },
    { id: 's6-parallel', pedagogy: 'P4', label: { zh: '到定線距離 d=2 (兩平行線)', en: 'Dist=2 to Line (2 Parallel)' }, vals: { mode: 'parallel', px: 3, py: 4, locusM: 0, locusD: 2, locusRefK: 2, trail: [], seenPar: true, kineticDemo: true } },
    { id: 's6-midline', pedagogy: 'P6', label: { zh: '兩平行線中線 (2018)', en: 'Parallel Midline (2018)' }, vals: { mode: 'midline', px: 2, py: 3, locusM: 0.5, locusC1: 5, locusC2: -1, trail: [], seenMid: true, kineticDemo: true } },
    { id: 's6-angle', pedagogy: 'P3', label: { zh: '雙角平分線', en: 'Two Bisectors' }, vals: { mode: 'angle', px: 2.5, py: -2.5, locusOx: 0, locusOy: 0, locusA1Deg: 0, locusAngleDeg: 90, trail: [], seenAngle: true, kineticDemo: true } },
    { id: 's6-parabola', pedagogy: 'P7', label: { zh: '拋物線 PA = d(P, L)', en: 'Parabola PA = d(P, L)' }, vals: { mode: 'parabola', px: 3, py: 2, locusFocusX: 3, locusFocusY: 4, locusDirK: 0, parabolaWide: false, trail: [], seenParabola: true, kineticDemo: true } },
    { id: 's6-dse2015', pedagogy: 'P6', label: { zh: '2015 垂平線 A(2,0), B(1,5)', en: '2015 Bisector A(2,0), B(1,5)' }, vals: { mode: 'bisector', locusAx: 2, locusAy: 0, locusBx: 1, locusBy: 5, px: 5, py: 3.2, showAlgProof: true, trail: [], seenBis: true, kineticDemo: true } },
    { id: 's6-apollonius', pedagogy: 'P7', label: { zh: 'PA = 2PB (Apollonius 圓)', en: 'PA = 2PB (Apollonius)' }, vals: { mode: 'apollonius', locusAx: 2, locusAy: 0, locusBx: 1, locusBy: 5, locusRatio: 2, px: 4, py: 6, trail: [], showFullLocus: true, kineticDemo: true } },
  ],
  init() {
    return {
      mode: 'bisector',
      px: 1.2,
      py: 3.2,
      locusAx: 0,
      locusAy: 0,
      locusBx: 6,
      locusBy: 0,
      locusR: 3,
      locusD: 2,
      locusM: 0,
      locusRefK: 2,
      locusC1: 5,
      locusC2: -1,
      locusOx: 0,
      locusOy: 0,
      locusA1Deg: 0,
      locusAngleDeg: 90,
      locusFocusX: 3,
      locusFocusY: 4,
      locusDirK: 0,
      parabolaWide: false,
      locusRatio: 2,
      showAlgProof: false,
      locusMethod: 'geo',
      showFullLocus: true,
      teacherShowLocus: false,
      snapToLocus: false,
      kineticDemo: true,
      trail: [],
      seenBis: true,
      seenCircle: false,
      seenDiameter: false,
      seenPar: false,
      seenMid: false,
      seenAngle: false,
      seenParabola: false,
      activePreset: 's6-bisector',
      mood: 'idle',
    };
  },
  beats: [
    { say: { zh: '點 P 而家可以喺整個平面自由移動！拖佢周圍行，搵 [[PA = PB]] 嘅位置！', en: 'Point P now drags FREELY across the plane! Move P to find where [[PA = PB]]!' }, dur: 999, ctrl: 'conds', wait: 'bisector', set: { mode: 'bisector', px: 1.2, py: 3.2, locusAx: 0, locusAy: 0, locusBx: 6, locusBy: 0, trail: [] }, mood: 'think' },
    { say: { zh: '試齊 HKDSE 軌跡條件（含 [[Apollonius 圓]]）：垂平線、定距圓／直徑圓（剔除端點）、定距兩平行線、平行線中線、雙角平分線同拋物線！', en: 'Explore all 6 HKDSE locus types: perp. bisector, circle/diameter (excl. endpoints), parallel pair, midline, 2 bisectors & parabola!' }, dur: 999, ctrl: 'conds', wait: 'allModes', mood: 'think' },
    { say: { zh: '條件 → 方程 → 圖形：兩相交線角平分線與定距平行線都成對；弦垂平線更必定穿過圓心！', en: 'Condition → Equation → Graph: intersecting bisectors & equidistant parallel lines always come in pairs!' }, dur: 4.2, set: { mood: 'happy' } },
  ],
  ints: {
    bisector: {
      goal: (st) => st.trail.length >= 3,
      hint: { zh: '自由拖動點 P，搵到 3 個 PA ≈ PB 嘅位置（可開 Snap 協助）', en: 'Drag P freely on the plane to collect 3 points where PA ≈ PB' },
      doneSay: { zh: '成功！所有 PA = PB 嘅點連成 AB 嘅垂直平分線。', en: 'Found! Every point with PA = PB lies on the perpendicular bisector of AB.' },
      doneDur: 4.0,
    },
    allModes: {
      goal: (st) => st.seenBis && (st.seenCircle || st.seenDiameter) && st.seenAngle,
      hint: { zh: '切換試齊多個軌跡條件掣，再拖下點 P', en: 'Switch locus modes and drag P' },
      doneSay: { zh: '條件一改，軌跡就變！記住兩線等距與平行線軌跡都有兩條，直徑圓要剔除兩端點。', en: 'Different constraint, different locus! Remember line pairs and excluded diameter endpoints.' },
      doneDur: 4.0,
    },
  },
  buildLabControls(api) {
    return S6.ctrls.conds(api);
  },
  ctrls: {
    conds(api) {
      const lang = api.lang;
      const st = api.st;
      const extraCtrls = [];
      const refSliders = {};

      if (st.mode === 'circle' || st.mode === 'diameter') {
        extraCtrls.push(el('div', { cls: 'seg-group' }, [
          el('button', {
            cls: 'seg' + (st.mode === 'circle' ? ' on' : ''),
            text: lang === 'en' ? 'PA = r' : '定距 PA = r',
            onclick: () => {
              st.mode = 'circle';
              st.activePreset = 's6-circle';
              st.trail = [];
              st.seenCircle = true;
              st.kineticDemo = true;
              api.explore();
              api.check();
              api.refresh();
              if (typeof api.replayLoop === 'function') api.replayLoop();
            },
          }),
          el('button', {
            cls: 'seg' + (st.mode === 'diameter' ? ' on' : ''),
            text: lang === 'en' ? '∠APB = 90°' : '直徑 ∠APB = 90°',
            onclick: () => {
              st.mode = 'diameter';
              st.activePreset = 's6-diameter';
              st.trail = [];
              st.seenDiameter = true;
              st.kineticDemo = true;
              if (Math.hypot((st.locusBx ?? 6) - (st.locusAx ?? 0), (st.locusBy ?? 2) - (st.locusAy ?? 2)) < 0.5) {
                st.locusAx = 0; st.locusAy = 2; st.locusBx = 6; st.locusBy = 2;
              }
              api.explore();
              api.check();
              api.refresh();
              if (typeof api.replayLoop === 'function') api.replayLoop();
            },
          }),
        ]));
      }

      const isWideParabola = st.mode === 'parabola' && Boolean(
        st.parabolaWide || (st.locusFocusX ?? 3) > 6 || (st.locusFocusY ?? 4) > 6 || (st.locusDirK ?? 0) < -2.5
      );

      if (st.mode === 'bisector' || st.mode === 'diameter') {
        const curBx = st.locusBx ?? 6;
        const sBx = sliderCtrl({
          key: 'locusBx',label: 'B.x',
          min: Math.min(-4, Math.floor(curBx - 1)),
          max: Math.max(10, Math.ceil(curBx + 1)),
          step: 0.5,
          value: curBx,
          hardMin: -40,
          hardMax: 40,
          onInput: (v) => {
            const ax = st.locusAx ?? 0;
            const ay = st.locusAy ?? 0;
            const by = st.locusBy ?? 0;
            let nextBx = v;
            if (Math.hypot(nextBx - ax, by - ay) < 0.5) {
              const prevBx = st.locusBx ?? 6;
              const dir = prevBx >= ax ? 1 : -1;
              const mn = Number(sBx.input.min);
              const mx = Number(sBx.input.max);
              let cand = ax + dir * 0.5;
              if (cand > mx || cand < mn) cand = ax - dir * 0.5;
              nextBx = cand;
              sBx.set(nextBx, { expand: true });
            }
            st.locusBx = nextBx;
            st.trail = [];
            api.explore();
            api.check();
          },
        });
        refSliders.bx = sBx;
        extraCtrls.push(sBx.wrap);
        if (st.mode === 'bisector') {
          const algBtn = choiceBtn(
            st.showAlgProof
              ? (lang === 'en' ? 'Algebra Cancel: ON' : '代數對消步驟：開')
              : (lang === 'en' ? 'Algebra Cancel: OFF' : '代數對消步驟：關'),
            () => { st.showAlgProof = !st.showAlgProof; api.explore(); api.refresh(); },
            { cls: st.showAlgProof ? 'on' : '', color: 'var(--amber)' }
          );
          algBtn.id = 'btn-alg-proof';
          extraCtrls.push(algBtn);
        }
      } else if (st.mode === 'apollonius') {
        const sK = sliderCtrl({
          key: 'locusRatio',label: 'k = PA/PB', ariaLabel: 'Apollonius Ratio k', min: 0.5, max: 3, step: 0.25, value: st.locusRatio ?? 2,
          onInput: (v) => { st.locusRatio = v; st.trail = []; api.explore(); api.check(); },
        });
        refSliders.ratio = sK;
        extraCtrls.push(sK.wrap);
      } else if (st.mode === 'circle') {
        const curR = st.locusR ?? 3;
        const sR = sliderCtrl({
          key: 'locusR',label: lang === 'en' ? 'Radius r' : '半徑 r',
          min: 1, max: Math.max(6, Math.ceil(curR + 1)), step: 0.5, value: curR,
          hardMin: 0.5, hardMax: 20,
          onInput: (v) => { st.locusR = v; st.trail = []; api.explore(); api.check(); },
        });
        refSliders.r = sR;
        extraCtrls.push(sR.wrap);
      } else if (st.mode === 'parallel') {
        const curRefK = st.locusRefK ?? 2;
        const sD = sliderCtrl({
          key: 'locusD',label: lang === 'en' ? 'Dist d' : '距離 d', min: 0.5, max: 4, step: 0.5, value: st.locusD ?? 2,
          onInput: (v) => { st.locusD = v; st.trail = []; api.explore(); api.check(); },
        });
        const sK = sliderCtrl({
          key: 'locusRefK',label: lang === 'en' ? 'Line c' : '定線截距 c',
          min: Math.min(-2, Math.floor(curRefK - 1)),
          max: Math.max(6, Math.ceil(curRefK + 1)),
          step: 0.5, value: curRefK, hardMin: -30, hardMax: 30,
          onInput: (v) => { st.locusRefK = v; st.trail = []; api.explore(); api.check(); },
        });
        const sM = sliderCtrl({
          key: 'locusM',label: lang === 'en' ? 'Slope m' : '斜率 m', min: -1.5, max: 1.5, step: 0.25, value: st.locusM ?? 0,
          onInput: (v) => { st.locusM = v; st.trail = []; api.explore(); api.check(); },
        });
        refSliders.d = sD; refSliders.refK = sK; refSliders.m = sM;
        extraCtrls.push(sD.wrap, sK.wrap, sM.wrap);
      } else if (st.mode === 'midline') {
        const curC1 = st.locusC1 ?? 5;
        const curC2 = st.locusC2 ?? -1;
        const sM = sliderCtrl({
          key: 'locusM',label: lang === 'en' ? 'Slope m' : '斜率 m', min: -1.5, max: 1.5, step: 0.25, value: st.locusM ?? 0.5,
          onInput: (v) => { st.locusM = v; st.trail = []; api.explore(); api.check(); },
        });
        const sC1 = sliderCtrl({
          key: 'locusC1',label: 'c₁',
          min: Math.min(1, Math.floor(curC1 - 1)),
          max: Math.max(7, Math.ceil(curC1 + 1)),
          step: 0.5, value: curC1, hardMin: -30, hardMax: 30,
          onInput: (v) => {
            const guarded = Math.max(v, (st.locusC2 ?? -1) + 0.5);
            st.locusC1 = guarded;
            if (guarded !== v) sC1.set(guarded, { expand: true });
            st.trail = []; api.explore(); api.check();
          },
        });
        const sC2 = sliderCtrl({
          key: 'locusC2',label: 'c₂',
          min: Math.min(-3, Math.floor(curC2 - 1)),
          max: Math.max(3, Math.ceil(curC2 + 1)),
          step: 0.5, value: curC2, hardMin: -30, hardMax: 30,
          onInput: (v) => {
            const guarded = Math.min(v, (st.locusC1 ?? 5) - 0.5);
            st.locusC2 = guarded;
            if (guarded !== v) sC2.set(guarded, { expand: true });
            st.trail = []; api.explore(); api.check();
          },
        });
        refSliders.m = sM; refSliders.c1 = sC1; refSliders.c2 = sC2;
        extraCtrls.push(sM.wrap, sC1.wrap, sC2.wrap);
      } else if (st.mode === 'angle') {
        const sAng = sliderCtrl({
          key: 'locusAngleDeg',label: lang === 'en' ? 'Angle (°)' : '兩線夾角', min: 20, max: 160, step: 5, value: st.locusAngleDeg ?? 90,
          fmt: (v) => `${fmtN(v)}°`,
          onInput: (v) => { st.locusAngleDeg = v; st.trail = []; api.explore(); api.check(); },
        });
        refSliders.ang = sAng;
        extraCtrls.push(sAng.wrap);
      } else if (st.mode === 'parabola') {
        const curFy = st.locusFocusY ?? 4;
        const curDir = st.locusDirK ?? 0;
        const sFy = sliderCtrl({
          key: 'locusFocusY',label: 'A.y',
          min: Math.min(-3, Math.floor(curFy - 1)),
          max: Math.max(7, Math.ceil(curFy + 1)),
          step: 0.5, value: curFy, hardMin: -30, hardMax: 30,
          onInput: (v) => {
            const dk = st.locusDirK ?? 0;
            const guarded = Math.abs(v - dk) < 1 ? (v >= dk ? dk + 1 : dk - 1) : v;
            st.locusFocusY = guarded;
            if (guarded !== v) sFy.set(guarded, { expand: true });
            st.trail = [];
            api.explore();
            api.check();
          },
        });
        const sDir = sliderCtrl({
          key: 'locusDirK',label: 'L: y=',
          min: Math.min(-3, Math.floor(curDir - 1)),
          max: Math.max(6, Math.ceil(curDir + 1)),
          step: 0.5, value: curDir, hardMin: -30, hardMax: 30,
          onInput: (v) => {
            const fy = st.locusFocusY ?? 4;
            const guarded = Math.abs(fy - v) < 1 ? (v <= fy ? fy - 1 : fy + 1) : v;
            st.locusDirK = guarded;
            if (guarded !== v) sDir.set(guarded, { expand: true });
            st.trail = [];
            api.explore();
            api.check();
          },
        });
        refSliders.fy = sFy; refSliders.dirK = sDir;
        extraCtrls.push(sFy.wrap, sDir.wrap);
      }

      const isApollonius = st.mode === 'apollonius';
      const isCircle = st.mode === 'circle';
      const basePxMin = isWideParabola ? -2 : isApollonius ? -3 : isCircle ? -7 : -2.5;
      const basePxMax = isWideParabola ? 18 : isApollonius ? 7 : isCircle ? 7 : 9.5;
      const basePyMin = isWideParabola ? -4 : isApollonius ? -1 : isCircle ? -7 : -3.5;
      const basePyMax = isWideParabola ? 16 : isApollonius ? 11 : isCircle ? 7 : 8.5;
      const pxMin = Math.min(basePxMin, Math.floor((st.px ?? 0) - 1));
      const pxMax = Math.max(basePxMax, Math.ceil((st.px ?? 0) + 1));
      const pyMin = Math.min(basePyMin, Math.floor((st.py ?? 0) - 1));
      const pyMax = Math.max(basePyMax, Math.ceil((st.py ?? 0) + 1));
      let sPx, sPy;
      const lockKineticSibling = (lockX, lockY) => {
        const kp = S6._lastKineticP;
        if (st.kineticDemo !== false && kp && Number.isFinite(kp.x) && Number.isFinite(kp.y)) {
          if (lockX) {
            st.px = Math.round(kp.x * 20) / 20;
            if (sPx?.input?.isConnected) sPx.set(st.px, { expand: true });
          }
          if (lockY) {
            st.py = Math.round(kp.y * 20) / 20;
            if (sPy?.input?.isConnected) sPy.set(st.py, { expand: true });
          }
        }
      };
      sPx = sliderCtrl({
        key: 'px',label: 'P.x', min: pxMin, max: pxMax, step: 0.05, value: st.px, hardMin: -40, hardMax: 40,
        onInput: (v) => {
          lockKineticSibling(false, true);
          st.px = v;
          st.kineticDemo = false;
          if (typeof S6._syncKineticBtn === 'function') S6._syncKineticBtn();
          S6._clearKineticSliderLive?.(null);
          api.explore();
          api.check();
        },
      });
      sPy = sliderCtrl({
        key: 'py',label: 'P.y', min: pyMin, max: pyMax, step: 0.05, value: st.py, hardMin: -40, hardMax: 40,
        onInput: (v) => {
          lockKineticSibling(true, false);
          st.py = v;
          st.kineticDemo = false;
          if (typeof S6._syncKineticBtn === 'function') S6._syncKineticBtn();
          S6._clearKineticSliderLive?.(null);
          api.explore();
          api.check();
        },
      });
      S6._pSliders = { px: sPx, py: sPy };
      S6._refSliders = refSliders;
      S6._clearKineticSliderLive = (restoreSt) => {
        const sl = S6._pSliders;
        if (!sl) return;
        sl.px?.setKineticLive(false);
        sl.py?.setKineticLive(false);
        if (restoreSt) {
          if (sl.px?.input?.isConnected) sl.px.set(restoreSt.px, { expand: true });
          if (sl.py?.input?.isConnected) sl.py.set(restoreSt.py, { expand: true });
        }
      };
      S6._syncKineticSliders = (pose, curSt) => {
        const sl = S6._pSliders;
        if (!sl) return;
        const active = Boolean(curSt && curSt.kineticDemo !== false && pose?.P && Number.isFinite(pose.P.x) && Number.isFinite(pose.P.y));
        if (active) {
          if (sl.px?.input?.isConnected) sl.px.setKineticLive(true, pose.P.x, { expand: true });
          if (sl.py?.input?.isConnected) sl.py.setKineticLive(true, pose.P.y, { expand: true });
        } else {
          sl.px?.setKineticLive(false);
          sl.py?.setKineticLive(false);
        }
      };

      const subPresetDefs = {
        bisector: [
          { id: 'bis-slash', zh: '斜線 AB', en: 'Slanted AB', vals: { locusAx: -1, locusAy: -1, locusBx: 5, locusBy: 3, px: 0, py: 4, trail: [] } },
          { id: 'bis-horiz', zh: 'AB 水平', en: 'Horizontal AB', vals: { locusAx: 0, locusAy: 2, locusBx: 6, locusBy: 2, px: 3, py: 6, trail: [] } },
          { id: 'bis-vert', zh: 'AB 鉛直', en: 'Vertical AB', vals: { locusAx: 3, locusAy: -1, locusBx: 3, locusBy: 5, px: 7, py: 2, trail: [] } },
        ],
        apollonius: [
          { id: 'apo-k2', zh: 'k = 2 圓', en: 'k = 2 Circle', vals: { locusRatio: 2, px: 4, py: 6, trail: [] } },
          { id: 'apo-k1', zh: 'k = 1 垂平線', en: 'k = 1 Bisector', vals: { locusRatio: 1, px: 4, py: 3, trail: [] } },
          { id: 'apo-k05', zh: 'k = 0.5 繞 A 圓', en: 'k = 0.5 Around A', vals: { locusRatio: 0.5, px: 3, py: 5 / 3, trail: [] } },
        ],
        parallel: [
          { id: 'par-slash', zh: '斜線 L', en: 'Slanted L', vals: { locusM: 0.5, locusRefK: 1, locusD: 2, px: 2, py: 4.24, trail: [] } },
          { id: 'par-flat', zh: '水平 L', en: 'Horizontal L', vals: { locusM: 0, locusRefK: 2, locusD: 2, px: 3, py: 4, trail: [] } },
          { id: 'par-steep', zh: '較陡 L', en: 'Steep L', vals: { locusM: 1.25, locusRefK: -1, locusD: 1.5, px: 2, py: 3.9, trail: [] } },
        ],
        midline: [
          { id: 'mid-slash', zh: '斜線', en: 'Slanted', vals: { locusM: 0.5, locusC1: 5, locusC2: -1, px: 2, py: 3, trail: [] } },
          { id: 'mid-flat', zh: '水平線', en: 'Horizontal', vals: { locusM: 0, locusC1: 5, locusC2: 1, px: 3, py: 3, trail: [] } },
          { id: 'mid-narrow', zh: '較窄', en: 'Narrow', vals: { locusM: 0.5, locusC1: 3, locusC2: 1, px: 2, py: 3, trail: [] } },
        ],
        angle: [
          { id: 'ang-90', zh: '直角 90°', en: 'Right 90°', vals: { locusOx: 0, locusOy: 0, locusA1Deg: 0, locusAngleDeg: 90, px: 3, py: 3, trail: [] } },
          { id: 'ang-60', zh: '60° 相交', en: '60° Cross', vals: { locusOx: 2, locusOy: 2, locusA1Deg: 10, locusAngleDeg: 60, px: 2 + 4 * Math.cos((40 * Math.PI) / 180), py: 2 + 4 * Math.sin((40 * Math.PI) / 180), trail: [] } },
          { id: 'ang-120', zh: '120° 相交', en: '120° Cross', vals: { locusOx: 2, locusOy: 2, locusA1Deg: 10, locusAngleDeg: 120, px: 2 + 4 * Math.cos((70 * Math.PI) / 180), py: 2 + 4 * Math.sin((70 * Math.PI) / 180), trail: [] } },
        ],
        parabola: [
          { id: 'para-up', zh: '開口向上', en: 'Opens Up', vals: { locusFocusX: 3, locusFocusY: 4, locusDirK: 0, px: 3, py: 2, parabolaWide: false, trail: [] } },
          { id: 'para-down', zh: '開口向下', en: 'Opens Down', vals: { locusFocusX: 3, locusFocusY: 1, locusDirK: 5, px: 3, py: 3, parabolaWide: false, trail: [] } },
          { id: 'para-classic', zh: '經典例題 A(8,3), y=−1', en: 'Classic A(8,3), y=−1', vals: { locusFocusX: 8, locusFocusY: 3, locusDirK: -1, px: 12, py: 3, parabolaWide: true, trail: [] } },
        ],
      };
      const modeSubs = subPresetDefs[st.mode || 'bisector'] || [];
      const subBtns = modeSubs.map((sp) => {
        const btn = choiceBtn(
          lang === 'en' ? sp.en : sp.zh,
          () => {
            Object.assign(st, sp.vals);
            st.trail = [];
            st.kineticDemo = true;
            api.explore();
            api.check();
            api.refresh();
          },
          { cls: 'sub-chip' }
        );
        btn.dataset.s6Subpreset = sp.id;
        return btn;
      });
      const subWrap = subBtns.length ? el('div', { cls: 's6-subpresets' }, ...subBtns) : null;

      const isTeacher = Boolean(api.teacherMode);
      const locusVisible = isTeacher ? Boolean(st.teacherShowLocus) : (st.showFullLocus !== false);
      const revealBtn = choiceBtn(
        locusVisible ? (lang === 'en' ? 'Full Locus: ON' : '完整軌跡：開') : (lang === 'en' ? 'Full Locus: OFF' : '完整軌跡：關'),
        () => {
          if (api.teacherMode) st.teacherShowLocus = !st.teacherShowLocus;
          else st.showFullLocus = st.showFullLocus === false;
          api.refresh();
        },
        { cls: locusVisible ? 'on' : '', color: 'var(--pink)' }
      );
      revealBtn.id = 'btn-locus-reveal';

      const methodBtn = choiceBtn(
        (st.locusMethod || 'geo') === 'geo'
          ? (lang === 'en' ? 'Method: Geo' : '解法：幾何快法')
          : (lang === 'en' ? 'Method: Dist' : '解法：距離公式'),
        () => {
          st.locusMethod = (st.locusMethod || 'geo') === 'geo' ? 'dist' : 'geo';
          api.explore();
          api.refresh();
        },
        { cls: 'on', color: 'var(--cyan)' }
      );
      methodBtn.id = 'btn-locus-method';

      const kineticOn = st.kineticDemo !== false;
      const kineticBtn = choiceBtn(
        kineticOn ? (lang === 'en' ? 'Kinetic Demo: ON' : '動態示範：開') : (lang === 'en' ? 'Kinetic Demo: OFF' : '動態示範：關'),
        () => {
          st.kineticDemo = !(st.kineticDemo !== false);
          if (st.kineticDemo) {
            if (typeof api.replayLoop === 'function') api.replayLoop();
            api.refresh();
          } else {
            S6._clearKineticSliderLive?.(st);
            api.refresh();
          }
        },
        { cls: kineticOn ? 'on' : '', color: 'var(--amber)' }
      );
      kineticBtn.id = 'btn-locus-kinetic';
      S6._kineticBtn = { btn: kineticBtn, lang };
      S6._syncKineticBtn = () => {
        const ref = S6._kineticBtn;
        if (!ref?.btn?.isConnected) return;
        const on = (S6._st ? S6._st.kineticDemo : st.kineticDemo) !== false;
        ref.btn.classList.toggle('on', on);
        ref.btn.textContent = on
          ? (ref.lang === 'en' ? 'Kinetic Demo: ON' : '動態示範：開')
          : (ref.lang === 'en' ? 'Kinetic Demo: OFF' : '動態示範：關');
        if (!on) S6._clearKineticSliderLive?.(null);
      };

      const snapBtn = choiceBtn(
        st.snapToLocus ? (lang === 'en' ? 'Glide Snap: ON' : '吸附滑行：開') : (lang === 'en' ? 'Glide Snap: OFF' : '吸附滑行：關'),
        () => { st.snapToLocus = !st.snapToLocus; api.refresh(); },
        { cls: st.snapToLocus ? 'on' : '', color: 'var(--amber)' }
      );
      snapBtn.id = 'btn-locus-snap';

      const clearBtn = choiceBtn(
        lang === 'en' ? `Clear (${st.trail.length})` : `清點跡 (${st.trail.length})`,
        () => { st.trail = []; api.refresh(); },
        { color: 'var(--violet)' }
      );
      clearBtn.id = 'btn-locus-clear';
      S6._clearBtn = { btn: clearBtn, lang };

      const actionItems = subWrap
        ? [subWrap, methodBtn, kineticBtn, revealBtn, snapBtn, clearBtn]
        : [methodBtn, kineticBtn, revealBtn, snapBtn, clearBtn];

      return el(
        'div',
        { cls: 'ctrl-stack' },
        el('div', { cls: 'row' }, ...extraCtrls, sPx.wrap, sPy.wrap),
        el('div', { cls: 'row s6-action-row' }, ...actionItems)
      );
    },
  },
  hit(px, py) {
    if (!this._handles) return null;
    for (const h of this._handles) {
      if (Math.hypot(px - h.x, py - h.y) < 30) return { id: h.id };
    }
    return null;
  },
  drag(id, px, py) {
    const p = this._p, st = this._st;
    if (!p || !st) return;
    const minX = p.x0 + 0.3;
    const maxX = p.x1 - 0.3;
    const minY = p.y0 + 0.3;
    const maxY = p.y1 - 0.3;
    let wx = Math.max(minX, Math.min(maxX, p.invX(px)));
    let wy = Math.max(minY, Math.min(maxY, p.invY(py)));
    const snap05 = (v) => Math.round(v * 2) / 2;

    if (id === 'A') {
      const ax = snap05(wx);
      const ay = snap05(wy);
      const needsPair = st.mode === 'bisector' || st.mode === 'diameter' || st.mode === 'apollonius';
      if (!needsPair || Math.hypot(ax - (st.locusBx ?? 6), ay - (st.locusBy ?? 0)) >= 1) {
        st.locusAx = ax;
        st.locusAy = ay;
        st.trail = [];
      }
      return;
    }
    if (id === 'B') {
      const bx = snap05(wx);
      const by = snap05(wy);
      if (Math.hypot(bx - (st.locusAx ?? 0), by - (st.locusAy ?? 0)) >= 1) {
        st.locusBx = bx;
        st.locusBy = by;
        st.trail = [];
        if (S6._refSliders?.bx?.input?.isConnected) S6._refSliders.bx.set(bx, { expand: true });
      }
      return;
    }
    if (id === 'O') {
      st.locusOx = snap05(wx);
      st.locusOy = snap05(wy);
      st.trail = [];
      return;
    }
    if (id === 'H1_ANG' || id === 'H2_ANG') {
      const Ox = st.locusOx ?? 0;
      const Oy = st.locusOy ?? 0;
      const rawDeg = (Math.atan2(wy - Oy, wx - Ox) * 180) / Math.PI;
      const a1 = st.locusA1Deg ?? 0;
      const ang = st.locusAngleDeg ?? 90;
      const a2 = a1 + ang;
      if (id === 'H1_ANG') {
        let delta = ((a2 - rawDeg) % 180 + 180) % 180;
        delta = Math.max(20, Math.min(160, Math.round(delta)));
        st.locusA1Deg = Math.round(a2 - delta);
        st.locusAngleDeg = delta;
      } else {
        let delta = ((rawDeg - a1) % 180 + 180) % 180;
        delta = Math.max(20, Math.min(160, Math.round(delta)));
        st.locusAngleDeg = delta;
      }
      st.trail = [];
      if (S6._refSliders?.ang?.input?.isConnected) S6._refSliders.ang.set(st.locusAngleDeg);
      return;
    }
    if (id === 'F') {
      const fx = snap05(wx);
      let fy = snap05(wy);
      const dk = st.locusDirK ?? 0;
      if (Math.abs(fy - dk) < 1) fy = fy >= dk ? dk + 1 : dk - 1;
      st.locusFocusX = fx;
      st.locusFocusY = fy;
      st.trail = [];
      if (S6._refSliders?.fy?.input?.isConnected) S6._refSliders.fy.set(fy, { expand: true });
      return;
    }
    if (id === 'L') {
      if (st.mode === 'parallel') {
        const m = st.locusM ?? 0;
        const rk = Math.max(-30, Math.min(30, snap05(wy - m * wx)));
        st.locusRefK = rk;
        st.trail = [];
        if (S6._refSliders?.refK?.input?.isConnected) S6._refSliders.refK.set(rk, { expand: true });
      } else if (st.mode === 'parabola') {
        let dk = Math.max(-30, Math.min(30, snap05(wy)));
        const fy = st.locusFocusY ?? 4;
        if (Math.abs(fy - dk) < 1) dk = dk <= fy ? fy - 1 : fy + 1;
        st.locusDirK = dk;
        st.trail = [];
        if (S6._refSliders?.dirK?.input?.isConnected) S6._refSliders.dirK.set(dk, { expand: true });
      }
      return;
    }
    if (id === 'H1' || id === 'H2') {
      const m = st.locusM ?? 0.5;
      const cVal = snap05(wy - m * wx);
      if (id === 'H1') {
        const c2 = st.locusC2 ?? -1;
        st.locusC1 = Math.max(cVal, c2 + 0.5);
        if (S6._refSliders?.c1?.input?.isConnected) S6._refSliders.c1.set(st.locusC1, { expand: true });
      } else {
        const c1 = st.locusC1 ?? 5;
        st.locusC2 = Math.min(cVal, c1 - 0.5);
        if (S6._refSliders?.c2?.input?.isConnected) S6._refSliders.c2.set(st.locusC2, { expand: true });
      }
      st.trail = [];
      return;
    }

    st.kineticDemo = false;
    if (typeof S6._syncKineticBtn === 'function') S6._syncKineticBtn();
    S6._clearKineticSliderLive?.(null);
    const mode = st.mode || 'bisector';
    const cfg = resolveS6Config(st);
    const projectOntoLocus = (x0, y0, ev0) => {
      if (!ev0 || !ev0.valid) return null;
      if ((mode === 'bisector' || mode === 'midline') && ev0.line) {
        const ln = ev0.line;
        const normSq = ln.A * ln.A + ln.B * ln.B;
        const sd = ln.A * x0 + ln.B * y0 + ln.C;
        return { x: x0 - (ln.A * sd) / normSq, y: y0 - (ln.B * sd) / normSq };
      }
      if ((mode === 'circle' || mode === 'diameter') && ev0.center && ev0.r) {
        const a = Math.atan2(y0 - ev0.center.y, x0 - ev0.center.x);
        return { x: ev0.center.x + ev0.r * Math.cos(a), y: ev0.center.y + ev0.r * Math.sin(a) };
      }
      if (mode === 'apollonius') {
        if (ev0.isPerpBisector && ev0.line) {
          const ln = ev0.line;
          const normSq = ln.A * ln.A + ln.B * ln.B;
          const sd = ln.A * x0 + ln.B * y0 + ln.C;
          return { x: x0 - (ln.A * sd) / normSq, y: y0 - (ln.B * sd) / normSq };
        }
        if (ev0.center && ev0.r) {
          const a = Math.atan2(y0 - ev0.center.y, x0 - ev0.center.x);
          return { x: ev0.center.x + ev0.r * Math.cos(a), y: ev0.center.y + ev0.r * Math.sin(a) };
        }
        return null;
      }
      if ((mode === 'angle' || mode === 'parallel') && ev0.lines && ev0.lines.length) {
        const ln = ev0.lines[ev0.closerBranch ?? 0] || ev0.lines[0];
        const normSq = ln.A * ln.A + ln.B * ln.B;
        const sd = ln.A * x0 + ln.B * y0 + ln.C;
        return { x: x0 - (ln.A * sd) / normSq, y: y0 - (ln.B * sd) / normSq };
      }
      if (mode === 'parabola') {
        let pxCurve = x0;
        let pyCurve = ev0.a * pxCurve * pxCurve + ev0.b * pxCurve + ev0.c;
        if (pyCurve < minY || pyCurve > maxY) {
          const targetY = Math.max(minY, Math.min(maxY, pyCurve));
          const maxDxSq = 2 * ev0.p * (targetY - ev0.vertex.y);
          if (maxDxSq >= 0) {
            const sgn = pxCurve >= ev0.vertex.x ? 1 : -1;
            pxCurve = ev0.vertex.x + sgn * Math.sqrt(maxDxSq);
            pyCurve = targetY;
          } else {
            pxCurve = ev0.vertex.x;
            pyCurve = ev0.vertex.y;
          }
        }
        return { x: pxCurve, y: pyCurve };
      }
      return null;
    };

    const pre = M.evaluateLocus(mode, { x: wx, y: wy }, { ...cfg, tol: 0.6 });
    const proj = projectOntoLocus(wx, wy, pre);
    if (st.snapToLocus && proj) {
      wx = Math.max(p.x0 + 0.1, Math.min(p.x1 - 0.1, proj.x));
      wy = Math.max(p.y0 + 0.1, Math.min(p.y1 - 0.1, proj.y));
    } else if (proj) {
      const dist = Math.hypot(wx - proj.x, wy - proj.y);
      const nearEndpoint =
        mode === 'diameter' &&
        ((cfg.A && Math.hypot(proj.x - cfg.A.x, proj.y - cfg.A.y) < 0.25) ||
          (cfg.B && Math.hypot(proj.x - cfg.B.x, proj.y - cfg.B.y) < 0.25));
      const inBounds =
        proj.x >= p.x0 + 0.1 && proj.x <= p.x1 - 0.1 &&
        proj.y >= p.y0 + 0.1 && proj.y <= p.y1 - 0.1;
      if (dist <= 0.12 && !nearEndpoint && inBounds) {
        wx = proj.x;
        wy = proj.y;
      }
    }

    st.px = wx;
    st.py = wy;
    if (S6._pSliders) {
      if (S6._pSliders.px?.input?.isConnected) S6._pSliders.px.set(wx, { expand: true });
      if (S6._pSliders.py?.input?.isConnected) S6._pSliders.py.set(wy, { expand: true });
    }
    const post = M.evaluateLocus(mode, { x: wx, y: wy }, cfg);
    if (post.valid && post.onLocus) {
      const tx = M.cleanZero(wx);
      const ty = M.cleanZero(wy);
      const dup = st.trail.some((pt) => {
        const px0 = typeof pt === 'number' ? (st.locusBx ?? 6) / 2 : pt.x;
        const py0 = typeof pt === 'number' ? pt : pt.y;
        return Math.hypot(tx - px0, ty - py0) < 0.35;
      });
      if (!dup) {
        if (st.trail.length >= 60) st.trail.shift();
        st.trail.push({ x: tx, y: ty });
        if (S6._clearBtn?.btn?.isConnected) {
          S6._clearBtn.btn.textContent = S6._clearBtn.lang === 'en'
            ? `Clear (${st.trail.length})`
            : `清點跡 (${st.trail.length})`;
        }
      }
    }
  },
  getTelemetry(st, lang, opts = {}) {
    const mode = st.mode || 'bisector';
    const P = opts.demoPoint && Number.isFinite(opts.demoPoint.x) && Number.isFinite(opts.demoPoint.y)
      ? opts.demoPoint
      : { x: st.px, y: st.py };
    const cfg = resolveS6Config(st);
    const ev = M.evaluateLocus(mode, P, cfg);
    const maskEq = Boolean(opts.teacherMode && !st.teacherShowLocus);
    const useDist = (st.locusMethod || 'geo') === 'dist';
    const hiddenLine = {
      t: lang === 'en' ? 'Teacher Mode: Locus equation hidden (reveal below)' : '教師模式：軌跡方程已隱藏（可按揭示）',
      color: PAL.amber, size: 12.5, bold: true,
    };

    if (mode === 'bisector') {
      const undefTxt = lang === 'en' ? 'undefined' : '未定義';
      const mAB = ev.slopeABFrac === null ? undefTxt : ev.slopeABFrac;
      const mG = ev.perpSlopeFrac === null ? undefTxt : ev.perpSlopeFrac;
      const slopeLineEq = !ev.valid
        ? ''
        : (ev.line.isVertical || ev.line.isHorizontal)
          ? (lang === 'en'
            ? `${ev.line.slopeLabel} (${ev.line.label})`
            : `${ev.line.slopeLabel}（一般式 ${ev.line.label}）`)
          : (lang === 'en'
            ? `${ev.line.label} (${ev.line.slopeLabel})`
            : `${ev.line.label}（${ev.line.slopeLabel}）`);
      const eqStr = !ev.valid
        ? (lang === 'en' ? 'A = B coincident (whole plane)' : 'A、B 重合（整平面）')
        : useDist
          ? `PA²=PB² ⇒ ${ev.line.label}`
          : slopeLineEq;
      return [
        { t: `P(${fmtN(P.x)}, ${fmtN(P.y)}) | PA=${fmtN(ev.PA)}, PB=${fmtN(ev.PB)}`, color: PAL.cyan, size: 13.5, bold: true, mono: true },
        ev.valid
          ? {
            t: lang === 'en'
              ? `Midpoint M(${fmtN(ev.midpoint.x)}, ${fmtN(ev.midpoint.y)}) · slope AB ${mAB} · locus ${mG}`
              : `中點 M(${fmtN(ev.midpoint.x)}, ${fmtN(ev.midpoint.y)}) · AB 斜率 ${mAB} · 軌跡斜率 ${mG}`,
            color: PAL.amber, size: 12.2, bold: true, mono: true,
          }
          : { t: lang === 'en' ? 'A = B' : 'A、B 重合', color: PAL.amber, size: 12.5, bold: true },
        {
          t: ev.onLocus
            ? (lang === 'en' ? 'PA = PB ✓ (On Bisector)' : 'PA = PB ✓（位於垂直平分線）')
            : (lang === 'en' ? `|PA − PB| = ${fmtN(ev.diff)} (Not equidistant, keep dragging!)` : `|PA − PB| = ${fmtN(ev.diff)}（不等距，繼續拖動點 P！）`),
          color: ev.onLocus ? PAL.green : PAL.amber, size: 12.5, bold: true,
        },
        maskEq ? hiddenLine : { t: lang === 'en' ? `Locus: ${eqStr}` : `軌跡方程：${eqStr}`, color: PAL.pink, size: 13, bold: true, mono: true },
      ];
    }

    if (mode === 'circle') {
      const r = cfg.r;
      if (!ev.valid) {
        return [
          { t: `P(${fmtN(P.x)}, ${fmtN(P.y)}) | PA = ${ev.PA != null ? fmtN(ev.PA) : '—'}`, color: PAL.cyan, size: 13.5, bold: true, mono: true },
          { t: lang === 'en' ? '⚠ Invalid radius r' : '⚠ 半徑 r 無效', color: PAL.pink, size: 12.5, bold: true },
          maskEq ? hiddenLine : { t: lang === 'en' ? 'Locus: —' : '軌跡方程：—', color: PAL.pink, size: 12.8, bold: true, mono: true },
        ];
      }
      const eqStr = useDist
        ? `√((x−${fmtN(cfg.A.x)})²+(y−${fmtN(cfg.A.y)})²)=${fmtN(r)} ⇒ ${ev.stdEq}`
        : `${ev.stdEq}`;
      return [
        { t: `P(${fmtN(P.x)}, ${fmtN(P.y)}) | PA = ${fmtN(ev.PA)}`, color: PAL.cyan, size: 13.5, bold: true, mono: true },
        {
          t: ev.onLocus ? (lang === 'en' ? `PA ≈ ${fmtN(r)} ✓ (On Circle)` : `PA ≈ ${fmtN(r)} ✓（位於圓上）`) : `|PA − ${fmtN(r)}| = ${fmtN(ev.diff)}`,
          color: ev.onLocus ? PAL.green : PAL.amber, size: 13, bold: true,
        },
        maskEq ? hiddenLine : { t: eqStr, color: PAL.pink, size: 12.8, bold: true, mono: true },
        maskEq ? hiddenLine : { t: ev.generalEq || '', color: PAL.dim, size: 11.8, mono: true },
      ];
    }

    if (mode === 'diameter') {
      if (!ev.valid || !ev.center) {
        return [
          { t: `P(${fmtN(P.x)}, ${fmtN(P.y)}) | ∠APB = —`, color: PAL.cyan, size: 13.5, bold: true, mono: true },
          { t: lang === 'en' ? '⚠ A = B (coincident — no diameter!)' : '⚠ A、B 重合（無法形成直徑！）', color: PAL.pink, size: 12.5, bold: true },
          maskEq ? hiddenLine : { t: lang === 'en' ? 'Locus: —' : '軌跡方程：—', color: PAL.pink, size: 12.2, bold: true, mono: true },
        ];
      }
      const angTxt = ev.angleDeg != null ? `${fmtN(ev.angleDeg)}°` : '—';
      const dpTxt = ev.isExcludedEndpoint ? '—' : fmtN(ev.dotProduct);
      const statusTxt = ev.isExcludedEndpoint
        ? (lang === 'en' ? '⚠ Excluded endpoint A / B (∠APB undefined!)' : '⚠ 剔除端點 A、B（∠APB 無定義！）')
        : ev.onLocus
          ? (lang === 'en' ? '∠APB ≈ 90° ✓ (Circle, excl. A & B)' : '∠APB ≈ 90° ✓（以 AB 為直徑，除 A, B）')
          : (lang === 'en' ? `∠APB = ${angTxt} (target 90°)` : `∠APB = ${angTxt}（目標 90°）`);
      const eqStr = useDist
        ? `PA²+PB²=AB² ⇒ ${ev.stdEq} (≠A,B)`
        : `${ev.stdEq} (C(${fmtN(ev.center.x)},${fmtN(ev.center.y)}), excl. A,B)`;
      return [
        { t: `P(${fmtN(P.x)}, ${fmtN(P.y)}) | ∠APB = ${angTxt}`, color: PAL.cyan, size: 13.5, bold: true, mono: true },
        { t: `(A−P)·(B−P) = ${dpTxt} | AB = ${fmtN(ev.diameterLen)}`, color: ev.isExcludedEndpoint ? PAL.pink : PAL.amber, size: 12.2, bold: true, mono: true },
        { t: statusTxt, color: ev.isExcludedEndpoint ? PAL.pink : (ev.onLocus ? PAL.green : PAL.amber), size: 12.5, bold: true },
        maskEq ? hiddenLine : { t: eqStr, color: PAL.pink, size: 12.2, bold: true, mono: true },
      ];
    }

    if (mode === 'parallel') {
      const d = cfg.d;
      const m = st.locusM ?? 0;
      const labels = ev.lines ? ev.lines.map((l) => l.label).join(' & ') : '—';
      const brName = ev.closerBranch === 0 ? 'Γ₁' : 'Γ₂';
      const distTxt = ev.dist != null ? fmtN(ev.dist) : '—';
      const sepTxt = ev.lineSeparation != null ? fmtN(ev.lineSeparation) : '—';
      const voTxt = ev.verticalOffset != null ? fmtN(ev.verticalOffset) : '—';
      return [
        { t: `P(${fmtN(P.x)}, ${fmtN(P.y)}) | d(P, L) = ${distTxt}`, color: PAL.cyan, size: 13.5, bold: true, mono: true },
        { t: lang === 'en' ? `Near ${brName} | 2d = ${sepTxt}` : `靠近 ${brName}｜兩軌跡間距 2d = ${sepTxt}`, color: PAL.amber, size: 12.2, bold: true, mono: true },
        maskEq ? hiddenLine : {
          t: `${labels} (${useDist ? 'd=±' + fmtN(d) : (m === 0 ? '2 parallel lines!' : `Δc=±${voTxt}`)})`,
          color: PAL.pink, size: 12.5, bold: true, mono: true,
        },
        {
          t: ev.onLocus ? (lang === 'en' ? `d ≈ ${fmtN(d)} ✓ (On Parallel Locus)` : `距離 d ≈ ${fmtN(d)} ✓（位於兩平行軌跡上）`) : `|d − ${fmtN(d)}| = ${ev.diff != null ? fmtN(ev.diff) : '—'}`,
          color: ev.onLocus ? PAL.green : PAL.amber, size: 12.5, bold: true,
        },
      ];
    }

    if (mode === 'midline') {
      const eqStr = !ev.valid || !ev.line
        ? '—'
        : useDist
          ? `d₁=d₂ (×${fmtN(ev.alignScale)}) ⇒ ${ev.line.label}`
          : `${ev.line.label} (${ev.line.slopeLabel})`;
      return [
        { t: `P(${fmtN(P.x)}, ${fmtN(P.y)}) | d₁=${ev.d1 != null ? fmtN(ev.d1) : '—'}, d₂=${ev.d2 != null ? fmtN(ev.d2) : '—'}`, color: PAL.cyan, size: 13.5, bold: true, mono: true },
        {
          t: ev.onLocus ? (lang === 'en' ? 'd₁ ≈ d₂ ✓ (Midline between L₁ & L₂)' : 'd₁ ≈ d₂ ✓（兩平行線正中線）') : `|d₁ − d₂| = ${ev.diff != null ? fmtN(ev.diff) : '—'}`,
          color: ev.onLocus ? PAL.green : PAL.amber, size: 13, bold: true,
        },
        maskEq ? hiddenLine : { t: lang === 'en' ? `Midline: ${eqStr}` : `中線方程：${eqStr}`, color: PAL.pink, size: 13, bold: true, mono: true },
      ];
    }

    if (mode === 'parabola') {
      const dirLabel = ev.opens === 'up'
        ? (lang === 'en' ? 'Opens Up' : '開口向上')
        : (lang === 'en' ? 'Opens Down' : '開口向下');
      const eqStr = !ev.valid || !ev.focus || !ev.vertex
        ? '—'
        : useDist
          ? `√((x−${fmtN(ev.focus.x)})²+(y−${fmtN(ev.focus.y)})²)=|y−${fmtN(ev.dirK)}|`
          : `${ev.vertexEq} · V(${fmtN(ev.vertex.x)},${fmtN(ev.vertex.y)})`;
      return [
        { t: `P(${fmtN(P.x)}, ${fmtN(P.y)}) | PA=${ev.PA != null ? fmtN(ev.PA) : '—'}, PN=${ev.dL != null ? fmtN(ev.dL) : '—'}`, color: PAL.cyan, size: 13.5, bold: true, mono: true },
        {
          t: !ev.valid
            ? (lang === 'en' ? '⚠ Focus lies on directrix!' : '⚠ 焦點與準線重合！')
            : ev.onLocus
              ? (lang === 'en' ? `PA ≈ PN ✓ (${dirLabel})` : `PA ≈ PN ✓（${dirLabel}）`)
              : `|PA − PN| = ${ev.diff != null ? fmtN(ev.diff) : '—'} · ${dirLabel}`,
          color: !ev.valid ? PAL.pink : (ev.onLocus ? PAL.green : PAL.amber), size: 12.5, bold: true,
        },
        maskEq ? hiddenLine : { t: eqStr, color: PAL.pink, size: 12.2, bold: true, mono: true },
        maskEq ? hiddenLine : { t: ev.standardEq || '', color: PAL.dim, size: 11.8, mono: true },
      ];
    }

    if (mode === 'apollonius') {
      const kVal = cfg.k ?? 2;
      const ratioTxt = ev.ratio != null ? fmtN(ev.ratio) : '—';
      if (ev.isPerpBisector) {
        return [
          { t: `P(${fmtN(P.x)}, ${fmtN(P.y)}) | PA=${fmtN(ev.PA)}, PB=${fmtN(ev.PB)} | PA/PB=${ratioTxt}`, color: PAL.cyan, size: 12.8, bold: true, mono: true },
          { t: lang === 'en' ? 'k = 1 → Collapses to Perp. Bisector!' : 'k = 1 → 退化為垂直平分線！', color: PAL.gold, size: 12.5, bold: true },
          {
            t: ev.onLocus
              ? (lang === 'en' ? 'PA = PB ✓ (On Bisector)' : 'PA = PB ✓（位於垂直平分線）')
              : (lang === 'en' ? `|PA − PB| = ${fmtN(ev.diff)}` : `|PA − PB| = ${fmtN(ev.diff)}`),
            color: ev.onLocus ? PAL.green : PAL.amber, size: 12.3, bold: true,
          },
          maskEq ? hiddenLine : { t: ev.line ? ev.line.label : '—', color: PAL.pink, size: 12.8, bold: true, mono: true },
        ];
      }
      const rDiff = ev.ratioDiff ?? (ev.PA != null && ev.PB != null ? Math.abs(ev.PA - kVal * ev.PB) : null);
      return [
        { t: `P(${fmtN(P.x)}, ${fmtN(P.y)}) | PA=${ev.PA != null ? fmtN(ev.PA) : '—'}, PB=${ev.PB != null ? fmtN(ev.PB) : '—'} | PA/PB=${ratioTxt}`, color: PAL.cyan, size: 12.6, bold: true, mono: true },
        ev.valid && ev.centerFrac
          ? { t: `C(${ev.centerFrac.x}, ${ev.centerFrac.y}) · r = ${fmtN(ev.r)} (k = ${fmtN(kVal)})`, color: PAL.gold, size: 12.2, bold: true, mono: true }
          : { t: lang === 'en' ? 'Invalid A, B or k' : 'A、B 或 k 無效', color: PAL.pink, size: 12.2, bold: true },
        {
          t: ev.onLocus
            ? (lang === 'en' ? `PA = ${fmtN(kVal)}·PB ✓ (On Apollonius Circle)` : `PA = ${fmtN(kVal)}·PB ✓（位於 Apollonius 圓）`)
            : (lang === 'en' ? `|PA − ${fmtN(kVal)}·PB| = ${rDiff != null ? fmtN(rDiff) : '—'}` : `|PA − ${fmtN(kVal)}·PB| = ${rDiff != null ? fmtN(rDiff) : '—'}`),
          color: ev.onLocus ? PAL.green : PAL.amber, size: 12.2, bold: true,
        },
        maskEq ? hiddenLine : { t: ev.valid ? ev.stdFracEq : '—', color: PAL.pink, size: 12.2, bold: true, mono: true },
      ];
    }

    const labels = ev.lines ? ev.lines.map((l) => l.label).join('  &  ') : 'y = x & y = −x';
    const brTxt = ev.closerBranch === 0 ? 'Γ₁' : 'Γ₂';
    const acuteTxt = ev.acuteAngleDeg != null ? `${fmtN(ev.acuteAngleDeg)}°` : '—';
    return [
      { t: lang === 'en' ? `d₁=${ev.d1 != null ? fmtN(ev.d1) : '—'}, d₂=${ev.d2 != null ? fmtN(ev.d2) : '—'} | ∠=${acuteTxt} (${brTxt})` : `d₁=${ev.d1 != null ? fmtN(ev.d1) : '—'}，d₂=${ev.d2 != null ? fmtN(ev.d2) : '—'}｜夾角 ${acuteTxt}（${brTxt}）`, color: PAL.cyan, size: 13, bold: true, mono: true },
      maskEq ? hiddenLine : { t: `${labels} (2 ⊥ lines!)`, color: PAL.pink, size: 12.5, bold: true, mono: true },
      { t: ev.onLocus ? (lang === 'en' ? 'Equidistant to both lines ✓' : '與兩相交線等距 ✓') : (lang === 'en' ? 'Drag onto either bisector' : '拖至任一角平分線體驗等距'), color: ev.onLocus ? PAL.green : PAL.amber, size: 12.5, bold: true },
    ];
  },
  getContentBounds(st) {
    const mode = st.mode || 'bisector';
    const P = { x: st.px ?? 0, y: st.py ?? 0 };
    const cfg = resolveS6Config(st);
    const ev = M.evaluateLocus(mode, P, cfg);
    const box = { x0: P.x, x1: P.x, y0: P.y, y1: P.y };
    const inc = (x, y) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const cx = Math.max(-50, Math.min(50, x));
      const cy = Math.max(-50, Math.min(50, y));
      box.x0 = Math.min(box.x0, cx); box.x1 = Math.max(box.x1, cx);
      box.y0 = Math.min(box.y0, cy); box.y1 = Math.max(box.y1, cy);
    };
    if (mode === 'circle' && cfg.A && Number.isFinite(cfg.r)) {
      const r = Math.max(0.5, Math.min(40, cfg.r));
      inc(cfg.A.x - r, cfg.A.y - r);
      inc(cfg.A.x + r, cfg.A.y + r);
    } else if (mode === 'diameter' && ev.valid && ev.center) {
      const r = Math.min(40, ev.r);
      inc(ev.center.x - r, ev.center.y - r);
      inc(ev.center.x + r, ev.center.y + r);
    } else if (mode === 'apollonius') {
      inc(cfg.A.x, cfg.A.y);
      inc(cfg.B.x, cfg.B.y);
      if (ev.valid && !ev.isPerpBisector && ev.center) {
        const r = Math.min(40, ev.r);
        inc(ev.center.x - r, ev.center.y - r);
        inc(ev.center.x + r, ev.center.y + r);
      } else if (ev.midpoint) {
        inc(ev.midpoint.x - 3, ev.midpoint.y - 3);
        inc(ev.midpoint.x + 3, ev.midpoint.y + 3);
      }
    } else if (mode === 'bisector') {
      inc(cfg.A.x, cfg.A.y);
      inc(cfg.B.x, cfg.B.y);
      if (ev.midpoint) { inc(ev.midpoint.x - 2, ev.midpoint.y - 2); inc(ev.midpoint.x + 2, ev.midpoint.y + 2); }
    } else if (mode === 'parallel') {
      if (ev.foot) inc(ev.foot.x, ev.foot.y);
      const m = st.locusM ?? 0, k = st.locusRefK ?? 2, d = st.locusD ?? 2;
      inc(0, k + d); inc(6, m * 6 + k - d); inc(0, k - d); inc(6, m * 6 + k + d);
    } else if (mode === 'midline') {
      if (ev.foot1) inc(ev.foot1.x, ev.foot1.y);
      if (ev.foot2) inc(ev.foot2.x, ev.foot2.y);
      inc(0, st.locusC1 ?? 5); inc(0, st.locusC2 ?? -1);
      inc(6, (st.locusM ?? 0.5) * 6 + (st.locusC1 ?? 5));
      inc(6, (st.locusM ?? 0.5) * 6 + (st.locusC2 ?? -1));
    } else if (mode === 'parabola' && ev.valid) {
      inc(cfg.focus.x, cfg.focus.y);
      inc(ev.vertex.x, ev.vertex.y);
      inc(cfg.focus.x, cfg.dirK);
      const span = Math.abs(cfg.focus.y - cfg.dirK) * 1.6 + 3;
      const xl = cfg.focus.x - span, xr = cfg.focus.x + span;
      inc(xl, ev.a * xl * xl + ev.b * xl + ev.c);
      inc(xr, ev.a * xr * xr + ev.b * xr + ev.c);
    } else {
      const Ox = st.locusOx ?? 0, Oy = st.locusOy ?? 0;
      inc(Ox - 4, Oy - 4); inc(Ox + 4, Oy + 4);
      if (ev.foot1) inc(ev.foot1.x, ev.foot1.y);
      if (ev.foot2) inc(ev.foot2.x, ev.foot2.y);
    }
    if (box.x1 - box.x0 < 2) { box.x0 -= 1; box.x1 += 1; }
    if (box.y1 - box.y0 < 2) { box.y0 -= 1; box.y1 += 1; }
    return box;
  },
  render(c, W, H, st, _time, lang, opts = {}) {
    bg(c, W, H, { time: _time, reducedMotion: opts.reducedMotion });
    this._st = st;
    const compact = W < 860;
    const hideInfo = opts.showInfo === false;
    const loopT = opts.loopFrac ?? 0;
    const revealLocus = opts.teacherMode ? Boolean(st.teacherShowLocus) : (st.showFullLocus !== false);
    const mode = st.mode || 'bisector';
    const isWideParabola = mode === 'parabola' && Boolean(
      st.parabolaWide || (st.locusFocusX ?? 3) > 6 || (st.locusFocusY ?? 4) > 6 || (st.locusDirK ?? 0) < -2.5
    );
    const isApollonius = mode === 'apollonius';
    const isCircle = mode === 'circle';
    const showAlgCard = mode === 'bisector' && Boolean(st.showAlgProof) && !compact && !hideInfo;
    const algMaxW = Math.min(395, Math.max(260, W * 0.34));
    const plotOpt = {
      square: true,
      reserveLeft: showAlgCard ? (16 + algMaxW + 14) : 0,
      reserveRight: (compact || hideInfo) ? 0 : 290,
      view: opts.view,
    };
    const p = (this._p = isWideParabola
      ? new Plot(c, W, H, -2, 18, -4, 16, plotOpt)
      : isApollonius
        ? new Plot(c, W, H, -3, 7, -1, 11, plotOpt)
        : isCircle
          ? new Plot(c, W, H, -7, 7, -7, 7, plotOpt)
          : new Plot(c, W, H, -3, 10, -4, 9, plotOpt));
    p.grid(isWideParabola || isApollonius ? 10 : isCircle ? 14 : 13, isWideParabola || isApollonius ? 10 : isCircle ? 14 : 13)
      .axes({ stepX: isWideParabola ? 4 : 2, stepY: isWideParabola ? 4 : 2 });

    const P = { x: st.px, y: st.py };
    const cfg = resolveS6Config(st);
    const ev = M.evaluateLocus(mode, P, cfg);
    const kineticActive = Boolean(
      st.kineticDemo !== false && !opts.reducedMotion && !opts.teacherMode && !opts.isUserDraggingMath
    );
    const effectiveT = (!opts.playing && loopT <= 0.001) ? 0.35 : loopT;
    let pose = null;
    if (kineticActive) {
      pose = M.sampleLocusKineticPose(mode, cfg, effectiveT, { x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1 });
      if (pose && pose.valid) {
        this._lastKineticP = pose.P;
        this._lastKineticPose = pose;
      } else {
        this._lastKineticP = null;
        this._lastKineticPose = null;
      }
    } else {
      this._lastKineticP = null;
      this._lastKineticPose = null;
    }
    const kOn = Boolean(kineticActive && pose && pose.valid);
    const drawP = kOn ? pose.P : P;
    const drawEv = (kOn && pose.ev) ? pose.ev : ev;
    const extraHandles = [];
    const guideGold = 'rgba(255,213,138,.22)';

    const outwardOffset = (vPt, oppPt, sx, sy, fallbackDx, fallbackDy) => {
      const mx0 = (drawP.x + vPt.x) / 2;
      const my0 = (drawP.y + vPt.y) / 2;
      const vx = vPt.x - drawP.x, vy = vPt.y - drawP.y;
      const vl = Math.hypot(vx, vy);
      if (vl < 1e-6) return { mx0, my0, dx: fallbackDx, dy: fallbackDy };
      let nx = -vy / vl, ny = vx / vl;
      if (nx * (mx0 - oppPt.x) + ny * (my0 - oppPt.y) < 0) { nx = -nx; ny = -ny; }
      return { mx0, my0, dx: nx * sx, dy: -ny * sy };
    };

    if (mode === 'bisector') {
      const A = cfg.A, B = cfg.B;
      p.seg(A.x, A.y, B.x, B.y, kOn ? 'rgba(255,225,175,.85)' : 'rgba(246,231,204,.46)', { w: kOn ? 2.4 : 2 });
      const bAboveA = B.y > A.y + 0.5;
      const aAboveB = A.y > B.y + 0.5;
      const abDotCol = kOn ? PAL.gold : PAL.cyan;
      p.dot(A.x, A.y, abDotCol, 6, bAboveA
        ? { label: `A(${fmtN(A.x)},${fmtN(A.y)})`, dx: 8, dy: 15, align: 'left', pill: true, glow: kOn ? 10 : undefined }
        : aAboveB
          ? { label: `A(${fmtN(A.x)},${fmtN(A.y)})`, dx: -10, dy: -14, align: 'right', pill: true, glow: kOn ? 10 : undefined }
          : { label: `A(${fmtN(A.x)},${fmtN(A.y)})`, dx: -12, dy: 15, pill: true, glow: kOn ? 10 : undefined });
      p.dot(B.x, B.y, abDotCol, 6, bAboveA
        ? { label: `B(${fmtN(B.x)},${fmtN(B.y)})`, dx: -10, dy: -14, align: 'right', pill: true, glow: kOn ? 10 : undefined }
        : { label: `B(${fmtN(B.x)},${fmtN(B.y)})`, dx: 8, dy: 15, align: 'left', pill: true, glow: kOn ? 10 : undefined });
      extraHandles.push({ id: 'A', x: p.X(A.x), y: p.Y(A.y) }, { id: 'B', x: p.X(B.x), y: p.Y(B.y) });
      if (revealLocus && drawEv.valid && drawEv.line) {
        const len = Math.hypot(-drawEv.line.B, drawEv.line.A) || 1;
        const ux = -drawEv.line.B / len, uy = drawEv.line.A / len;
        const mid = drawEv.midpoint;
        const abLen = drawEv.ABLen || Math.hypot(B.x - A.x, B.y - A.y) || 1;
        if (kOn) {
          p.generalLine(drawEv.line.A, drawEv.line.B, drawEv.line.C, guideGold, { dash: [6, 6], w: 1.6 });
          p.seg(pose.spanStart.x, pose.spanStart.y, pose.revealEnd.x, pose.revealEnd.y, PAL.gold, { w: 3.4, glow: 10 });
          const midLit = pose.atMidpoint || pose.revealFrac >= 0.45;
          p.rightAngle(
            mid.x, mid.y,
            { x: (B.x - A.x) / abLen, y: (B.y - A.y) / abLen },
            { x: ux, y: uy },
            midLit ? 'rgba(255,156,134,.95)' : 'rgba(255,213,138,.45)',
            0.45
          );
          const mSide = drawP.x <= mid.x ? 1 : -1;
          p.dot(mid.x, mid.y, midLit ? PAL.cream : PAL.dim, 4.2, {
            label: `M(${fmtN(mid.x)},${fmtN(mid.y)})`,
            dx: mSide * 12,
            dy: mSide > 0 ? 15 : -14,
            align: mSide > 0 ? 'left' : 'right',
            size: 11,
            pill: true,
          });
        } else {
          p.generalLine(drawEv.line.A, drawEv.line.B, drawEv.line.C, 'rgba(255,156,134,.78)', { dash: [6, 6], w: 2.3 });
          p.rightAngle(mid.x, mid.y, { x: (B.x - A.x) / abLen, y: (B.y - A.y) / abLen }, { x: ux, y: uy }, PAL.amber, 0.45);
          p.dot(mid.x, mid.y, PAL.white, 4, { label: `M(${fmtN(mid.x)},${fmtN(mid.y)})`, dx: -10, dy: -14, align: 'right', size: 11, pill: true });
          const s = -4 + loopT * 8;
          p.pulseDot(mid.x + s * ux, mid.y + s * uy, 'rgba(255,213,138,.88)', 4.5, 12);
        }
      }
      if (kOn) {
        p.seg(drawP.x, drawP.y, A.x, A.y, PAL.blue, { w: 2.4, glow: 8 });
        p.seg(drawP.x, drawP.y, B.x, B.y, PAL.blue, { w: 2.4, glow: 8 });
        if (drawEv.valid) {
          p.tick(drawP.x, drawP.y, A.x, A.y, 1, PAL.gold);
          p.tick(drawP.x, drawP.y, B.x, B.y, 1, PAL.gold);
        }
      } else {
        p.seg(drawP.x, drawP.y, A.x, A.y, 'rgba(156,201,255,.58)', { dash: [4, 5], w: 1.4 });
        p.seg(drawP.x, drawP.y, B.x, B.y, 'rgba(156,201,255,.58)', { dash: [4, 5], w: 1.4 });
        if (drawEv.onLocus && drawEv.valid) {
          p.tick(drawP.x, drawP.y, A.x, A.y, 1, PAL.amber);
          p.tick(drawP.x, drawP.y, B.x, B.y, 1, PAL.amber);
        }
      }
      const paOff = outwardOffset(A, B, 24, 20, -18, -10);
      const pbOff = outwardOffset(B, A, 24, 20, 18, -10);
      p.label(`PA=${fmtN(drawEv.PA)}`, paOff.mx0, paOff.my0, { dx: paOff.dx, dy: paOff.dy, size: 12, color: kOn ? PAL.blue : PAL.cyan, align: 'center', pill: true });
      p.label(`PB=${fmtN(drawEv.PB)}`, pbOff.mx0, pbOff.my0, { dx: pbOff.dx, dy: pbOff.dy, size: 12, color: kOn ? PAL.blue : PAL.cyan, align: 'center', pill: true });
    } else if (mode === 'apollonius') {
      const A = cfg.A, B = cfg.B, kVal = cfg.k ?? 2;
      p.seg(A.x, A.y, B.x, B.y, kOn ? 'rgba(255,225,175,.85)' : 'rgba(246,231,204,.46)', { w: kOn ? 2.3 : 2 });
      if (revealLocus && drawEv.valid) {
        if (drawEv.isPerpBisector && drawEv.line) {
          const len = Math.hypot(-drawEv.line.B, drawEv.line.A) || 1;
          const ux = -drawEv.line.B / len, uy = drawEv.line.A / len;
          const mid = drawEv.midpoint;
          const abLen = drawEv.ABLen || Math.hypot(B.x - A.x, B.y - A.y) || 1;
          if (kOn) {
            p.generalLine(drawEv.line.A, drawEv.line.B, drawEv.line.C, guideGold, { dash: [6, 6], w: 1.6 });
            p.seg(pose.spanStart.x, pose.spanStart.y, pose.revealEnd.x, pose.revealEnd.y, PAL.gold, { w: 3.4, glow: 10 });
            const midLit = pose.atMidpoint || pose.revealFrac >= 0.45;
            p.rightAngle(mid.x, mid.y, { x: (B.x - A.x) / abLen, y: (B.y - A.y) / abLen }, { x: ux, y: uy }, midLit ? 'rgba(255,156,134,.95)' : 'rgba(255,213,138,.45)', 0.45);
            p.dot(mid.x, mid.y, PAL.cream, 4, { label: `M(${fmtN(mid.x)},${fmtN(mid.y)})`, dx: -10, dy: -14, align: 'right', size: 11, pill: true });
          } else {
            p.generalLine(drawEv.line.A, drawEv.line.B, drawEv.line.C, PAL.pink, { dash: [6, 6], w: 2.5, label: `k=1: ${drawEv.line.label}`, labelX: -2.2 });
            p.rightAngle(mid.x, mid.y, { x: (B.x - A.x) / abLen, y: (B.y - A.y) / abLen }, { x: ux, y: uy }, PAL.gold, 0.45);
            p.dot(mid.x, mid.y, PAL.cream, 4, { label: `M(${fmtN(mid.x)},${fmtN(mid.y)})`, dx: -10, dy: -14, align: 'right', size: 11 });
          }
        } else if (drawEv.center && drawEv.r) {
          if (kOn) {
            p.arc(pose.center.x, pose.center.y, pose.r, guideGold, { dash: [6, 6], w: 1.5, glow: 0 });
            p.arc(pose.center.x, pose.center.y, pose.r, PAL.gold, { startAngle: pose.startAngle, sweepAngle: pose.sweepAngle, w: 3.2, glow: 10 });
            p.dot(drawEv.center.x, drawEv.center.y, PAL.gold, 4.5, {
              label: `C(${drawEv.centerFrac.x},${drawEv.centerFrac.y})`,
              dx: -14,
              dy: drawP.y >= drawEv.center.y ? 14 : -14,
              align: 'right',
              size: 11,
              pill: true,
            });
          } else {
            p.arc(drawEv.center.x, drawEv.center.y, drawEv.r, PAL.pink, { w: 2.4 });
            p.dot(drawEv.center.x, drawEv.center.y, PAL.gold, 4.5, { label: `C(${drawEv.centerFrac.x},${drawEv.centerFrac.y})`, dx: -8, dy: -14, align: 'right', size: 11 });
            const theta = loopT * Math.PI * 2;
            p.pulseDot(drawEv.center.x + drawEv.r * Math.cos(theta), drawEv.center.y + drawEv.r * Math.sin(theta), 'rgba(255,213,138,.9)', 4.6, 12);
          }
        }
      }
      const cAboveB = Boolean(!drawEv.isPerpBisector && drawEv.center && drawEv.center.y >= B.y);
      p.dot(A.x, A.y, kOn ? PAL.gold : PAL.blue, 6, { label: `A(${fmtN(A.x)},${fmtN(A.y)})`, dx: 8, dy: 14, align: 'left', pill: true, glow: kOn ? 10 : undefined });
      p.dot(B.x, B.y, kOn ? PAL.gold : PAL.cyan, 6, cAboveB
        ? { label: `B(${fmtN(B.x)},${fmtN(B.y)})`, dx: -10, dy: 14, align: 'right', pill: true, glow: kOn ? 10 : undefined }
        : { label: `B(${fmtN(B.x)},${fmtN(B.y)})`, dx: -10, dy: -12, align: 'right', pill: true, glow: kOn ? 10 : undefined });
      extraHandles.push({ id: 'A', x: p.X(A.x), y: p.Y(A.y) }, { id: 'B', x: p.X(B.x), y: p.Y(B.y) });
      if (kOn) {
        p.seg(drawP.x, drawP.y, A.x, A.y, PAL.blue, { w: 2.3, glow: 8 });
        p.seg(drawP.x, drawP.y, B.x, B.y, PAL.blue, { w: 2.3, glow: 8 });
        if (drawEv.isPerpBisector) {
          p.tick(drawP.x, drawP.y, A.x, A.y, 1, PAL.gold);
          p.tick(drawP.x, drawP.y, B.x, B.y, 1, PAL.gold);
        }
      } else {
        p.seg(drawP.x, drawP.y, A.x, A.y, 'rgba(156,201,255,.65)', { dash: [4, 5], w: 1.5 });
        p.seg(drawP.x, drawP.y, B.x, B.y, 'rgba(155,238,255,.65)', { dash: [4, 5], w: 1.5 });
      }
      const apoPa = outwardOffset(A, B, 24, 14, 18, 4);
      const apoPb = outwardOffset(B, A, 16, 16, -10, -14);
      p.label(`PA=${fmtN(drawEv.PA)}`, apoPa.mx0, apoPa.my0, { dx: apoPa.dx, dy: apoPa.dy, size: 11.5, color: PAL.blue, align: 'center', pill: true });
      p.label(`PB=${fmtN(drawEv.PB)}`, apoPb.mx0, apoPb.my0, { dx: apoPb.dx, dy: apoPb.dy, size: 11.5, color: kOn ? PAL.blue : PAL.cyan, align: 'center', pill: true });
      if (!kOn) {
        const badgeTxt = drawEv.isPerpBisector
          ? (lang === 'en' ? 'k = 1 → Straight Line (Bisector)' : 'k = 1 → 瞬間拉直為垂直平分線')
          : (lang === 'en' ? `PA = ${fmtN(kVal)}·PB → Apollonius Circle` : `PA = ${fmtN(kVal)}·PB → Apollonius 圓`);
        txt(c, badgeTxt, p.a.x + 8, p.a.y + 18, { size: 11.5, color: PAL.gold, align: 'left', bold: true, pill: true, pillBorder: 'rgba(255,213,138,.48)', clampRect: p.a });
      }
    } else if (mode === 'circle') {
      const A = cfg.A, r = cfg.r;
      p.dot(A.x, A.y, kOn ? PAL.gold : PAL.cyan, 6, { label: `A(${fmtN(A.x)},${fmtN(A.y)})`, dx: -12, dy: 14, glow: kOn ? 10 : undefined });
      extraHandles.push({ id: 'A', x: p.X(A.x), y: p.Y(A.y) });
      if (revealLocus && drawEv.valid) {
        if (kOn) {
          p.arc(pose.center.x, pose.center.y, pose.r, guideGold, { dash: [6, 6], w: 1.5, glow: 0 });
          p.arc(pose.center.x, pose.center.y, pose.r, PAL.gold, { startAngle: pose.startAngle, sweepAngle: pose.sweepAngle, w: 3.2, glow: 10 });
        } else {
          p.arc(A.x, A.y, r, PAL.pink, { w: 2.2 });
          const theta = loopT * Math.PI * 2;
          p.pulseDot(A.x + r * Math.cos(theta), A.y + r * Math.sin(theta), 'rgba(244,114,182,.85)', 4.5, 12);
        }
      }
      if (kOn) {
        p.seg(A.x, A.y, drawP.x, drawP.y, PAL.blue, { w: 2.5, glow: 9 });
      } else {
        p.seg(drawP.x, drawP.y, A.x, A.y, 'rgba(148,180,220,.55)', { dash: [4, 5], w: 1.4 });
      }
      const paHoriz = Math.abs(drawP.x - A.x) >= Math.abs(drawP.y - A.y);
      p.label(`PA=${fmtN(drawEv.PA)}`, (drawP.x + A.x) / 2, (drawP.y + A.y) / 2, {
        dx: paHoriz ? 0 : 18, dy: paHoriz ? -16 : 0, size: 12, color: kOn ? PAL.blue : PAL.cyan, align: 'center', pill: true,
      });
    } else if (mode === 'diameter') {
      const A = cfg.A, B = cfg.B;
      p.seg(A.x, A.y, B.x, B.y, kOn ? 'rgba(255,225,175,.85)' : 'rgba(226,232,240,.5)', { w: kOn ? 2.3 : 2 });
      if (revealLocus && drawEv.valid && drawEv.center) {
        if (kOn && pose?.center && Number.isFinite(pose.r)) {
          p.arc(pose.center.x, pose.center.y, pose.r, guideGold, { dash: [6, 6], w: 1.5, glow: 0 });
          p.arc(pose.center.x, pose.center.y, pose.r, PAL.gold, { startAngle: pose.startAngle, sweepAngle: pose.sweepAngle, w: 3.2, glow: 10 });
          p.dot(drawEv.center.x, drawEv.center.y, PAL.cream, 3.8, { label: `M(${fmtN(drawEv.center.x)},${fmtN(drawEv.center.y)})`, dx: 0, dy: 16, align: 'center', size: 11, pill: true });
        } else {
          p.arc(drawEv.center.x, drawEv.center.y, drawEv.r, PAL.pink, { w: 2.2 });
          p.dot(drawEv.center.x, drawEv.center.y, PAL.white, 3.8, { label: `M(${fmtN(drawEv.center.x)},${fmtN(drawEv.center.y)})`, dx: 0, dy: 16, align: 'center', size: 11 });
          const theta = loopT * Math.PI * 2;
          p.pulseDot(drawEv.center.x + drawEv.r * Math.cos(theta), drawEv.center.y + drawEv.r * Math.sin(theta), 'rgba(244,114,182,.85)', 4.5, 12);
        }
      }
      if (kOn) {
        p.seg(drawP.x, drawP.y, A.x, A.y, PAL.blue, { w: 2.4, glow: 8 });
        p.seg(drawP.x, drawP.y, B.x, B.y, PAL.blue, { w: 2.4, glow: 8 });
        if (!pose?.nearEndpoint && drawEv.valid && drawEv.PA > 0.25 && drawEv.PB > 0.25) {
          p.rightAngle(
            drawP.x, drawP.y,
            { x: (A.x - drawP.x) / drawEv.PA, y: (A.y - drawP.y) / drawEv.PA },
            { x: (B.x - drawP.x) / drawEv.PB, y: (B.y - drawP.y) / drawEv.PB },
            PAL.green, 0.58
          );
        }
      } else {
        p.seg(drawP.x, drawP.y, A.x, A.y, 'rgba(148,180,220,.6)', { dash: [4, 5], w: 1.5 });
        p.seg(drawP.x, drawP.y, B.x, B.y, 'rgba(148,180,220,.6)', { dash: [4, 5], w: 1.5 });
        if (drawEv.valid && drawEv.onLocus && !drawEv.isExcludedEndpoint && drawEv.PA > 0.2 && drawEv.PB > 0.2) {
          p.rightAngle(
            drawP.x, drawP.y,
            { x: (A.x - drawP.x) / drawEv.PA, y: (A.y - drawP.y) / drawEv.PA },
            { x: (B.x - drawP.x) / drawEv.PB, y: (B.y - drawP.y) / drawEv.PB },
            PAL.green, 0.55
          );
        }
      }
      for (const [lbl, pt] of [[`A(${fmtN(A.x)},${fmtN(A.y)})`, A], [`B(${fmtN(B.x)},${fmtN(B.y)})`, B]]) {
        if (p.isInside(pt.x, pt.y, 8)) {
          c.save();
          c.beginPath();
          c.rect(p.a.x - 10, p.a.y - 10, p.a.w + 20, p.a.h + 20);
          c.clip();
          c.beginPath();
          c.arc(p.X(pt.x), p.Y(pt.y), 6.5, 0, Math.PI * 2);
          c.fillStyle = '#03050a';
          c.fill();
          c.lineWidth = 2.4;
          c.strokeStyle = PAL.pink;
          c.stroke();
          c.restore();
          p.label(lbl, pt.x, pt.y, { dx: pt === A ? -8 : 8, dy: 15, size: 11.5, color: PAL.pink, align: pt === A ? 'right' : 'left' });
        }
      }
      if ((!kOn && drawEv.isExcludedEndpoint) || (kOn && pose?.nearEndpoint)) {
        txt(
          c,
          lang === 'en' ? '⚠ Exclude endpoints A & B (∠APB undefined)' : '⚠ 剔除端點 A、B（∠APB 無定義）',
          p.a.x + p.a.w / 2,
          p.a.y + p.a.h - 20,
          { size: 12, color: PAL.pink, align: 'center', pill: true, pillBorder: 'rgba(244,114,182,.55)', clampRect: p.a }
        );
      }
      extraHandles.push({ id: 'A', x: p.X(A.x), y: p.Y(A.y) }, { id: 'B', x: p.X(B.x), y: p.Y(B.y) });
    } else if (mode === 'parallel') {
      const m = st.locusM ?? 0;
      const refK = st.locusRefK ?? 2;
      const L = cfg.L;
      const refLbl = M.formatSlopeIntercept(m, refK);
      p.generalLine(L.A, L.B, L.C, kOn ? 'rgba(155,238,255,.85)' : 'rgba(34,211,238,.78)', { w: 2.2, label: refLbl, labelX: 6.2 });
      const lxRef = 1.5;
      extraHandles.push({ id: 'L', x: p.X(lxRef), y: p.Y(m * lxRef + refK) });
      p.dot(lxRef, m * lxRef + refK, PAL.cyan, 4.5);
      if (revealLocus && drawEv.valid && drawEv.lines) {
        if (kOn) {
          drawEv.lines.forEach((ln, idx) => {
            p.generalLine(ln.A, ln.B, ln.C, guideGold, { dash: [6, 6], w: 1.5, label: `Γ${idx === 0 ? '₁' : '₂'}: ${ln.label}`, labelX: idx === 0 ? 5.6 : 1.4 });
            const br = pose.branches[idx];
            if (br && br.revealFrac > 0) {
              p.seg(br.spanStart.x, br.spanStart.y, br.spanEnd.x, br.spanEnd.y, PAL.gold, { progress: br.revealFrac, w: 3.0, glow: 9 });
            }
          });
        } else {
          drawEv.lines.forEach((ln, idx) => {
            const active = idx === (drawEv.closerBranch ?? 0);
            const col = active ? PAL.pink : 'rgba(244,114,182,.52)';
            p.generalLine(ln.A, ln.B, ln.C, col, { dash: [6, 6], w: active ? 2.8 : 1.8, label: `Γ${idx === 0 ? '₁' : '₂'}: ${ln.label}`, labelX: idx === 0 ? 5.6 : 1.4 });
            const len = Math.hypot(-ln.B, ln.A) || 1;
            const ux = -ln.B / len, uy = ln.A / len;
            const lx = 3 + (-2 + loopT * 7) * ux;
            const rx = ln.B !== 0 ? (-ln.C - ln.A * lx) / ln.B : -ln.C / ln.A;
            p.pulseDot(lx, rx, active ? 'rgba(244,114,182,.9)' : 'rgba(244,114,182,.5)', active ? 4.4 : 3.4, 10);
          });
        }
      }
      if (drawEv.foot) {
        if (kOn) {
          p.seg(drawP.x, drawP.y, drawEv.foot.x, drawEv.foot.y, PAL.blue, { w: 2.4, glow: 8 });
          p.dot(drawEv.foot.x, drawEv.foot.y, PAL.gold, 4.2);
        } else {
          p.seg(drawP.x, drawP.y, drawEv.foot.x, drawEv.foot.y, PAL.amber, { dash: [4, 4], w: 1.6 });
          p.dot(drawEv.foot.x, drawEv.foot.y, PAL.amber, 3.8);
        }
        const normL = Math.hypot(L.A, L.B) || 1;
        const distPF = Math.hypot(drawP.x - drawEv.foot.x, drawP.y - drawEv.foot.y);
        if (distPF > 0.25) {
          p.rightAngle(
            drawEv.foot.x, drawEv.foot.y,
            { x: -L.B / normL, y: L.A / normL },
            { x: (drawP.x - drawEv.foot.x) / distPF, y: (drawP.y - drawEv.foot.y) / distPF },
            kOn ? PAL.gold : PAL.amber, 0.42
          );
        }
        const dHoriz = Math.abs(drawP.x - drawEv.foot.x) >= Math.abs(drawP.y - drawEv.foot.y);
        p.label(`d=${fmtN(drawEv.dist)}`, (drawP.x + drawEv.foot.x) / 2, (drawP.y + drawEv.foot.y) / 2, {
          dx: dHoriz ? 0 : 18, dy: dHoriz ? -14 : 0, size: 12, color: kOn ? PAL.blue : PAL.amber, align: 'center', pill: true,
        });
      }
    } else if (mode === 'midline') {
      const m = st.locusM ?? 0.5;
      const c1 = st.locusC1 ?? 5;
      const c2 = st.locusC2 ?? -1;
      const L1 = cfg.L1, L2 = cfg.L2;
      p.generalLine(L1.A, L1.B, L1.C, kOn ? 'rgba(155,238,255,.85)' : 'rgba(34,211,238,.78)', { w: 2.2, label: `L₁: ${M.formatSlopeIntercept(m, c1)}`, labelX: 5.2 });
      p.generalLine(L2.A, L2.B, L2.C, kOn ? 'rgba(155,238,255,.85)' : 'rgba(34,211,238,.78)', { w: 2.2, label: `L₂: ${M.formatSlopeIntercept(m, c2)}`, labelX: 5.2 });
      extraHandles.push({ id: 'H1', x: p.X(0), y: p.Y(c1) }, { id: 'H2', x: p.X(0), y: p.Y(c2) });
      p.dot(0, c1, PAL.cyan, 4.5);
      p.dot(0, c2, PAL.cyan, 4.5);
      if (revealLocus && drawEv.valid && drawEv.line) {
        if (kOn) {
          p.generalLine(drawEv.line.A, drawEv.line.B, drawEv.line.C, guideGold, { dash: [6, 6], w: 1.5, label: `Γ: ${drawEv.line.label}`, labelX: 5.2 });
          p.seg(pose.spanStart.x, pose.spanStart.y, pose.revealEnd.x, pose.revealEnd.y, PAL.gold, { w: 3.2, glow: 10 });
        } else {
          p.generalLine(drawEv.line.A, drawEv.line.B, drawEv.line.C, PAL.pink, { dash: [6, 6], w: 2.5, label: `Γ: ${drawEv.line.label}`, labelX: 5.2 });
          const sx = p.x0 + loopT * (p.x1 - p.x0);
          const sy = m * sx + (c1 + c2) / 2;
          p.pulseDot(sx, sy, 'rgba(244,114,182,.85)', 4.5, 12);
        }
      }
      const n1 = Math.hypot(L1.A, L1.B) || 1;
      if (drawEv.foot1) {
        p.seg(drawP.x, drawP.y, drawEv.foot1.x, drawEv.foot1.y, kOn ? PAL.blue : PAL.amber, kOn ? { w: 2.2, glow: 8 } : { dash: [4, 4], w: 1.5 });
        p.dot(drawEv.foot1.x, drawEv.foot1.y, kOn ? PAL.gold : PAL.amber, 3.8);
        const l1d = Math.hypot(drawP.x - drawEv.foot1.x, drawP.y - drawEv.foot1.y);
        if (l1d > 0.25) {
          p.rightAngle(drawEv.foot1.x, drawEv.foot1.y, { x: -L1.B / n1, y: L1.A / n1 }, { x: (drawP.x - drawEv.foot1.x) / l1d, y: (drawP.y - drawEv.foot1.y) / l1d }, kOn ? PAL.gold : PAL.amber, 0.38);
        }
        if (kOn || drawEv.onLocus) p.tick(drawP.x, drawP.y, drawEv.foot1.x, drawEv.foot1.y, 2, PAL.gold);
      }
      if (drawEv.foot2) {
        p.seg(drawP.x, drawP.y, drawEv.foot2.x, drawEv.foot2.y, kOn ? PAL.blue : PAL.amber, kOn ? { w: 2.2, glow: 8 } : { dash: [4, 4], w: 1.5 });
        p.dot(drawEv.foot2.x, drawEv.foot2.y, kOn ? PAL.gold : PAL.amber, 3.8);
        const l2d = Math.hypot(drawP.x - drawEv.foot2.x, drawP.y - drawEv.foot2.y);
        if (l2d > 0.25) {
          p.rightAngle(drawEv.foot2.x, drawEv.foot2.y, { x: -L2.B / n1, y: L2.A / n1 }, { x: (drawP.x - drawEv.foot2.x) / l2d, y: (drawP.y - drawEv.foot2.y) / l2d }, kOn ? PAL.gold : PAL.amber, 0.38);
        }
        if (kOn || drawEv.onLocus) p.tick(drawP.x, drawP.y, drawEv.foot2.x, drawEv.foot2.y, 2, PAL.gold);
      }
    } else if (mode === 'parabola') {
      const fx = cfg.focus.x, fy = cfg.focus.y, dk = cfg.dirK;
      p.seg(fx, p.y0, fx, p.y1, 'rgba(148,163,184,.36)', { dash: [5, 6], w: 1.3 });
      p.generalLine(0, 1, -dk, kOn ? 'rgba(155,238,255,.85)' : 'rgba(34,211,238,.82)', { w: 2.2 });
      p.label(`L: y = ${fmtN(dk)}`, isWideParabola ? -1.4 : -2.6, dk, { dx: 4, dy: 14, size: 11.5, color: PAL.cyan, align: 'left', pill: true });
      p.dot(fx, fy, kOn ? PAL.gold : PAL.amber, 6.5, { label: `A(${fmtN(fx)},${fmtN(fy)})`, dx: drawP.x >= fx ? -9 : 9, dy: -12, align: drawP.x >= fx ? 'right' : 'left', pill: true, glow: kOn ? 10 : undefined });
      const lxHandle = isWideParabola ? Math.max(p.x0 + 2, fx - 5) : 1;
      p.dot(lxHandle, dk, PAL.cyan, 4.8);
      extraHandles.push({ id: 'F', x: p.X(fx), y: p.Y(fy) }, { id: 'L', x: p.X(lxHandle), y: p.Y(dk) });
      if (revealLocus && drawEv.valid) {
        if (kOn) {
          p.curve((x) => drawEv.a * x * x + drawEv.b * x + drawEv.c, guideGold, { xMin: p.x0, xMax: p.x1, dash: [6, 5], w: 1.6 });
          if (pose.revealXMax > pose.xLeft + 1e-4) {
            p.curve((x) => drawEv.a * x * x + drawEv.b * x + drawEv.c, PAL.gold, { xMin: pose.xLeft, xMax: pose.revealXMax, w: 3.2, glow: 10 });
          }
          const vSide = drawP.x <= drawEv.vertex.x ? 1 : -1;
          p.dot(drawEv.vertex.x, drawEv.vertex.y, PAL.cream, 4.2, {
            label: `V(${fmtN(drawEv.vertex.x)},${fmtN(drawEv.vertex.y)})`,
            dx: vSide * 10,
            dy: drawEv.opens === 'up' ? 14 : -14,
            align: vSide > 0 ? 'left' : 'right',
            size: 11,
            pill: true,
          });
        } else {
          p.curve((x) => drawEv.a * x * x + drawEv.b * x + drawEv.c, PAL.pink, { xMin: p.x0, xMax: p.x1, dash: [6, 5], w: 2.4 });
          p.dot(drawEv.vertex.x, drawEv.vertex.y, PAL.white, 4.2, { label: `V(${fmtN(drawEv.vertex.x)},${fmtN(drawEv.vertex.y)})`, dx: -8, dy: drawEv.opens === 'up' ? 14 : -14, align: 'right', size: 11 });
          const sx = p.x0 + loopT * (p.x1 - p.x0);
          const sy = drawEv.a * sx * sx + drawEv.b * sx + drawEv.c;
          p.pulseDot(sx, sy, 'rgba(244,114,182,.85)', 4.5, 12);
        }
      }
      const N = { x: drawP.x, y: dk };
      if (kOn) {
        p.seg(drawP.x, drawP.y, fx, fy, PAL.blue, { w: 2.3, glow: 8 });
        p.seg(drawP.x, drawP.y, N.x, N.y, PAL.blue, { w: 2.3, glow: 8 });
        p.dot(N.x, N.y, PAL.gold, 4.2);
      } else {
        p.seg(drawP.x, drawP.y, fx, fy, PAL.amber, { dash: [4, 5], w: 1.5 });
        p.seg(drawP.x, drawP.y, N.x, N.y, 'rgba(56,189,248,.82)', { dash: [4, 4], w: 1.5 });
        p.dot(N.x, N.y, PAL.cyan, 3.8);
      }
      if (Math.abs(drawP.y - dk) > 0.3) {
        p.rightAngle(N.x, N.y, { x: 1, y: 0 }, { x: 0, y: drawP.y >= dk ? 1 : -1 }, kOn ? PAL.gold : PAL.cyan, isWideParabola ? 0.6 : 0.4);
      }
      if (kOn || (drawEv.onLocus && drawEv.valid)) {
        p.tick(drawP.x, drawP.y, fx, fy, 1, PAL.gold);
        p.tick(drawP.x, drawP.y, N.x, N.y, 1, PAL.gold);
      }
      p.label(`PA=${fmtN(drawEv.PA)}`, (drawP.x + fx) / 2, (drawP.y + fy) / 2, { dx: 0, dy: drawEv.opens === 'up' ? -15 : 15, size: 11.5, color: kOn ? PAL.blue : PAL.amber, align: 'center', pill: true });
      const pnOutDx = drawP.x < fx - 0.1 ? -28 : 28;
      p.label(`PN=${fmtN(drawEv.dL)}`, drawP.x, (drawP.y + dk) / 2, {
        dx: pnOutDx, dy: 0, size: 11.5, color: kOn ? PAL.blue : PAL.cyan, align: 'center', pill: true,
      });
      if (!kOn) {
        const openBadge = drawEv.opens === 'up'
          ? (lang === 'en' ? 'Focus above L → Opens Up' : 'A 在 L 上方 → 開口向上')
          : (lang === 'en' ? 'Focus below L → Opens Down' : 'A 在 L 下方 → 開口向下');
        txt(c, openBadge, p.a.x + 10, p.a.y + 18, { size: 11.5, color: PAL.pink, align: 'left', bold: true, pill: true, pillBorder: 'rgba(244,114,182,.45)', clampRect: p.a });
      }
    } else {
      const Ox = st.locusOx ?? 0, Oy = st.locusOy ?? 0;
      const a1Rad = ((st.locusA1Deg ?? 0) * Math.PI) / 180;
      const a2Rad = (((st.locusA1Deg ?? 0) + (st.locusAngleDeg ?? 90)) * Math.PI) / 180;
      const L1 = cfg.L1 || { A: 0, B: 1, C: 0 };
      const L2 = cfg.L2 || { A: 1, B: 0, C: 0 };
      p.generalLine(L1.A, L1.B, L1.C, kOn ? 'rgba(155,238,255,.82)' : 'rgba(34,211,238,.72)', { w: 2.1, label: 'L₁', labelX: Ox + 3.2 });
      p.generalLine(L2.A, L2.B, L2.C, kOn ? 'rgba(155,238,255,.82)' : 'rgba(34,211,238,.72)', { w: 2.1, label: 'L₂' });
      const hRadius = 3.8;
      const h1 = { x: Math.max(p.x0 + 0.6, Math.min(p.x1 - 0.6, Ox + hRadius * Math.cos(a1Rad))), y: Math.max(p.y0 + 0.6, Math.min(p.y1 - 0.6, Oy + hRadius * Math.sin(a1Rad))) };
      const h2 = { x: Math.max(p.x0 + 0.6, Math.min(p.x1 - 0.6, Ox + hRadius * Math.cos(a2Rad))), y: Math.max(p.y0 + 0.6, Math.min(p.y1 - 0.6, Oy + hRadius * Math.sin(a2Rad))) };
      p.dot(Ox, Oy, PAL.white, 5);
      p.dot(h1.x, h1.y, PAL.cyan, 6.2, { glow: 10 });
      p.dot(h2.x, h2.y, PAL.cyan, 6.2, { glow: 10 });
      extraHandles.push(
        { id: 'O', x: p.X(Ox), y: p.Y(Oy) },
        { id: 'H1_ANG', x: p.X(h1.x), y: p.Y(h1.y) },
        { id: 'H2_ANG', x: p.X(h2.x), y: p.Y(h2.y) },
      );
      if (revealLocus && drawEv.valid && drawEv.lines) {
        const inter = drawEv.intersection || { x: Ox, y: Oy };
        if (kOn) {
          drawEv.lines.forEach((bis, idx) => {
            const isNeg = bis.label.includes('−') || bis.label.includes('-');
            p.generalLine(bis.A, bis.B, bis.C, guideGold, { dash: [6, 6], w: 1.5, label: `Γ${idx === 0 ? '₁' : '₂'}: ${bis.label}`, labelX: isNeg ? -1.4 : 6.0 });
            const br = pose.branches[idx];
            if (br && br.revealFrac > 0) {
              p.seg(br.spanStart.x, br.spanStart.y, br.spanEnd.x, br.spanEnd.y, PAL.gold, { progress: br.revealFrac, w: 3.0, glow: 9 });
            }
          });
          if (drawEv.lines.length === 2 && drawEv.lines[0].dir && drawEv.lines[1].dir) {
            p.rightAngle(inter.x, inter.y, drawEv.lines[0].dir, drawEv.lines[1].dir, pose.branchIdx === 1 ? PAL.gold : 'rgba(255,213,138,.42)', 0.45);
          }
        } else {
          drawEv.lines.forEach((bis, idx) => {
            const active = idx === (drawEv.closerBranch ?? 0);
            const col = active ? PAL.pink : 'rgba(244,114,182,.52)';
            const isNeg = bis.label.includes('−') || bis.label.includes('-');
            p.generalLine(bis.A, bis.B, bis.C, col, { dash: [6, 6], w: active ? 2.8 : 1.8, label: `Γ${idx === 0 ? '₁' : '₂'}: ${bis.label}`, labelX: isNeg ? -1.4 : 6.0 });
            const len = Math.hypot(-bis.B, bis.A) || 1;
            const ux = -bis.B / len, uy = bis.A / len;
            const span = Math.max(p.x1 - p.x0, p.y1 - p.y0);
            const s = -span * 0.45 + loopT * span * 0.9;
            p.pulseDot(inter.x + s * ux, inter.y + s * uy, active ? 'rgba(244,114,182,.9)' : 'rgba(244,114,182,.5)', active ? 4.3 : 3.2, 10);
          });
          if (drawEv.lines.length === 2 && drawEv.lines[0].dir && drawEv.lines[1].dir) {
            p.rightAngle(inter.x, inter.y, drawEv.lines[0].dir, drawEv.lines[1].dir, PAL.pink, 0.42);
          }
        }
      }
      const n1 = Math.hypot(L1.A, L1.B) || 1;
      const n2 = Math.hypot(L2.A, L2.B) || 1;
      if (drawEv.foot1) {
        p.seg(drawP.x, drawP.y, drawEv.foot1.x, drawEv.foot1.y, kOn ? PAL.blue : PAL.amber, kOn ? { w: 2.2, glow: 8 } : { dash: [4, 4], w: 1.5 });
        p.dot(drawEv.foot1.x, drawEv.foot1.y, kOn ? PAL.gold : PAL.amber, 3.8);
        const f1d = Math.hypot(drawP.x - drawEv.foot1.x, drawP.y - drawEv.foot1.y);
        if (f1d > 0.25) {
          p.rightAngle(drawEv.foot1.x, drawEv.foot1.y, { x: -L1.B / n1, y: L1.A / n1 }, { x: (drawP.x - drawEv.foot1.x) / f1d, y: (drawP.y - drawEv.foot1.y) / f1d }, kOn ? PAL.gold : PAL.amber, 0.36);
        }
        if (kOn || drawEv.onLocus) p.tick(drawP.x, drawP.y, drawEv.foot1.x, drawEv.foot1.y, 2, PAL.gold);
      }
      if (drawEv.foot2) {
        p.seg(drawP.x, drawP.y, drawEv.foot2.x, drawEv.foot2.y, kOn ? PAL.blue : PAL.amber, kOn ? { w: 2.2, glow: 8 } : { dash: [4, 4], w: 1.5 });
        p.dot(drawEv.foot2.x, drawEv.foot2.y, kOn ? PAL.gold : PAL.amber, 3.8);
        const f2d = Math.hypot(drawP.x - drawEv.foot2.x, drawP.y - drawEv.foot2.y);
        if (f2d > 0.25) {
          p.rightAngle(drawEv.foot2.x, drawEv.foot2.y, { x: -L2.B / n2, y: L2.A / n2 }, { x: (drawP.x - drawEv.foot2.x) / f2d, y: (drawP.y - drawEv.foot2.y) / f2d }, kOn ? PAL.gold : PAL.amber, 0.36);
        }
        if (kOn || drawEv.onLocus) p.tick(drawP.x, drawP.y, drawEv.foot2.x, drawEv.foot2.y, 2, PAL.gold);
      }
    }

    if (kOn) {
      p.kineticDot(drawP.x, drawP.y, {
        hollow: Boolean(pose.nearEndpoint),
        label: pose.nearEndpoint ? 'P (≠A,B)' : 'P',
        dx: 12,
        dy: -12,
      });
      drawConditionPill(c, pose.conditionText, p.a, { compact });
    } else {
      for (const pt of st.trail) {
        const tx = typeof pt === 'number' ? (st.locusBx ?? 6) / 2 : pt.x;
        const ty = typeof pt === 'number' ? pt : pt.y;
        p.dot(tx, ty, PAL.green, 3.6, { glow: 8 });
      }
      p.dot(P.x, P.y, drawEv.onLocus ? PAL.green : PAL.amber, 7.5, {
        label: drawEv.onLocus ? 'P ✓' : (lang === 'en' ? 'P (Drag)' : 'P（拖動）'), dx: 12, dy: -12, glow: 16,
      });
    }
    this._handles = [{ id: 'P', x: p.X(drawP.x), y: p.Y(drawP.y) }, ...extraHandles];
    if (mode === 'bisector' && st.showAlgProof && !compact && !hideInfo && drawEv.valid && drawEv.line) {
      const A = cfg.A, B = cfg.B;
      const is2015 = Math.abs(A.x - 2) < 1e-6 && Math.abs(A.y) < 1e-6 && Math.abs(B.x - 1) < 1e-6 && Math.abs(B.y - 5) < 1e-6;
      const fmtSq = (v, axis) => {
        if (Math.abs(v) < 1e-6) return `${axis}²`;
        const sign = v > 0 ? '−' : '+';
        return `(${axis} ${sign} ${fmtN(Math.abs(v))})²`;
      };
      const fmtLin = (v, axis) => {
        if (Math.abs(v) < 1e-6) return '';
        const c2 = Math.abs(2 * v);
        return ` ${v > 0 ? '−' : '+'} ${fmtN(c2)}${axis}`;
      };
      const fmtC = (v) => (Math.abs(v) < 1e-6 ? '' : ` + ${fmtN(v * v)}`);
      const lines = is2015
        ? [
            'PA = PB  ⇒  PA² = PB²',
            '(x − 2)² + y² = (x − 1)² + (y − 5)²',
            '~~x²~~ − 4x + 4 + ~~y²~~ = ~~x²~~ − 2x + 1 + ~~y²~~ − 10y + 25',
            '−4x + 4 = −2x − 10y + 26',
            '==x − 5y + 11 = 0==',
          ]
        : [
            'PA = PB  ⇒  PA² = PB²',
            `${fmtSq(A.x, 'x')} + ${fmtSq(A.y, 'y')} = ${fmtSq(B.x, 'x')} + ${fmtSq(B.y, 'y')}`,
            `~~x²~~${fmtLin(A.x, 'x')}${fmtC(A.x)} + ~~y²~~${fmtLin(A.y, 'y')}${fmtC(A.y)} = ~~x²~~${fmtLin(B.x, 'x')}${fmtC(B.x)} + ~~y²~~${fmtLin(B.y, 'y')}${fmtC(B.y)}`,
            `==${drawEv.line.label}==`,
          ];
      const cardY = Math.max(72, Math.min(H - 190, 92));
      const box = drawAlgebraCard(c, 16, cardY, lines, {
        title: lang === 'en'
          ? (is2015 ? '2015 P2 Q24 · x², y² Cancel' : 'PA² = PB² · x², y² Cancel')
          : (is2015 ? '2015 P2 Q24 · 二次項對消板書' : 'PA² = PB² · 二次項對消板書'),
        maxW: Math.min(395, Math.max(260, W * 0.34)),
        lh: 22,
        pad: 10,
        progress: opts.reducedMotion ? 1 : Math.min(1, 0.78 + loopT * 0.45),
      });
      drawStamp(
        c,
        16 + box.w - 52,
        cardY + box.h + 10,
        lang === 'en' ? 'Perp. Bisector' : '垂直平分線',
        { size: 13.5 }
      );
    }
    this._syncKineticSliders?.(kOn ? pose : null, st);
    panelR(c, W, 80, this.getTelemetry(st, lang, { teacherMode: opts.teacherMode, demoPoint: kOn ? drawP : null }), { hidden: hideInfo });
  },
};

/* ============================================================================
 * 7 | Station 6: Circles — 3-State Radius, Leading Coeff Trap & Analytic Tangent
 * ============================================================================ */
const S7 = {
  id: 's7',
  level: 'NF',
  chapter: { zh: '第 8 站', en: 'Station 8' },
  short: { zh: '圓', en: 'Circle' },
  dockTitle: { zh: '圓與切線', en: 'Circle' },
  title: { zh: '圓：三態判定 (r²>0 / =0 / <0)、先除首項係數與切線', en: 'Circle: 3-State Radius, Leading Coeff & Tangency' },
  isGeometric: true,
  modes: [
    {
      id: 'A',
      label: { zh: '一般式三態', en: 'General Form' },
      isActive: (st) => st.phase === 'general',
      apply: (st) => { st.phase = 'general'; },
    },
    {
      id: 'B',
      label: { zh: '圓與斜線', en: 'Line y=mx+b' },
      isActive: (st) => st.phase === 'line' && st.lineKind !== 'vertical',
      apply: (st) => { st.phase = 'line'; st.lineKind = 'slope'; },
    },
    {
      id: 'C',
      label: { zh: '垂直線 x=x₀', en: 'Vertical x=x₀' },
      isActive: (st) => st.phase === 'line' && st.lineKind === 'vertical',
      apply: (st) => { st.phase = 'line'; st.lineKind = 'vertical'; },
    },
    {
      id: 'D',
      label: { zh: '弦垂平線／切線共圓', en: 'Chord ⊥ & Tangent ⊙' },
      isActive: (st) => st.phase === 'cross',
      apply: (st) => { st.phase = 'cross'; },
    },
  ],
  presets: [
    { id: 's7-std', pedagogy: 'P1', label: { zh: '實圓 (3,4) r=5', en: 'Real Circle (3,4) r=5' }, vals: { phase: 'general', D: -6, E: -8, F: 0, leadCoeff: 1 } },
    { id: 's7-point', pedagogy: 'P4', label: { zh: '點圓 (r²=0)', en: 'Point Circle (r²=0)' }, vals: { phase: 'general', D: -6, E: -8, F: 25, leadCoeff: 1 } },
    { id: 's7-imag', pedagogy: 'P4', label: { zh: '虛圓 (r²<0)', en: 'No Real Locus (r²<0)' }, vals: { phase: 'general', D: -6, E: -8, F: 29, leadCoeff: 1 } },
    { id: 's7-lead2', pedagogy: 'P3', label: { zh: '2x²+2y² 陷阱', en: '2x²+2y² Trap' }, vals: { phase: 'general', D: -8, E: 12, F: -10, leadCoeff: 2 } },
    { id: 's7-vert-tangent', pedagogy: 'P4', label: { zh: '垂直切線 x=5', en: 'Vert. Tangent x=5' }, vals: { phase: 'line', lineKind: 'vertical', xVert: 5 } },
    { id: 's7-chord-2017', pedagogy: 'P6', label: { zh: '弦垂平線過圓心 (2017)', en: 'Chord ⊥ Centre (2017)' }, vals: { phase: 'cross', crossKind: 'chord2017', chordAngA: 0.45, chordAngB: 2.35 } },
    { id: 's7-tangent-2024', pedagogy: 'P6', label: { zh: '外切線共圓 GU (2024)', en: 'Tangent Circum. GU (2024)' }, vals: { phase: 'cross', crossKind: 'tangent2024', extUx: 10, extUy: 4 } },
  ],
  init() {
    return {
      phase: 'general',
      D: -4, E: -6, F: -4, leadCoeff: 1,
      lineKind: 'slope', lineM: 1, lineB: 3, xVert: 5, showRoots: 1,
      crossKind: 'chord2017', chordAngA: 0.45, chordAngB: 2.35, extUx: 10, extUy: 4,
      kineticDemo: true,
      activePreset: null,
      mood: 'idle',
    };
  },
  beats: [
    { say: { zh: '一般式配方唔一定次次出圓！注意 [[r² > 0]]、= 0（點圓）同 < 0（虛圓），仲有 2x²+2y² 陷阱！', en: 'Watch [[r² > 0]] (circle), r² = 0 (point circle), r² < 0 (empty), and leading coeff k!' }, dur: 999, ctrl: 'def', wait: 'circleGoal', mood: 'think' },
    { say: { zh: '拖動直線 y = mx + b 或按「✨ 一鍵解析相切 (Δ=0)」，睇 Δ 同圓心距離 d 點樣同步！', en: 'Drag y = mx + b or click Analytic Tangent (Δ=0) and compare Δ with d vs r!' }, dur: 999, ctrl: 'lineCtrl', wait: 'tangent', set: { phase: 'line', lineKind: 'slope', lineM: 1, lineB: 3 }, mood: 'think' },
    { say: { zh: '代入聯立 x² + (x+1)² = 25 ⇒ (3, 4) 同 (−4, −3)，同序幕一脈相承！', en: 'Substituting y = x + 1 yields (3, 4) and (−4, −3) — the same intersection idea!' }, dur: 4.2, set: { lineKind: 'slope', lineM: 1, lineB: 1, mood: 'happy' } },
  ],
  ints: {
    circleGoal: {
      goal: (st) => {
        const c = M.analyzeGeneralCircle(st.D, st.E, st.F, st.leadCoeff);
        return c.status === 'real_circle' && Math.abs(c.h - 3) < 0.05 && Math.abs(c.k - 4) < 0.05 && Math.abs(c.r - 5) < 0.05;
      },
      hint: { zh: '試砌圓心 (3, 4)、半徑 5（可先試點圓／虛圓／2x² 預設！）', en: 'Form centre (3, 4), radius 5 (or explore point/empty/2x² presets!)' },
      doneSay: { zh: '配方完成：(x − 3)² + (y − 4)² = 25。圓心 (3, 4)、半徑 5。', en: 'Completed square: (x − 3)² + (y − 4)² = 25, centre (3, 4), r = 5.' },
      doneDur: 4.2,
    },
    tangent: {
      goal: (st) => {
        const L = st.lineKind === 'vertical' ? M.verticalLine(st.xVert) : M.lineGeneralFromSlopeIntercept(st.lineM ?? 1, st.lineB);
        const res = M.intersectCircleGeneralLine({ h: 0, k: 0, r: 5 }, L);
        return res.relation === 'tangent';
      },
      hint: { zh: '拖直線（或按一鍵解析相切）令直線與圓只有 1 個切點', en: 'Move line (or click Analytic Tangent) for Δ = 0 & d = r' },
      doneSay: { zh: '相切！Δ = 0 且圓心距離 d = r = 5，半徑 ⊥ 切線。', en: 'Tangent! Δ = 0 and distance d = r = 5 (radius ⊥ tangent).' },
      doneDur: 4.0,
    },
  },
  buildLabControls(api) {
    if (api.st.phase === 'cross') return S7.ctrls.crossCtrl(api);
    return api.st.phase === 'line' ? S7.ctrls.lineCtrl(api) : S7.ctrls.def(api);
  },
  ctrls: {
    def(api) {
      const st = api.st;
      S7._lineSlider = null;
      S7._lineSliders = null;
      S7._crossSliders = null;
      S7._syncKineticSliders = null;
      S7._clearKineticSliderLive = null;
      const mk = (k, min, max) => sliderCtrl({ key: k,label: k, min, max, step: 1, value: st[k], onInput: (v) => { st[k] = v; api.explore(); api.check(); } });
      const leadGroup = el(
        'div', { cls: 'seg-group' },
        [0, 1, 2, 3].map((k) =>
          el('button', {
            cls: 'seg' + ((st.leadCoeff ?? 1) === k ? ' on' : ''),
            text: `k=${k}`,
            onclick: () => { st.leadCoeff = k; api.explore(); api.check(); api.refresh(); },
          })
        )
      );
      const kBtn = makeKineticToggle(S7, 'btn-s7-kinetic', api);
      return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, mk('D', -10, 4).wrap, mk('E', -10, 12).wrap, mk('F', -10, 30).wrap, leadGroup, kBtn));
    },
    lineCtrl(api) {
      const lang = api.lang;
      const st = api.st;
      const m = st.lineM ?? 1;
      const stopKinetic = () => {
        st.kineticDemo = false;
        S7._syncKineticBtn?.();
        S7._clearKineticSliderLive?.(null);
      };
      const snapBtn = choiceBtn(lang === 'en' ? '✨ Analytic Tangent (Δ=0)' : '✨ 一鍵解析相切 (Δ=0)', () => {
        stopKinetic();
        if (st.lineKind === 'vertical') {
          const tan = M.solveCircleLineTangent(0, 0, 5, 'vertical', st.xVert, (st.xVert ?? 5) >= 0 ? 1 : -1);
          if (tan.valid) st.xVert = tan.xVert;
        } else {
          const liveM = st.lineM ?? 1;
          const tan = M.solveCircleLineTangent(0, 0, 5, 'slope', liveM, (st.lineB ?? 3) >= 0 ? 1 : -1);
          if (tan.valid) st.lineB = tan.lineB;
        }
        api.explore();
        api.check();
        api.refresh();
      }, { color: 'var(--amber)' });
      const kBtn = makeKineticToggle(S7, 'btn-s7-kinetic', api);

      if (st.lineKind === 'vertical') {
        const s = sliderCtrl({
          key: 'xVert',label: 'x₀', min: -7.5, max: 7.5, step: 0.05, value: st.xVert, hardMin: -30, hardMax: 30,
          onInput: (v) => { st.xVert = v; stopKinetic(); api.explore(); api.check(); },
        });
        S7._lineSlider = s;
        S7._lineSliders = { xVert: s };
        S7._crossSliders = null;
        S7._clearKineticSliderLive = (restoreSt) => {
          s.setKineticLive(false);
          if (restoreSt && s.input.isConnected) s.set(restoreSt.xVert, { expand: true });
        };
        S7._syncKineticSliders = (pose, curSt) => {
          const active = Boolean(curSt && curSt.kineticDemo !== false && pose?.valid && pose.phase === 'line' && Number.isFinite(pose.xVert));
          if (active && s.input.isConnected) s.setKineticLive(true, pose.xVert, { expand: true });
          else s.setKineticLive(false);
        };
        return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, s.wrap, snapBtn, kBtn));
      }
      const bLim = Math.max(16, Math.ceil(5 * Math.hypot(1, m) + 2));
      const sB = sliderCtrl({
        key: 'lineB',label: 'b (截距)', min: -bLim, max: bLim, step: 0.05, value: st.lineB, hardMin: -40, hardMax: 40,
        onInput: (v) => { st.lineB = v; stopKinetic(); api.explore(); api.check(); },
      });
      const sM = sliderCtrl({
        key: 'lineM',label: 'm (斜率)', min: -3, max: 3, step: 0.25, value: m, hardMin: -10, hardMax: 10,
        onInput: (v) => {
          const pose = S7._lastKineticPose;
          if (st.kineticDemo !== false && pose?.phase === 'line' && Number.isFinite(pose.lineB)) {
            st.lineB = Math.round(pose.lineB * 100) / 100;
            if (sB.input.isConnected) sB.set(st.lineB, { expand: true });
          }
          const nextLim = Math.max(16, Math.ceil(5 * Math.hypot(1, v) + 2));
          sB.setBounds(
            Math.min(Number(sB.input.min), -nextLim),
            Math.max(Number(sB.input.max), nextLim),
            { value: st.lineB }
          );
          st.lineM = v;
          stopKinetic();
          api.explore();
          api.check();
        },
      });
      S7._lineSlider = sB;
      S7._lineSliders = { b: sB, m: sM };
      S7._crossSliders = null;
      S7._clearKineticSliderLive = (restoreSt) => {
        sB.setKineticLive(false);
        if (restoreSt && sB.input.isConnected) sB.set(restoreSt.lineB, { expand: true });
      };
      S7._syncKineticSliders = (pose, curSt) => {
        const active = Boolean(curSt && curSt.kineticDemo !== false && pose?.valid && pose.phase === 'line' && Number.isFinite(pose.lineB));
        if (active && sB.input.isConnected) sB.setKineticLive(true, pose.lineB, { expand: true });
        else sB.setKineticLive(false);
      };
      return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, sB.wrap, sM.wrap, snapBtn, kBtn));
    },
    crossCtrl(api) {
      const lang = api.lang;
      const st = api.st;
      const stopKinetic = () => {
        st.kineticDemo = false;
        S7._syncKineticBtn?.();
        S7._clearKineticSliderLive?.(null);
      };
      const kind = st.crossKind === 'tangent2024' ? 'tangent2024' : 'chord2017';
      const switchGroup = el('div', { cls: 'seg-group' }, [
        el('button', {
          cls: 'seg' + (kind === 'chord2017' ? ' on' : ''),
          text: lang === 'en' ? 'Chord ⊥ (2017)' : '弦垂平線 (2017)',
          onclick: () => { st.crossKind = 'chord2017'; st.activePreset = 's7-chord-2017'; api.explore(); api.refresh(); },
        }),
        el('button', {
          cls: 'seg' + (kind === 'tangent2024' ? ' on' : ''),
          text: lang === 'en' ? 'Tangent ⊙ (2024)' : '外切線共圓 (2024)',
          onclick: () => { st.crossKind = 'tangent2024'; st.activePreset = 's7-tangent-2024'; api.explore(); api.refresh(); },
        }),
      ]);
      const kBtn = makeKineticToggle(S7, 'btn-s7-kinetic', api);
      S7._lineSlider = null;
      S7._lineSliders = null;
      if (kind === 'chord2017') {
        const norm2pi = (a) => Math.min(6.28, Math.round((((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) * 20) / 20);
        const guardChordAng = (v, other) => {
          const rawDiff = Math.abs(v - other) % (Math.PI * 2);
          const circDiff = Math.min(rawDiff, Math.PI * 2 - rawDiff);
          if (circDiff >= 0.15) return v;
          const up = v + 0.15;
          const dn = v - 0.15;
          return up <= 6.28 ? Math.round(up * 100) / 100 : Math.max(0, Math.round(dn * 100) / 100);
        };
        let sA, sB;
        sA = sliderCtrl({
          key: 'chordAngA',label: 'θ_A', min: 0, max: 6.28, step: 0.02, value: Math.min(6.28, st.chordAngA ?? 0.45),
          onInput: (v) => {
            const pose = S7._lastKineticPose;
            if (st.kineticDemo !== false && pose?.valid && Number.isFinite(pose.angB)) {
              st.chordAngB = norm2pi(pose.angB);
              if (sB.input.isConnected) sB.set(st.chordAngB);
            }
            const nextA = guardChordAng(v, st.chordAngB ?? 2.35);
            st.chordAngA = nextA;
            if (nextA !== v && sA.input.isConnected) sA.set(nextA);
            stopKinetic();
            api.explore();
          },
        });
        sB = sliderCtrl({
          key: 'chordAngB',label: 'θ_B', min: 0, max: 6.28, step: 0.02, value: Math.min(6.28, st.chordAngB ?? 2.35),
          onInput: (v) => {
            const pose = S7._lastKineticPose;
            if (st.kineticDemo !== false && pose?.valid && Number.isFinite(pose.angA)) {
              st.chordAngA = norm2pi(pose.angA);
              if (sA.input.isConnected) sA.set(st.chordAngA);
            }
            const nextB = guardChordAng(v, st.chordAngA ?? 0.45);
            st.chordAngB = nextB;
            if (nextB !== v && sB.input.isConnected) sB.set(nextB);
            stopKinetic();
            api.explore();
          },
        });
        S7._crossSliders = { angA: sA, angB: sB };
        S7._clearKineticSliderLive = (restoreSt) => {
          sA.setKineticLive(false);
          sB.setKineticLive(false);
          if (restoreSt) {
            if (sA.input.isConnected) sA.set(Math.min(6.28, restoreSt.chordAngA ?? 0.45));
            if (sB.input.isConnected) sB.set(Math.min(6.28, restoreSt.chordAngB ?? 2.35));
          }
        };
        S7._syncKineticSliders = (pose, curSt) => {
          const active = Boolean(curSt && curSt.kineticDemo !== false && pose?.valid && Number.isFinite(pose.angA) && Number.isFinite(pose.angB));
          if (active) {
            const nA = Math.min(6.28, ((pose.angA % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
            const nB = Math.min(6.28, ((pose.angB % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
            if (sA.input.isConnected) sA.setKineticLive(true, nA);
            if (sB.input.isConnected) sB.setKineticLive(true, nB);
          } else {
            sA.setKineticLive(false);
            sB.setKineticLive(false);
          }
        };
        return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, switchGroup, sA.wrap, sB.wrap, kBtn));
      }
      let sUx, sUy;
      sUx = sliderCtrl({
        key: 'extUx',label: 'U.x', min: -10, max: 14, step: 0.1, value: st.extUx ?? 10, hardMin: -40, hardMax: 40,
        onInput: (v) => {
          const pose = S7._lastKineticPose;
          if (st.kineticDemo !== false && pose?.valid && pose.U && Number.isFinite(pose.U.y)) {
            st.extUy = Math.round(pose.U.y * 10) / 10;
            if (sUy.input.isConnected) sUy.set(st.extUy, { expand: true });
          }
          st.extUx = v;
          stopKinetic();
          api.explore();
        },
      });
      sUy = sliderCtrl({
        key: 'extUy',label: 'U.y', min: -12, max: 10, step: 0.1, value: st.extUy ?? 4, hardMin: -40, hardMax: 40,
        onInput: (v) => {
          const pose = S7._lastKineticPose;
          if (st.kineticDemo !== false && pose?.valid && pose.U && Number.isFinite(pose.U.x)) {
            st.extUx = Math.round(pose.U.x * 10) / 10;
            if (sUx.input.isConnected) sUx.set(st.extUx, { expand: true });
          }
          st.extUy = v;
          stopKinetic();
          api.explore();
        },
      });
      const resetU = choiceBtn('U(10, 4)', () => {
        st.extUx = 10; st.extUy = 4; st.activePreset = 's7-tangent-2024';
        stopKinetic();
        if (sUx.input.isConnected) sUx.set(10, { expand: true });
        if (sUy.input.isConnected) sUy.set(4, { expand: true });
        api.explore();
      }, { color: 'var(--amber)' });
      S7._crossSliders = { ux: sUx, uy: sUy };
      S7._clearKineticSliderLive = (restoreSt) => {
        sUx.setKineticLive(false);
        sUy.setKineticLive(false);
        if (restoreSt) {
          if (sUx.input.isConnected) sUx.set(restoreSt.extUx ?? 10, { expand: true });
          if (sUy.input.isConnected) sUy.set(restoreSt.extUy ?? 4, { expand: true });
        }
      };
      S7._syncKineticSliders = (pose, curSt) => {
        const active = Boolean(curSt && curSt.kineticDemo !== false && pose?.valid && pose.U && Number.isFinite(pose.U.x) && Number.isFinite(pose.U.y));
        if (active) {
          if (sUx.input.isConnected) sUx.setKineticLive(true, pose.U.x, { expand: true });
          if (sUy.input.isConnected) sUy.setKineticLive(true, pose.U.y, { expand: true });
        } else {
          sUx.setKineticLive(false);
          sUy.setKineticLive(false);
        }
      };
      return el('div', { cls: 'ctrl-stack' }, el('div', { cls: 'row' }, switchGroup, sUx.wrap, sUy.wrap, resetU, kBtn));
    },
  },
  hit(px, py) {
    const p = this._p, st = this._st;
    if (!p || !st) return null;
    if (st.phase === 'cross') {
      if (!this._handles) return null;
      for (const h of this._handles) {
        if (Math.hypot(px - h.x, py - h.y) < 30) return { id: h.id };
      }
      return null;
    }
    if (st.phase !== 'line') return null;
    const wx = p.invX(px), wy = p.invY(py);
    const kp = this._lastKineticPose?.phase === 'line' ? this._lastKineticPose : null;
    const m = kp ? (kp.lineM ?? 1) : (st.lineM ?? 1);
    const xRef = kp ? kp.xVert : st.xVert;
    const bRef = kp ? kp.lineB : st.lineB;
    const dpx = st.lineKind === 'vertical'
      ? Math.abs(wx - xRef) * p.sx
      : (Math.abs(wy - m * wx - bRef) / Math.hypot(1, m)) * p.sx;
    return dpx < 30 ? { id: 'line' } : null;
  },
  drag(id, px, py) {
    const p = this._p, st = this._st;
    if (!p || !st) return;
    st.kineticDemo = false;
    if (typeof S7._syncKineticBtn === 'function') S7._syncKineticBtn();
    S7._clearKineticSliderLive?.(null);
    const wx = p.invX(px), wy = p.invY(py);
    if (st.phase === 'cross') {
      if (st.crossKind === 'tangent2024') {
        const minX = Math.min(-10, p.x0 + 0.4);
        const maxX = Math.max(14, p.x1 - 0.4);
        const minY = Math.min(-12, p.y0 + 0.4);
        const maxY = Math.max(10, p.y1 - 0.4);
        const ux = Math.max(minX, Math.min(maxX, Math.round(wx * 2) / 2));
        const uy = Math.max(minY, Math.min(maxY, Math.round(wy * 2) / 2));
        st.extUx = ux;
        st.extUy = uy;
        if (S7._crossSliders?.ux?.input?.isConnected) S7._crossSliders.ux.set(ux, { expand: true });
        if (S7._crossSliders?.uy?.input?.isConnected) S7._crossSliders.uy.set(uy, { expand: true });
      } else {
        let ang = Math.atan2(wy - 2, wx - 3);
        if (ang < 0) ang += Math.PI * 2;
        let snapped = Math.round(ang * 20) / 20;
        if (snapped >= 6.28) snapped = 0;
        const other = id === 'A' ? (st.chordAngB ?? 2.35) : (st.chordAngA ?? 0.45);
        const rawDiff = Math.abs(snapped - other) % (Math.PI * 2);
        const circDiff = Math.min(rawDiff, Math.PI * 2 - rawDiff);
        if (circDiff > 0.15) {
          if (id === 'A') {
            st.chordAngA = snapped;
            if (S7._crossSliders?.angA?.input?.isConnected) S7._crossSliders.angA.set(snapped);
          } else {
            st.chordAngB = snapped;
            if (S7._crossSliders?.angB?.input?.isConnected) S7._crossSliders.angB.set(snapped);
          }
        }
      }
      return;
    }
    const m = st.lineM ?? 1;
    if (st.lineKind === 'vertical') {
      const minV = Math.min(-7.5, p.x0 + 0.3);
      const maxV = Math.max(7.5, p.x1 - 0.3);
      let x0 = Math.max(minV, Math.min(maxV, wx));
      if (Math.abs(Math.abs(x0) - 5) < 0.25) x0 = x0 >= 0 ? 5 : -5;
      st.xVert = Math.round(x0 * 100) / 100;
      if (this._lineSlider && this._lineSlider.input.isConnected) this._lineSlider.set(st.xVert, { expand: true });
    } else {
      const bLim = Math.max(16, Math.ceil(5 * Math.hypot(1, m) + 2));
      const viewBLim = Math.max(bLim, Math.ceil(Math.max(Math.abs(p.y0), Math.abs(p.y1)) + Math.abs(m) * Math.max(Math.abs(p.x0), Math.abs(p.x1))));
      let b = Math.max(-Math.min(40, viewBLim), Math.min(Math.min(40, viewBLim), wy - m * wx));
      const bTan = 5 * Math.hypot(1, m);
      if (Math.abs(Math.abs(b) - bTan) < 0.35) b = (b >= 0 ? 1 : -1) * bTan;
      st.lineB = Math.round(b * 1000) / 1000;
      if (this._lineSlider && this._lineSlider.input.isConnected) this._lineSlider.set(st.lineB, { expand: true });
    }
  },
  getTelemetry(st, lang, opts = {}) {
    const ds = opts.demoState || null;
    if (st.phase === 'cross') {
      if (st.crossKind === 'tangent2024') {
        const G = { h: 3, k: -5, r: Math.sqrt(65) };
        const U = (ds?.phase === 'cross' && ds.crossKind === 'tangent2024' && ds.valid)
          ? ds.U
          : { x: st.extUx ?? 10, y: st.extUy ?? 4 };
        const tan = (ds?.phase === 'cross' && ds.crossKind === 'tangent2024' && ds.valid)
          ? ds.tan
          : M.solveExternalTangents(G, U);
        if (!tan.valid) {
          return [
            { t: 'x² + y² − 6x + 10y − 31 = 0 · G(3, −5)', color: PAL.cyan, size: 13, bold: true, mono: true },
            { t: lang === 'en' ? `U(${fmtN(U.x)}, ${fmtN(U.y)}) inside/on circle (d=${fmtN(tan.d)} ≤ r)` : `U(${fmtN(U.x)}, ${fmtN(U.y)}) 在圓內或圓上 (d=${fmtN(tan.d)} ≤ r)`, color: PAL.pink, size: 13, bold: true },
          ];
        }
        return [
          { t: 'x² + y² − 6x + 10y − 31 = 0 · G(3, −5), r=√65', color: PAL.cyan, size: 12.5, bold: true, mono: true },
          { t: `U(${fmtN(U.x)}, ${fmtN(U.y)}) · GU=${fmtN(tan.d)} · R_⊙=${fmtN(tan.circumRadius)}`, color: PAL.green, size: 13, bold: true, mono: true },
          { t: lang === 'en' ? `Concyclic UVWG Area = ${fmtN(tan.circumArea)} ${tan.circumArea > 100 ? '> 100 ✓' : '≤ 100'}` : `共圓 UVWG 面積 = ${fmtN(tan.circumArea)} ${tan.circumArea > 100 ? '> 100 ✓' : '≤ 100'}`, color: tan.circumArea > 100 ? PAL.amber : PAL.pink, size: 13, bold: true, mono: true },
        ];
      }
      const dsCh = (ds?.phase === 'cross' && ds.crossKind === 'chord2017' && ds.valid) ? ds : null;
      const G = { x: 3, y: 2 };
      const r = 10;
      const aA = st.chordAngA ?? 0.45, aB = st.chordAngB ?? 2.35;
      const A = dsCh ? dsCh.A : { x: G.x + r * Math.cos(aA), y: G.y + r * Math.sin(aA) };
      const B = dsCh ? dsCh.B : { x: G.x + r * Math.cos(aB), y: G.y + r * Math.sin(aB) };
      const ev = dsCh ? dsCh.ev : M.evaluateLocus('bisector', G, { A, B });
      const bisRed = ev.line ? M.reduceLinearCoeffs(ev.line.A, ev.line.B, ev.line.C) : null;
      const bisLbl = bisRed ? M.formatLinearGeneral(bisRed.A, bisRed.B, bisRed.C, { dp: 2 }) : '—';
      return [
        { t: 'x² + y² − 6x − 4y − 87 = 0 · G(3, 2), r = 10', color: PAL.cyan, size: 12.5, bold: true, mono: true },
        { t: `${lang === 'en' ? 'Chord' : '弦長'} AB = ${fmtN(Math.hypot(B.x - A.x, B.y - A.y))} · ⊥: ${bisLbl}`, color: PAL.pink, size: 12.5, bold: true, mono: true },
        { t: lang === 'en' ? '⊥ Bisector of chord ALWAYS passes G(3, 2) ✓' : '弦的垂直平分線必通過圓心 G(3, 2) ✓', color: PAL.green, size: 13, bold: true },
      ];
    }
    if (st.phase === 'general') {
      const c = M.analyzeGeneralCircle(st.D, st.E, st.F, st.leadCoeff);
      const statusText =
        c.status === 'invalid'
          ? (lang === 'en' ? 'Invalid coeff k = 0 (not a quadratic circle!)' : '二次項係數 k = 0：並非圓方程！')
          : c.status === 'real_circle'
            ? (lang === 'en' ? `Real Circle: Centre (${fmtN(c.h)}, ${fmtN(c.k)}), r = ${fmtN(c.r)}` : `實圓：圓心 (${fmtN(c.h)}, ${fmtN(c.k)})，r = ${fmtN(c.r)}`)
            : c.status === 'point_circle'
              ? (lang === 'en' ? `Point Circle (r²=0): single point (${fmtN(c.h)}, ${fmtN(c.k)})` : `點圓 (r² = 0)：退化為單一點 (${fmtN(c.h)}, ${fmtN(c.k)})`)
              : (lang === 'en' ? 'No Real Locus (r² < 0): Empty!' : '虛圓 (r² < 0)：平面上無實數點！');
      const col = c.status === 'real_circle' ? PAL.green : c.status === 'point_circle' ? PAL.amber : PAL.pink;
      return [
        { t: M.formatGeneralCircle(st.leadCoeff, st.D, st.E, st.F), color: PAL.cyan, size: 13.5, bold: true, mono: true },
        c.status === 'invalid'
          ? { t: lang === 'en' ? 'Requires non-zero x² + y² term' : '需要非零 x² + y² 係數', color: col, size: 13.5, bold: true }
          : st.leadCoeff !== 1 ? { t: `÷ ${fmtN(st.leadCoeff)}: d=${fmtN(c.d)}, e=${fmtN(c.e)}, f=${fmtN(c.f)}`, color: PAL.amber, size: 13, bold: true, mono: true } : { t: `r² = (d²+e²)/4 − f = ${fmtN(c.rSquared)}`, color: col, size: 14, bold: true, mono: true },
        { t: statusText, color: col, size: 13.5, bold: true },
      ];
    }
    const dsLn = (ds?.phase === 'line' && ds.valid) ? ds : null;
    const m = dsLn ? (dsLn.lineM ?? 1) : (st.lineM ?? 1);
    const xVal = dsLn ? dsLn.xVert : st.xVert;
    const bVal = dsLn ? dsLn.lineB : st.lineB;
    const L = dsLn ? dsLn.L : (st.lineKind === 'vertical' ? M.verticalLine(xVal) : M.lineGeneralFromSlopeIntercept(m, bVal));
    const res = dsLn ? dsLn.res : M.intersectCircleGeneralLine({ h: 0, k: 0, r: 5 }, L);
    const col = res.relation === 'secant' ? PAL.green : res.relation === 'tangent' ? PAL.amber : PAL.pink;
    const relLabel = res.relation === 'secant'
      ? (lang === 'en' ? 'secant' : '割線 / 相交')
      : res.relation === 'tangent'
        ? (lang === 'en' ? 'tangent' : '切線 / 相切')
        : (lang === 'en' ? 'external' : '外離 / 不相交');
    return [
      { t: 'x² + y² = 25 (r = 5)', color: PAL.cyan, size: 14, bold: true, mono: true },
      { t: st.lineKind === 'vertical' ? `L: x = ${fmtN(xVal)}` : `L: ${M.formatSlopeIntercept(m, bVal)}`, color: PAL.pink, size: 14, bold: true, mono: true },
      { t: `d = ${fmtN(res.d)} vs r = 5  |  Δ ${res.discriminant > 0 ? '> 0' : res.discriminant === 0 ? '= 0' : '< 0'}`, color: col, size: 13.5, bold: true, mono: true },
      { t: `${res.points.length} ${lang === 'en' ? 'intersections' : '個交點'} (${relLabel})`, color: col, size: 13, bold: true },
    ];
  },
  getContentBounds(st) {
    if (st.phase === 'cross') {
      if (st.crossKind === 'tangent2024') {
        const G = { h: 3, k: -5, r: Math.sqrt(65) };
        const U = { x: st.extUx ?? 10, y: st.extUy ?? 4 };
        let x0 = Math.min(G.h - G.r, U.x - 1), x1 = Math.max(G.h + G.r, U.x + 1);
        let y0 = Math.min(G.k - G.r, U.y - 1), y1 = Math.max(G.k + G.r, U.y + 1);
        const tan = M.solveExternalTangents(G, U);
        if (tan.valid && Number.isFinite(tan.circumRadius)) {
          const cr = Math.min(40, tan.circumRadius);
          x0 = Math.min(x0, tan.circumCenter.x - cr);
          x1 = Math.max(x1, tan.circumCenter.x + cr);
          y0 = Math.min(y0, tan.circumCenter.y - cr);
          y1 = Math.max(y1, tan.circumCenter.y + cr);
        }
        return { x0: Math.max(-50, x0), x1: Math.min(50, x1), y0: Math.max(-50, y0), y1: Math.min(50, y1) };
      }
      return { x0: -7, x1: 13, y0: -8, y1: 12 };
    }
    if (st.phase === 'general') {
      const ci = M.analyzeGeneralCircle(st.D, st.E, st.F, st.leadCoeff);
      if (ci.status === 'real_circle' && Number.isFinite(ci.r)) {
        const r = Math.max(1, Math.min(40, ci.r));
        return { x0: ci.h - r, x1: ci.h + r, y0: ci.k - r, y1: ci.k + r };
      }
      if (ci.status === 'point_circle' && Number.isFinite(ci.h) && Number.isFinite(ci.k)) {
        return { x0: ci.h - 4, x1: ci.h + 4, y0: ci.k - 4, y1: ci.k + 4 };
      }
      return { x0: -8, x1: 12, y0: -8, y1: 12 };
    }
    const m = st.lineM ?? 1;
    const L = st.lineKind === 'vertical' ? M.verticalLine(st.xVert) : M.lineGeneralFromSlopeIntercept(m, st.lineB);
    const res = M.intersectCircleGeneralLine({ h: 0, k: 0, r: 5 }, L);
    let x0 = -8, x1 = 8, y0 = -8, y1 = 8;
    if (res.foot && Number.isFinite(res.foot.x) && Number.isFinite(res.foot.y)) {
      x0 = Math.min(x0, Math.max(-40, res.foot.x - 1));
      x1 = Math.max(x1, Math.min(40, res.foot.x + 1));
      y0 = Math.min(y0, Math.max(-40, res.foot.y - 1));
      y1 = Math.max(y1, Math.min(40, res.foot.y + 1));
    }
    for (const pt of res.points) {
      x0 = Math.min(x0, Math.max(-40, pt.x - 1));
      x1 = Math.max(x1, Math.min(40, pt.x + 1));
      y0 = Math.min(y0, Math.max(-40, pt.y - 1));
      y1 = Math.max(y1, Math.min(40, pt.y + 1));
    }
    return { x0, x1, y0, y1 };
  },
  render(c, W, H, st, _time, lang, opts = {}) {
    bg(c, W, H, { time: _time, reducedMotion: opts.reducedMotion });
    this._st = st;
    this._handles = [];
    this._lastKineticPose = null;
    const compact = W < 860;
    const hideInfo = opts.showInfo === false;
    const loopT = opts.loopFrac ?? 0;
    const isKinetic =
      st.kineticDemo !== false &&
      !opts.reducedMotion &&
      !opts.teacherMode &&
      !opts.isUserDraggingMath &&
      (opts.playing !== false || loopT > 0.001 || Boolean(opts.isScrubbing));

    if (st.phase === 'cross') {
      if (st.crossKind === 'tangent2024') {
        const p = (this._p = new Plot(c, W, H, -10, 18, -16, 16.5, { square: true, reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
        p.grid(14, 14).axes({ stepX: 4, stepY: 4 });
        const G = { h: 3, k: -5, r: Math.sqrt(65) };
        const pose = isKinetic ? M.sampleCircleKineticPose('cross', { crossKind: 'tangent2024', extUx: st.extUx, extUy: st.extUy }, loopT) : null;
        if (pose?.valid) this._lastKineticPose = pose;
        const U = (pose?.valid ? pose.U : { x: st.extUx ?? 10, y: st.extUy ?? 4 });
        const tan = (pose?.valid ? pose.tan : M.solveExternalTangents(G, U));
        p.arc(G.h, G.k, G.r, PAL.cyan, { w: 2.8, glow: pose?.valid ? 8 : 10 });
        p.dot(G.h, G.k, PAL.amber, 6, { label: 'G(3,−5)', dx: -10, dy: 16, align: 'right' });
        if (tan.valid) {
          p.arc(tan.circumCenter.x, tan.circumCenter.y, tan.circumRadius, PAL.gold, { dash: [7, 5], w: pose?.valid ? 2.3 : 2, glow: pose?.valid ? 10 : 6 });
          p.seg(G.h, G.k, U.x, U.y, PAL.pink, { dash: [5, 5], w: 1.8 });
          p.seg(U.x, U.y, tan.V.x, tan.V.y, pose?.valid ? PAL.blue : PAL.green, { w: pose?.valid ? 2.7 : 2.2, glow: pose?.valid ? 10 : 0 });
          p.seg(U.x, U.y, tan.W.x, tan.W.y, pose?.valid ? PAL.blue : PAL.green, { w: pose?.valid ? 2.7 : 2.2, glow: pose?.valid ? 10 : 0 });
          p.seg(G.h, G.k, tan.V.x, tan.V.y, 'rgba(255,213,138,.52)', { dash: [4, 4], w: 1.5 });
          p.seg(G.h, G.k, tan.W.x, tan.W.y, 'rgba(255,213,138,.52)', { dash: [4, 4], w: 1.5 });
          const uVec = (dx, dy) => {
            const len = Math.hypot(dx, dy) || 1;
            return { x: dx / len, y: dy / len };
          };
          p.rightAngle(tan.V.x, tan.V.y, uVec(G.h - tan.V.x, G.k - tan.V.y), uVec(U.x - tan.V.x, U.y - tan.V.y), PAL.gold, 0.95);
          p.rightAngle(tan.W.x, tan.W.y, uVec(G.h - tan.W.x, G.k - tan.W.y), uVec(U.x - tan.W.x, U.y - tan.W.y), PAL.gold, 0.95);
          p.tick(U.x, U.y, tan.V.x, tan.V.y, 2, PAL.gold);
          p.tick(U.x, U.y, tan.W.x, tan.W.y, 2, PAL.gold);
          const vRad = uVec(tan.V.x - G.h, tan.V.y - G.k);
          const wRad = uVec(tan.W.x - G.h, tan.W.y - G.k);
          p.dot(tan.V.x, tan.V.y, PAL.cyan, 5.5, {
            label: 'V',
            dx: Math.round(vRad.x * 18),
            dy: Math.round(-vRad.y * 18),
            align: vRad.x >= 0 ? 'left' : 'right',
          });
          p.dot(tan.W.x, tan.W.y, PAL.cyan, 5.5, {
            label: 'W',
            dx: Math.round(wRad.x * 18),
            dy: Math.round(-wRad.y * 18) + (tan.W.y < U.y ? 8 : 0),
            align: wRad.x >= 0 ? 'left' : 'right',
          });
        } else {
          txt(c, lang === 'en' ? 'Drag U outside the circle to draw tangents UV & UW' : '將 U 拖到圓外以形成兩條切線 UV 及 UW', p.a.x + p.a.w / 2, Math.max(54, p.a.y - 12), { size: 12, color: PAL.pink, align: 'center', bold: true, pill: true });
        }
        const uDir = { x: U.x - G.h, y: U.y - G.k };
        const uAlign = uDir.x >= 0 ? 'left' : 'right';
        const uDx = uDir.x >= 0 ? 11 : -11;
        const uDy = uDir.y >= 0 ? -8 : 15;
        if (pose?.valid) {
          p.kineticDot(U.x, U.y, { r: 7.5, label: `U(${fmtN(U.x)},${fmtN(U.y)})`, dx: uDx, dy: uDy, align: uAlign });
          drawConditionPill(c, lang === 'en' ? '∠GVU = ∠GWU = 90° · Concyclic UVWG' : '∠GVU = ∠GWU = 90° · U, V, W, G 共圓', p.a, { compact, size: compact ? 12.5 : 15.5 });
        } else {
          p.dot(U.x, U.y, tan.valid ? PAL.green : PAL.pink, 7.5, { label: `U(${fmtN(U.x)},${fmtN(U.y)})`, dx: uDx, dy: uDy, align: uAlign, glow: 14 });
        }
        this._handles = [{ id: 'U', x: p.X(U.x), y: p.Y(U.y) }];
        this._syncKineticSliders?.(pose, st);
        panelR(c, W, 80, this.getTelemetry(st, lang, { demoState: pose }), { hidden: hideInfo });
        return;
      }

      const p = (this._p = new Plot(c, W, H, -9, 15, -10, 21, { square: true, reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
      p.grid(12, 12).axes({ stepX: 4, stepY: 4 });
      const G = { x: 3, y: 2 };
      const r = 10;
      const pose = isKinetic ? M.sampleCircleKineticPose('cross', { crossKind: 'chord2017', chordAngA: st.chordAngA, chordAngB: st.chordAngB }, loopT) : null;
      if (pose?.valid) this._lastKineticPose = pose;
      const aA = pose?.valid ? pose.angA : (st.chordAngA ?? 0.45);
      const aB = pose?.valid ? pose.angB : (st.chordAngB ?? 2.35);
      const A = pose?.valid ? pose.A : { x: G.x + r * Math.cos(aA), y: G.y + r * Math.sin(aA) };
      const B = pose?.valid ? pose.B : { x: G.x + r * Math.cos(aB), y: G.y + r * Math.sin(aB) };
      const mid = pose?.valid ? pose.mid : { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
      const ev = pose?.valid ? pose.ev : M.evaluateLocus('bisector', G, { A, B });
      p.arc(G.x, G.y, r, pose?.valid ? PAL.gold : PAL.cyan, { w: 2.8, glow: pose?.valid ? 8 : 10 });
      p.seg(A.x, A.y, B.x, B.y, pose?.valid ? PAL.blue : PAL.amber, { w: pose?.valid ? 2.6 : 2.4, glow: pose?.valid ? 8 : 0 });
      p.tick(A.x, A.y, mid.x, mid.y, 1, PAL.gold);
      p.tick(B.x, B.y, mid.x, mid.y, 1, PAL.gold);
      if (ev.valid && ev.line) {
        p.generalLine(ev.line.A, ev.line.B, ev.line.C, pose?.valid ? PAL.gold : PAL.pink, { w: 2.5, dash: [6, 5], glow: pose?.valid ? 8 : 0 });
        if (pose?.valid) p.seg(mid.x, mid.y, G.x, G.y, PAL.green, { w: 2.2, glow: 10 });
        const lenAB = Math.hypot(B.x - A.x, B.y - A.y) || 1;
        const lenG = Math.hypot(G.x - mid.x, G.y - mid.y) || 1;
        p.rightAngle(mid.x, mid.y, { x: (B.x - A.x) / lenAB, y: (B.y - A.y) / lenAB }, { x: (G.x - mid.x) / lenG, y: (G.y - mid.y) / lenG }, pose?.valid ? PAL.green : PAL.pink, 0.9);
      }
      if (pose?.valid) {
        c.save();
        c.beginPath(); c.rect(p.a.x - 2, p.a.y - 2, p.a.w + 4, p.a.h + 4); c.clip();
        c.strokeStyle = PAL.green;
        c.lineWidth = 1.6;
        c.globalAlpha = 0.65;
        c.beginPath();
        c.arc(p.X(G.x), p.Y(G.y), 11 + Math.sin(_time * 4) * 2.8, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      // Push M label away from G so M and G never overlap
      const gmLen = Math.hypot(mid.x - G.x, mid.y - G.y) || 1;
      const mOutX = (mid.x - G.x) / gmLen;
      const mOutY = (mid.y - G.y) / gmLen;
      p.dot(mid.x, mid.y, PAL.amber, 4.5, {
        label: 'M',
        dx: Math.round(mOutX * 16),
        dy: Math.round(-mOutY * 16),
        align: mOutX >= 0 ? 'left' : 'right',
      });
      p.dot(G.x, G.y, PAL.green, 6.5, {
        label: 'G(3,2)',
        dx: Math.round(-mOutX * 14) || 8,
        dy: Math.round(mOutY * 18) || 14,
        align: -mOutX >= 0 ? 'left' : 'right',
        glow: 14,
      });
      if (pose?.valid) {
        p.kineticDot(A.x, A.y, { r: 7, label: 'A', dx: Math.round(Math.cos(aA) * 16), dy: Math.round(-Math.sin(aA) * 16), align: Math.cos(aA) >= 0 ? 'left' : 'right' });
        p.kineticDot(B.x, B.y, { r: 7, label: 'B', dx: Math.round(Math.cos(aB) * 16), dy: Math.round(-Math.sin(aB) * 16), align: Math.cos(aB) >= 0 ? 'left' : 'right' });
        drawConditionPill(c, lang === 'en' ? '⊥ Bisector of Chord AB → Centre G(3, 2) ✓' : '弦 AB 垂直平分線必過圓心 G(3, 2) ✓', p.a, { compact, size: compact ? 12.5 : 15.5 });
      } else {
        p.dot(A.x, A.y, PAL.cyan, 7, { label: 'A', dx: 10, dy: -10, glow: 12 });
        p.dot(B.x, B.y, PAL.cyan, 7, { label: 'B', dx: -14, dy: -10, glow: 12 });
      }
      this._handles = [
        { id: 'A', x: p.X(A.x), y: p.Y(A.y) },
        { id: 'B', x: p.X(B.x), y: p.Y(B.y) },
      ];
      this._syncKineticSliders?.(pose, st);
      panelR(c, W, 80, this.getTelemetry(st, lang, { demoState: pose }), { hidden: hideInfo });
      return;
    }
    if (st.phase === 'general') {
      const p = (this._p = new Plot(c, W, H, -8, 12, -8, 12, { square: true, reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
      p.grid(10, 10).axes({ stepX: 2, stepY: 2 });
      const ci = M.analyzeGeneralCircle(st.D, st.E, st.F, st.leadCoeff);
      const pose = isKinetic ? M.sampleCircleKineticPose('general', st, loopT) : null;
      if (pose?.valid) this._lastKineticPose = pose;
      if (ci.status === 'invalid') {
        txt(c, lang === 'en' ? 'k = 0: Linear equation (not a circle)' : 'k = 0：退化為直線（並非圓方程）', p.a.x + p.a.w / 2, p.a.y + 24, { size: 15, color: PAL.pink, align: 'center', bold: true, pill: true, clampRect: p.a });
      } else if (ci.status === 'real_circle') {
        if (pose?.valid && pose.status === 'real_circle') {
          p.arc(ci.h, ci.k, ci.r, 'rgba(255,213,138,.26)', { dash: [6, 6], w: 1.6, glow: 0 });
          p.arc(ci.h, ci.k, ci.r, PAL.gold, { startAngle: 0, sweepAngle: pose.sweepAngle, w: 3.2, glow: 10 });
          p.seg(ci.h, ci.k, pose.P.x, pose.P.y, PAL.blue, { w: 2.3, glow: 8 });
          p.kineticDot(pose.P.x, pose.P.y, { r: 7 });
          p.dot(ci.h, ci.k, PAL.gold, 6, { label: `(${fmtN(ci.h)}, ${fmtN(ci.k)}), r=${fmtN(ci.r)}`, dx: 8, dy: -14 });
          drawConditionPill(c, pose.conditionText, p.a, { compact });
        } else {
          p.arc(ci.h, ci.k, ci.r, PAL.cyan, { w: 3 });
          const ang = loopT * Math.PI * 2;
          const rx = ci.h + ci.r * Math.cos(ang), ry = ci.k + ci.r * Math.sin(ang);
          p.seg(ci.h, ci.k, rx, ry, PAL.green, { dash: [5, 5], w: 1.6 });
          p.pulseDot(rx, ry, 'rgba(52,211,153,.88)', 4.5, 12);
          p.dot(ci.h, ci.k, PAL.amber, 6, { label: `(${fmtN(ci.h)}, ${fmtN(ci.k)}), r=${fmtN(ci.r)}`, dx: 8, dy: -14 });
        }
      } else if (ci.status === 'point_circle') {
        if (pose?.valid) {
          c.save();
          c.beginPath(); c.rect(p.a.x - 2, p.a.y - 2, p.a.w + 4, p.a.h + 4); c.clip();
          c.strokeStyle = PAL.gold;
          c.lineWidth = 1.6;
          c.globalAlpha = 0.25 + 0.55 * (pose.pulse ?? 0.5);
          c.beginPath();
          c.arc(p.X(ci.h), p.Y(ci.k), 12 + 8 * (pose.pulse ?? 0.5), 0, Math.PI * 2);
          c.stroke();
          c.restore();
          drawConditionPill(c, lang === 'en' ? 'r² = 0 · Point Circle' : 'r² = 0 · 點圓（單一點）', p.a, { compact });
        }
        p.dot(ci.h, ci.k, PAL.amber, 8, { label: lang === 'en' ? `Point Circle (${fmtN(ci.h)}, ${fmtN(ci.k)})` : `點圓 (${fmtN(ci.h)}, ${fmtN(ci.k)})`, dx: 10, dy: -14, glow: 18 });
      } else {
        if (pose?.valid) drawConditionPill(c, lang === 'en' ? 'r² < 0 · No Real Locus' : 'r² < 0 · 虛圓（無實數軌跡）', p.a, { compact });
        txt(c, lang === 'en' ? 'r² < 0: No Real Circle (Empty Locus)' : 'r² < 0：虛圓（沒有實數軌跡）', p.a.x + p.a.w / 2, p.a.y + (pose?.valid ? 58 : 24), { size: 15, color: PAL.pink, align: 'center', bold: true, pill: true, clampRect: p.a });
      }
      panelR(c, W, 80, this.getTelemetry(st, lang, { demoState: pose }), { hidden: hideInfo });
      return;
    }

    const p = (this._p = new Plot(c, W, H, -8, 8, -8, 8, { square: true, reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
    p.grid(16, 16).axes({ stepX: 2, stepY: 2 });
    p.arc(0, 0, 5, PAL.cyan, { w: 3, glow: 8 });
    p.dot(0, 0, PAL.amber, 5, { label: 'O', dx: -14, dy: 14, align: 'right' });
    const pose = isKinetic ? M.sampleCircleKineticPose('line', { lineKind: st.lineKind, lineM: st.lineM, lineB: st.lineB, xVert: st.xVert }, loopT) : null;
    if (pose?.valid) this._lastKineticPose = pose;
    const m = st.lineM ?? 1;
    const L = pose?.valid ? pose.L : (st.lineKind === 'vertical' ? M.verticalLine(st.xVert) : M.lineGeneralFromSlopeIntercept(m, st.lineB));
    const res = pose?.valid ? pose.res : M.intersectCircleGeneralLine({ h: 0, k: 0, r: 5 }, L);
    const lCol = res.relation === 'tangent' ? PAL.gold : res.relation === 'secant' ? PAL.blue : PAL.pink;
    p.generalLine(L.A, L.B, L.C, lCol, { w: res.relation === 'tangent' ? 3.2 : 2.8, glow: res.relation === 'tangent' ? 14 : 8 });
    if (res.foot) {
      p.seg(0, 0, res.foot.x, res.foot.y, res.relation === 'tangent' ? PAL.gold : PAL.amber, { dash: [4, 4], w: 1.7 });
      if (pose?.valid && res.d > 0.6) {
        const fLen = Math.hypot(res.foot.x, res.foot.y) || 1;
        p.label(`d=${fmtN(res.d)}`, res.foot.x * 0.5, res.foot.y * 0.5, {
          dx: Math.round((-res.foot.y / fLen) * 18),
          dy: Math.round((-res.foot.x / fLen) * 14),
          size: 11, color: res.relation === 'tangent' ? PAL.gold : PAL.amber, align: 'center', pill: true,
        });
      }
      if (res.relation === 'tangent') {
        const lenF = Math.hypot(res.foot.x, res.foot.y) || 1;
        const lenL = Math.hypot(L.A, L.B) || 1;
        p.rightAngle(
          res.foot.x, res.foot.y,
          { x: -res.foot.x / lenF, y: -res.foot.y / lenF },
          { x: -L.B / lenL, y: L.A / lenL },
          PAL.gold, 0.65
        );
      }
    }
    const circAng = loopT * Math.PI * 2;
    p.pulseDot(5 * Math.cos(circAng), 5 * Math.sin(circAng), 'rgba(34,211,238,.55)', 3.5, 10);
    for (const pt of res.points) {
      if (res.relation === 'tangent' && pose?.valid) {
        c.save();
        c.beginPath(); c.rect(p.a.x - 2, p.a.y - 2, p.a.w + 4, p.a.h + 4); c.clip();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.8;
        c.globalAlpha = 0.6 + 0.3 * Math.sin(_time * 6);
        c.beginPath();
        c.arc(p.X(pt.x), p.Y(pt.y), 14 + Math.sin(_time * 6) * 2.5, 0, Math.PI * 2);
        c.stroke();
        c.restore();
        p.kineticDot(pt.x, pt.y, { r: 7.5, label: `(${fmtN(pt.x)}, ${fmtN(pt.y)})`, dx: 10, dy: -14 });
      } else if (pose?.valid) {
        p.kineticDot(pt.x, pt.y, { r: 6.5, label: `(${fmtN(pt.x)}, ${fmtN(pt.y)})`, dx: 8, dy: -12 });
      } else {
        p.dot(pt.x, pt.y, res.relation === 'tangent' ? PAL.amber : PAL.green, 7, {
          label: `(${fmtN(pt.x)}, ${fmtN(pt.y)})`, dx: 8, dy: -12,
        });
      }
    }
    if (pose?.valid) {
      drawConditionPill(c, pose.conditionText, p.a, { compact });
    }
    this._syncKineticSliders?.(pose, st);
    panelR(c, W, 80, this.getTelemetry(st, lang, { demoState: pose }), { hidden: hideInfo });
  },
};

/* ============================================================================
 * 8 | Station 7: Triangle Four Centres + Construction + Vertex Sliders + Obtuse/Equilateral
 * ============================================================================ */
const S8 = {
  id: 's8',
  level: 'NF',
  chapter: { zh: '第 9 站', en: 'Station 9' },
  short: { zh: '四心', en: '4 Centres' },
  dockTitle: { zh: '四心作圖', en: '4 Centres' },
  title: { zh: '三角形四心：初中概念 × DSE 乙部坐標應用（含歐拉線）', en: 'Triangle Four Centres: KS3 Core × DSE Sec B Coordinates (Euler Line)' },
  isGeometric: true,
  modes: [
    {
      id: 'A',
      label: { zh: '探索四心', en: 'Explore' },
      isActive: (st) => st.phase === 'free',
      apply: (st) => { st.phase = 'free'; st.stepLocked = false; },
    },
    {
      id: 'B',
      label: { zh: '作圖步步睇', en: 'Construction' },
      isActive: (st) => st.phase === 'construct',
      apply: (st) => {
        st.phase = 'construct';
        st.stepLocked = false;
        if (!['O', 'I', 'G', 'H'].includes(st.active)) st.active = 'O';
      },
    },
    {
      id: 'C',
      label: { zh: '條件鎖定模式', en: 'Pick Condition' },
      isActive: (st) => st.phase === 'constraint',
      apply: (st) => { st.phase = 'constraint'; st.stepLocked = false; },
    },
  ],
  presets: [
    { id: 's8-right', pedagogy: 'P1', label: { zh: '直角 △ (3-4-5)', en: 'Right △ (3-4-5)' }, vals: { ax: 0, ay: 0, bx: 6, by: 0, cx: 0, cy: 8, showAll: 1, show2019Bisector: false } },
    { id: 's8-acute', pedagogy: 'P2', label: { zh: '銳角 △', en: 'Acute △' }, vals: { ax: 0, ay: 0, bx: 7, by: 0, cx: 3, cy: 6.5, showAll: 1, show2019Bisector: false } },
    { id: 's8-obtuse', pedagogy: 'P3', label: { zh: '★ 鈍角 △ (O&H 出界)', en: '★ Obtuse △ (O&H Outside)' }, vals: { ax: 0, ay: 0, bx: 6, by: 0, cx: -2.5, cy: 5, showAll: 1, show2019Bisector: false } },
    { id: 's8-equil', pedagogy: 'P4', label: { zh: '★ 等邊 △ (四心重合)', en: '★ Equilateral (Coincide)' }, vals: { ax: 0, ay: 0, bx: 6, by: 0, cx: 3, cy: 3 * Math.sqrt(3), showAll: 1, show2019Bisector: false } },
    { id: 's8-2019-incentre', pedagogy: 'P6', label: { zh: '2019 內心角平分線', en: '2019 Incentre Bisector' }, vals: { phase: 'free', active: 'I', showAll: 0, seenI: true, ax: 0, ay: 0, bx: 14, by: 0, cx: 9, cy: 12, show2019Bisector: true } },
  ],
  init() {
    return {
      ax: 0, ay: 0, bx: 6, by: 0, cx: 0, cy: 8,
      phase: 'free',
      active: 'O',
      showAll: 1,
      euler: 1,
      constrStep: 1,
      stepLocked: false,
      chosenCondition: null,
      seenO: true, seenI: false, seenG: false, seenH: false,
      p0: false, p1: false, p2: false, p3: false,
      show2019Bisector: false,
      kineticDemo: true,
      activePreset: 's8-right',
      mood: 'idle',
    };
  },
  beats: [
    { say: { zh: '探索、作圖定係條件鎖定：睇清楚邊啲心會喺鈍角三角形飛出形外！', en: 'Try Explore, Construction, or Constraint mode — watch BOTH O & H exit obtuse triangles!' }, dur: 999, ctrl: 'hearts', wait: 'allHearts', mood: 'think' },
    { say: { zh: '拖動頂點（或按鈍角預設）：留意鈍角時外心 [[O]] 同垂心 [[H]] 一齊走出形外！', en: 'Drag a vertex into an obtuse angle: BOTH Circumcentre [[O]] AND Orthocentre [[H]] exit △ABC!' }, dur: 999, ctrl: 'hearts', wait: 'obtuse', set: { showAll: 1 }, mood: 'think' },
    { say: { zh: '最後配對：將每句條件連去對應嗰顆心。', en: 'Final Match: pair each geometric condition with its Centre.' }, dur: 999, ctrl: 'match', wait: 'match', mood: 'think' },
    { say: { zh: '由序幕兩條線交一點，到終點三條條件鎖一心——完美首尾呼應！', en: 'From 2 lines meeting at 1 point to 3 geometric conditions locking 1 Centre!' }, dur: 4.2, set: { mood: 'happy' } },
  ],
  ints: {
    allHearts: {
      goal: (st) => st.seenO && st.seenI && st.seenG && st.seenH,
      hint: { zh: '切換觀察晒 O、I、G、H 四顆心', en: 'Inspect all four centres: O, I, G, and H' },
      doneSay: { zh: '四心各自來自三條不同條件線的交點。', en: 'Each centre arises from three intersecting geometric lines.' },
      doneDur: 3.8,
    },
    obtuse: {
      goal: (st) => {
        const t = M.analyzeTriangleCentres({ x: st.ax, y: st.ay }, { x: st.bx, y: st.by }, { x: st.cx, y: st.cy });
        return Boolean(t.valid && t.triangleType === 'obtuse' && t.outside.O && t.outside.H);
      },
      hint: { zh: '拖動頂點或按「★ 鈍角 △」，親眼睇 O 同 H 一齊走出去', en: 'Drag a vertex or click ★ Obtuse △ so both O & H lie outside' },
      doneSay: { zh: '鈍角三角形：外心 O 同垂心 H 必在形外；內心 I 同重心 G 永遠喺形內！', en: 'Obtuse △: BOTH O & H lie outside; I & G always stay inside!' },
      doneDur: 4.4,
    },
    match: {
      goal: (st) => st.p0 && st.p1 && st.p2 && st.p3,
      hint: { zh: '先揀條件，再配對所屬嘅心', en: 'Select a condition, then click its matching Centre' },
      doneSay: { zh: '全中！三條條件鎖死一顆心。', en: 'All matched! Three conditions lock one Centre.' },
      doneDur: 4.0,
    },
  },
  buildLabControls(api) {
    return S8.ctrls.hearts(api);
  },
  ctrls: {
    hearts(api) {
      const lang = api.lang;
      const st = api.st;
      const stopKinetic = () => {
        st.kineticDemo = false;
        S8._syncKineticBtn?.();
        S8._clearKineticSliderLive?.(null);
      };
      const sliderMax = Math.max(
        (st.show2019Bisector || st.bx > 10 || st.cx > 10 || st.cy > 10) ? 15 : 10,
        Math.ceil(Math.max(st.bx ?? 6, st.cx ?? 0, st.cy ?? 8) + 1)
      );
      const cxMin = Math.min(-4, Math.floor((st.cx ?? 0) - 1));
      const cyMin = Math.min(1, Math.floor((st.cy ?? 8) - 1));
      const bxMin = Math.min(2, Math.floor((st.bx ?? 6) - 1));
      let sCx, sCy, sBx;
      const lockKineticC = (lockX, lockY) => {
        const pose = S8._lastKineticPose;
        if (st.kineticDemo !== false && pose?.mode === 'swing' && pose.C && Number.isFinite(pose.C.x) && Number.isFinite(pose.C.y)) {
          if (lockX) {
            st.cx = Math.round(pose.C.x * 20) / 20;
            if (sCx?.input?.isConnected) sCx.set(st.cx, { expand: true });
          }
          if (lockY) {
            st.cy = Math.round(pose.C.y * 20) / 20;
            if (sCy?.input?.isConnected) sCy.set(st.cy, { expand: true });
          }
        }
      };
      sCx = sliderCtrl({
        key: 'cx',label: 'C.x', min: cxMin, max: sliderMax, step: 0.05, value: st.cx, hardMin: -30, hardMax: 30,
        onInput: (v) => { lockKineticC(false, true); st.cx = v; stopKinetic(); api.explore(); api.check(); },
      });
      sCy = sliderCtrl({
        key: 'cy',label: 'C.y', min: cyMin, max: sliderMax, step: 0.05, value: st.cy, hardMin: -30, hardMax: 30,
        onInput: (v) => { lockKineticC(true, false); st.cy = v; stopKinetic(); api.explore(); api.check(); },
      });
      sBx = sliderCtrl({
        key: 'bx',label: 'B.x', min: bxMin, max: sliderMax, step: 0.05, value: st.bx, hardMin: -30, hardMax: 30,
        onInput: (v) => { lockKineticC(true, true); st.bx = v; stopKinetic(); api.explore(); api.check(); },
      });
      S8._vtxSliders = { cx: sCx, cy: sCy, bx: sBx };
      S8._clearKineticSliderLive = (restoreSt) => {
        const sl = S8._vtxSliders;
        if (!sl) return;
        sl.cx?.setKineticLive(false);
        sl.cy?.setKineticLive(false);
        sl.bx?.setKineticLive(false);
        if (restoreSt) {
          if (sl.cx?.input?.isConnected) sl.cx.set(restoreSt.cx, { expand: true });
          if (sl.cy?.input?.isConnected) sl.cy.set(restoreSt.cy, { expand: true });
          if (sl.bx?.input?.isConnected) sl.bx.set(restoreSt.bx, { expand: true });
        }
      };
      S8._syncKineticSliders = (pose, curSt) => {
        const sl = S8._vtxSliders;
        if (!sl) return;
        const active = Boolean(curSt && curSt.kineticDemo !== false && pose?.valid && pose.mode === 'swing' && pose.C);
        if (active) {
          if (sl.cx?.input?.isConnected) sl.cx.setKineticLive(true, pose.C.x, { expand: true });
          if (sl.cy?.input?.isConnected) sl.cy.setKineticLive(true, pose.C.y, { expand: true });
          sl.bx?.setKineticLive(false);
        } else {
          sl.cx?.setKineticLive(false);
          sl.cy?.setKineticLive(false);
          sl.bx?.setKineticLive(false);
        }
      };

      if (st.phase === 'construct') {
        const cAct = ['O', 'I', 'G', 'H'].includes(st.active) ? st.active : 'O';
        const centreItems = [
          { k: 'O', t: lang === 'en' ? 'O (Circum)' : '外心 O', c: PAL.cyan },
          { k: 'I', t: lang === 'en' ? 'I (In)' : '內心 I', c: PAL.green },
          { k: 'G', t: lang === 'en' ? 'G (Centr)' : '重心 G', c: PAL.amber },
          { k: 'H', t: lang === 'en' ? 'H (Ortho)' : '垂心 H', c: PAL.pink },
        ];
        const centreGroup = el('div', { cls: 'seg-group' }, centreItems.map((it) =>
          choiceBtn(it.t, () => {
            st.active = it.k;
            st['seen' + it.k] = true;
            st.stepLocked = false;
            api.explore();
            api.check();
            api.refresh();
          }, { cls: cAct === it.k ? 'on' : '', color: it.c })
        ));
        const stepsArr = (S8_CONSTRUCT_STEPS[cAct] && S8_CONSTRUCT_STEPS[cAct][lang === 'en' ? 'en' : 'zh']) || S8_CONSTRUCT_STEPS.O.zh;
        const stepVal = Math.max(1, Math.min(7, st.constrStep || 1));
        const lbl = el('span', { cls: 'mini', text: stepsArr[stepVal - 1] });
        const stepSlider = sliderCtrl({
          key: 'constrStep',label: lang === 'en' ? 'Step' : '步驟',
          min: 1, max: 7, step: 1, value: stepVal,
          fmt: (v) => `${Math.round(v)}/7`,
          onInput: (v) => {
            st.constrStep = Math.round(v);
            st.stepLocked = true;
            lbl.textContent = stepsArr[st.constrStep - 1] || '';
            api.explore();
          },
        });
        const prev = choiceBtn('◀', () => {
          st.constrStep = Math.max(1, (st.constrStep || 1) - 1);
          st.stepLocked = true;
          api.refresh();
        });
        const next = choiceBtn('▶', () => {
          st.constrStep = Math.min(7, (st.constrStep || 1) + 1);
          st.stepLocked = true;
          api.refresh();
        }, { color: 'var(--cyan)' });
        S8._stepSlider = stepSlider;
        S8._stepLbl = lbl;
        S8._stepsArr = stepsArr;
        return el('div', { cls: 'ctrl-stack' },
          el('div', { cls: 'row' }, centreGroup, prev, stepSlider.wrap, next, lbl),
          el('div', { cls: 'row' }, sCx.wrap, sCy.wrap, sBx.wrap)
        );
      }

      const kBtn = makeKineticToggle(S8, 'btn-s8-kinetic', api);
      if (st.phase === 'constraint') {
        const conds = [
          { k: 'O', t: lang === 'en' ? 'Equidistant to 3 Vertices' : '到三頂點等距' },
          { k: 'I', t: lang === 'en' ? 'Equidistant to 3 Sides' : '到三邊等距' },
          { k: 'G', t: lang === 'en' ? 'On 3 Medians' : '位於三中線上' },
          { k: 'H', t: lang === 'en' ? 'On 3 Altitudes' : '位於三高線上' },
        ];
        return el(
          'div', { cls: 'ctrl-stack' },
          el('div', { cls: 'row' }, conds.map((c) =>
            choiceBtn(c.t, () => {
              st.active = c.k;
              st['seen' + c.k] = true;
              st.chosenCondition = c.k;
              api.explore();
              api.check();
              api.refresh();
            }, { cls: st.active === c.k ? 'on' : '' })
          ), kBtn, sCx.wrap, sCy.wrap, sBx.wrap)
        );
      }

      const items = [
        { k: 'O', t: lang === 'en' ? 'Circumcentre O' : '外心 O', c: PAL.cyan },
        { k: 'I', t: lang === 'en' ? 'Incentre I' : '內心 I', c: PAL.green },
        { k: 'G', t: lang === 'en' ? 'Centroid G' : '重心 G', c: PAL.amber },
        { k: 'H', t: lang === 'en' ? 'Orthocentre H' : '垂心 H', c: PAL.pink },
      ];
      const eulerBtn = choiceBtn(
        st.euler ? (lang === 'en' ? 'Euler Line (Ext.): ON' : '歐拉線 (延伸)：開') : (lang === 'en' ? 'Euler Line (Ext.): OFF' : '歐拉線 (延伸)：關'),
        () => { st.euler = st.euler ? 0 : 1; api.refresh(); },
        { cls: st.euler ? 'on' : '', color: 'var(--amber)' }
      );
      return el(
        'div', { cls: 'ctrl-stack' },
        el('div', { cls: 'row' }, items.map((it) =>
          choiceBtn(it.t, () => {
            st.active = it.k;
            st['seen' + it.k] = true;
            api.explore();
            api.check();
            api.refresh();
          }, { cls: st.active === it.k ? 'on' : '', color: it.c })
        ), eulerBtn, kBtn, sCx.wrap, sCy.wrap, sBx.wrap)
      );
    },
    match(api) {
      const lang = api.lang;
      const st = api.st;
      const conds = lang === 'en'
        ? ['Equidistant to vertices', 'Equidistant to sides', 'Vertex average', 'Intersection of altitudes']
        : ['到三頂點等距', '到三邊等距', '三頂點平均', '三高交點'];
      const hearts = lang === 'en'
        ? [{ k: 'O', t: 'Circumcentre O' }, { k: 'I', t: 'Incentre I' }, { k: 'G', t: 'Centroid G' }, { k: 'H', t: 'Orthocentre H' }]
        : [{ k: 'O', t: '外心 O' }, { k: 'I', t: '內心 I' }, { k: 'G', t: '重心 G' }, { k: 'H', t: '垂心 H' }];
      let sel = -1;
      const cBtns = [], hBtns = [];
      const paint = () => {
        cBtns.forEach((b, i) => {
          const done = !!st['p' + i];
          b.classList.toggle('on', sel === i);
          b.classList.toggle('used', done);
        });
        hBtns.forEach((b, j) => b.classList.toggle('used', !!st['p' + j]));
      };
      for (let i = 0; i < 4; i++) {
        const b = choiceBtn(conds[i], () => {
          if (st['p' + i]) return;
          sel = i;
          api.feedback(lang === 'en' ? `Picked "${conds[i]}" — now choose the Centre.` : `揀咗「${conds[i]}」——跟住揀顆心。`, '');
          paint();
        });
        cBtns.push(b);
      }
      for (let j = 0; j < 4; j++) {
        const b = choiceBtn(hearts[j].t, () => {
          if (st['p' + j]) return;
          if (sel < 0) { api.feedback(lang === 'en' ? 'Pick a condition first!' : '請先揀上面一句條件。', 'bad'); return; }
          if (sel === j) {
            st['p' + j] = true;
            api.feedback('✓ ' + conds[j] + ' → ' + hearts[j].t, 'good');
            sel = -1;
            api.check();
          } else {
            api.feedback(lang === 'en' ? 'Not quite — check the geometric definition!' : '唔係呢顆心——再諗下定義！', 'bad');
          }
          paint();
        });
        hBtns.push(b);
      }
      paint();
      return el('div', { cls: 'match' }, el('div', { cls: 'match-row' }, cBtns), el('div', { cls: 'match-row' }, hBtns));
    },
  },
  hit(px, py) {
    if (!this._handles) return null;
    for (const h of this._handles) {
      if (Math.hypot(px - h.x, py - h.y) < 28) return { id: h.id };
    }
    return null;
  },
  drag(id, px, py) {
    const p = this._p, st = this._st;
    if (!p || !st) return;
    st.kineticDemo = false;
    if (typeof S8._syncKineticBtn === 'function') S8._syncKineticBtn();
    const wide = st.show2019Bisector || Math.max(st.ax, st.bx, st.cx) > 10.5 || Math.max(st.ay, st.by, st.cy) > 10.5;
    const maxCoord = wide ? 15.5 : 10.5;
    const minX = Math.min(-4.5, p.x0 + 0.4);
    const maxX = Math.max(maxCoord, p.x1 - 0.4);
    const minY = Math.min(-4.5, p.y0 + 0.4);
    const maxY = Math.max(maxCoord, p.y1 - 0.4);
    const wx = Math.round(Math.max(minX, Math.min(maxX, p.invX(px))) * 20) / 20;
    const wy = Math.round(Math.max(minY, Math.min(maxY, p.invY(py))) * 20) / 20;
    if (id === 'A') { st.ax = wx; st.ay = wy; }
    else if (id === 'B') { st.bx = wx; st.by = wy; }
    else if (id === 'C') { st.cx = wx; st.cy = wy; }
    if (S8._vtxSliders) {
      if (id === 'C') {
        if (S8._vtxSliders.cx?.input?.isConnected) S8._vtxSliders.cx.set(wx, { expand: true });
        if (S8._vtxSliders.cy?.input?.isConnected) S8._vtxSliders.cy.set(wy, { expand: true });
      } else if (id === 'B') {
        if (S8._vtxSliders.bx?.input?.isConnected) S8._vtxSliders.bx.set(wx, { expand: true });
      }
    }
  },
  getTelemetry(st, lang, opts = {}) {
    const ds = (opts.demoState && opts.demoState.valid && opts.demoState.t) ? opts.demoState : null;
    const ax = ds ? ds.A.x : st.ax;
    const ay = ds ? ds.A.y : st.ay;
    const bx = ds ? ds.B.x : st.bx;
    const by = ds ? ds.B.y : st.by;
    const cx = ds ? ds.C.x : st.cx;
    const cy = ds ? ds.C.y : st.cy;
    const t = ds ? ds.t : M.analyzeTriangleCentres({ x: ax, y: ay }, { x: bx, y: by }, { x: cx, y: cy });
    if (!t.valid) {
      return [
        { t: lang === 'en' ? 'Collinear points — no triangle!' : '三點共線：無法形成三角形！', color: PAL.pink, size: 15, bold: true },
        { t: lang === 'en' ? 'Drag vertices apart.' : '請拉開三個頂點。', color: PAL.dim, size: 13 },
      ];
    }
    const typeZh = { acute: '銳角三角形', right: '直角三角形', obtuse: '鈍角三角形' }[t.triangleType];
    const typeEn = { acute: 'Acute △', right: 'Right △', obtuse: 'Obtuse △' }[t.triangleType];
    const lines = [
      { t: `${lang === 'en' ? typeEn : typeZh}  (max ∠ = ${fmtN(t.angles.maxAngleDeg)}°)`, color: t.triangleType === 'obtuse' ? PAL.pink : PAL.cyan, size: 14, bold: true },
      { t: `O(${fmtN(t.O.x)}, ${fmtN(t.O.y)}) ${t.outside.O ? (lang === 'en' ? '[OUTSIDE]' : '[形外!]') : ''}`, color: PAL.cyan, size: 13, bold: true, mono: true },
      { t: `H(${fmtN(t.H.x)}, ${fmtN(t.H.y)}) ${t.outside.H ? (lang === 'en' ? '[OUTSIDE]' : '[形外!]') : ''}`, color: PAL.pink, size: 13, bold: true, mono: true },
      { t: `I(${fmtN(t.I.x)}, ${fmtN(t.I.y)}) · G(${fmtN(t.G.x)}, ${fmtN(t.G.y)})`, color: PAL.green, size: 12.5, mono: true },
    ];
    if (st.show2019Bisector) {
      const exact2019 = Math.abs(ax) < 0.01 && Math.abs(ay) < 0.01 && Math.abs(bx - 14) < 0.01 && Math.abs(by) < 0.01 && Math.abs(cx - 9) < 0.01 && Math.abs(cy - 12) < 0.01;
      const eqLabel = exact2019
        ? '8x − y − 60 = 0'
        : M.formatLinearGeneral(t.I.y - cy, cx - t.I.x, t.I.x * cy - cx * t.I.y);
      lines.push({
        t: lang === 'en'
          ? `pr=2a: ${fmtN(t.perimeter)}×${fmtN(t.r)}=2×${fmtN(t.area)} · Bisector ${eqLabel}`
          : `pr=2a：${fmtN(t.perimeter)}×${fmtN(t.r)}=2×${fmtN(t.area)} · ${eqLabel}`,
        color: PAL.pink, size: 12, bold: true, mono: true,
      });
    }
    if (t.isEquilateral) {
      lines.push({
        t: lang === 'en' ? 'Equilateral: O=I=G=H (Euler line undefined)' : '等邊△：四心重合（歐拉線不唯一）',
        color: PAL.amber, size: 12.5, bold: true,
      });
    } else if (st.euler) {
      lines.push({
        t: lang === 'en' ? 'Euler Extension: O-G-H collinear (1:2)' : '歐拉線延伸：O-G-H 共線 (OG:GH = 1:2)',
        color: PAL.amber, size: 12.5, bold: true,
      });
    }
    if (t.triangleType === 'obtuse') {
      lines.push({
        t: lang === 'en' ? 'Obtuse: BOTH O & H move outside △!' : '鈍角：外心 O 同垂心 H 均在形外！',
        color: PAL.pink, size: 12.5, bold: true,
      });
    }
    if (st.phase === 'construct') {
      const cAct = ['O', 'I', 'G', 'H'].includes(st.active) ? st.active : 'O';
      const stepsArr = (S8_CONSTRUCT_STEPS[cAct] && S8_CONSTRUCT_STEPS[cAct][lang === 'en' ? 'en' : 'zh']) || S8_CONSTRUCT_STEPS.O.zh;
      const idx = Math.max(0, Math.min(stepsArr.length - 1, (st.constrStep || 1) - 1));
      const colMap = { O: PAL.cyan, I: PAL.green, G: PAL.amber, H: PAL.pink };
      lines.push({
        t: `${lang === 'en' ? 'Construct' : '作圖'} ${cAct} · ${stepsArr[idx]}`,
        color: colMap[cAct] || PAL.cyan, size: 12.5, bold: true,
      });
    }
    return lines;
  },
  getContentBounds(st) {
    const A = { x: st.ax ?? 0, y: st.ay ?? 0 };
    const B = { x: st.bx ?? 8, y: st.by ?? 0 };
    const C = { x: st.cx ?? 2, y: st.cy ?? 6 };
    let x0 = Math.min(A.x, B.x, C.x), x1 = Math.max(A.x, B.x, C.x);
    let y0 = Math.min(A.y, B.y, C.y), y1 = Math.max(A.y, B.y, C.y);
    const t = M.analyzeTriangleCentres(A, B, C);
    if (t.valid) {
      const refX = t.G.x, refY = t.G.y;
      const incClamped = (px, py) => {
        if (!Number.isFinite(px) || !Number.isFinite(py)) return;
        const cx = Math.max(refX - 50, Math.min(refX + 50, px));
        const cy = Math.max(refY - 50, Math.min(refY + 50, py));
        x0 = Math.min(x0, cx); x1 = Math.max(x1, cx);
        y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
      };
      incClamped(t.G.x, t.G.y);
      incClamped(t.I.x, t.I.y);
      incClamped(t.O.x, t.O.y);
      incClamped(t.H.x, t.H.y);
      const showCirc = st.active === 'O' || st.showAll;
      if (showCirc && Number.isFinite(t.R) && t.R <= 40) {
        incClamped(t.O.x - t.R, t.O.y - t.R);
        incClamped(t.O.x + t.R, t.O.y + t.R);
      }
    }
    if (x1 - x0 < 4) { x0 -= 2; x1 += 2; }
    if (y1 - y0 < 4) { y0 -= 2; y1 += 2; }
    return { x0, x1, y0, y1 };
  },
  render(c, W, H, st, time, lang, opts = {}) {
    bg(c, W, H, { time, reducedMotion: opts.reducedMotion });
    this._st = st;
    this._lastKineticPose = null;
    const compact = W < 860;
    const hideInfo = opts.showInfo === false;
    const loopT = opts.loopFrac ?? 0;
    const wideView = st.show2019Bisector || Math.max(st.ax, st.bx, st.cx) > 10.5 || Math.max(st.ay, st.by, st.cy) > 10.5;
    const p = (this._p = wideView
      ? new Plot(c, W, H, -2, 16, -3, 15, { square: true, reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view })
      : new Plot(c, W, H, -5, 11, -5, 11, { square: true, reserveRight: (compact || hideInfo) ? 0 : 290, view: opts.view }));
    p.grid(wideView ? 18 : 16, wideView ? 18 : 16).axes({ stepX: 2, stepY: 2 });

    const baseA = { x: st.ax, y: st.ay };
    const baseB = { x: st.bx, y: st.by };
    const baseC = { x: st.cx, y: st.cy };
    const isConstruct = st.phase === 'construct';
    const isKinetic = isConstruct
      ? true
      : (
          st.kineticDemo !== false &&
          !opts.reducedMotion &&
          !opts.teacherMode &&
          !opts.isUserDraggingMath &&
          (opts.playing !== false || loopT > 0.001 || Boolean(opts.isScrubbing))
        );
    const pose = isKinetic
      ? M.sampleCentresKineticPose(
          {
            ...st,
            paused: opts.playing === false || Boolean(opts.reducedMotion) || Boolean(opts.teacherMode),
          },
          loopT
        )
      : null;
    if (pose?.valid) this._lastKineticPose = pose;

    const A = pose?.valid ? pose.A : baseA;
    const B = pose?.valid ? pose.B : baseB;
    const C = pose?.valid ? pose.C : baseC;
    const t = pose?.valid ? pose.t : M.analyzeTriangleCentres(A, B, C);

    this._handles = [
      { id: 'A', x: p.X(A.x), y: p.Y(A.y) },
      { id: 'B', x: p.X(B.x), y: p.Y(B.y) },
      { id: 'C', x: p.X(C.x), y: p.Y(C.y) },
    ];
    if (!t.valid) {
      for (const h of this._handles) p.dot(h.id === 'A' ? A.x : h.id === 'B' ? B.x : C.x, h.id === 'A' ? A.y : h.id === 'B' ? B.y : C.y, PAL.white, 6, { label: h.id, dx: -14, dy: -12 });
      txt(c, lang === 'en' ? 'Collinear points: drag apart to form △' : '三點共線：拉開頂點以形成三角形', p.a.x + p.a.w / 2, p.a.y + 24, { size: 15, color: PAL.pink, align: 'center', bold: true, pill: true, clampRect: p.a });
      this._syncKineticSliders?.(pose, st);
      panelR(c, W, 80, this.getTelemetry(st, lang, { demoState: pose }), { hidden: hideInfo });
      return;
    }

    if (pose?.mode === 'swing' && pose.sweepRange) {
      p.seg(pose.sweepRange.start.x, pose.sweepRange.start.y, pose.sweepRange.end.x, pose.sweepRange.end.y, 'rgba(255,213,138,.22)', { dash: [4, 6], w: 1.5 });
    }

    c.save();
    c.beginPath(); c.rect(p.a.x - 2, p.a.y - 2, p.a.w + 4, p.a.h + 4); c.clip();
    neon(c, pose?.valid ? 'rgba(255,220,165,.92)' : 'rgba(148,214,255,.92)', 2.4, (k) => {
      k.beginPath(); k.moveTo(p.X(A.x), p.Y(A.y)); k.lineTo(p.X(B.x), p.Y(B.y)); k.lineTo(p.X(C.x), p.Y(C.y)); k.closePath();
    }, 8);
    c.restore();

    if (isConstruct) {
      const s = Math.max(1, Math.min(7, st.constrStep || 1));
      const stepP = pose?.valid ? pose.stepProgress : 1;
      const prog = (k) => (s > k ? 1 : s === k ? stepP : 0);
      const colStep = (k, baseCol) => (s === k && stepP < 0.99 ? PAL.gold : baseCol);
      const cAct = ['O', 'I', 'G', 'H'].includes(st.active) ? st.active : 'O';
      const stepsArr = (S8_CONSTRUCT_STEPS[cAct] && S8_CONSTRUCT_STEPS[cAct][lang === 'en' ? 'en' : 'zh']) || S8_CONSTRUCT_STEPS.O.zh;
      const unit = (vx, vy) => {
        const len = Math.hypot(vx, vy);
        return len > 1e-6 ? { x: vx / len, y: vy / len } : null;
      };
      if (cAct === 'O') {
        const mAB = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
        const mBC = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 };
        const uAB = unit(B.x - A.x, B.y - A.y);
        const uBC = unit(C.x - B.x, C.y - B.y);
        if (s >= 2) p.dot(mAB.x, mAB.y, PAL.amber, 5, { label: 'M₁', dx: 6, dy: 12 });
        if (s >= 3) {
          p.longLine(mAB.x, mAB.y, -(B.y - A.y), B.x - A.x, colStep(3, 'rgba(34,211,238,.65)'), { dash: [5, 5], w: s === 3 ? 2.4 : 1.8, progress: prog(3), glow: s === 3 ? 10 : 0 });
          if (uAB && prog(3) >= 0.45) p.rightAngle(mAB.x, mAB.y, uAB, { x: -uAB.y, y: uAB.x }, colStep(3, PAL.cyan), 0.42);
        }
        if (s >= 4) {
          p.dot(mBC.x, mBC.y, PAL.amber, 4.5, { label: 'M₂', dx: 6, dy: 12 });
          p.longLine(mBC.x, mBC.y, -(C.y - B.y), C.x - B.x, colStep(4, 'rgba(34,211,238,.65)'), { dash: [5, 5], w: s === 4 ? 2.4 : 1.8, progress: prog(4), glow: s === 4 ? 10 : 0 });
          if (uBC && prog(4) >= 0.45) p.rightAngle(mBC.x, mBC.y, uBC, { x: -uBC.y, y: uBC.x }, colStep(4, PAL.cyan), 0.42);
        }
        if (s >= 6) {
          const p6 = prog(6);
          const col6 = colStep(6, PAL.green);
          p.seg(t.O.x, t.O.y, A.x, A.y, col6, { dash: [4, 4], w: 1.7, progress: p6, glow: s === 6 ? 8 : 0 });
          p.seg(t.O.x, t.O.y, B.x, B.y, col6, { dash: [4, 4], w: 1.7, progress: p6, glow: s === 6 ? 8 : 0 });
          p.seg(t.O.x, t.O.y, C.x, C.y, col6, { dash: [4, 4], w: 1.7, progress: p6, glow: s === 6 ? 8 : 0 });
        }
        if (s >= 7) {
          const p7 = prog(7);
          const sa = -Math.PI / 2;
          const sw = p7 * Math.PI * 2;
          p.arc(t.O.x, t.O.y, t.R, 'rgba(34,211,238,.22)', { dash: [5, 6], w: 1.3, glow: 0 });
          p.arc(t.O.x, t.O.y, t.R, colStep(7, 'rgba(34,211,238,.88)'), { startAngle: sa, sweepAngle: sw, w: 2.5, glow: 10 });
          if (s === 7 && p7 < 0.99) {
            p.kineticDot(t.O.x + t.R * Math.cos(sa + sw), t.O.y + t.R * Math.sin(sa + sw), { r: 6 });
          }
        }
        if (s >= 5) {
          const outTag = t.outside.O ? (lang === 'en' ? ' (OUT)' : ' (形外)') : '';
          p.dot(t.O.x, t.O.y, PAL.cyan, 7, { label: `O${outTag}`, dx: 10, dy: -12, glow: 16 });
        }
      } else if (cAct === 'I') {
        if (s >= 2) {
          p.dot(A.x, A.y, PAL.green, 7.5, { glow: 10 });
          p.dot(B.x, B.y, PAL.green, 7.5, { glow: 10 });
          p.angleArc(A.x, A.y, Math.atan2(B.y - A.y, B.x - A.x), Math.atan2(C.y - A.y, C.x - A.x), 0.95, colStep(2, PAL.green), { fill: 'rgba(140,226,176,.14)' });
          p.angleArc(B.x, B.y, Math.atan2(C.y - B.y, C.x - B.x), Math.atan2(A.y - B.y, A.x - B.x), 0.95, colStep(2, PAL.green), { fill: 'rgba(140,226,176,.14)' });
        }
        if (s >= 3) p.longLine(A.x, A.y, t.I.x - A.x, t.I.y - A.y, colStep(3, 'rgba(52,211,153,.66)'), { dash: [5, 5], w: s === 3 ? 2.4 : 1.8, ray: true, progress: prog(3), glow: s === 3 ? 10 : 0 });
        if (s >= 4) p.longLine(B.x, B.y, t.I.x - B.x, t.I.y - B.y, colStep(4, 'rgba(52,211,153,.66)'), { dash: [5, 5], w: s === 4 ? 2.4 : 1.8, ray: true, progress: prog(4), glow: s === 4 ? 10 : 0 });
        if (s >= 6) {
          const p6 = prog(6);
          const col6 = colStep(6, PAL.amber);
          for (const [P1, P2] of [[A, B], [B, C], [C, A]]) {
            const ft = M.footOfPerpendicular(t.I, P1, P2);
            if (ft.valid) {
              p.seg(t.I.x, t.I.y, ft.x, ft.y, col6, { dash: [4, 4], w: 1.7, progress: p6, glow: s === 6 ? 8 : 0 });
              if (p6 >= 0.7) {
                p.dot(ft.x, ft.y, PAL.amber, 4);
                const uR = unit(t.I.x - ft.x, t.I.y - ft.y);
                const uS = unit(P2.x - P1.x, P2.y - P1.y);
                if (uR && uS) p.rightAngle(ft.x, ft.y, uR, uS, col6, 0.36);
              }
            }
          }
        }
        if (s >= 7) {
          const p7 = prog(7);
          const sa = -Math.PI / 2;
          const sw = p7 * Math.PI * 2;
          p.arc(t.I.x, t.I.y, t.r, 'rgba(140,226,176,.22)', { dash: [5, 6], w: 1.3, glow: 0 });
          p.arc(t.I.x, t.I.y, t.r, colStep(7, 'rgba(52,211,153,.88)'), { startAngle: sa, sweepAngle: sw, w: 2.5, glow: 10 });
          if (s === 7 && p7 < 0.99) {
            p.kineticDot(t.I.x + t.r * Math.cos(sa + sw), t.I.y + t.r * Math.sin(sa + sw), { r: 6 });
          }
        }
        if (s >= 5) p.dot(t.I.x, t.I.y, PAL.green, 7, { label: 'I', dx: 10, dy: -12, glow: 16 });
      } else if (cAct === 'G') {
        const mBC = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 };
        const mAC = { x: (A.x + C.x) / 2, y: (A.y + C.y) / 2 };
        const mAB = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
        if (s >= 2) p.dot(mBC.x, mBC.y, PAL.amber, 5, { label: 'M_{BC}', dx: 6, dy: 12 });
        if (s >= 3) p.seg(A.x, A.y, mBC.x, mBC.y, colStep(3, 'rgba(251,191,36,.72)'), { dash: [5, 5], w: s === 3 ? 2.5 : 1.9, progress: prog(3), glow: s === 3 ? 10 : 0 });
        if (s >= 4) {
          p.dot(mAC.x, mAC.y, PAL.amber, 5, { label: 'M_{AC}', dx: 6, dy: -12 });
          p.seg(B.x, B.y, mAC.x, mAC.y, colStep(4, 'rgba(251,191,36,.72)'), { dash: [5, 5], w: s === 4 ? 2.5 : 1.9, progress: prog(4), glow: s === 4 ? 10 : 0 });
        }
        if (s >= 6) {
          p.dot(mAB.x, mAB.y, PAL.amber, 4.5, { label: 'M_{AB}', dx: 6, dy: 12 });
          p.seg(C.x, C.y, mAB.x, mAB.y, colStep(6, 'rgba(251,191,36,.6)'), { dash: [4, 4], w: 1.8, progress: prog(6), glow: s === 6 ? 8 : 0 });
          if (prog(6) >= 0.45) p.label('2 : 1', (A.x + t.G.x) / 2, (A.y + t.G.y) / 2, { dy: -10, size: 11.5, color: PAL.gold, align: 'center', bold: true, pill: true });
        }
        if (s >= 7) {
          const p7 = prog(7);
          const col7 = colStep(7, PAL.green);
          p.seg(t.G.x, t.G.y, A.x, A.y, col7, { dash: [4, 4], w: 1.6, progress: p7, glow: s === 7 ? 8 : 0 });
          p.seg(t.G.x, t.G.y, B.x, B.y, col7, { dash: [4, 4], w: 1.6, progress: p7, glow: s === 7 ? 8 : 0 });
          p.seg(t.G.x, t.G.y, C.x, C.y, col7, { dash: [4, 4], w: 1.6, progress: p7, glow: s === 7 ? 8 : 0 });
        }
        if (s >= 5) p.dot(t.G.x, t.G.y, PAL.amber, 7, { label: 'G', dx: 10, dy: -12, glow: 16 });
      } else {
        const fD = M.footOfPerpendicular(A, B, C);
        const fE = M.footOfPerpendicular(B, A, C);
        const fF = M.footOfPerpendicular(C, A, B);
        const drawAlt = (stepNo, V, S1, S2, ft, lbl, showLine, dyOff = 12) => {
          if (!ft.valid) return;
          const pr = prog(stepNo);
          const col = colStep(stepNo, PAL.pink);
          if (!ft.onSegment) {
            const anchor = Math.hypot(ft.x - S1.x, ft.y - S1.y) <= Math.hypot(ft.x - S2.x, ft.y - S2.y) ? S1 : S2;
            p.seg(anchor.x, anchor.y, ft.x, ft.y, 'rgba(148,163,184,.58)', { dash: [4, 4], w: 1.4, progress: pr });
          }
          p.seg(V.x, V.y, ft.x, ft.y, col, { w: s === stepNo ? 2.5 : 2, progress: pr, glow: s === stepNo ? 10 : 0 });
          if (showLine) p.longLine(V.x, V.y, -(S2.y - S1.y), S2.x - S1.x, 'rgba(244,114,182,.45)', { dash: [5, 5], w: 1.4 });
          if (pr >= 0.72) {
            p.dot(ft.x, ft.y, PAL.amber, 4.5, { label: lbl, dx: 6, dy: dyOff });
            const uAlt = unit(V.x - ft.x, V.y - ft.y);
            const uSide = unit(S2.x - S1.x, S2.y - S1.y);
            if (uAlt && uSide) p.rightAngle(ft.x, ft.y, uAlt, uSide, colStep(stepNo, PAL.amber), 0.4);
          }
        };
        if (s >= 2) {
          p.longLine(B.x, B.y, C.x - B.x, C.y - B.y, colStep(2, 'rgba(148,163,184,.42)'), { dash: [5, 6], w: 1.4, progress: prog(2) });
          if (fD.valid && !fD.onSegment) {
            const anchor = Math.hypot(fD.x - B.x, fD.y - B.y) <= Math.hypot(fD.x - C.x, fD.y - C.y) ? B : C;
            p.seg(anchor.x, anchor.y, fD.x, fD.y, colStep(2, 'rgba(251,191,36,.68)'), { dash: [4, 4], w: 1.6, progress: prog(2) });
          }
        }
        if (s >= 3) drawAlt(3, A, B, C, fD, 'D', s >= 5, 12);
        if (s >= 4) drawAlt(4, B, A, C, fE, 'E', s >= 5, 12);
        if (s >= 6) {
          const fDy = (fE.valid && fF.valid && Math.hypot(fF.x - fE.x, fF.y - fE.y) < 0.4) ? -14 : 12;
          drawAlt(6, C, A, B, fF, 'F', true, fDy);
        }
        if (s >= 7) {
          p.dot(t.O.x, t.O.y, PAL.cyan, 4.5, { label: 'O', dx: -12, dy: -10 });
          p.dot(t.G.x, t.G.y, PAL.amber, 4.5, { label: 'G', dx: 8, dy: -10 });
          if (t.eulerLineValid) {
            p.longLine(t.O.x, t.O.y, t.H.x - t.O.x, t.H.y - t.O.y, PAL.gold, { dash: [6, 5], w: 2.1, progress: prog(7), glow: 10 });
          }
        }
        if (s >= 5) {
          const outTag = t.outside.H ? (lang === 'en' ? ' (OUT)' : ' (形外)') : '';
          p.dot(t.H.x, t.H.y, PAL.pink, 7, { label: `H${outTag}`, dx: 10, dy: 14, glow: 16 });
        }
      }
      drawConditionPill(c, `${cAct} · ${stepsArr[s - 1]}`, p.a, { compact, size: compact ? 13 : 15.5 });
    } else {
      const act = st.active;
      const sides = [[A, B, C], [B, C, A], [C, A, B]];
      if (pose?.mode === 'equilateral') {
        p.arc(t.O.x, t.O.y, t.R, 'rgba(155,238,255,.22)', { dash: [5, 6], w: 1.4, glow: 0 });
        p.arc(t.O.x, t.O.y, t.R, PAL.gold, { startAngle: pose.startAngle, sweepAngle: pose.sweepAngle, w: 2.8, glow: 10 });
        p.arc(t.I.x, t.I.y, t.r, PAL.blue, { w: 2.1, dash: [5, 5], glow: 6 });
        p.kineticDot(pose.P.x, pose.P.y, { r: 6.5 });
      } else if (pose?.mode === 'dse2019') {
        for (const v of [A, B, C]) p.longLine(v.x, v.y, t.I.x - v.x, t.I.y - v.y, 'rgba(52,211,153,.35)', { dash: [5, 6], w: 1.3 });
        p.longLine(C.x, C.y, t.I.x - C.x, t.I.y - C.y, PAL.pink, { w: 2.6, ray: true, progress: pose.bisectorReveal, glow: 8 });
        const footAB = M.footOfPerpendicular(t.I, A, B);
        if (footAB.valid && pose.radiusReveal > 0.01) {
          p.seg(t.I.x, t.I.y, footAB.x, footAB.y, PAL.gold, { dash: [3, 4], w: 2.0, progress: pose.radiusReveal, glow: 8 });
          if (pose.radiusReveal >= 0.7) p.label(`r = ${fmtN(t.r)}`, t.I.x, (t.I.y + footAB.y) / 2, { dx: 10, size: 11.5, color: PAL.gold, pill: true });
        }
        p.arc(t.I.x, t.I.y, t.r, 'rgba(140,226,176,.22)', { dash: [5, 6], w: 1.3, glow: 0 });
        if (pose.incircleSweep > 0.01) {
          p.arc(t.I.x, t.I.y, t.r, PAL.gold, { startAngle: -Math.PI / 2, sweepAngle: pose.incircleSweep, w: 2.6, glow: 10 });
          if (pose.incircleSweep < Math.PI * 2 - 0.05) {
            const ang = -Math.PI / 2 + pose.incircleSweep;
            p.kineticDot(t.I.x + t.r * Math.cos(ang), t.I.y + t.r * Math.sin(ang), { r: 6 });
          }
        }
      } else {
        if (act === 'O') {
          for (const [p1, p2] of sides) p.longLine((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, -(p2.y - p1.y), p2.x - p1.x, 'rgba(34,211,238,.4)', { dash: [5, 6], w: 1.4 });
          p.arc(t.O.x, t.O.y, t.R, 'rgba(34,211,238,.75)', { w: 2, dash: [6, 6] });
        } else if (act === 'I') {
          for (const v of [A, B, C]) p.longLine(v.x, v.y, t.I.x - v.x, t.I.y - v.y, 'rgba(52,211,153,.45)', { dash: [5, 6], w: 1.4 });
          p.arc(t.I.x, t.I.y, t.r, 'rgba(52,211,153,.7)', { w: 2, dash: [6, 6] });
          if (st.show2019Bisector) {
            p.longLine(C.x, C.y, t.I.x - C.x, t.I.y - C.y, PAL.pink, { w: 2.5 });
            const footAB = M.footOfPerpendicular(t.I, A, B);
            if (footAB.valid) {
              p.seg(t.I.x, t.I.y, footAB.x, footAB.y, PAL.amber, { dash: [3, 4], w: 1.8 });
              p.label(`r = ${fmtN(t.r)}`, t.I.x, (t.I.y + footAB.y) / 2, { dx: 8, size: 11.5, color: PAL.amber, pill: true });
            }
          }
        } else if (act === 'G') {
          for (const [v, p1, p2] of sides) p.seg(v.x, v.y, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2, 'rgba(251,191,36,.55)', { dash: [5, 6], w: 1.5 });
        } else {
          for (const [v, p1, p2] of sides) p.longLine(v.x, v.y, -(p2.y - p1.y), p2.x - p1.x, 'rgba(244,114,182,.45)', { dash: [5, 6], w: 1.4 });
        }
      }

      // Highlight right angle or obtuse angle during kinetic swing
      if (pose?.mode === 'swing') {
        if (pose.atRight) {
          const abL = Math.hypot(B.x - A.x, B.y - A.y) || 1;
          const acL = Math.hypot(C.x - A.x, C.y - A.y) || 1;
          p.rightAngle(A.x, A.y, { x: (B.x - A.x) / abL, y: (B.y - A.y) / abL }, { x: (C.x - A.x) / acL, y: (C.y - A.y) / acL }, PAL.gold, 0.62);
        } else if (t.triangleType === 'obtuse') {
          for (const [V, P1, P2] of [[A, B, C], [B, A, C], [C, A, B]]) {
            const dotV = (P1.x - V.x) * (P2.x - V.x) + (P1.y - V.y) * (P2.y - V.y);
            if (dotV < 0) {
              p.angleArc(V.x, V.y, Math.atan2(P1.y - V.y, P1.x - V.x), Math.atan2(P2.y - V.y, P2.x - V.x), 1.3, PAL.pink, {
                fill: 'rgba(255,156,134,.18)',
              });
              break;
            }
          }
        }
      }

      if (st.euler && t.eulerLineValid) {
        p.longLine(t.O.x, t.O.y, t.H.x - t.O.x, t.H.y - t.O.y, 'rgba(251,191,36,.75)', { dash: [6, 6], w: 1.8 });
        const ex = t.O.x + (t.H.x - t.O.x) * loopT;
        const ey = t.O.y + (t.H.y - t.O.y) * loopT;
        p.pulseDot(ex, ey, 'rgba(251,191,36,.8)', 3.8, 10);
      }

      const showC = (k, pt, col, dx, dy, align = 'left', forceHalo = false) => {
        if (!st.showAll && st.active !== k) return;
        const outTag = t.outside[k] ? (lang === 'en' ? ' (OUT)' : ' (形外)') : '';
        p.dot(pt.x, pt.y, col, st.active === k ? 7 : 5.5, { label: `${k}${outTag}`, dx, dy, align, glow: 14 });
        if ((st.active === k || forceHalo) && p.isInside(pt.x, pt.y, 16)) {
          c.save();
          c.beginPath();
          c.rect(p.a.x - 2, p.a.y - 2, p.a.w + 4, p.a.h + 4);
          c.clip();
          c.strokeStyle = col;
          c.lineWidth = forceHalo ? 1.5 : 1.3;
          c.globalAlpha = 0.65;
          c.beginPath();
          c.arc(p.X(pt.x), p.Y(pt.y), 11 + Math.sin(time * 4) * 2.5, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        }
      };
      if (t.isEquilateral) {
        p.dot(t.G.x, t.G.y, PAL.amber, 7, { label: 'O = I = G = H', dx: 10, dy: -12, align: 'left', glow: 14 });
        if (pose?.mode === 'equilateral' && p.isInside(t.G.x, t.G.y, 16)) {
          c.save();
          c.beginPath(); c.rect(p.a.x - 2, p.a.y - 2, p.a.w + 4, p.a.h + 4); c.clip();
          c.strokeStyle = PAL.gold;
          c.lineWidth = 1.6;
          c.globalAlpha = 0.65;
          c.beginPath();
          c.arc(p.X(t.G.x), p.Y(t.G.y), 12 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        }
      } else {
        const iLeftOfG = t.I.x <= t.G.x;
        const obtHalo = Boolean(pose?.mode === 'swing' && t.triangleType === 'obtuse');
        showC('O', t.O, PAL.cyan, 8, -14, 'left', obtHalo);
        showC('I', t.I, PAL.green, iLeftOfG ? -10 : 10, 10, iLeftOfG ? 'right' : 'left', false);
        showC('G', t.G, PAL.amber, iLeftOfG ? 10 : -10, -10, iLeftOfG ? 'left' : 'right', false);
        showC('H', t.H, PAL.pink, 10, 16, 'left', obtHalo);
      }

      let pillText = '';
      if (t.triangleType === 'obtuse') {
        pillText = lang === 'en' ? 'Obtuse △: BOTH O & H lie outside!' : '鈍角 △：外心 O 同垂心 H 一齊喺形外！';
      } else if (t.isEquilateral) {
        pillText = lang === 'en' ? 'Equilateral △: O = I = G = H coincide' : '等邊 △：四心重合，歐拉線不唯一';
      } else if (pose?.mode === 'swing' && pose.atRight) {
        pillText = lang === 'en' ? 'Right △ (90°): O on hypotenuse mid, H at vertex' : '直角 △ (90°)：O 喺斜邊中點，H 喺直角頂點';
      } else if (pose?.mode === 'swing') {
        pillText = lang === 'en' ? 'Acute △: O, I, G, H all inside △' : '銳角 △：四心全部喺三角形內';
      } else if (pose?.mode === 'dse2019') {
        pillText = lang === 'en' ? 'pr = 2a · 8x − y − 60 = 0' : 'pr = 2a · 角平分線 8x − y − 60 = 0';
      }
      if (pillText) {
        drawConditionPill(c, pillText, p.a, { compact, size: compact ? 13 : 16 });
      }
    }

    for (const h of this._handles) {
      const v = h.id === 'A' ? A : h.id === 'B' ? B : C;
      if (h.id === 'C' && pose?.mode === 'swing') {
        p.kineticDot(v.x, v.y, { r: 7.5, label: 'C', dx: 12, dy: -12, align: 'left' });
      } else {
        p.dot(v.x, v.y, PAL.white, 6, { label: h.id, dx: -14, dy: -12, glow: 8 });
      }
    }
    this._syncKineticSliders?.(pose, st);
    panelR(c, W, 80, this.getTelemetry(st, lang, { demoState: pose }), { hidden: hideInfo });
  },
};

/* ============================================================================
 * 9 | Finale: Knowledge Constellation & Study Routes (R1-R4)
 * ============================================================================ */
const S9 = {
  id: 's9',
  level: 'ALL',
  chapter: { zh: '第 10 站', en: 'Station 10' },
  short: { zh: '星圖', en: 'Map' },
  dockTitle: { zh: '知識星圖', en: 'Map' },
  title: { zh: '終幕：跨課題路線與知識地圖', en: 'Finale: Multi-Path Study Routes & Mastery Map' },
  isGeometric: false,
  modes: [
    {
      id: 'A',
      label: { zh: '全部課題 (9)', en: 'All (9)' },
      isActive: (st) => (st.mapFilter || 'all') === 'all',
      apply: (st) => { st.mapFilter = 'all'; },
    },
    {
      id: 'B',
      label: { zh: '基礎 (F)', en: 'Found. (F)' },
      isActive: (st) => st.mapFilter === 'F',
      apply: (st) => { st.mapFilter = 'F'; },
    },
    {
      id: 'C',
      label: { zh: '非基礎 (NF)', en: 'Non-F (NF)' },
      isActive: (st) => st.mapFilter === 'NF',
      apply: (st) => { st.mapFilter = 'NF'; },
    },
  ],
  presets: ROUTES.map((r, i) => ({
    id: `s9-r${i + 1}`,
    pedagogy: 'P8',
    label: { zh: r.labelZh, en: r.labelEn },
    vals: { selected: i + 1, [`r${i + 1}`]: true },
  })),
  init() {
    return { selected: 1, mapFilter: 'all', r1: true, r2: false, r3: false, r4: false, r5: false, activePreset: 's9-r1', mood: 'happy' };
  },
  beats: [
    { say: { zh: '由一個點出發，串連起聯立、直線、二次、對數、軌跡、圓同四心！', en: 'From one point, every HKDSE topic connects into one unified constraint journey!' }, dur: 4.0 },
    { say: { zh: '揀選 R1–R5 溫習路線卡，睇清楚公開試跨課題點樣串連出題！', en: 'Select R1–R5 study routes to see how HKDSE questions connect topics!' }, dur: 999, ctrl: 'routes', wait: 'allRoutes', mood: 'think' },
    { say: { zh: '你而家可以打開右上角「DSE 小測」實戰選擇題與長題目，或者任意點擊星圖節點重訪各站！', en: 'Try the synced DSE Quiz (MC & long questions) or click any constellation node to revisit a station!' }, dur: 4.2, set: { mood: 'happy' } },
  ],
  ints: {
    allRoutes: {
      goal: (st) => st.r1 && st.r2 && st.r3 && st.r4 && st.r5,
      hint: { zh: '撳齊五張溫習路線卡 (R1–R5)', en: 'Click all 5 study routes (R1–R5)' },
      doneSay: { zh: '路線愈熟，見到新題型都懂得由條件出發！', en: 'The more routes you master, the faster you solve unseen exam combinations!' },
      doneDur: 4.0,
    },
  },
  buildLabControls(api) {
    const lang = api.lang;
    const st = api.st;
    const r = ROUTES[(st.selected || 1) - 1] || ROUTES[0];
    const startIdx = r.nodes[0] ?? 0;
    const badge = el('span', {
      cls: 'mini',
      text: `${r.id}: ${lang === 'en' ? r.descEn : r.descZh}`,
    });
    const jumpStart = choiceBtn(
      lang === 'en' ? 'Open Start Station →' : '跳至路線起點站 →',
      () => api.startScene(startIdx),
      { color: 'var(--cyan)' }
    );
    return el('div', { cls: 'row' }, badge, jumpStart);
  },
  ctrls: {
    routes(api) {
      const lang = api.lang;
      const st = api.st;
      return el('div', { cls: 'choices' }, ROUTES.map((r, i) =>
        choiceBtn(lang === 'en' ? r.labelEn : r.labelZh, () => {
          st.selected = i + 1;
          st['r' + (i + 1)] = true;
          st.activePreset = `s9-r${i + 1}`;
          api.explore();
          api.check();
          api.refresh();
        }, { cls: st.selected === i + 1 ? 'on' : '', color: 'var(--green)' })
      ));
    },
  },
  hit(px, py) {
    if (!this._handles) return null;
    for (const h of this._handles) {
      if (Math.hypot(px - h.x, py - h.y) < 22) return h;
    }
    return null;
  },
  getTelemetry(st, lang) {
    const r = ROUTES[(st.selected || 1) - 1] || ROUTES[0];
    const fStr = st.mapFilter === 'F' ? (lang === 'en' ? 'Filter: Foundation' : '篩選：基礎課題') : st.mapFilter === 'NF' ? (lang === 'en' ? 'Filter: Non-Foundation' : '篩選：非基礎課題') : (lang === 'en' ? 'Filter: All Topics' : '篩選：全課程');
    return [
      { t: lang === 'en' ? r.labelEn : r.labelZh, color: PAL.green, size: 15, bold: true },
      { t: lang === 'en' ? r.descEn : r.descZh, color: PAL.cyan, size: 13.5, bold: true },
      { t: fStr, color: PAL.amber, size: 12.5, bold: true },
    ];
  },
  render(c, W, H, st, time, lang, opts = {}) {
    bg(c, W, H, { time, reducedMotion: opts.reducedMotion });
    const compact = W < 860;
    const hideInfo = opts.showInfo === false;
    const loopT = opts.loopFrac ?? 0;
    const names = lang === 'en'
      ? ['Plans', 'Simult.', 'Lines', 'Quad', 'Transf.', 'Log', 'Locus', 'Circle', 'Centres']
      : ['收費', '聯立', '直線', '二次', '變換', '對數', '軌跡', '圓', '四心'];
    const nodeLvls = ['F', 'F', 'F', 'F', 'NF', 'NF', 'NF', 'NF', 'NF'];
    const cols = [PAL.amber, PAL.cyan, PAL.cyan, PAL.amber, PAL.cyan, PAL.violet, PAL.pink, PAL.pink, PAL.green];
    const n = names.length;
    const mx = compact ? 28 : 88;
    const baseY = H * 0.54;
    const amp = compact ? 36 : 72;
    const pos = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      pos.push({ x: mx + t * (W - 2 * mx), y: baseY - Math.sin(Math.PI * t) * amp + (i % 2 ? 12 : -12) });
    }
    c.save();
    c.strokeStyle = 'rgba(255,213,138,.36)';
    c.lineWidth = 2;
    c.beginPath();
    pos.forEach((q, i) => { if (i === 0) c.moveTo(q.x, q.y); else c.lineTo(q.x, q.y); });
    c.stroke();
    c.restore();

    const route = ROUTES[(st.selected || 1) - 1] || ROUTES[0];
    const set = new Set(route.nodes);
    const arcs = Math.max(0, route.nodes.length - 1);
    for (let k = 0; k < arcs; k++) {
      const q1 = pos[route.nodes[k]], q2 = pos[route.nodes[k + 1]];
      if (!q1 || !q2) continue;
      const cxP = (q1.x + q2.x) / 2;
      const cyP = Math.min(q1.y, q2.y) - (compact ? 42 : 76);
      c.save();
      c.strokeStyle = PAL.green; c.lineWidth = 3;
      c.shadowColor = PAL.green; c.shadowBlur = 14;
      c.beginPath();
      c.moveTo(q1.x, q1.y - 8);
      c.quadraticCurveTo(cxP, cyP, q2.x, q2.y - 8);
      c.stroke();
      c.restore();
    }
    if (arcs > 0) {
      const segPos = Math.min(arcs - 1e-6, loopT * arcs);
      const kIdx = Math.floor(segPos);
      const u = segPos - kIdx;
      const q1 = pos[route.nodes[kIdx]], q2 = pos[route.nodes[kIdx + 1]];
      if (q1 && q2) {
        const cxP = (q1.x + q2.x) / 2;
        const cyP = Math.min(q1.y, q2.y) - (compact ? 42 : 76);
        const omt = 1 - u;
        const pxT = omt * omt * q1.x + 2 * omt * u * cxP + u * u * q2.x;
        const pyT = omt * omt * (q1.y - 8) + 2 * omt * u * cyP + u * u * (q2.y - 8);
        dot(c, pxT, pyT, '#fff1d6', 4.5, 16);
      }
    }
    const mf = st.mapFilter || 'all';
    this._handles = [];
    for (let i = 0; i < n; i++) {
      const q = pos[i];
      const isSel = set.has(i);
      const matchesFilter = mf === 'all' || nodeLvls[i] === mf;
      this._handles.push({ id: 'node_' + i, action: 'goto', stationIdx: i, x: q.x, y: q.y });
      c.save();
      c.globalAlpha = matchesFilter ? 1 : 0.28;
      dot(c, q.x, q.y, cols[i], isSel ? 8.5 : 5.5, isSel ? 20 : 10);
      if (isSel) {
        c.strokeStyle = 'rgba(255,255,255,.8)';
        c.lineWidth = 1.5;
        c.beginPath(); c.arc(q.x, q.y, 13 + Math.sin(time * 3 + i) * 1.5, 0, Math.PI * 2); c.stroke();
      }
      txt(c, names[i], q.x, q.y + (i % 2 === 0 ? -24 : 26), { size: compact ? 11 : 13.5, color: PAL.white, bold: true, align: 'center' });
      c.restore();
    }
    const headerX = (compact || hideInfo) ? W / 2 : Math.max(240, (W - 392) / 2);
    txt(c, `${route.id} · ${lang === 'en' ? route.descEn : route.descZh}`, headerX, compact ? 64 : 88, { size: compact ? 13 : 16, color: PAL.green, align: 'center', bold: true, maxWidth: (compact || hideInfo) ? W - 24 : Math.max(260, W - 408) });
    txt(c, lang === 'en' ? 'Click any constellation node to jump directly to that station' : '點擊任一節點直達該站', W / 2, Math.min(H - 54, baseY + amp + 44), { size: compact ? 11.5 : 13, color: PAL.cyan, align: 'center', pill: true });
    panelR(c, W, 80, this.getTelemetry(st, lang), { hidden: hideInfo });
  },
};

export const SCENES = [S0, S1, S2, S3, S4, S5, S6, S7, S8, S9];
