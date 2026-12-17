/**
 * Uni+ `一個點嘅旅程` V2 — Application Controller
 * Integrates SSOT `mathEngine.js`, equal-aspect `PlotEngine`, `SessionStateStack`,
 * whitelisted Deep Links, `MATHMAP` Glossary/Quiz/Routes, Audio-Master 3-clock engine,
 * Mobile Theatre Mode, and Teacher Mode.
 */
import * as M from './mathEngine.js';
import { PAL, stick } from './plotEngine.js';
import { SCENES } from './scenes.js';
import { GLOSSARY, PAST_PAPER_SLOTS, QUIZ_BANK, UI_TEXT } from './mathmapBridge.js';
import { MASTERY_RANK, SessionStateStack, buildDeepLink, clearProgress, loadProgress, parseDeepLink, saveProgress, upgradeMastery } from './stateManager.js';
import { TourAudioEngine } from './tourAudioEngine.js';

const $ = (id) => document.getElementById(id);

export function initApp() {
  const canvas = $('screen');
  const ctx = canvas.getContext('2d');
  const stageEl = $('stage');
  const subEl = $('subtitle');
  const kickEl = $('kicker');
  const titleEl = $('stitle');
  const controlsEl = $('controls');
  const fbEl = $('feedback');
  const timelineEl = $('timeline');
  const stampsEl = $('stamps');
  const sceneInfoEl = $('sceneinfo');
  const playBtn = $('btn-play');
  const speedBtn = $('btn-speed');
  const errEl = $('err');
  const telemetryBarEl = $('mobile-telemetry');
  const telemetryToggleBtn = $('btn-telemetry-toggle');
  const audioStatusEl = $('audio-status');

  const stack = new SessionStateStack();
  const audioEngine = new TourAudioEngine();

  let VW = 0;
  let VH = 0;
  let DPR = 1;

  const E = {
    lang: 'zh',
    sceneIdx: 0,
    beatIdx: 0,
    sc: null,
    st: null,
    snapshots: [],
    tweens: [],
    t: 0,
    subT: 0,
    subFull: '',
    waiting: false,
    durOverride: 0,
    goalDone: false,
    clock: 0,
    speed: 1,
    playing: true,
    finished: false,
    sceneGap: 0,
    drag: null,
    teacherMode: false,
    theatreMode: false,
    mobileDrawerOpen: false,
    glossaryFilter: 'all',
    mastery: {},
    quizIndex: 0,
    quizAnswers: Array(QUIZ_BANK.length).fill(null),
    quizRevealed: Array(QUIZ_BANK.length).fill(false),
    curFill: null,
  };
  SCENES.forEach((sc) => { E.mastery[sc.id] = 'unvisited'; });

  const reducedMotion = () =>
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function tUi(key) {
    return (UI_TEXT[E.lang] && UI_TEXT[E.lang][key]) || UI_TEXT.zh[key] || key;
  }

  function showErr(err) {
    const msg = (err && (err.stack || err.message)) || String(err);
    if (errEl) {
      errEl.textContent = msg;
      errEl.style.display = 'block';
    }
    if (window.console) console.error(err);
  }
  window.addEventListener('error', (ev) => showErr(ev.error || ev.message));

  function resize() {
    const r = stageEl.getBoundingClientRect();
    VW = Math.max(260, Math.round(r.width));
    VH = Math.max(180, Math.round(r.height));
    DPR = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(VW * DPR);
    const ch = Math.round(VH * DPR);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
      if (E.sc && E.st) draw();
    }
  }

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function setSubtitle(objOrStr) {
    const s = typeof objOrStr === 'string' ? objOrStr : (objOrStr && (objOrStr[E.lang] || objOrStr.zh)) || '';
    E.subFull = s;
    const instant = reducedMotion() || !E.playing || E.teacherMode;
    E.subT = instant ? 99 : 0;
    if (subEl) subEl.textContent = instant ? s : '';
  }

  function setFeedback(msg, kind) {
    if (!fbEl) return;
    fbEl.textContent = msg || '';
    fbEl.className = 'feedback ' + (kind || '');
    fbEl.style.display = msg ? 'block' : 'none';
  }
  function clearFeedback() {
    setFeedback('');
  }

  function syncHtmlLang() {
    document.documentElement.lang = E.lang === 'en' ? 'en' : 'zh-HK';
    $('brand-title').textContent = tUi('brandTitle');
    $('brand-sub').textContent = tUi('brandSub');
    $('top-hint').textContent = tUi('hint');
    $('btn-lang').textContent = tUi('langBtn');
    $('btn-theatre').textContent = E.theatreMode ? tUi('theatreExit') : tUi('theatreEnter');
    $('btn-teacher').textContent = E.teacherMode ? tUi('teacherOn') : tUi('teacherOff');
    $('btn-teacher').classList.toggle('on', E.teacherMode);
    $('btn-glossary').textContent = tUi('glossaryBtn');
    $('btn-quiz').textContent = tUi('quizBtn');
    $('btn-reset').textContent = tUi('resetBtn');
    $('btn-share').textContent = tUi('shareBtn');
    if (speedBtn) {
      speedBtn.textContent = `${E.speed}×`;
      speedBtn.title = tUi('speedLabel');
      speedBtn.setAttribute('aria-label', tUi('speedLabel'));
    }
    const resetProgBtn = $('btn-quiz-reset-progress');
    if (resetProgBtn) resetProgBtn.textContent = tUi('resetProgressBtn');
    const footEl = $('footer-text');
    if (footEl) {
      footEl.innerHTML = `${tUi('footerHtmlPrefix')}<a href="./一個點嘅旅程.html" style="color:var(--cyan)">${tUi('footerBaselineLink')}</a>${tUi('footerSuffix')}`;
    }
    if (audioStatusEl) audioStatusEl.textContent = tUi('audioSilentLabel');
    if (telemetryToggleBtn) {
      telemetryToggleBtn.textContent = E.mobileDrawerOpen ? tUi('mobileDrawerClose') : tUi('mobileDrawerOpen');
    }
  }

  function applySets(set, beat) {
    for (const k in set) {
      const v = set[k];
      if (v && typeof v === 'object') {
        E.st[k] = clone(v);
        continue;
      }
      if (beat && beat.tween && typeof v === 'number' && Number.isFinite(v) && !reducedMotion()) {
        const cur = Number(E.st[k]) || 0;
        if (Math.abs(cur - v) < 1e-9) {
          E.st[k] = v;
          continue;
        }
        E.tweens.push({ k, a: cur, b: v, t: 0, d: Math.max(0.3, Math.min((beat.dur || 3) * 0.6, 2.2)) });
      } else {
        E.st[k] = v;
      }
    }
  }

  function enterBeat(j) {
    if (E.snapshots[j]) E.st = clone(E.snapshots[j]);
    else E.snapshots[j] = clone(E.st);
    E.beatIdx = j;
    E.t = 0;
    E.subT = (reducedMotion() || !E.playing || E.teacherMode) ? 99 : 0;
    E.durOverride = 0;
    E.tweens = [];
    E.goalDone = false;
    E.drag = null;
    const b = E.sc.beats[j];
    E.waiting = Boolean(b.wait) && !E.teacherMode;
    applySets(b.set || {}, b);
    setSubtitle(b.say || '');
    clearFeedback();
    buildControls();
    updateTimeline();
    updateTelemetryBar();
  }

  function startScene(i, { resetMastery = false } = {}) {
    i = Math.max(0, Math.min(SCENES.length - 1, i));
    E.sceneIdx = i;
    E.sc = SCENES[i];
    E.st = E.sc.init();
    E.snapshots = [];
    E.sceneGap = 0;
    E.finished = false;
    E.tweens = [];
    E.drag = null;
    E.playing = !E.teacherMode;
    if (!resetMastery) {
      upgradeMastery(E.mastery, E.sc.id, 'visited');
      saveProgress(E.mastery, E.quizAnswers);
    }
    updateChrome();
    enterBeat(0);
    updatePlayBtn();
  }

  function jumpToBeat(j) {
    const n = E.sc.beats.length;
    j = Math.max(0, Math.min(n - 1, j));
    if (j === E.beatIdx) return;
    if (E.snapshots[j]) {
      enterBeat(j);
    } else {
      E.st = E.sc.init();
      E.snapshots = [];
      E.tweens = [];
      for (let k = 0; k < j; k++) applySets(E.sc.beats[k].set || {}, null);
      E.snapshots[j] = clone(E.st);
      enterBeat(j);
    }
    clearFeedback();
  }

  function updateProgressBar() {
    if (!E.curFill || !E.sc) return;
    const b = E.sc.beats[E.beatIdx];
    const dur = E.durOverride || (b && b.dur) || 4;
    const p = Math.min(1, E.t / Math.max(0.2, Math.min(dur, 60)));
    E.curFill.style.transform = 'scaleX(' + p + ')';
  }

  function advance() {
    E.tweens = [];
    const sc = E.sc;
    const j = E.beatIdx;
    if (j < sc.beats.length - 1) {
      enterBeat(j + 1);
      clearFeedback();
      return;
    }
    upgradeMastery(E.mastery, sc.id, 'understood');
    saveProgress(E.mastery, E.quizAnswers);
    updateStamps();
    if (E.sceneIdx < SCENES.length - 1) {
      E.sceneGap = 0.7;
    } else {
      E.finished = true;
      E.playing = false;
      E.waiting = false;
      buildControls(true);
      updatePlayBtn();
    }
  }

  function checkGoal() {
    if (!E.waiting || !E.sc) return;
    const b = E.sc.beats[E.beatIdx];
    const it = b.wait && E.sc.ints && E.sc.ints[b.wait];
    if (it && it.goal(E.st)) completeInteraction(it);
  }

  function completeInteraction(it) {
    E.waiting = false;
    E.goalDone = true;
    setSubtitle(it.doneSay || '');
    E.t = 0;
    E.durOverride = it.doneDur || 3.4;
    E.st.mood = 'happy';
    E.tweens = [];
    upgradeMastery(E.mastery, E.sc.id, 'understood');
    saveProgress(E.mastery, E.quizAnswers);
    updateStamps();
    clearFeedback();
    buildControls();
  }

  function skipInteraction() {
    if (!E.waiting) return;
    E.waiting = false;
    clearFeedback();
    advance();
  }

  function update(rawDt, clampedDt) {
    E.clock += clampedDt;
    const sp = E.speed || 1;
    if (E.sceneGap > 0) {
      if (E.playing) {
        E.sceneGap -= rawDt * sp;
        if (E.sceneGap <= 0) startScene(E.sceneIdx + 1);
      }
      return;
    }
    if (!E.st) return;
    E.subT += rawDt * sp;
    if (!E.playing) return;
    for (let i = E.tweens.length - 1; i >= 0; i--) {
      const tw = E.tweens[i];
      tw.t += rawDt * sp;
      const k = Math.min(1, tw.t / tw.d);
      const ease = 1 - Math.pow(1 - k, 3);
      E.st[tw.k] = tw.a + (tw.b - tw.a) * ease;
      if (k >= 1) E.tweens.splice(i, 1);
    }
    if (E.waiting) {
      checkGoal();
      return;
    }
    if (E.teacherMode) return; // Teacher Mode never auto-advances beats unexpectedly
    const b = E.sc.beats[E.beatIdx];
    const dur = E.durOverride || (b && b.dur) || 4;
    E.t += rawDt * sp;
    if (E.t >= dur) advance();
  }

  function updateTelemetryBar() {
    if (controlsEl && E.st) {
      controlsEl.querySelectorAll('.preset-row .seg[data-preset-id]').forEach((btn) => {
        btn.classList.toggle('on', btn.dataset.presetId === E.st.activePreset);
      });
    }
    if (!telemetryBarEl || !E.sc || !E.st) return;
    const lines = typeof E.sc.getTelemetry === 'function' ? E.sc.getTelemetry(E.st, E.lang, { teacherMode: E.teacherMode }) : [];
    telemetryBarEl.innerHTML = '';
    lines.forEach((l) => {
      const item = document.createElement('div');
      item.className = 'tele-line' + (l.mono ? ' mono' : '');
      item.style.color = l.color || PAL.white;
      item.textContent = l.t;
      telemetryBarEl.append(item);
    });
  }

  const api = {
    get st() { return E.st; },
    get lang() { return E.lang; },
    get teacherMode() { return E.teacherMode; },
    set(k, v) { if (E.st) E.st[k] = v; updateTelemetryBar(); },
    explore() {
      if (E.sc) {
        upgradeMastery(E.mastery, E.sc.id, 'explored');
        updateStamps();
      }
      updateTelemetryBar();
    },
    check() { checkGoal(); updateTelemetryBar(); },
    refresh() { buildControls(); updateTelemetryBar(); },
    feedback(msg, kind) { setFeedback(msg, kind); },
    skip() { skipInteraction(); },
    jumpBeat(j) { jumpToBeat(j); },
    startScene(i) { startScene(i); },
  };

  function buildControls(end = false) {
    controlsEl.innerHTML = '';
    let any = false;
    if (end) {
      const row = document.createElement('div');
      row.className = 'row';
      const lbl = document.createElement('span');
      lbl.className = 'mini';
      lbl.textContent = tUi('finishedBanner');
      const b1 = document.createElement('button');
      b1.className = 'btn';
      b1.style.setProperty('--bc', 'var(--green)');
      b1.textContent = tUi('replayAll');
      b1.onclick = () => startScene(0);
      const b2 = document.createElement('button');
      b2.className = 'btn';
      b2.textContent = tUi('quizBtn');
      b2.onclick = () => openQuizModal();
      row.append(lbl, b1, b2);
      controlsEl.append(row);
      any = true;
    } else if (E.sc) {
      const b = E.sc.beats[E.beatIdx];
      if (E.teacherMode) {
        const tRow = document.createElement('div');
        tRow.className = 'goalrow';
        const tag = document.createElement('span');
        tag.className = 'goaltag';
        tag.textContent = tUi('teacherOn');
        const txtNode = document.createElement('span');
        txtNode.className = 'goaltext';
        txtNode.textContent = tUi('teacherHiddenHint');
        tRow.append(tag, txtNode);
        controlsEl.append(tRow);
        any = true;
      } else if (E.waiting && b.wait) {
        const it = (E.sc.ints && E.sc.ints[b.wait]) || {};
        const gRow = document.createElement('div');
        gRow.className = 'goalrow';
        const tag = document.createElement('span');
        tag.className = 'goaltag';
        tag.textContent = tUi('tryTag');
        const gTxt = document.createElement('span');
        gTxt.className = 'goaltext';
        gTxt.textContent = (it.hint && (it.hint[E.lang] || it.hint.zh)) || '';
        const skBtn = document.createElement('button');
        skBtn.className = 'btn skip';
        skBtn.textContent = tUi('skipBtn');
        skBtn.onclick = () => skipInteraction();
        gRow.append(tag, gTxt, skBtn);
        controlsEl.append(gRow);
        any = true;
      }
      if (b && b.ctrl && E.sc.ctrls && E.sc.ctrls[b.ctrl]) {
        try {
          const node = E.sc.ctrls[b.ctrl](api);
          if (node) { controlsEl.append(node); any = true; }
        } catch (err) { showErr(err); }
      } else if (E.sc.ctrls) {
        // Fallback: expose primary control when paused/teacher mode so users can always interact
        const firstKey = Object.keys(E.sc.ctrls)[0];
        if (firstKey && E.teacherMode) {
          try {
            const node = E.sc.ctrls[firstKey](api);
            if (node) { controlsEl.append(node); any = true; }
          } catch (err) { showErr(err); }
        }
      }
    }
    controlsEl.style.display = any ? '' : 'none';
    if (fbEl) fbEl.style.display = fbEl.textContent ? 'block' : 'none';
  }

  function updatePlayBtn() {
    if (playBtn) {
      playBtn.textContent = E.playing ? '⏸' : '▶';
      playBtn.setAttribute('aria-label', tUi('playPause'));
      playBtn.title = tUi('playPause');
    }
  }

  function updateChrome() {
    if (!E.sc) return;
    kickEl.textContent = E.sc.chapter[E.lang] || E.sc.chapter.zh;
    titleEl.textContent = E.sc.title[E.lang] || E.sc.title.zh;
    updateStamps();
    updateTelemetryBar();
  }

  function updateStamps() {
    stampsEl.innerHTML = '';
    const mLabels = tUi('masteryLabels');
    SCENES.forEach((sc, i) => {
      const rankKey = E.mastery[sc.id] || 'unvisited';
      const b = document.createElement('button');
      b.className = 'stamp' + (i === E.sceneIdx ? ' current' : '') + (MASTERY_RANK[rankKey] >= 3 ? ' done' : '');
      b.title = `${sc.short[E.lang]} (${mLabels[rankKey]})`;
      b.onclick = () => startScene(i);
      const dotEl = document.createElement('span');
      dotEl.className = 'stamp-dot';
      const nameEl = document.createElement('span');
      nameEl.className = 'stamp-name';
      nameEl.textContent = sc.short[E.lang];
      const badgeEl = document.createElement('span');
      badgeEl.className = 'stamp-rank';
      badgeEl.textContent = rankKey === 'unvisited' ? '' : `· ${mLabels[rankKey]}`;
      b.append(dotEl, nameEl, badgeEl);
      stampsEl.append(b);
    });
    const chap = E.sc ? E.sc.chapter[E.lang] : '';
    sceneInfoEl.textContent = `${chap} · ${E.sceneIdx + 1} / ${SCENES.length}`;
  }

  function updateTimeline() {
    timelineEl.innerHTML = '';
    E.curFill = null;
    if (!E.sc) return;
    E.sc.beats.forEach((b, i) => {
      const inner = document.createElement('div');
      inner.className = 'tfill';
      const seg = document.createElement('button');
      seg.className = 'tseg' + (i < E.beatIdx ? ' done' : i === E.beatIdx ? ' cur' : '');
      const sayStr = typeof b.say === 'string' ? b.say : (b.say && (b.say[E.lang] || b.say.zh)) || '';
      seg.title = sayStr.slice(0, 42);
      seg.setAttribute('aria-label', `${E.lang === 'en' ? 'Step' : '第'} ${i + 1}`);
      seg.onclick = () => jumpToBeat(i);
      seg.append(inner);
      if (i === E.beatIdx) E.curFill = inner;
      timelineEl.append(seg);
    });
  }

  function stepBeat(d) {
    let j = E.beatIdx + d;
    if (j < 0) {
      if (E.sceneIdx > 0) startScene(E.sceneIdx - 1);
      return;
    }
    if (j >= E.sc.beats.length) {
      if (E.sceneIdx < SCENES.length - 1) startScene(E.sceneIdx + 1);
      else {
        E.waiting = false;
        E.playing = false;
        advance();
      }
      return;
    }
    if (d === 1 && j === E.beatIdx + 1) {
      E.tweens = [];
      advance();
      return;
    }
    jumpToBeat(j);
  }

  /* ---------- Language, Theatre, Teacher Mode & SessionStateStack ---------- */
  function setLanguage(nextLang) {
    const clean = nextLang === 'en' ? 'en' : 'zh';
    if (E.lang === clean) return;
    E.lang = clean;
    syncHtmlLang();
    // Preserve exact E.sceneIdx, E.beatIdx, and E.st (MAT-030)!
    updateChrome();
    const b = E.sc && E.sc.beats[E.beatIdx];
    if (b) setSubtitle(b.say || '');
    buildControls(E.finished);
    updateTimeline();
    renderGlossaryModal();
    renderQuizModal();
  }

  function toggleTheatre(force) {
    const next = typeof force === 'boolean' ? force : !E.theatreMode;
    E.theatreMode = next;
    document.body.classList.toggle('theatre-mode', next);
    if (next) E.mobileDrawerOpen = false;
    $('drawer-panel').classList.toggle('open', E.mobileDrawerOpen);
    syncHtmlLang();
    requestAnimationFrame(resize);
  }

  function toggleTeacher(force) {
    const next = typeof force === 'boolean' ? force : !E.teacherMode;
    if (next && !E.teacherMode) {
      stack.push('teacher', { playing: E.playing, waiting: E.waiting });
      E.playing = false;
      E.waiting = false;
    } else if (!next && E.teacherMode) {
      const snap = stack.pop('teacher');
      if (snap) {
        E.playing = snap.playing;
        E.waiting = snap.waiting;
      }
    }
    E.teacherMode = next;
    syncHtmlLang();
    buildControls(E.finished);
    updateTelemetryBar();
    updatePlayBtn();
    renderQuizModal();
    draw();
  }

  /* ---------- Modals (Quiz + Glossary) with SessionStateStack ---------- */
  const quizModal = $('quiz-modal');
  const glossaryModal = $('glossary-modal');

  function openQuizModal() {
    if (!stack.has('quiz')) {
      stack.push('quiz', {
        sceneIdx: E.sceneIdx,
        beatIdx: E.beatIdx,
        st: clone(E.st),
        playing: E.playing,
        finished: E.finished,
      });
    }
    E.playing = false;
    updatePlayBtn();
    renderQuizModal();
    quizModal.classList.add('open');
    quizModal.setAttribute('aria-hidden', 'false');
  }

  function closeQuizModal({ restore = true } = {}) {
    quizModal.classList.remove('open');
    quizModal.setAttribute('aria-hidden', 'true');
    const snap = stack.pop('quiz');
    if (restore && snap) {
      E.sceneIdx = snap.sceneIdx;
      E.sc = SCENES[snap.sceneIdx];
      E.st = clone(snap.st);
      E.beatIdx = snap.beatIdx;
      E.playing = snap.playing;
      E.finished = snap.finished;
      updateChrome();
      updateTimeline();
      const b = E.sc.beats[E.beatIdx];
      setSubtitle((b && b.say) || '');
      buildControls(E.finished);
      updatePlayBtn();
    }
  }

  function renderQuizModal() {
    const container = $('quiz-body');
    if (!container) return;
    const lang = E.lang;
    const item = QUIZ_BANK[E.quizIndex];
    const qData = item[lang] || item.zh;
    const chosen = E.quizAnswers[E.quizIndex];
    const revealed = E.quizRevealed[E.quizIndex] || (!E.teacherMode && chosen != null);
    const totalScore = E.quizAnswers.reduce((acc, val, idx) => acc + (val === QUIZ_BANK[idx].ans ? 1 : 0), 0);

    $('quiz-title').textContent = tUi('quizTitle');
    $('quiz-score').textContent = `${tUi('quizScorePrefix')}: ${totalScore} / ${QUIZ_BANK.length}`;
    $('btn-quiz-close').textContent = tUi('quizClose');

    container.innerHTML = '';
    const dots = document.createElement('div');
    dots.className = 'q-dots';
    QUIZ_BANK.forEach((q, idx) => {
      const d = document.createElement('button');
      d.className = 'q-dot' + (idx === E.quizIndex ? ' cur' : '') + (E.quizAnswers[idx] != null ? (E.quizAnswers[idx] === q.ans ? ' ok' : ' bad') : '');
      d.textContent = String(idx + 1);
      d.onclick = () => { E.quizIndex = idx; renderQuizModal(); };
      dots.append(d);
    });

    const qText = document.createElement('div');
    qText.className = 'q-prompt';
    qText.textContent = qData.q + (item.sourceBadge ? ` [${item.sourceBadge}]` : '');

    const optsWrap = document.createElement('div');
    optsWrap.className = 'q-opts';
    qData.opts.forEach((optText, i) => {
      const btn = document.createElement('button');
      let cls = 'btn q-opt';
      if (chosen === i) cls += ' on';
      if (revealed) {
        if (i === item.ans) cls += ' q-right';
        else if (chosen === i) cls += ' q-wrong';
      }
      btn.className = cls;
      btn.textContent = `${String.fromCharCode(65 + i)}. ${optText}`;
      btn.onclick = () => {
        if (E.quizAnswers[E.quizIndex] == null) {
          E.quizAnswers[E.quizIndex] = i;
          if (!E.teacherMode) E.quizRevealed[E.quizIndex] = true;
          const targetScene = SCENES[item.stationIdx];
          if (targetScene) {
            upgradeMastery(E.mastery, targetScene.id, i === item.ans ? 'mastered' : 'applied');
            updateStamps();
          }
          saveProgress(E.mastery, E.quizAnswers);
          renderQuizModal();
        }
      };
      optsWrap.append(btn);
    });

    let expBox = null;
    if (E.teacherMode && !E.quizRevealed[E.quizIndex]) {
      expBox = document.createElement('div');
      expBox.className = 'q-explain';
      const hint = document.createElement('span');
      hint.textContent = tUi('teacherHiddenAnswer');
      const revBtn = document.createElement('button');
      revBtn.className = 'btn';
      revBtn.textContent = tUi('revealBtn');
      revBtn.onclick = () => { E.quizRevealed[E.quizIndex] = true; renderQuizModal(); };
      expBox.append(hint, revBtn);
    } else if (revealed) {
      expBox = document.createElement('div');
      expBox.className = 'q-explain';
      expBox.textContent = qData.explain;
    }

    const navRow = document.createElement('div');
    navRow.className = 'q-nav';
    const prevQ = document.createElement('button');
    prevQ.className = 'btn';
    prevQ.textContent = '←';
    prevQ.disabled = E.quizIndex === 0;
    prevQ.onclick = () => { E.quizIndex = Math.max(0, E.quizIndex - 1); renderQuizModal(); };

    const jumpBtn = document.createElement('button');
    jumpBtn.className = 'btn';
    jumpBtn.dataset.quizAction = 'jump';
    jumpBtn.style.setProperty('--bc', 'var(--cyan)');
    jumpBtn.textContent = tUi('quizJumpBtn');
    jumpBtn.onclick = () => {
      closeQuizModal({ restore: false });
      startScene(item.stationIdx);
      if (item.beatIdx != null) jumpToBeat(item.beatIdx);
      const targetScene = SCENES[item.stationIdx];
      if (targetScene && targetScene.presets && item.presetId) {
        const pr = targetScene.presets.find((p) => p.id === item.presetId);
        if (pr) {
          Object.assign(E.st, pr.vals);
          E.st.activePreset = pr.id;
          buildControls();
          updateTelemetryBar();
        }
      }
      draw();
    };

    const nextQ = document.createElement('button');
    nextQ.className = 'btn';
    nextQ.textContent = '→';
    nextQ.disabled = E.quizIndex === QUIZ_BANK.length - 1;
    nextQ.onclick = () => { E.quizIndex = Math.min(QUIZ_BANK.length - 1, E.quizIndex + 1); renderQuizModal(); };

    navRow.append(prevQ, jumpBtn, nextQ);
    container.append(dots, qText, optsWrap);
    if (expBox) container.append(expBox);
    container.append(navRow);
  }

  function openGlossaryModal() {
    if (!stack.has('glossary')) {
      stack.push('glossary', { playing: E.playing });
    }
    E.playing = false;
    updatePlayBtn();
    renderGlossaryModal();
    glossaryModal.classList.add('open');
    glossaryModal.setAttribute('aria-hidden', 'false');
  }

  function closeGlossaryModal() {
    glossaryModal.classList.remove('open');
    glossaryModal.setAttribute('aria-hidden', 'true');
    const snap = stack.pop('glossary');
    if (snap) {
      E.playing = snap.playing;
      updatePlayBtn();
    }
  }

  function renderGlossaryModal() {
    const body = $('glossary-body');
    if (!body) return;
    $('glossary-title').textContent = tUi('glossaryTitle');
    body.innerHTML = '';

    const gGrid = document.createElement('div');
    gGrid.className = 'glossary-grid';
    GLOSSARY.forEach((g) => {
      const card = document.createElement('div');
      card.className = 'g-card';
      card.innerHTML = `<div class="g-zh">${g.zh}</div><div class="g-en">${g.en}</div>`;
      gGrid.append(card);
    });

    const pTitle = document.createElement('h3');
    pTitle.className = 'p-heading';
    pTitle.textContent = tUi('pastPaperTitle');

    const filterRow = document.createElement('div');
    filterRow.className = 'seg-group';
    [
      ['all', tUi('filterAll')],
      ['F', tUi('filterF')],
      ['NF', tUi('filterNF')],
    ].forEach(([key, label]) => {
      const fb = document.createElement('button');
      fb.className = 'seg' + (E.glossaryFilter === key ? ' on' : '');
      fb.dataset.filter = key;
      fb.textContent = label;
      fb.onclick = () => {
        E.glossaryFilter = key;
        renderGlossaryModal();
      };
      filterRow.append(fb);
    });

    const pList = document.createElement('div');
    pList.className = 'paper-list';
    PAST_PAPER_SLOTS
      .filter((slot) => E.glossaryFilter === 'all' || slot.level === E.glossaryFilter)
      .forEach((slot) => {
        const row = document.createElement('div');
        row.className = 'p-row';
        const types = E.lang === 'en' ? slot.typesEn : slot.typesZh;
        const head = document.createElement('div');
        head.className = 'p-head';
        const titleSpan = document.createElement('span');
        titleSpan.innerHTML = `<strong>${slot.id.toUpperCase()}</strong> · ${slot.paperTags.join(' · ')}`;
        const goBtn = document.createElement('button');
        goBtn.className = 'seg';
        goBtn.textContent = tUi('jumpStationShort');
        goBtn.onclick = () => {
          closeGlossaryModal();
          startScene(slot.stationIdx);
          draw();
        };
        head.append(titleSpan, goBtn);
        const typeEl = document.createElement('div');
        typeEl.className = 'p-types';
        typeEl.textContent = types;
        const refEl = document.createElement('div');
        refEl.className = 'p-refs';
        refEl.textContent = slot.verifiedRefs;
        row.append(head, typeEl, refEl);
        pList.append(row);
      });

    body.append(gGrid, pTitle, filterRow, pList);
  }

  /* ---------- Pointer Events with setPointerCapture ---------- */
  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (VW / Math.max(1, r.width)),
      y: (e.clientY - r.top) * (VH / Math.max(1, r.height)),
    };
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!E.sc || !E.sc.hit) return;
    const q = pos(e);
    const h = E.sc.hit(q.x, q.y);
    if (h) {
      if (h.action === 'goto' && h.stationIdx != null) {
        startScene(h.stationIdx);
        draw();
        e.preventDefault();
        return;
      }
      E.drag = h.id;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const q = pos(e);
    if (E.drag && E.sc && E.sc.drag) {
      E.sc.drag(E.drag, q.x, q.y);
      api.explore();
      checkGoal();
    } else if (E.sc && E.sc.hit) {
      const h = E.sc.hit(q.x, q.y);
      canvas.style.cursor = h ? (h.action === 'goto' ? 'pointer' : 'grab') : 'default';
    }
  });
  function endDrag() {
    if (E.drag) {
      E.drag = null;
      checkGoal();
      updateTelemetryBar();
    }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  /* ---------- Draw Loop (Monotonic performance.now()) ---------- */
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, VW, VH);
    if (!E.sc || !E.st) return;
    try {
      E.sc.render(ctx, VW, VH, E.st, E.clock, E.lang, { teacherMode: E.teacherMode });
    } catch (err) {
      showErr(err);
    }
    try {
      const compact = VW < 860;
      const sx = compact ? 24 : 42;
      const sy = VH - (compact ? 64 : 88);
      stick(ctx, sx, sy, compact ? 0.62 : 0.88, E.st.mood || 'idle', E.clock);
    } catch (_) {}
    const full = E.subFull || '';
    if (reducedMotion() || !E.playing || E.teacherMode || E.subT >= 90) {
      if (subEl) subEl.textContent = full;
    } else {
      const n = Math.min(full.length, Math.floor(E.subT * 36) + 1);
      if (subEl) subEl.textContent = full.slice(0, n);
    }
    updateProgressBar();
  }

  function frame(now) {
    const { rawDt, dt } = audioEngine.stepClocks(now, { playing: true, speed: E.speed });
    try {
      update(rawDt, dt);
    } catch (err) {
      showErr(err);
    }
    draw();
    requestAnimationFrame(frame);
  }

  function setSpeed(next) {
    const allowed = [0.5, 1, 1.5, 2];
    const clean = allowed.includes(next) ? next : 1;
    E.speed = clean;
    if (audioEngine.audio) {
      try { audioEngine.audio.playbackRate = clean; } catch (_) {}
    }
    syncHtmlLang();
  }

  function resetProgress() {
    clearProgress();
    SCENES.forEach((sc) => { E.mastery[sc.id] = 'unvisited'; });
    E.quizAnswers = Array(QUIZ_BANK.length).fill(null);
    E.quizRevealed = Array(QUIZ_BANK.length).fill(false);
    if (E.sc) upgradeMastery(E.mastery, E.sc.id, 'visited');
    updateStamps();
    if (quizModal.classList.contains('open')) renderQuizModal();
    setFeedback(tUi('resetProgressDone'), 'good');
  }

  /* ---------- Wire Top & Bottom Buttons ---------- */
  playBtn.addEventListener('click', () => {
    if (E.finished) { startScene(0); return; }
    E.playing = !E.playing;
    updatePlayBtn();
  });
  if (speedBtn) {
    speedBtn.addEventListener('click', () => {
      const order = [0.5, 1, 1.5, 2];
      const idx = order.indexOf(E.speed);
      setSpeed(order[(idx + 1) % order.length]);
    });
  }
  $('btn-prev-scene').addEventListener('click', () => startScene(E.sceneIdx - 1));
  $('btn-next-scene').addEventListener('click', () => startScene(E.sceneIdx + 1));
  $('btn-prev-beat').addEventListener('click', () => stepBeat(-1));
  $('btn-next-beat').addEventListener('click', () => stepBeat(1));
  $('btn-replay').addEventListener('click', () => startScene(E.sceneIdx));

  $('btn-lang').addEventListener('click', () => setLanguage(E.lang === 'zh' ? 'en' : 'zh'));
  $('btn-theatre').addEventListener('click', () => toggleTheatre());
  $('btn-theatre-exit').addEventListener('click', () => toggleTheatre(false));
  $('btn-teacher').addEventListener('click', () => toggleTeacher());
  $('btn-quiz').addEventListener('click', () => openQuizModal());
  $('btn-quiz-close').addEventListener('click', () => closeQuizModal({ restore: true }));
  const resetProgBtn = $('btn-quiz-reset-progress');
  if (resetProgBtn) resetProgBtn.addEventListener('click', () => resetProgress());
  $('btn-glossary').addEventListener('click', () => openGlossaryModal());
  $('btn-glossary-close').addEventListener('click', () => closeGlossaryModal());
  $('btn-reset').addEventListener('click', () => startScene(E.sceneIdx));

  if (telemetryToggleBtn) {
    telemetryToggleBtn.addEventListener('click', () => {
      E.mobileDrawerOpen = !E.mobileDrawerOpen;
      $('drawer-panel').classList.toggle('open', E.mobileDrawerOpen);
      syncHtmlLang();
    });
  }

  $('btn-share').addEventListener('click', async () => {
    const url = buildDeepLink({
      origin: location.origin,
      pathname: location.pathname,
      sceneIdx: E.sceneIdx,
      beatIdx: E.beatIdx,
      lang: E.lang,
      teacher: E.teacherMode,
      theatre: E.theatreMode,
      paused: !E.playing,
      st: E.st,
    });
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(url);
      setFeedback(tUi('copied') + ' ' + url, 'good');
    } catch (_) {
      setFeedback(url, 'good');
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (quizModal.classList.contains('open')) { closeQuizModal({ restore: true }); return; }
      if (glossaryModal.classList.contains('open')) { closeGlossaryModal(); return; }
      if (E.theatreMode) { toggleTheatre(false); return; }
      if (E.teacherMode) { toggleTeacher(false); return; }
    }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') { e.preventDefault(); playBtn.click(); }
    else if (e.code === 'ArrowRight') stepBeat(1);
    else if (e.code === 'ArrowLeft') stepBeat(-1);
  });

  /* ---------- Bootstrap + Saved Progress + Whitelisted Deep Link ---------- */
  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stageEl);
  window.addEventListener('resize', resize);

  const saved = loadProgress(SCENES.map((s) => s.id), QUIZ_BANK.length);
  if (saved) {
    Object.assign(E.mastery, saved.mastery);
    E.quizAnswers = saved.quizAnswers;
  }

  const link = parseDeepLink(location.search, location.hash, SCENES.length);
  if (link.lang) E.lang = link.lang;
  syncHtmlLang();
  startScene(link.sceneIdx != null ? link.sceneIdx : 0);
  if (link.beatIdx != null) jumpToBeat(link.beatIdx);
  let appliedDeepLink = false;
  if (link.preset && E.sc.presets) {
    const pr = E.sc.presets.find((p) => p.id === link.preset);
    if (pr) {
      Object.assign(E.st, pr.vals);
      E.st.activePreset = pr.id;
      appliedDeepLink = true;
    }
  }
  if (Object.keys(link.stateOverrides).length > 0) {
    Object.assign(E.st, link.stateOverrides);
    if (!link.preset) E.st.activePreset = null;
    appliedDeepLink = true;
  }
  if (appliedDeepLink) {
    buildControls();
    updateTelemetryBar();
  }
  if (link.teacher) toggleTeacher(true);
  if (link.theatre) toggleTheatre(true);
  if (link.paused) { E.playing = false; E.subT = 99; updatePlayBtn(); }
  if (link.subFull) E.subT = 99;
  if (link.quiz) openQuizModal();
  else if (link.glossary) openGlossaryModal();

  /* ---------- Public Observation API ---------- */
  const simApi = {
    getState: () => ({
      lang: E.lang,
      sceneIdx: E.sceneIdx,
      sceneId: E.sc ? E.sc.id : null,
      beatIdx: E.beatIdx,
      st: clone(E.st),
      teacherMode: E.teacherMode,
      theatreMode: E.theatreMode,
      playing: E.playing,
      speed: E.speed,
      mastery: { ...E.mastery },
      quizAnswers: [...E.quizAnswers],
      stackDepth: stack.stack.length,
    }),
    getPlotMetrics: () => {
      const p = E.sc && E.sc._p;
      if (!p) return { hasPlot: false };
      return {
        hasPlot: true,
        isGeometric: typeof E.sc.isGeometric === 'function' ? Boolean(E.sc.isGeometric(E.st)) : Boolean(E.sc.isGeometric),
        sx: p.sx,
        sy: p.sy,
        equalAspect: M.checkAspectEqual(p.sx, p.sy, 1e-4),
        area: { ...p.a },
      };
    },
    getTelemetry: () => (E.sc && typeof E.sc.getTelemetry === 'function' ? E.sc.getTelemetry(E.st, E.lang, { teacherMode: E.teacherMode }) : []),
    setLanguage: (l) => setLanguage(l),
    setSpeed: (s) => setSpeed(s),
    resetProgress: () => resetProgress(),
    goTo: (si, bi = 0, overrides = null) => {
      startScene(si);
      if (bi) jumpToBeat(bi);
      if (overrides && typeof overrides === 'object') {
        if (!('activePreset' in overrides)) E.st.activePreset = null;
        Object.assign(E.st, overrides);
        buildControls();
        updateTelemetryBar();
      }
      draw();
    },
    applyPreset: (id) => {
      if (!E.sc || !E.sc.presets) return false;
      const pr = E.sc.presets.find((p) => p.id === id);
      if (!pr) return false;
      Object.assign(E.st, pr.vals);
      E.st.activePreset = id;
      buildControls();
      updateTelemetryBar();
      draw();
      return true;
    },
    dragPointWorld: (id, wx, wy) => {
      const p = E.sc && E.sc._p;
      if (!p || !E.sc.drag) return false;
      E.sc.drag(id, p.X(wx), p.Y(wy));
      api.explore();
      checkGoal();
      draw();
      return true;
    },
    toggleTheatre: (on) => toggleTheatre(on),
    toggleTeacher: (on) => toggleTeacher(on),
    openQuiz: () => openQuizModal(),
    closeQuiz: (restore = true) => closeQuizModal({ restore }),
    answerQuiz: (idx) => {
      E.quizAnswers[E.quizIndex] = idx;
      E.quizRevealed[E.quizIndex] = true;
      saveProgress(E.mastery, E.quizAnswers);
      renderQuizModal();
    },
  };

  window.__sim = simApi;
  window.__film = {
    E,
    api,
    startScene,
    jumpToBeat,
    checkGoal,
    stepBeat,
    play() { E.playing = true; updatePlayBtn(); },
    pause() { E.playing = false; updatePlayBtn(); },
    tick(dt) { update(dt || 0.05, dt || 0.05); },
    draw() { draw(); },
    scenes: SCENES,
  };
  window.__ready = true;

  audioEngine.resetMonotonicClock(performance.now());
  draw();
  requestAnimationFrame(frame);
}
