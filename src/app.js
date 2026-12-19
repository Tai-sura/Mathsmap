/**
 * Uni+ `一個點嘅旅程` V3 — Application Controller
 * Integrates SSOT `mathEngine.js`, equal-aspect `PlotEngine`, `SessionStateStack`,
 * whitelisted URL query params, Bilingual Glossary/Quiz/Routes, Audio-Master 3-clock engine,
 * Mobile Theatre Mode, and Teacher Mode.
 */
import * as M from './mathEngine.js';
import { PAL, fmtN } from './plotEngine.js';
import { SCENES } from './scenes.js';
import { GLOSSARY, LOCUS_QUICK_REF, PAST_PAPER_SLOTS, QUIZ_BANK, UI_TEXT } from './mathmapBridge.js';
import { MASTERY_RANK, SessionStateStack, clearProgress, loadProgress, parseDeepLink, saveProgress, upgradeMastery } from './stateManager.js';
import { TourAudioEngine } from './tourAudioEngine.js';
import { TutorController } from './tutorEngine.js';
import { resolveLabSubtitle, resolveTutorCue } from './tutorCues.js';
import { LONG_QUESTIONS, STATION_NOTES, renderQuestionFigure } from './stationNotes.js';
import { startMiniLocusLoop } from './locusMiniCanvas.js';

const $ = (id) => document.getElementById(id);

export function initApp() {
  const canvas = $('screen');
  const ctx = canvas.getContext('2d');
  const stageEl = $('stage');
  const stageScaleEl = $('stage-scale');
  const subEl = $('subtitle');
  const kickEl = $('kicker');
  const titleEl = $('stitle');
  const controlsEl = $('controls');
  const fbEl = $('feedback');
  const timelineEl = $('timeline');
  const tourBarEl = $('tour-bar');
  const tourBtn = $('btn-tour');
  const tourExitBtn = $('btn-tour-exit');
  const dockPills1 = $('dock-pills-1');
  const dockPills2 = $('dock-pills-2');
  const dockPills3 = $('dock-pills-3');
  const dockTag1 = $('dock-tag-1');
  const dockTag2 = $('dock-tag-2');
  const dockTag3 = $('dock-tag-3');
  const loopScrub = $('loop-scrub');
  const loopBadge = $('loop-badge');
  const perspectiveGroup = $('perspective-group');
  const sceneInfoEl = $('sceneinfo');
  const playBtn = $('btn-play');
  const speedBtn = $('btn-speed');
  const errEl = $('err');
  const telemetryBarEl = $('mobile-telemetry');
  const telemetryToggleBtn = $('btn-telemetry-toggle');
  const voiceBtn = $('btn-voice');
  const appEl = $('app');

  const stack = new SessionStateStack();
  const audioEngine = new TourAudioEngine();
  const tutor = new TutorController();

  const UI_ICONS = {
    tour: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>',
    quiz: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg>',
    hint: '<svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.4 1 2.3h6c0-.9.3-1.7 1-2.3A7 7 0 0 0 12 2z"/></svg>',
  };
  function setBtnIconLabel(btn, iconName, text) {
    if (!btn) return;
    const svg = UI_ICONS[iconName] || '';
    btn.innerHTML = `${svg}<span class="btn-lbl"></span>`;
    const lbl = btn.querySelector('.btn-lbl');
    if (lbl) lbl.textContent = text;
  }

  let VW = 0;
  let VH = 0;
  let DPR = 1;
  let _modalOpenerEl = null;
  let _rafId = null;
  let _resizeRaf = null;
  let _booted = false;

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
    tutorEnabled: true,
    hoverNode: null,
    pointerPos: null,
    voiceOn: false,
    tourMode: false,
    viewFilter: 'all',
    showInfo: true,
    loopTime: 0,
    loopDuration: 8.0,
    loopHold: 0.6,
    loopFrac: 0,
    loopCount: 0,
    _scrubbing: false,
    _explicitBeatQuiz: false,
    _useBeatSubtitle: false,
    _audioBlocked: false,
    mobileDrawerOpen: false,
    glossaryFilter: 'all',
    quizFilter: 'all',
    quizView: 'question',
    quizTab: 'mc',
    quizStickyIdx: null,
    mastery: {},
    quizIndex: 0,
    quizAnswers: Array(QUIZ_BANK.length).fill(null),
    quizPicked: Array(QUIZ_BANK.length).fill(null),
    quizRevealed: Array(QUIZ_BANK.length).fill(false),
    quizHintOpen: Array(QUIZ_BANK.length).fill(false),
    longHintOpen: Array(LONG_QUESTIONS.length).fill(false),
    longAnsOpen: Array(LONG_QUESTIONS.length).fill(false),
    notesLocusType: null,
    _stopMiniLoop: null,
    curFill: null,
    tutorPointer: null,
    lastTutorTapAt: 0,
    _lastScaleText: '',
  };
  SCENES.forEach((sc) => { E.mastery[sc.id] = 'unvisited'; });

  const reducedMotion = () =>
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function tUi(key) {
    return (UI_TEXT[E.lang] && UI_TEXT[E.lang][key]) || UI_TEXT.zh[key] || key;
  }

  function matchesViewFilter(sc, filter = E.viewFilter) {
    if (!sc) return false;
    if (filter === 'all') return true;
    if (sc.level === 'ALL') return true;
    return sc.level === filter;
  }

  function findNextMatchingScene(fromIdx, delta = 1) {
    const step = delta >= 0 ? 1 : -1;
    for (let idx = fromIdx + step; idx >= 0 && idx < SCENES.length; idx += step) {
      if (matchesViewFilter(SCENES[idx])) return idx;
    }
    return -1;
  }

  function syncInternalUrl() {
    if (!_booted || !window.history || typeof window.history.replaceState !== 'function') return;
    try {
      const q = new URLSearchParams(window.location.search || '');
      q.set('s', String(E.sceneIdx));
      q.set('lang', E.lang === 'en' ? 'en' : 'zh-HK');
      if (E.viewFilter === 'F' || E.viewFilter === 'NF') q.set('view', E.viewFilter);
      else q.delete('view');
      const nextSearch = q.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash || ''}`;
      window.history.replaceState(null, '', nextUrl);
    } catch (_) { /* ignore security restrictions */ }
  }

  function getTourBeatWeights(sc) {
    const beats = (sc && Array.isArray(sc.beats)) ? sc.beats : [];
    if (!beats.length) return [1];
    return beats.map((b) => Math.max(0.5, Number(b && b.dur) || 3));
  }

  function beatStartFrac(sc, j) {
    const ws = getTourBeatWeights(sc);
    const total = ws.reduce((acc, v) => acc + v, 0) || 1;
    let sum = 0;
    for (let i = 0; i < Math.min(j, ws.length); i++) sum += ws[i];
    return Math.max(0, Math.min(1, sum / total));
  }

  function showErr(err) {
    const msg = (err && (err.stack || err.message)) || String(err);
    if (errEl) {
      errEl.textContent = msg;
      errEl.style.display = 'block';
    }
    if (window.console) console.error(err);
  }
  function clearErr() {
    if (errEl) {
      errEl.textContent = '';
      errEl.style.display = 'none';
    }
  }
  window.addEventListener('error', (ev) => showErr(ev.error || ev.message));

  function updateTelemetryToggleLabel() {
    if (!telemetryToggleBtn) return;
    const compact = window.innerWidth < 860;
    telemetryToggleBtn.textContent = compact
      ? (E.mobileDrawerOpen ? tUi('mobileDrawerChipClose') : tUi('mobileDrawerChip'))
      : (E.mobileDrawerOpen ? tUi('mobileDrawerClose') : tUi('mobileDrawerOpen'));
  }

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
    updateTelemetryToggleLabel();
  }

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function setSubtitle(objOrStr, { instant = false } = {}) {
    const s = typeof objOrStr === 'string' ? objOrStr : (objOrStr && (objOrStr[E.lang] || objOrStr.zh)) || '';
    E.subFull = s;
    const immediate = instant || reducedMotion() || !E.playing || E.teacherMode;
    E.subT = immediate ? 99 : 0;
    if (subEl) subEl.textContent = immediate ? s : '';
  }

  function syncLabSubtitle({ force = false } = {}) {
    if (!E.sc || !E.st) return;
    if (E._useBeatSubtitle) return;
    const next = resolveLabSubtitle(E.sc.id, E.st, E.lang, { teacherMode: E.teacherMode });
    if (!force && next === E.subFull && (!subEl || subEl.textContent === next)) return;
    setSubtitle(next, { instant: true });
  }

  let _a11yTimer = null;
  let _lastCanvasAria = '';
  let _lastCanvasSummary = '';

  function buildCanvasA11yText() {
    if (!E.sc || !E.st) return { label: '', summary: '' };
    const scTitle = (E.sc.title && (E.sc.title[E.lang] || E.sc.title.zh)) || E.sc.id;
    const modeObj = Array.isArray(E.sc.modes) && E.sc.modes.find((m) => m.isActive && m.isActive(E.st));
    const modeText = modeObj && modeObj.label ? (modeObj.label[E.lang] || modeObj.label.zh || '') : '';
    const suffix = tUi('canvasAriaSuffix');
    const sep = E.lang === 'en' ? ' — ' : ' · ';
    const label = [scTitle, modeText, suffix].filter(Boolean).join(sep);

    const lines = typeof E.sc.getTelemetry === 'function'
      ? E.sc.getTelemetry(E.st, E.lang, { teacherMode: E.teacherMode })
      : [];
    const telemetryStr = lines.map((l) => l && l.t).filter(Boolean).join(E.lang === 'en' ? '; ' : '；');
    const subStr = E.subFull || '';
    const summary = [label, subStr, telemetryStr].filter(Boolean).join(E.lang === 'en' ? '. ' : '。');
    return { label, summary };
  }

  function syncCanvasA11y({ immediate = false } = {}) {
    if (!canvas || !E.sc || !E.st) return;
    const { label, summary } = buildCanvasA11yText();
    if (label && label !== _lastCanvasAria) {
      canvas.setAttribute('aria-label', label);
      _lastCanvasAria = label;
    }
    const flushSummary = (text) => {
      const srEl = $('sr-canvas-summary');
      if (srEl && text !== _lastCanvasSummary) {
        srEl.textContent = text;
        _lastCanvasSummary = text;
      }
    };
    if (immediate) {
      if (_a11yTimer) {
        clearTimeout(_a11yTimer);
        _a11yTimer = null;
      }
      flushSummary(summary);
      return;
    }
    if (_a11yTimer) clearTimeout(_a11yTimer);
    _a11yTimer = setTimeout(() => {
      _a11yTimer = null;
      const latest = buildCanvasA11yText();
      flushSummary(latest.summary);
    }, 150);
  }

  function getTutorVoiceText() {
    if (!E.sc || !E.st) return '';
    const handles = Array.isArray(E.sc._handles) ? E.sc._handles : [];
    const cue = resolveTutorCue(E.sc.id, E.st, E.lang, E.sc._p || null, { handles, hoverNode: E.hoverNode });
    const title = (cue && cue.title && (cue.title[E.lang] || cue.title.zh)) || '';
    const hint = (cue && cue.hints && cue.hints[0] && (cue.hints[0][E.lang] || cue.hints[0].zh)) || '';
    return [title, hint].filter(Boolean).join('. ');
  }

  function playStationVoice() {
    if (!E.voiceOn || !E.sc || E.teacherMode) return;
    if (quizModal.classList.contains('open') || glossaryModal.classList.contains('open') || notesModal.classList.contains('open')) return;
    const trackGroup = E.lang === 'en' ? 'tour_en' : 'tour_zh';
    const expectedScene = E.sceneIdx;
    audioEngine.playChannel({
      channel: 'tour',
      trackGroup,
      sceneIdx: E.sceneIdx,
      lang: E.lang,
      fallbackText: E.subFull || (E.sc.title && (E.sc.title[E.lang] || E.sc.title.zh)) || '',
      rate: E.speed,
      onEnded: () => {
        if (!E.tourMode || !E.playing || E.waiting || E.sceneIdx !== expectedScene) return;
        const nextIdx = findNextMatchingScene(E.sceneIdx, 1);
        if (nextIdx >= 0) {
          upgradeMastery(E.mastery, E.sc.id, 'understood');
          saveProgress(E.mastery, E.quizAnswers);
          renderLabDock();
          E.sceneGap = 0.55;
        } else {
          upgradeMastery(E.mastery, E.sc.id, 'understood');
          saveProgress(E.mastery, E.quizAnswers);
          renderLabDock();
          E.finished = true;
          E.playing = false;
          E.waiting = false;
          buildControls(true);
          updatePlayBtn();
        }
      },
      onAutoplayBlocked: () => {
        if (!E.tourMode || !E.voiceOn) return;
        E._audioBlocked = true;
        setFeedback(tUi('audioBlockedTap'), 'audio-tap');
      },
    });
  }

  function playTutorVoice() {
    if (!E.voiceOn || !E.sc) return;
    if (quizModal.classList.contains('open') || glossaryModal.classList.contains('open') || notesModal.classList.contains('open')) return;
    const fallback = getTutorVoiceText();
    if (E.lang === 'zh') {
      audioEngine.playChannel({
        channel: 'tutor',
        trackGroup: 'tutor_zh',
        sceneIdx: E.sceneIdx,
        lang: 'zh',
        fallbackText: fallback,
        rate: E.speed,
      });
    } else {
      audioEngine.stop();
      audioEngine.speakFallback(fallback, { lang: 'en', rate: E.speed });
    }
  }

  function setFeedback(msg, kind) {
    if (!fbEl) return;
    if (kind !== 'audio-tap') E._audioBlocked = false;
    fbEl.textContent = msg || '';
    fbEl.className = 'feedback ' + (kind || '');
    fbEl.style.display = msg ? 'block' : 'none';
    if (kind === 'audio-tap') {
      fbEl.setAttribute('role', 'button');
      fbEl.setAttribute('tabindex', '0');
    } else {
      fbEl.setAttribute('role', 'status');
      fbEl.removeAttribute('tabindex');
    }
  }
  function clearFeedback() {
    setFeedback('');
  }

  function syncHtmlLang() {
    document.documentElement.lang = E.lang === 'en' ? 'en' : 'zh-HK';
    document.title = tUi('brandTitle');
    $('brand-title').textContent = tUi('brandTitle');
    $('brand-sub').textContent = tUi('brandSub');
    $('top-hint').textContent = tUi('hint');
    $('btn-lang').textContent = tUi('langBtn');
    $('btn-theatre').textContent = E.theatreMode ? tUi('theatreExit') : tUi('theatreEnter');
    $('btn-teacher').textContent = E.teacherMode ? tUi('teacherOn') : tUi('teacherOff');
    $('btn-teacher').classList.toggle('on', E.teacherMode);
    if (perspectiveGroup) {
      const viewMap = { all: tUi('viewAll'), F: tUi('viewF'), NF: tUi('viewNF') };
      perspectiveGroup.querySelectorAll('[data-view]').forEach((btn) => {
        const vk = btn.dataset.view;
        if (viewMap[vk]) btn.textContent = viewMap[vk];
        const on = vk === E.viewFilter;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    if (tourBtn) {
      setBtnIconLabel(tourBtn, 'tour', E.tourMode ? tUi('tourBtnOn') : tUi('tourBtnOff'));
      tourBtn.classList.toggle('on', E.tourMode);
      tourBtn.setAttribute('aria-pressed', E.tourMode ? 'true' : 'false');
    }
    if (tourExitBtn) tourExitBtn.textContent = tUi('tourExitBtn');
    const tourBadgeEl = $('tour-badge');
    if (tourBadgeEl) {
      setBtnIconLabel(tourBadgeEl, 'tour', E.lang === 'en' ? 'Voice Guided Tour' : '語音導覽');
    }
    if (voiceBtn) {
      voiceBtn.textContent = E.voiceOn ? tUi('voiceOn') : tUi('voiceOff');
      voiceBtn.classList.toggle('on', E.voiceOn);
      voiceBtn.setAttribute('aria-pressed', E.voiceOn ? 'true' : 'false');
    }
    if (dockTag1) dockTag1.textContent = tUi('dockRow1Tag');
    if (dockTag2) dockTag2.textContent = tUi('dockRow2Tag');
    if (dockTag3) dockTag3.textContent = tUi('dockRow3Tag');
    const infoLayerBtn = $('btn-layer-info');
    if (infoLayerBtn) {
      infoLayerBtn.textContent = E.showInfo ? tUi('layerInfoOn') : tUi('layerInfoOff');
      infoLayerBtn.classList.toggle('on', E.showInfo);
      infoLayerBtn.setAttribute('aria-pressed', E.showInfo ? 'true' : 'false');
    }
    const dynTutorBtn = $('btn-tutor');
    if (dynTutorBtn) {
      dynTutorBtn.textContent = E.tutorEnabled ? tUi('tutorOn') : tUi('tutorOff');
      dynTutorBtn.classList.toggle('on', E.tutorEnabled);
      dynTutorBtn.setAttribute('aria-pressed', E.tutorEnabled ? 'true' : 'false');
    }
    const dynResetBtn = $('btn-reset');
    if (dynResetBtn) dynResetBtn.textContent = tUi('resetBtn');
    const notesBtnEl = $('btn-notes');
    if (notesBtnEl) notesBtnEl.textContent = tUi('notesBtn');
    $('btn-glossary').textContent = tUi('glossaryBtn');
    setBtnIconLabel($('btn-quiz'), 'quiz', tUi('quizBtn'));
    if (speedBtn) {
      speedBtn.textContent = `${E.speed}×`;
      speedBtn.title = tUi('speedLabel');
      speedBtn.setAttribute('aria-label', tUi('speedLabel'));
    }
    if (loopScrub) loopScrub.setAttribute('aria-label', tUi('loopScrubLabel'));
    syncLoopUI();
    updatePlayBtn();
    const replayEl = $('btn-replay');
    if (replayEl) {
      replayEl.innerHTML = `<span class="pbtn-ico">↻</span><span class="pbtn-txt"> ${tUi('replayShort')}</span>`;
    }
    [
      ['btn-prev-scene', 'prevScene'],
      ['btn-replay', 'replayScene'],
      ['btn-next-scene', 'nextScene'],
      ['btn-prev-beat', 'prevBeat'],
      ['btn-next-beat', 'nextBeat'],
    ].forEach(([id, key]) => {
      const btnEl = $(id);
      if (btnEl) {
        const lbl = tUi(key);
        btnEl.title = lbl;
        btnEl.setAttribute('aria-label', lbl);
      }
    });
    const resetProgBtn = $('btn-quiz-reset-progress');
    if (resetProgBtn) resetProgBtn.textContent = tUi('resetProgressBtn');
    const footEl = $('footer-text');
    if (footEl) footEl.textContent = tUi('footerText');
    updateTelemetryToggleLabel();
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
    tutor.resetBubble();
    if (j > 0) tutor.requestStage('hop');
    const b = E.sc.beats[j];
    E.waiting = Boolean(b.wait) && !E.teacherMode;
    applySets(b.set || {}, b);
    E._useBeatSubtitle = true;
    setSubtitle(b.say || '');
    clearFeedback();
    buildControls();
    updateTimeline();
    updateTelemetryBar();
    syncCanvasA11y({ immediate: true });
  }

  function startScene(i, { resetMastery = false, syncUrl = true } = {}) {
    clearErr();
    i = Math.max(0, Math.min(SCENES.length - 1, i));
    audioEngine.stop();
    E.sceneIdx = i;
    E.sc = SCENES[i];
    E.st = E.sc.init();
    E.snapshots = [];
    E.sceneGap = 0;
    E.finished = false;
    E.tweens = [];
    E.drag = null;
    E.hoverNode = null;
    E._explicitBeatQuiz = false;
    E.beatIdx = 0;
    E.waiting = false;
    E.t = 0;
    E.durOverride = 0;
    E.loopTime = 0;
    E.loopFrac = 0;
    E.loopCount = 0;
    tutor.resetScene({ autoFlyIn: true });
    E.playing = !E.teacherMode;
    if (!resetMastery) {
      upgradeMastery(E.mastery, E.sc.id, 'visited');
      saveProgress(E.mastery, E.quizAnswers);
    }
    E._useBeatSubtitle = E.tourMode;
    if (E.tourMode) {
      enterBeat(0);
      if (E.voiceOn && E.playing && !E.teacherMode) playStationVoice();
    } else {
      syncLabSubtitle({ force: true });
      clearFeedback();
      buildControls(false);
      updateTimeline();
    }
    updateChrome();
    syncLoopUI();
    syncCanvasA11y({ immediate: true });
    updatePlayBtn();
    if (syncUrl) syncInternalUrl();
  }

  function stepScene(delta) {
    const nextIdx = findNextMatchingScene(E.sceneIdx, delta);
    if (nextIdx >= 0) startScene(nextIdx);
  }

  function jumpToBeat(j) {
    const n = E.sc.beats.length;
    j = Math.max(0, Math.min(n - 1, j));
    const bTarget = E.sc.beats[j];
    const nextExplicitQuiz = Boolean(!E.tourMode && j > 0 && bTarget && bTarget.ctrl && ['predict', 'q', 'q1', 'match'].includes(bTarget.ctrl));
    if (j === E.beatIdx && nextExplicitQuiz === E._explicitBeatQuiz) return;
    E._explicitBeatQuiz = nextExplicitQuiz;
    E._useBeatSubtitle = true;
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
    if (E.tourMode && E.voiceOn && audioEngine.activeChannel === 'tour') {
      audioEngine.seekToFraction(beatStartFrac(E.sc, j));
    }
    renderLabDock();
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
    renderLabDock();
    const nextIdx = findNextMatchingScene(E.sceneIdx, 1);
    if (nextIdx >= 0) {
      E.sceneGap = 0.7;
    } else {
      E.finished = true;
      E.playing = false;
      E.waiting = false;
      audioEngine.stop();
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
    tutor.triggerEureka(2.8);
    E._useBeatSubtitle = true;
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
    tutor.step(clampedDt, { speaking: audioEngine.isSpeaking() });
    const sp = E.speed || 1;
    if (!E.st) return;

    if (E.tourMode || E._explicitBeatQuiz) {
      if (E.sceneGap > 0) {
        if (E.playing) {
          E.sceneGap -= rawDt * sp;
          if (E.sceneGap <= 0) {
            const nextIdx = findNextMatchingScene(E.sceneIdx, 1);
            if (nextIdx >= 0) startScene(nextIdx);
            else {
              E.finished = true;
              E.playing = false;
              E.waiting = false;
              audioEngine.stop();
              buildControls(true);
              updatePlayBtn();
            }
          }
        }
        return;
      }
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
      if (E.teacherMode) return;
      if (E.tourMode && E.voiceOn && audioEngine.activeChannel === 'tour') {
        const sync = audioEngine.getTourSyncSnapshot();
        if (sync.loading) return;
        if (sync.active && !E.durOverride) {
          const beats = E.sc.beats || [];
          let targetBeat = 0;
          for (let j = 1; j < beats.length; j++) {
            if (sync.frac >= beatStartFrac(E.sc, j)) targetBeat = j;
          }
          if (targetBeat !== E.beatIdx && targetBeat < beats.length) {
            enterBeat(targetBeat);
          } else {
            const bStart = beatStartFrac(E.sc, E.beatIdx);
            const bEnd = E.beatIdx < beats.length - 1 ? beatStartFrac(E.sc, E.beatIdx + 1) : 1;
            const bSpan = Math.max(0.01, bEnd - bStart);
            const bCur = beats[E.beatIdx];
            const bDur = (bCur && bCur.dur) || 4;
            E.t = Math.max(0, Math.min(bDur, ((sync.frac - bStart) / bSpan) * bDur));
          }
          return;
        }
      }
      const b = E.sc.beats[E.beatIdx];
      const dur = E.durOverride || (b && b.dur) || 4;
      E.t += rawDt * sp;
      if (E.t >= dur) advance();
      return;
    }

    // Default Free Lab Mode: never auto-switch station or overwrite user parameters; loop 0 -> 1 infinitely
    E.subT += rawDt * sp;
    if (!E.playing || E.teacherMode || E._scrubbing) return;
    const cycle = E.loopDuration + E.loopHold;
    E.loopTime += rawDt * sp;
    if (E.loopTime >= cycle) {
      E.loopTime = E.loopTime % cycle;
      E.loopCount += 1;
    }
    E.loopFrac = Math.min(1, Math.max(0, E.loopTime / E.loopDuration));
    if (E.sc && E.sc.id === 's8' && E.st && E.st.phase === 'construct' && !E.st.stepLocked) {
      const nextStep = 1 + Math.min(6, Math.floor(E.loopFrac * 7));
      if (E.st.constrStep !== nextStep) {
        E.st.constrStep = nextStep;
        if (E.sc._stepSlider) E.sc._stepSlider.set(nextStep);
        if (E.sc._stepLbl && E.sc._stepsArr) E.sc._stepLbl.textContent = E.sc._stepsArr[nextStep - 1] || '';
        updateTelemetryBar();
      }
    }
    syncLoopUI();
  }

  function updateTelemetryBar() {
    if (controlsEl && E.st) {
      controlsEl.querySelectorAll('.preset-row .seg[data-preset-id]').forEach((btn) => {
        btn.classList.toggle('on', btn.dataset.presetId === E.st.activePreset);
      });
    }
    if (dockPills2 && E.sc && E.sc.modes && E.st) {
      dockPills2.querySelectorAll('.dock-pill[data-mode-id]').forEach((btn) => {
        const modeObj = E.sc.modes.find((m) => m.id === btn.dataset.modeId);
        btn.classList.toggle('on', Boolean(modeObj && modeObj.isActive(E.st)));
      });
    }
    if (dockPills3 && E.st) {
      dockPills3.querySelectorAll('.dock-pill[data-preset-id]').forEach((btn) => {
        btn.classList.toggle('on', btn.dataset.presetId === E.st.activePreset);
      });
    }
    if (E.sc && E.st) {
      if (!E._useBeatSubtitle) syncLabSubtitle();
      syncCanvasA11y({ immediate: false });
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
    const mNotesBtn = document.createElement('button');
    mNotesBtn.id = 'btn-mobile-open-notes';
    mNotesBtn.className = 'btn notes-mobile-btn';
    mNotesBtn.textContent = tUi('notesMobileCta');
    mNotesBtn.onclick = () => openNotesModal();
    telemetryBarEl.append(mNotesBtn);
  }

  const api = {
    get st() { return E.st; },
    get lang() { return E.lang; },
    get teacherMode() { return E.teacherMode; },
    set(k, v) { if (E.st) E.st[k] = v; updateTelemetryBar(); },
    explore() {
      E._useBeatSubtitle = false;
      E.durOverride = 0;
      if (E.sc) {
        upgradeMastery(E.mastery, E.sc.id, 'explored');
        renderLabDock();
      }
      updateTelemetryBar();
      syncLabSubtitle();
    },
    check() { checkGoal(); updateTelemetryBar(); },
    refresh() { buildControls(E.tourMode && E.finished); renderLabDock(); updateTelemetryBar(); },
    feedback(msg, kind) { setFeedback(msg, kind); },
    skip() { skipInteraction(); },
    jumpBeat(j) { jumpToBeat(j); },
    startScene(i) { startScene(i); },
  };

  function buildControls(end = false) {
    controlsEl.innerHTML = '';
    let any = false;
    if (end && E.tourMode) {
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
      } else if (E.tourMode && E.waiting && b && b.wait) {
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
      const useBeatCtrl = (E.tourMode || E._explicitBeatQuiz) && b && b.ctrl && E.sc.ctrls && E.sc.ctrls[b.ctrl];
      if (useBeatCtrl) {
        try {
          const node = E.sc.ctrls[b.ctrl](api);
          if (node) { controlsEl.append(node); any = true; }
        } catch (err) { showErr(err); }
      } else if (typeof E.sc.buildLabControls === 'function') {
        try {
          const node = E.sc.buildLabControls(api);
          if (node) { controlsEl.append(node); any = true; }
        } catch (err) { showErr(err); }
      }
    }
    controlsEl.style.display = any ? '' : 'none';
    if (fbEl) fbEl.style.display = fbEl.textContent ? 'block' : 'none';
  }

  function updatePlayBtn() {
    if (playBtn) {
      const ico = E.playing ? '⏸' : '▶';
      const lbl = E.playing ? tUi('pauseShort') : tUi('playShort');
      playBtn.innerHTML = `<span class="pbtn-ico">${ico}</span><span class="pbtn-txt"> ${lbl}</span>`;
      playBtn.setAttribute('aria-label', tUi('playPause'));
      playBtn.title = tUi('playPause');
    }
  }

  function updateScaleBadge() {
    if (!stageScaleEl || !E.sc || !E.st) return;
    const p = E.sc._p;
    let text = '';
    if (!p || E.sc.id === 's9') {
      text = `△ ${tUi('scaleMapLabel')}`;
    } else if (Math.abs(p.sx - p.sy) / Math.max(Math.abs(p.sx), Math.abs(p.sy), 1e-9) < 1e-3) {
      text = `△ ${tUi('scaleEqualPrefix')} ${fmtN(p.gridCellX || p.tickStepX || 1)}`;
    } else if (E.sc.id === 's5') {
      text = `△ ${tUi('scaleLogPrefix')} · ${E.st.sx === 'log' ? 'log x' : 'x'} vs ${E.st.sy === 'log' ? 'log y' : 'y'}`;
    } else {
      text = `△ ${tUi('scaleDualPrefix')} · Δx=${fmtN(p.gridCellX || p.tickStepX || 1)} · Δy=${fmtN(p.gridCellY || p.tickStepY || 1)}`;
    }
    if (text !== E._lastScaleText) {
      E._lastScaleText = text;
      stageScaleEl.textContent = text;
    }
  }

  function updateChrome() {
    if (!E.sc) return;
    kickEl.textContent = E.sc.chapter[E.lang] || E.sc.chapter.zh;
    titleEl.textContent = E.sc.title[E.lang] || E.sc.title.zh;
    renderLabDock();
    updateTelemetryBar();
  }

  function renderLabDock() {
    const mLabels = tUi('masteryLabels');
    const roman = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'];
    if (dockPills1) {
      dockPills1.innerHTML = '';
      let activeBtn = null;
      SCENES.forEach((sc, i) => {
        const rankKey = E.mastery[sc.id] || 'unvisited';
        const isCurrent = i === E.sceneIdx;
        const allowed = matchesViewFilter(sc);
        const b = document.createElement('button');
        b.className = 'dock-pill pill-topic'
          + (isCurrent ? ' on' : '')
          + (MASTERY_RANK[rankKey] >= 3 ? ' done' : '')
          + (!allowed ? ' dimmed' : '');
        b.dataset.sceneIdx = String(i);
        if (!allowed) {
          b.disabled = true;
          b.setAttribute('aria-disabled', 'true');
          b.title = tUi('filteredDisabledTip');
        } else {
          b.title = `${i + 1}. ${sc.short[E.lang]} (${mLabels[rankKey]})`;
        }
        b.onclick = () => {
          if (!matchesViewFilter(sc)) return;
          startScene(i);
        };
        const num = document.createElement('span');
        num.className = 'dock-num';
        num.textContent = String(i + 1);
        const lbl = document.createElement('span');
        const dockTxt = (sc.dockTitle && (sc.dockTitle[E.lang] || sc.dockTitle.zh)) || sc.short[E.lang];
        lbl.textContent = dockTxt;
        b.append(num, lbl);
        dockPills1.append(b);
        if (isCurrent) activeBtn = b;
      });
      if (activeBtn && window.innerWidth < 860 && dockPills1.scrollWidth > dockPills1.clientWidth) {
        const targetLeft = Math.max(0, activeBtn.offsetLeft - (dockPills1.clientWidth - activeBtn.offsetWidth) / 2);
        dockPills1.scrollTo({ left: targetLeft, behavior: 'smooth' });
      }
    }

    if (dockPills2) {
      dockPills2.innerHTML = '';
      const modes = (E.sc && E.sc.modes) || [];
      modes.forEach((m) => {
        const active = Boolean(E.st && m.isActive(E.st));
        const b = document.createElement('button');
        b.className = 'dock-pill pill-mode' + (active ? ' on' : '');
        b.dataset.modeId = m.id;
        b.onclick = () => {
          if (!E.st) return;
          clearErr();
          E.st.activePreset = null;
          m.apply(E.st);
          tutor.requestStage('auto');
          E._explicitBeatQuiz = false;
          E._useBeatSubtitle = false;
          E.durOverride = 0;
          upgradeMastery(E.mastery, E.sc.id, 'explored');
          buildControls(E.tourMode && E.finished);
          renderLabDock();
          updateTelemetryBar();
          syncLabSubtitle({ force: true });
          syncCanvasA11y({ immediate: true });
          draw();
        };
        const num = document.createElement('span');
        num.className = 'dock-num';
        num.textContent = m.id;
        const lbl = document.createElement('span');
        lbl.textContent = (m.label && (m.label[E.lang] || m.label.zh)) || m.id;
        b.append(num, lbl);
        dockPills2.append(b);
      });
      const sep = document.createElement('span');
      sep.className = 'dock-sep';
      sep.setAttribute('aria-hidden', 'true');
      dockPills2.append(sep);

      const infoBtn = document.createElement('button');
      infoBtn.id = 'btn-layer-info';
      infoBtn.className = 'dock-pill pill-layer' + (E.showInfo ? ' on' : '');
      infoBtn.setAttribute('aria-pressed', E.showInfo ? 'true' : 'false');
      infoBtn.textContent = E.showInfo ? tUi('layerInfoOn') : tUi('layerInfoOff');
      infoBtn.onclick = () => toggleInfo();

      const tBtn = document.createElement('button');
      tBtn.id = 'btn-tutor';
      tBtn.className = 'dock-pill pill-layer' + (E.tutorEnabled ? ' on' : '');
      tBtn.setAttribute('aria-pressed', E.tutorEnabled ? 'true' : 'false');
      tBtn.textContent = E.tutorEnabled ? tUi('tutorOn') : tUi('tutorOff');
      tBtn.onclick = () => toggleTutor();

      const rBtn = document.createElement('button');
      rBtn.id = 'btn-reset';
      rBtn.className = 'dock-pill pill-util';
      rBtn.textContent = tUi('resetBtn');
      rBtn.onclick = () => startScene(E.sceneIdx);

      dockPills2.append(infoBtn, tBtn, rBtn);
    }

    if (dockPills3) {
      dockPills3.innerHTML = '';
      const presets = (E.sc && E.sc.presets) || [];
      presets.forEach((pr, idx) => {
        const active = Boolean(E.st && E.st.activePreset === pr.id);
        const b = document.createElement('button');
        b.className = 'dock-pill pill-preset' + (active ? ' on' : '');
        b.dataset.presetId = pr.id;
        b.onclick = () => simApi.applyPreset(pr.id);
        const num = document.createElement('span');
        num.className = 'dock-num';
        num.textContent = roman[idx] || String(idx + 1);
        const lblText = (pr.label && (pr.label[E.lang] || pr.label.zh)) || pr.id;
        if (pr.pedagogy) b.title = `${pr.pedagogy} · ${lblText}`;
        const lbl = document.createElement('span');
        lbl.textContent = lblText;
        b.append(num, lbl);
        dockPills3.append(b);
      });
    }

    const dTitle = E.sc && E.sc.dockTitle ? (E.sc.dockTitle[E.lang] || E.sc.dockTitle.zh) : '';
    sceneInfoEl.textContent = E.lang === 'en'
      ? `Station ${E.sceneIdx + 1}/${SCENES.length}${dTitle ? ` · ${dTitle}` : ''}`
      : `第 ${E.sceneIdx + 1}／${SCENES.length} 站${dTitle ? ` · ${dTitle}` : ''}`;
  }
  const updateStamps = renderLabDock;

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
      const prevIdx = findNextMatchingScene(E.sceneIdx, -1);
      if (prevIdx >= 0) startScene(prevIdx);
      return;
    }
    if (j >= E.sc.beats.length) {
      const nextIdx = findNextMatchingScene(E.sceneIdx, 1);
      if (nextIdx >= 0) startScene(nextIdx);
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
    saveProgress(E.mastery, E.quizAnswers, { lang: E.lang });
    syncHtmlLang();
    // Preserve exact E.sceneIdx, E.beatIdx, E.loopFrac, and E.st!
    updateChrome();
    if (!E._useBeatSubtitle) {
      syncLabSubtitle({ force: true });
    } else {
      const b = E.sc && E.sc.beats && E.sc.beats[E.beatIdx];
      if (b) setSubtitle(b.say || '');
    }
    syncCanvasA11y({ immediate: true });
    if (E.tourMode && E.voiceOn && !E.teacherMode) playStationVoice();
    buildControls(E.tourMode && E.finished);
    updateTimeline();
    if (glossaryModal.classList.contains('open')) renderGlossaryModal();
    if (quizModal.classList.contains('open')) renderQuizModal();
    if (notesModal.classList.contains('open')) renderNotesModal();
    syncInternalUrl();
  }

  function toggleTheatre(force) {
    const next = typeof force === 'boolean' ? force : !E.theatreMode;
    E.theatreMode = next;
    document.body.classList.toggle('theatre-mode', next);
    if (next) {
      E.mobileDrawerOpen = false;
      tutor.resetBubble();
    }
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
      audioEngine.stop();
    } else if (!next && E.teacherMode) {
      const snap = stack.pop('teacher');
      if (snap) {
        E.playing = snap.playing;
        E.waiting = snap.waiting;
      }
    }
    E.teacherMode = next;
    if (next && E.sc && E.sc.id === 's6' && E.st) {
      E.st.teacherShowLocus = false;
    }
    syncHtmlLang();
    buildControls(E.finished);
    updateTelemetryBar();
    if (!E._useBeatSubtitle) {
      syncLabSubtitle({ force: true });
    } else {
      const b = E.sc && E.sc.beats && E.sc.beats[E.beatIdx];
      if (b) setSubtitle(b.say || '');
    }
    syncCanvasA11y({ immediate: true });
    updatePlayBtn();
    renderQuizModal();
    draw();
  }

  function toggleVoice(force) {
    const next = typeof force === 'boolean' ? force : !E.voiceOn;
    E.voiceOn = next;
    audioEngine.setVoiceEnabled(next);
    if (next) playStationVoice();
    else audioEngine.stop();
    syncHtmlLang();
  }

  function toggleTutor(force) {
    const next = typeof force === 'boolean' ? force : !E.tutorEnabled;
    E.tutorEnabled = next;
    if (!next) {
      tutor.resetBubble();
      if (audioEngine.activeChannel === 'tutor') audioEngine.stop();
    } else {
      tutor.requestStage('pop-in');
    }
    syncHtmlLang();
    renderLabDock();
    draw();
  }

  function syncLoopUI() {
    const pct = Math.round(Math.max(0, Math.min(1, E.loopFrac)) * 100);
    if (loopScrub) {
      loopScrub.value = String(pct);
      loopScrub.style.setProperty('--pct', `${pct}%`);
    }
    if (loopBadge) {
      loopBadge.textContent = E.lang === 'en'
        ? `${tUi('loopPrefix')} · #${E.loopCount + 1} · ${pct}%`
        : `${tUi('loopPrefix')} · 第 ${E.loopCount + 1} 輪 · ${pct}%`;
    }
  }

  function setLoopFrac(f) {
    const clean = Math.max(0, Math.min(1, Number(f) || 0));
    E.loopFrac = clean;
    E.loopTime = clean * E.loopDuration;
    if (E.sc && E.sc.id === 's8' && E.st && E.st.phase === 'construct' && !E.st.stepLocked) {
      const nextStep = 1 + Math.min(6, Math.floor(clean * 7));
      if (E.st.constrStep !== nextStep) {
        E.st.constrStep = nextStep;
        if (E.sc._stepSlider) E.sc._stepSlider.set(nextStep);
        if (E.sc._stepLbl && E.sc._stepsArr) E.sc._stepLbl.textContent = E.sc._stepsArr[nextStep - 1] || '';
        updateTelemetryBar();
      }
    }
    syncLoopUI();
    draw();
  }

  function setViewFilter(next) {
    const allowed = ['all', 'F', 'NF'];
    E.viewFilter = allowed.includes(next) ? next : 'all';
    if (E.sc && !matchesViewFilter(E.sc)) {
      const firstIdx = SCENES.findIndex((sc) => matchesViewFilter(sc));
      if (firstIdx >= 0) startScene(firstIdx, { syncUrl: false });
    }
    syncHtmlLang();
    renderLabDock();
    syncInternalUrl();
  }

  function toggleInfo(force) {
    const next = typeof force === 'boolean' ? force : !E.showInfo;
    E.showInfo = next;
    if (window.innerWidth < 860) {
      E.mobileDrawerOpen = next;
      const dp = $('drawer-panel');
      if (dp) dp.classList.toggle('open', next);
    }
    syncHtmlLang();
    renderLabDock();
    draw();
  }

  function toggleTour(force) {
    const next = typeof force === 'boolean' ? force : !E.tourMode;
    if (next === E.tourMode) {
      if (tourBarEl) tourBarEl.hidden = !next;
      syncHtmlLang();
      return;
    }
    if (next) {
      stack.push('tour', {
        sceneIdx: E.sceneIdx,
        st: clone(E.st),
        playing: E.playing,
        loopFrac: E.loopFrac,
        loopTime: E.loopTime,
        loopCount: E.loopCount,
        voiceOn: E.voiceOn,
      });
      E.tourMode = true;
      E._explicitBeatQuiz = false;
      E._useBeatSubtitle = true;
      if (tourBarEl) tourBarEl.hidden = false;
      E.st = E.sc.init();
      E.snapshots = [];
      E.finished = false;
      E.sceneGap = 0;
      E.playing = !E.teacherMode;
      enterBeat(0);
      tutor.requestStage('fly-in', { forceAuto: true });
      E.voiceOn = true;
      audioEngine.setVoiceEnabled(true);
      if (E.playing && !E.teacherMode) playStationVoice();
      syncHtmlLang();
      updateChrome();
      updatePlayBtn();
      draw();
      return;
    }
    E.tourMode = false;
    E._explicitBeatQuiz = false;
    E._useBeatSubtitle = false;
    if (tourBarEl) tourBarEl.hidden = true;
    audioEngine.stop();
    const snap = stack.pop('tour');
    if (snap) {
      E.sceneIdx = snap.sceneIdx;
      E.sc = SCENES[snap.sceneIdx];
      E.st = clone(snap.st);
      E.playing = snap.playing;
      E.loopFrac = snap.loopFrac != null ? snap.loopFrac : 0;
      E.loopTime = snap.loopTime != null ? snap.loopTime : 0;
      E.loopCount = snap.loopCount != null ? snap.loopCount : 0;
      E.voiceOn = Boolean(snap.voiceOn);
      audioEngine.setVoiceEnabled(E.voiceOn);
    }
    E.waiting = false;
    E.finished = false;
    E.tweens = [];
    E.sceneGap = 0;
    E.durOverride = 0;
    E.beatIdx = 0;
    syncLabSubtitle({ force: true });
    syncCanvasA11y({ immediate: true });
    clearFeedback();
    syncHtmlLang();
    updateChrome();
    buildControls(false);
    updatePlayBtn();
    syncLoopUI();
    draw();
  }

  /* ---------- Modals (Quiz + Glossary + Notes) with SessionStateStack & Focus Trap ---------- */
  const quizModal = $('quiz-modal');
  const glossaryModal = $('glossary-modal');
  const notesModal = $('notes-modal');

  function getActiveModal() {
    if (quizModal && quizModal.classList.contains('open')) return quizModal;
    if (glossaryModal && glossaryModal.classList.contains('open')) return glossaryModal;
    if (notesModal && notesModal.classList.contains('open')) return notesModal;
    return null;
  }

  function getFocusable(modalEl) {
    if (!modalEl) return [];
    const selector = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(modalEl.querySelectorAll(selector)).filter((el) => el.offsetParent !== null);
  }

  function ensureFocusInModal(modalEl) {
    if (!modalEl || !modalEl.classList.contains('open')) return;
    if (modalEl.contains(document.activeElement)) return;
    const card = modalEl.querySelector('.modal-card');
    const items = getFocusable(modalEl);
    if (items.length > 0) items[0].focus({ preventScroll: true });
    else if (card) card.focus({ preventScroll: true });
  }

  function activateModalFocus(modalEl) {
    if (!_modalOpenerEl && document.activeElement && document.activeElement !== document.body && (!modalEl || !modalEl.contains(document.activeElement))) {
      _modalOpenerEl = document.activeElement;
    }
    if (appEl) {
      appEl.inert = true;
      appEl.setAttribute('aria-hidden', 'true');
    }
    const items = getFocusable(modalEl);
    const card = modalEl && modalEl.querySelector('.modal-card');
    if (items.length > 0) items[0].focus({ preventScroll: true });
    else if (card) card.focus({ preventScroll: true });
  }

  function releaseModalFocus() {
    const nextOpen = getActiveModal();
    if (nextOpen) {
      ensureFocusInModal(nextOpen);
      return;
    }
    if (appEl) {
      appEl.inert = false;
      appEl.removeAttribute('aria-hidden');
    }
    if (_modalOpenerEl && _modalOpenerEl.isConnected && typeof _modalOpenerEl.focus === 'function') {
      try { _modalOpenerEl.focus({ preventScroll: true }); } catch (_) {}
    }
    _modalOpenerEl = null;
  }

  function locusModeToTypeNo(mode) {
    if (mode === 'circle' || mode === 'diameter') return 1;
    if (mode === 'parallel') return 2;
    if (mode === 'midline') return 3;
    if (mode === 'angle') return 5;
    if (mode === 'parabola') return 6;
    return 4;
  }

  function stopGlossaryMiniLoop() {
    if (typeof E._stopMiniLoop === 'function') {
      try { E._stopMiniLoop(); } catch (_) { /* noop */ }
      E._stopMiniLoop = null;
    }
  }

  function openNotesModal() {
    if (!notesModal) return;
    if (!stack.has('notes')) {
      stack.push('notes', { playing: E.playing });
    }
    E.playing = false;
    audioEngine.stop();
    updatePlayBtn();
    if (E.sc && E.sc.id === 's6' && E.st) {
      E.notesLocusType = locusModeToTypeNo(E.st.mode);
    }
    renderNotesModal();
    notesModal.classList.add('open');
    notesModal.setAttribute('aria-hidden', 'false');
    activateModalFocus(notesModal);
  }

  function closeNotesModal() {
    if (!notesModal) return;
    notesModal.classList.remove('open');
    notesModal.setAttribute('aria-hidden', 'true');
    const snap = stack.pop('notes');
    if (snap) {
      E.playing = snap.playing;
      updatePlayBtn();
    }
    releaseModalFocus();
  }

  function renderNotesModal() {
    const body = $('notes-body');
    const titleElModal = $('notes-title');
    const closeBtnModal = $('btn-notes-close');
    if (!body || !E.sc) return;
    const lang = E.lang;
    const l = lang === 'en' ? 'en' : 'zh';
    const note = STATION_NOTES[E.sc.id] || STATION_NOTES.s0;
    if (titleElModal) titleElModal.textContent = (note.title && (note.title[l] || note.title.zh)) || tUi('notesTitle');
    if (closeBtnModal) closeBtnModal.textContent = tUi('notesClose');
    body.innerHTML = '';

    let activeData = note;
    if (Array.isArray(note.subTypes) && note.subTypes.length > 0) {
      const selType = (E.notesLocusType >= 1 && E.notesLocusType <= 6)
        ? E.notesLocusType
        : locusModeToTypeNo(E.st && E.st.mode);
      E.notesLocusType = selType;

      const subTabs = document.createElement('div');
      subTabs.className = 'notes-subtabs';
      note.subTypes.forEach((stItem) => {
        const b = document.createElement('button');
        b.className = 'notes-subtab' + (stItem.typeNo === selType ? ' on' : '');
        b.dataset.notesType = String(stItem.typeNo);
        b.textContent = `${stItem.typeNo}. ${stItem.title[l] || stItem.title.zh}`;
        b.onclick = () => {
          E.notesLocusType = stItem.typeNo;
          renderNotesModal();
        };
        subTabs.append(b);
      });
      body.append(subTabs);

      activeData = note.subTypes.find((x) => x.typeNo === selType) || note.subTypes[0];

      const tryRow = document.createElement('div');
      tryRow.className = 'q-hint-row';
      tryRow.style.marginTop = '0';
      tryRow.style.marginBottom = '10px';
      const tagBadge = document.createElement('span');
      tagBadge.className = 'locus-ref-tag';
      tagBadge.style.marginTop = '0';
      tagBadge.textContent = activeData.tag[l] || activeData.tag.zh;
      const tryBtn = document.createElement('button');
      tryBtn.className = 'btn';
      tryBtn.dataset.notesTryPreset = activeData.presetId;
      tryBtn.style.setProperty('--bc', 'var(--gold)');
      tryBtn.textContent = `${tUi('notesTryModeBtn')} →`;
      tryBtn.onclick = () => {
        closeNotesModal();
        startScene(6);
        simApi.applyPreset(activeData.presetId);
        draw();
      };
      tryRow.append(tagBadge, tryBtn);
      body.append(tryRow);
    }

    // Condition -> Result dual cards
    const clGrid = document.createElement('div');
    clGrid.className = 'notes-cl-grid';
    [
      [tUi('notesCondLabel'), activeData.condition[l] || activeData.condition.zh, ''],
      [tUi('notesResultLabel'), activeData.result[l] || activeData.result.zh, ' result'],
    ].forEach(([lbl, txtVal, extraCls]) => {
      const card = document.createElement('div');
      card.className = 'notes-cl-card' + extraCls;
      const k = document.createElement('span');
      k.className = 'notes-cl-k';
      k.textContent = lbl;
      const p = document.createElement('p');
      p.textContent = txtVal;
      card.append(k, p);
      clGrid.append(card);
    });
    body.append(clGrid);

    // Formula strip
    if (Array.isArray(activeData.formulas) && activeData.formulas.length) {
      const eqStrip = document.createElement('div');
      eqStrip.className = 'notes-eq-strip';
      activeData.formulas.forEach((f) => {
        const item = document.createElement('div');
        item.className = 'notes-eq-item';
        const fl = document.createElement('span');
        fl.className = 'notes-eq-lbl';
        fl.textContent = (f.label && (f.label[l] || f.label.zh)) || tUi('notesEqLabel');
        const fv = document.createElement('span');
        fv.className = 'notes-eq-val';
        fv.textContent = f.expr;
        item.append(fl, fv);
        eqStrip.append(item);
      });
      body.append(eqStrip);
    }

    // Step-by-step derivation cards
    if (Array.isArray(activeData.steps) && activeData.steps.length) {
      const sh = document.createElement('h3');
      sh.className = 'p-heading';
      sh.textContent = tUi('notesStepsTitle');
      body.append(sh);
      activeData.steps.forEach((s) => {
        const card = document.createElement('div');
        card.className = 'notes-step-card';
        const h4 = document.createElement('h4');
        h4.textContent = s.h[l] || s.h.zh;
        const p = document.createElement('p');
        p.textContent = s.body[l] || s.body.zh;
        card.append(h4, p);
        if (s.formula) {
          const fm = document.createElement('div');
          fm.className = 'notes-formula';
          fm.textContent = s.formula;
          card.append(fm);
        }
        if (s.warn) {
          const wn = document.createElement('div');
          wn.className = 'notes-warn';
          wn.textContent = `⚠ ${s.warn[l] || s.warn.zh}`;
          card.append(wn);
        }
        body.append(card);
      });
    }

    // Exam tips + Common traps side grid
    const sideGrid = document.createElement('div');
    sideGrid.className = 'notes-side-grid';
    const exCard = document.createElement('div');
    exCard.className = 'notes-exam-card';
    const exH = document.createElement('h4');
    exH.textContent = `◎ ${tUi('notesExamTitle')}`;
    const exUl = document.createElement('ul');
    ((activeData.examTips && (activeData.examTips[l] || activeData.examTips.zh)) || []).forEach((t) => {
      const li = document.createElement('li');
      li.textContent = t;
      exUl.append(li);
    });
    exCard.append(exH, exUl);

    const trCard = document.createElement('div');
    trCard.className = 'notes-trap-card';
    const trH = document.createElement('h4');
    trH.textContent = `! ${tUi('notesTrapTitle')}`;
    const trUl = document.createElement('ul');
    ((activeData.traps && (activeData.traps[l] || activeData.traps.zh)) || []).forEach((t) => {
      const li = document.createElement('li');
      li.textContent = t;
      trUl.append(li);
    });
    trCard.append(trH, trUl);

    sideGrid.append(exCard, trCard);
    body.append(sideGrid);
    ensureFocusInModal(notesModal);
  }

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
    audioEngine.stop();
    updatePlayBtn();
    renderQuizModal();
    quizModal.classList.add('open');
    quizModal.setAttribute('aria-hidden', 'false');
    activateModalFocus(quizModal);
  }

  function closeQuizModal({ restore = true } = {}) {
    E.quizStickyIdx = null;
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
      E._explicitBeatQuiz = Boolean(!E.tourMode && E.beatIdx > 0 && E.sc.beats[E.beatIdx] && E.sc.beats[E.beatIdx].ctrl && ['predict', 'q', 'q1', 'match'].includes(E.sc.beats[E.beatIdx].ctrl));
      updateChrome();
      updateTimeline();
      const b = E.sc.beats[E.beatIdx];
      setSubtitle((b && b.say) || '');
      buildControls(E.tourMode && E.finished);
      updatePlayBtn();
    }
    releaseModalFocus();
  }

  function retryWrongQuiz() {
    E.quizStickyIdx = null;
    let firstCleared = -1;
    QUIZ_BANK.forEach((q, idx) => {
      const ans = E.quizAnswers[idx];
      if (ans != null && ans !== q.ans) {
        E.quizAnswers[idx] = null;
        E.quizPicked[idx] = null;
        E.quizRevealed[idx] = false;
        if (firstCleared < 0) firstCleared = idx;
      }
    });
    if (firstCleared >= 0) {
      E.quizIndex = firstCleared;
      E.quizFilter = 'todo';
      E.quizView = 'question';
      E.quizTab = 'mc';
    }
    saveProgress(E.mastery, E.quizAnswers);
    renderQuizModal();
  }

  function renderLongQuestionsTab(container, lang) {
    const l = lang === 'en' ? 'en' : 'zh';
    const guide = document.createElement('div');
    guide.className = 'lq-guide';
    guide.textContent = tUi('longGuide');
    container.append(guide);

    const list = document.createElement('div');
    list.className = 'lq-list';

    LONG_QUESTIONS.forEach((lq, idx) => {
      const card = document.createElement('article');
      card.className = 'lq-card';
      card.dataset.lqId = lq.id;

      const head = document.createElement('div');
      head.className = 'lq-head';
      const titleSpan = document.createElement('span');
      titleSpan.className = 'lq-title';
      titleSpan.textContent = `${String(idx + 1).padStart(2, '0')} · ${lq.label[l] || lq.label.zh}`;
      const badges = document.createElement('div');
      badges.className = 'lq-badges';
      const mkBadge = document.createElement('span');
      mkBadge.className = 'q-badge';
      mkBadge.textContent = `${lq.level} · ${lq.marks} ${l === 'en' ? 'marks' : '分'}`;
      const verBadge = document.createElement('span');
      verBadge.className = lq.verifiedKind === 'system' ? 'lq-badge-sys' : 'lq-badge-dse';
      verBadge.textContent = lq.verifiedKind === 'system' ? tUi('longVerifiedSys') : tUi('longVerifiedDse');
      badges.append(mkBadge, verBadge);
      head.append(titleSpan, badges);
      card.append(head);

      const stem = document.createElement('p');
      stem.className = 'lq-stem';
      stem.textContent = lq.stem[l] || lq.stem.zh;
      card.append(stem);

      const partsWrap = document.createElement('div');
      partsWrap.className = 'lq-parts';
      lq.parts.forEach((pt) => {
        const pr = document.createElement('div');
        pr.className = 'lq-part-row';
        const ptTxt = document.createElement('span');
        ptTxt.textContent = `${pt.label} ${pt.text[l] || pt.text.zh}`;
        const ptMk = document.createElement('span');
        ptMk.className = 'lq-marks';
        ptMk.textContent = `(${pt.marks} ${l === 'en' ? (pt.marks === 1 ? 'mark' : 'marks') : '分'})`;
        pr.append(ptTxt, ptMk);
        partsWrap.append(pr);
      });
      card.append(partsWrap);

      if (lq.figureId) {
        const figData = renderQuestionFigure(lq.figureId, l);
        const fig = document.createElement('figure');
        fig.className = 'q-figure';
        fig.innerHTML = `${figData.svg}<figcaption>${figData.caption}</figcaption>`;
        card.append(fig);
      }

      const actions = document.createElement('div');
      actions.className = 'lq-actions';

      const hintOpen = Boolean(E.longHintOpen[idx]);
      const hintBtn = document.createElement('button');
      hintBtn.id = `lq-hint-${lq.id}`;
      hintBtn.className = 'btn' + (hintOpen ? ' on' : '');
      hintBtn.dataset.lqAct = 'hint';
      hintBtn.style.setProperty('--bc', 'var(--amber)');
      setBtnIconLabel(hintBtn, 'hint', hintOpen ? tUi('quizHintHideBtn') : tUi('quizHintBtn'));
      hintBtn.onclick = () => {
        E.longHintOpen[idx] = !E.longHintOpen[idx];
        renderQuizModal();
      };

      const ansOpen = Boolean(E.longAnsOpen[idx]);
      const ansBtn = document.createElement('button');
      ansBtn.id = `lq-ans-${lq.id}`;
      ansBtn.className = 'btn' + (ansOpen ? ' on' : '');
      ansBtn.dataset.lqAct = 'answer';
      ansBtn.style.setProperty('--bc', 'var(--gold)');
      ansBtn.textContent = ansOpen ? tUi('longHideAnsBtn') : tUi('longShowAnsBtn');
      ansBtn.onclick = () => {
        E.longAnsOpen[idx] = !E.longAnsOpen[idx];
        renderQuizModal();
      };

      const jumpBtn = document.createElement('button');
      jumpBtn.className = 'btn';
      jumpBtn.dataset.lqAct = 'jump';
      jumpBtn.style.setProperty('--bc', 'var(--cyan)');
      jumpBtn.textContent = tUi('longJumpBtn');
      jumpBtn.onclick = () => {
        closeQuizModal({ restore: false });
        startScene(lq.stationIdx);
        const targetScene = SCENES[lq.stationIdx];
        if (targetScene && targetScene.presets && lq.presetId) {
          const pr = targetScene.presets.find((p) => p.id === lq.presetId);
          if (pr) {
            Object.assign(E.st, pr.vals);
            E.st.activePreset = pr.id;
          }
        }
        if (lq.overrides && typeof lq.overrides === 'object') {
          Object.assign(E.st, lq.overrides);
          E.st.activePreset = null;
        }
        E._useBeatSubtitle = false;
        buildControls();
        renderLabDock();
        updateTelemetryBar();
        syncLabSubtitle({ force: true });
        syncCanvasA11y({ immediate: true });
        draw();
      };

      actions.append(hintBtn, ansBtn, jumpBtn);
      card.append(actions);

      if (hintOpen) {
        const hBox = document.createElement('div');
        hBox.className = 'q-hint';
        hBox.textContent = lq.hint[l] || lq.hint.zh;
        card.append(hBox);
      }

      if (ansOpen) {
        const aBox = document.createElement('div');
        aBox.className = 'lq-ans';
        if (E.teacherMode) {
          const tMsg = document.createElement('div');
          tMsg.textContent = tUi('teacherHiddenAnswer');
          aBox.append(tMsg);
        } else {
          const sum = document.createElement('div');
          sum.className = 'lq-ans-sum';
          sum.textContent = lq.answerSummary[l] || lq.answerSummary.zh;
          const ol = document.createElement('ol');
          ol.className = 'lq-steps';
          (lq.steps[l] || lq.steps.zh || []).forEach((stLine) => {
            const li = document.createElement('li');
            li.textContent = stLine;
            ol.append(li);
          });
          aBox.append(sum, ol);
        }
        card.append(aBox);
      }

      list.append(card);
    });

    container.append(list);
  }

  function renderQuizModal() {
    const container = $('quiz-body');
    if (!container) return;
    const lang = E.lang;
    const wrongIndices = [];
    const todoIndices = [];
    let totalScore = 0;
    QUIZ_BANK.forEach((q, idx) => {
      const a = E.quizAnswers[idx];
      if (a == null) todoIndices.push(idx);
      else if (a === q.ans) totalScore++;
      else wrongIndices.push(idx);
    });

    $('quiz-title').textContent = tUi('quizTitle');
    $('quiz-score').textContent = `${tUi('quizScorePrefix')}: ${totalScore} / ${QUIZ_BANK.length}`;
    $('btn-quiz-close').textContent = tUi('quizClose');

    container.innerHTML = '';

    // Top mode tabs: MC (24) vs Paper 1 Long Questions (5)
    const tabBar = document.createElement('div');
    tabBar.className = 'quiz-tabs';
    [
      ['mc', tUi('quizTabMc')],
      ['long', tUi('quizTabLong')],
    ].forEach(([tk, lbl]) => {
      const tb = document.createElement('button');
      tb.className = 'quiz-tab' + (E.quizTab === tk ? ' on' : '');
      tb.dataset.quizTab = tk;
      tb.textContent = lbl;
      tb.onclick = () => {
        E.quizTab = tk;
        renderQuizModal();
      };
      tabBar.append(tb);
    });
    container.append(tabBar);

    if (E.quizTab === 'long') {
      renderLongQuestionsTab(container, lang);
      ensureFocusInModal(quizModal);
      return;
    }

    // Filter + Diagnostic Report toolbar
    const filterBar = document.createElement('div');
    filterBar.className = 'q-filter';
    [
      ['all', `${tUi('quizFilterAll')} (${QUIZ_BANK.length})`],
      ['wrong', `${tUi('quizFilterWrong')} (${wrongIndices.length})`],
      ['todo', `${tUi('quizFilterTodo')} (${todoIndices.length})`],
    ].forEach(([fk, label]) => {
      const b = document.createElement('button');
      b.className = 'btn' + (E.quizView === 'question' && E.quizFilter === fk ? ' on' : '');
      b.dataset.quizFilter = fk;
      b.textContent = label;
      b.onclick = () => {
        E.quizStickyIdx = null;
        E.quizView = 'question';
        E.quizFilter = fk;
        renderQuizModal();
      };
      filterBar.append(b);
    });

    const reportBtn = document.createElement('button');
    reportBtn.id = 'btn-quiz-report';
    reportBtn.className = 'btn' + (E.quizView === 'report' ? ' on' : '');
    reportBtn.style.setProperty('--bc', 'var(--violet)');
    reportBtn.textContent = E.quizView === 'report' ? tUi('quizBackBtn') : tUi('quizReportBtn');
    reportBtn.onclick = () => {
      E.quizStickyIdx = null;
      E.quizView = E.quizView === 'report' ? 'question' : 'report';
      renderQuizModal();
    };
    filterBar.append(reportBtn);

    const retryBtn = document.createElement('button');
    retryBtn.id = 'btn-quiz-retry-wrong';
    retryBtn.className = 'btn';
    retryBtn.style.setProperty('--bc', 'var(--pink)');
    retryBtn.textContent = tUi('quizRetryWrong');
    retryBtn.disabled = wrongIndices.length === 0;
    retryBtn.onclick = () => retryWrongQuiz();
    filterBar.append(retryBtn);

    container.append(filterBar);

    if (E.quizView === 'report') {
      const fItems = QUIZ_BANK.map((q, i) => ({ q, i })).filter(({ q }) => (q.level || 'F') === 'F');
      const nfItems = QUIZ_BANK.map((q, i) => ({ q, i })).filter(({ q }) => q.level === 'NF');
      const fOk = fItems.filter(({ q, i }) => E.quizAnswers[i] === q.ans).length;
      const nfOk = nfItems.filter(({ q, i }) => E.quizAnswers[i] === q.ans).length;
      const answeredCount = QUIZ_BANK.length - todoIndices.length;

      const grid = document.createElement('div');
      grid.className = 'q-report-grid';
      [
        [lang === 'en' ? 'Answered / Score' : '已答／總分', `${totalScore} / ${QUIZ_BANK.length} (${answeredCount} ${lang === 'en' ? 'done' : '已完成'})`],
        [lang === 'en' ? 'Foundation (F)' : '基礎課程 (F)', `${fOk} / ${fItems.length}`],
        [lang === 'en' ? 'Non-Foundation (NF)' : '非基礎課程 (NF)', `${nfOk} / ${nfItems.length}`],
      ].forEach(([lbl, val]) => {
        const card = document.createElement('div');
        card.className = 'q-stat';
        const lSpan = document.createElement('span');
        lSpan.textContent = lbl;
        const bEl = document.createElement('b');
        bEl.textContent = val;
        card.append(lSpan, bEl);
        grid.append(card);
      });

      const stList = document.createElement('div');
      stList.className = 'q-st-list';
      const byStation = new Map();
      QUIZ_BANK.forEach((q, idx) => {
        if (!byStation.has(q.stationIdx)) byStation.set(q.stationIdx, []);
        byStation.get(q.stationIdx).push({ q, idx });
      });
      [...byStation.entries()]
        .sort((a, b) => a[0] - b[0])
        .forEach(([stIdx, entries]) => {
          const sc = SCENES[stIdx];
          const okC = entries.filter(({ q, idx }) => E.quizAnswers[idx] === q.ans).length;
          const badC = entries.filter(({ q, idx }) => E.quizAnswers[idx] != null && E.quizAnswers[idx] !== q.ans).length;
          const row = document.createElement('div');
          row.className = 'q-st-row';
          const title = document.createElement('span');
          const chap = sc && (sc.chapter[lang] || sc.chapter.zh);
          const sh = sc && (sc.short[lang] || sc.short.zh);
          title.textContent = sc ? (chap === sh ? chap : `${chap} · ${sh}`) : `Station ${stIdx}`;
          const stat = document.createElement('span');
          stat.style.color = badC > 0 ? 'var(--pink)' : 'var(--green)';
          stat.textContent = `${okC} / ${entries.length}` + (badC > 0 ? ` (${badC} ${lang === 'en' ? 'wrong' : '錯'})` : '');
          const jmp = document.createElement('button');
          jmp.className = 'btn';
          jmp.style.padding = '3px 10px';
          jmp.style.fontSize = '11.5px';
          jmp.textContent = tUi('jumpStationShort');
          jmp.onclick = () => { closeQuizModal({ restore: false }); startScene(stIdx); };
          row.append(title, stat, jmp);
          stList.append(row);
        });
      container.append(grid, stList);
      ensureFocusInModal(quizModal);
      return;
    }

    const baseIndices = E.quizFilter === 'wrong'
      ? wrongIndices
      : (E.quizFilter === 'todo' ? todoIndices : QUIZ_BANK.map((_, i) => i));
    const visibleIndices = (E.quizStickyIdx != null && !baseIndices.includes(E.quizStickyIdx))
      ? [...baseIndices, E.quizStickyIdx].sort((a, b) => a - b)
      : baseIndices;

    if (visibleIndices.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'q-empty-msg';
      empty.textContent = E.quizFilter === 'wrong' ? tUi('quizNoWrong') : tUi('quizNoTodo');
      const backAll = document.createElement('button');
      backAll.id = 'btn-quiz-back-all';
      backAll.className = 'btn';
      backAll.textContent = tUi('quizBackAllBtn');
      backAll.onclick = () => { E.quizStickyIdx = null; E.quizFilter = 'all'; renderQuizModal(); };
      container.append(empty, backAll);
      ensureFocusInModal(quizModal);
      return;
    }

    if (!visibleIndices.includes(E.quizIndex)) E.quizIndex = visibleIndices[0];
    const item = QUIZ_BANK[E.quizIndex];
    const qData = item[lang] || item.zh;
    const chosen = E.quizAnswers[E.quizIndex];
    const picked = E.quizPicked[E.quizIndex];
    const revealed = E.quizRevealed[E.quizIndex] || (!E.teacherMode && chosen != null);

    const dots = document.createElement('div');
    dots.className = 'q-dots';
    visibleIndices.forEach((idx) => {
      const q = QUIZ_BANK[idx];
      const d = document.createElement('button');
      d.className = 'q-dot' + (idx === E.quizIndex ? ' cur' : '') + (E.quizAnswers[idx] != null ? (E.quizAnswers[idx] === q.ans ? ' ok' : ' bad') : '');
      d.textContent = String(idx + 1);
      d.onclick = () => { E.quizStickyIdx = null; E.quizIndex = idx; renderQuizModal(); };
      dots.append(d);
    });

    const qText = document.createElement('div');
    qText.className = 'q-prompt';
    const qMain = document.createElement('span');
    qMain.textContent = qData.q + (item.sourceBadge ? ` [${item.sourceBadge}]` : '');
    const qBadge = document.createElement('span');
    qBadge.className = 'q-badge';
    qBadge.textContent = `${item.level || 'F'} · ${item.marks || '1A'}`;
    qText.append(qMain, qBadge);

    let figEl = null;
    if (item.figureId) {
      const figData = renderQuestionFigure(item.figureId, lang);
      figEl = document.createElement('figure');
      figEl.className = 'q-figure';
      figEl.innerHTML = `${figData.svg}<figcaption>${figData.caption}</figcaption>`;
    }

    const optsWrap = document.createElement('div');
    optsWrap.className = 'q-opts';
    qData.opts.forEach((optText, i) => {
      const btn = document.createElement('button');
      let cls = 'btn q-opt';
      if (chosen == null && picked === i) cls += ' q-picked';
      if (chosen === i) cls += ' on';
      if (revealed) {
        if (i === item.ans) cls += ' q-right';
        else if (chosen === i) cls += ' q-wrong';
      }
      btn.className = cls;
      btn.textContent = `${String.fromCharCode(65 + i)}. ${optText}`;
      btn.onclick = () => {
        if (E.quizAnswers[E.quizIndex] == null) {
          E.quizPicked[E.quizIndex] = i;
          renderQuizModal();
        }
      };
      optsWrap.append(btn);
    });

    const attemptRow = document.createElement('div');
    attemptRow.className = 'q-attempt-bar';

    const itemHint = item.hint && (item.hint[lang] || item.hint.zh);
    let hintBox = null;
    if (itemHint) {
      const hintBtn = document.createElement('button');
      hintBtn.id = 'btn-quiz-hint';
      hintBtn.className = 'btn' + (E.quizHintOpen[E.quizIndex] ? ' on' : '');
      hintBtn.style.setProperty('--bc', 'var(--amber)');
      setBtnIconLabel(hintBtn, 'hint', E.quizHintOpen[E.quizIndex] ? tUi('quizHintHideBtn') : tUi('quizHintBtn'));
      hintBtn.onclick = () => {
        E.quizHintOpen[E.quizIndex] = !E.quizHintOpen[E.quizIndex];
        renderQuizModal();
      };
      attemptRow.append(hintBtn);
      if (E.quizHintOpen[E.quizIndex]) {
        hintBox = document.createElement('div');
        hintBox.className = 'q-hint';
        hintBox.textContent = itemHint;
      }
    }

    if (chosen == null) {
      const checkBtn = document.createElement('button');
      checkBtn.id = 'btn-quiz-check';
      checkBtn.className = 'btn' + (picked != null ? ' on' : '');
      checkBtn.style.setProperty('--bc', 'var(--gold)');
      checkBtn.textContent = tUi('quizCheckBtn');
      checkBtn.disabled = picked == null;
      checkBtn.onclick = () => {
        if (picked == null) return;
        E.quizAnswers[E.quizIndex] = picked;
        if (!E.teacherMode) E.quizRevealed[E.quizIndex] = true;
        E.quizStickyIdx = E.quizIndex;
        const targetScene = SCENES[item.stationIdx];
        if (targetScene) {
          upgradeMastery(E.mastery, targetScene.id, picked === item.ans ? 'mastered' : 'applied');
          updateStamps();
        }
        saveProgress(E.mastery, E.quizAnswers);
        renderQuizModal();
      };
      attemptRow.append(checkBtn);
    } else if (revealed) {
      const retryOneBtn = document.createElement('button');
      retryOneBtn.id = 'btn-quiz-retry-one';
      retryOneBtn.className = 'btn';
      retryOneBtn.style.setProperty('--bc', 'var(--violet)');
      retryOneBtn.textContent = tUi('quizRetryOneBtn');
      retryOneBtn.onclick = () => {
        E.quizAnswers[E.quizIndex] = null;
        E.quizPicked[E.quizIndex] = null;
        E.quizRevealed[E.quizIndex] = false;
        E.quizStickyIdx = null;
        saveProgress(E.mastery, E.quizAnswers);
        renderQuizModal();
      };
      attemptRow.append(retryOneBtn);
    }

    const attemptMsg = document.createElement('span');
    const ansLetter = String.fromCharCode(65 + item.ans);
    if (chosen == null && picked == null) {
      attemptMsg.className = 'q-attempt-msg';
      attemptMsg.textContent = tUi('quizPickPrompt');
    } else if (chosen == null && picked != null) {
      attemptMsg.className = 'q-attempt-msg picked';
      attemptMsg.textContent = tUi('quizPickedPrompt').replace('{k}', String.fromCharCode(65 + picked));
    } else if (chosen === item.ans) {
      attemptMsg.className = 'q-attempt-msg ok';
      attemptMsg.textContent = tUi('quizCorrectMsg').replace('{a}', ansLetter);
    } else {
      attemptMsg.className = 'q-attempt-msg bad';
      attemptMsg.textContent = tUi('quizWrongMsg')
        .replace('{s}', String.fromCharCode(65 + chosen))
        .replace('{a}', ansLetter);
    }
    attemptRow.append(attemptMsg);

    let expBox = null;
    if (E.teacherMode && !E.quizRevealed[E.quizIndex]) {
      expBox = document.createElement('div');
      expBox.className = 'q-explain';
      const topRow = document.createElement('div');
      topRow.className = 'q-exp-top';
      const hint = document.createElement('span');
      hint.textContent = tUi('teacherHiddenAnswer');
      const revBtn = document.createElement('button');
      revBtn.className = 'btn';
      revBtn.textContent = tUi('revealBtn');
      revBtn.onclick = () => { E.quizRevealed[E.quizIndex] = true; renderQuizModal(); };
      topRow.append(hint, revBtn);
      expBox.append(topRow);
    } else if (revealed) {
      expBox = document.createElement('div');
      expBox.className = 'q-explain';
      const expTop = document.createElement('div');
      expTop.className = 'q-exp-top';
      expTop.textContent = qData.explain;
      expBox.append(expTop);
      const pts = item.markingPoints && (item.markingPoints[lang] || item.markingPoints.zh);
      if (pts && pts.length) {
        const mkBox = document.createElement('div');
        mkBox.className = 'q-marking';
        const mkTitle = document.createElement('div');
        mkTitle.className = 'q-marking-title';
        mkTitle.textContent = `${tUi('quizMarkingLabel')} (${item.marks || '1A'})`;
        const ul = document.createElement('ul');
        pts.forEach((pt) => {
          const li = document.createElement('li');
          li.textContent = pt;
          ul.append(li);
        });
        mkBox.append(mkTitle, ul);
        expBox.append(mkBox);
      }
    }

    const pos = visibleIndices.indexOf(E.quizIndex);
    const navRow = document.createElement('div');
    navRow.className = 'q-nav';
    const prevQ = document.createElement('button');
    prevQ.className = 'btn';
    prevQ.textContent = '←';
    prevQ.disabled = pos <= 0;
    prevQ.onclick = () => { if (pos > 0) { E.quizStickyIdx = null; E.quizIndex = visibleIndices[pos - 1]; renderQuizModal(); } };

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
    nextQ.disabled = pos >= visibleIndices.length - 1;
    nextQ.onclick = () => { if (pos < visibleIndices.length - 1) { E.quizStickyIdx = null; E.quizIndex = visibleIndices[pos + 1]; renderQuizModal(); } };

    navRow.append(prevQ, jumpBtn, nextQ);
    container.append(dots, qText);
    if (figEl) container.append(figEl);
    container.append(optsWrap, attemptRow);
    if (hintBox) container.append(hintBox);
    if (expBox) container.append(expBox);
    container.append(navRow);
    ensureFocusInModal(quizModal);
  }

  function openGlossaryModal() {
    if (!stack.has('glossary')) {
      stack.push('glossary', { playing: E.playing });
    }
    E.playing = false;
    audioEngine.stop();
    updatePlayBtn();
    glossaryModal.classList.add('open');
    glossaryModal.setAttribute('aria-hidden', 'false');
    renderGlossaryModal();
    activateModalFocus(glossaryModal);
  }

  function closeGlossaryModal() {
    stopGlossaryMiniLoop();
    glossaryModal.classList.remove('open');
    glossaryModal.setAttribute('aria-hidden', 'true');
    const snap = stack.pop('glossary');
    if (snap) {
      E.playing = snap.playing;
      updatePlayBtn();
    }
    releaseModalFocus();
  }

  function renderGlossaryModal() {
    const body = $('glossary-body');
    if (!body) return;
    stopGlossaryMiniLoop();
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

    const qRefWrap = document.createElement('section');
    qRefWrap.id = 'locus-quick-ref';
    qRefWrap.className = 'locus-ref-wrap';

    const miniTitle = document.createElement('h3');
    miniTitle.className = 'p-heading';
    miniTitle.textContent = tUi('locusMiniTitle');
    const miniGrid = document.createElement('div');
    miniGrid.className = 'locus-mini-grid';
    const miniNames = {
      1: { zh: '圓', en: 'Circle' },
      2: { zh: '一對平行線', en: '2 Parallel Lines' },
      3: { zh: '中線', en: 'Midline' },
      4: { zh: '垂直平分線', en: 'Perp. Bisector' },
      5: { zh: '角平分線', en: 'Angle Bisectors' },
      6: { zh: '拋物線', en: 'Parabola' },
    };
    LOCUS_QUICK_REF.forEach((entry) => {
      const card = document.createElement('div');
      card.className = 'locus-mini-card';
      const cv = document.createElement('canvas');
      cv.className = 'locus-mini-canvas';
      cv.dataset.mini = String(entry.typeNo);
      cv.setAttribute('aria-hidden', 'true');
      const meta = document.createElement('div');
      meta.className = 'locus-mini-meta';
      const top = document.createElement('div');
      top.className = 'locus-mini-top';
      const no = document.createElement('span');
      no.className = 'locus-mini-no';
      no.textContent = `0${entry.typeNo}`;
      const tg = document.createElement('span');
      tg.className = 'locus-ref-tag';
      tg.style.marginTop = '0';
      tg.textContent = E.lang === 'en' ? entry.tagEn : entry.tagZh;
      top.append(no, tg);
      const nm = document.createElement('div');
      nm.className = 'locus-mini-title';
      nm.textContent = E.lang === 'en' ? miniNames[entry.typeNo].en : miniNames[entry.typeNo].zh;
      const eq = document.createElement('div');
      eq.className = 'locus-mini-eq';
      eq.textContent = entry.eq;
      const go = document.createElement('button');
      go.className = 'seg locus-mini-go';
      go.dataset.miniPreset = entry.presetId;
      go.textContent = `${tUi('locusTestBtn')} →`;
      go.onclick = () => {
        closeGlossaryModal();
        startScene(6);
        simApi.applyPreset(entry.presetId);
        draw();
      };
      meta.append(top, nm, eq, go);
      card.append(cv, meta);
      miniGrid.append(card);
    });

    const qRefTitle = document.createElement('h3');
    qRefTitle.className = 'p-heading';
    qRefTitle.textContent = tUi('locusQuickRefTitle');
    const qRefHead = document.createElement('div');
    qRefHead.className = 'locus-ref-head';
    ['locusColCond', 'locusColShape', 'locusColEq', 'locusTestBtn'].forEach((k) => {
      const s = document.createElement('span');
      s.textContent = tUi(k);
      qRefHead.append(s);
    });
    const qRefList = document.createElement('div');
    qRefList.className = 'locus-ref-list';
    LOCUS_QUICK_REF.forEach((entry) => {
      const row = document.createElement('div');
      row.className = 'locus-ref-row';

      const cCol = document.createElement('div');
      cCol.className = 'locus-ref-cell';
      const condEl = document.createElement('div');
      condEl.className = 'locus-ref-cond';
      condEl.textContent = `${entry.typeNo}. ${E.lang === 'en' ? entry.condEn : entry.condZh}`;
      const tagEl = document.createElement('span');
      tagEl.className = 'locus-ref-tag';
      tagEl.textContent = E.lang === 'en' ? entry.tagEn : entry.tagZh;
      cCol.append(condEl, tagEl);

      const sCol = document.createElement('div');
      sCol.className = 'locus-ref-cell';
      const shapeEl = document.createElement('div');
      shapeEl.textContent = E.lang === 'en' ? entry.shapeEn : entry.shapeZh;
      const trapEl = document.createElement('div');
      trapEl.className = 'locus-ref-trap';
      trapEl.textContent = E.lang === 'en' ? entry.trapEn : entry.trapZh;
      sCol.append(shapeEl, trapEl);

      const eCol = document.createElement('div');
      eCol.className = 'locus-ref-cell mono';
      eCol.textContent = entry.eq;

      const actCol = document.createElement('div');
      actCol.className = 'locus-ref-act';
      const tryBtn = document.createElement('button');
      tryBtn.className = 'seg';
      tryBtn.dataset.locusPreset = entry.presetId;
      tryBtn.textContent = tUi('locusTestBtn');
      tryBtn.onclick = () => {
        closeGlossaryModal();
        startScene(6);
        simApi.applyPreset(entry.presetId);
        draw();
      };
      actCol.append(tryBtn);

      row.append(cCol, sCol, eCol, actCol);
      qRefList.append(row);
    });
    qRefWrap.append(miniTitle, miniGrid, qRefTitle, qRefHead, qRefList);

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
        const statusKey = slot.verifiedStatus === 'verified' ? 'verified'
          : (slot.verifiedStatus === 'intro' ? 'intro' : 'pending');
        const statusUiKey = statusKey === 'verified' ? 'paperStatusVerified'
          : (statusKey === 'intro' ? 'paperStatusIntro' : 'paperStatusPending');
        const statusBadge = document.createElement('span');
        statusBadge.className = `p-status ${statusKey}`;
        statusBadge.textContent = tUi(statusUiKey);
        titleSpan.innerHTML = `<strong>${slot.id.toUpperCase()}</strong> · ${slot.paperTags.join(' · ')}`;
        titleSpan.append(' ', statusBadge);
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
        refEl.textContent = (slot.verifiedRefs && typeof slot.verifiedRefs === 'object')
          ? (slot.verifiedRefs[E.lang] || slot.verifiedRefs.zh || '')
          : (slot.verifiedRefs || '');
        row.append(head, typeEl, refEl);
        pList.append(row);
      });

    body.append(gGrid, qRefWrap, pTitle, filterRow, pList);
    if (glossaryModal.classList.contains('open')) {
      E._stopMiniLoop = startMiniLocusLoop(qRefWrap);
      ensureFocusInModal(glossaryModal);
    }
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
    const q = pos(e);
    E.pointerPos = q;
    if (E.tutorEnabled && !E.theatreMode) {
      const th = tutor.hit(q.x, q.y);
      if (th === 'close') {
        tutor.resetBubble();
        if (audioEngine.activeChannel === 'tutor') audioEngine.stop();
        draw();
        e.preventDefault();
        return;
      }
      if (th === 'unpin') {
        E.lastTutorTapAt = 0;
        tutor.unpinToAuto('hop');
        draw();
        e.preventDefault();
        return;
      }
      if (th === 'bubble') {
        tutor.cycleBubble(E.teacherMode);
        const snap = tutor.getSnapshot();
        if (E.voiceOn && snap.bubbleLevel === 1) playTutorVoice();
        else if (snap.bubbleLevel === 0 && audioEngine.activeChannel === 'tutor') audioEngine.stop();
        draw();
        e.preventDefault();
        return;
      }
      if (th === 'tutor') {
        let letMathWin = false;
        if (E.sc && E.sc.hit) {
          const mh = E.sc.hit(q.x, q.y);
          if (mh && mh.action !== 'goto') {
            const hs = Array.isArray(E.sc._handles) ? E.sc._handles : [];
            const hitObj = hs.find((item) => item && item.id === mh.id && Number.isFinite(item.x) && Number.isFinite(item.y));
            if (hitObj) {
              const snap = tutor.getSnapshot();
              const dMath = Math.hypot(hitObj.x - q.x, hitObj.y - q.y);
              const dTutor = Math.hypot(snap.x - q.x, (snap.y - 36) - q.y);
              if (dMath < 18 && dMath < dTutor) letMathWin = true;
            }
          }
        }
        if (!letMathWin) {
          E.tutorPointer = { pointerId: e.pointerId, startX: q.x, startY: q.y, moved: false };
          try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
          e.preventDefault();
          return;
        }
      }
    }
    if (!E.sc || !E.sc.hit) return;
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
    E.pointerPos = q;
    if (E.tutorPointer) {
      if (!E.tutorPointer.moved && Math.hypot(q.x - E.tutorPointer.startX, q.y - E.tutorPointer.startY) >= 7) {
        E.tutorPointer.moved = true;
        tutor.beginDrag(q.x, q.y);
        canvas.style.cursor = 'grabbing';
      }
      if (E.tutorPointer.moved) {
        tutor.moveDrag(q.x, q.y, VW, VH, {
          compact: VW < 860,
          theatreMode: E.theatreMode,
          showInfo: E.showInfo,
        });
        draw();
        e.preventDefault();
      }
      return;
    }
    if (E.drag && E.sc && E.sc.drag) {
      E.hoverNode = null;
      E.sc.drag(E.drag, q.x, q.y);
      api.explore();
      checkGoal();
    } else {
      const th = (E.tutorEnabled && !E.theatreMode) ? tutor.hit(q.x, q.y) : null;
      const h = (E.sc && E.sc.hit) ? E.sc.hit(q.x, q.y) : null;
      E.hoverNode = (h && h.action === 'goto' && h.stationIdx != null) ? h.stationIdx : null;
      if (th === 'tutor') canvas.style.cursor = 'grab';
      else if (th === 'close' || th === 'bubble' || th === 'unpin') canvas.style.cursor = 'pointer';
      else canvas.style.cursor = h ? (h.action === 'goto' ? 'pointer' : 'grab') : 'default';
    }
  });
  canvas.addEventListener('pointerleave', () => {
    E.pointerPos = null;
    E.hoverNode = null;
  });
  function endDrag(e) {
    if (E.tutorPointer) {
      const tp = E.tutorPointer;
      E.tutorPointer = null;
      try { if (e && e.pointerId != null) canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      if (tp.moved) {
        tutor.endDrag();
        canvas.style.cursor = 'grab';
        draw();
      } else if (e && e.type === 'pointerup') {
        const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        if (tutor.mode === 'pinned' && nowMs - E.lastTutorTapAt < 340) {
          E.lastTutorTapAt = 0;
          tutor.unpinToAuto('fly-in');
          draw();
        } else {
          E.lastTutorTapAt = nowMs;
          tutor.cycleBubble(E.teacherMode);
          const snap = tutor.getSnapshot();
          if (E.voiceOn && snap.bubbleLevel === 1) playTutorVoice();
          else if (snap.bubbleLevel === 0 && audioEngine.activeChannel === 'tutor') audioEngine.stop();
          draw();
        }
      }
      return;
    }
    if (E.drag) {
      E.drag = null;
      checkGoal();
      renderLabDock();
      updateTelemetryBar();
      syncCanvasA11y({ immediate: true });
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
      E.sc.render(ctx, VW, VH, E.st, E.clock, E.lang, {
        teacherMode: E.teacherMode,
        showInfo: E.showInfo,
        loopFrac: E.loopFrac,
      });
    } catch (err) {
      showErr(err);
    }
    try {
      if (E.tutorEnabled && E.sc && E.st) {
        const handles = Array.isArray(E.sc._handles) ? E.sc._handles : [];
        const cue = resolveTutorCue(E.sc.id, E.st, E.lang, E.sc._p || null, {
          handles,
          hoverNode: E.hoverNode,
        });
        tutor.render(ctx, {
          W: VW,
          H: VH,
          time: E.clock,
          lang: E.lang,
          cue,
          handles,
          dragPos: E.drag ? E.pointerPos : null,
          teacherMode: E.teacherMode,
          theatreMode: E.theatreMode,
          showInfo: E.showInfo,
          isUserDraggingMath: Boolean(E.drag),
          reducedMotion: reducedMotion(),
          ui: {
            tutorTapHint: tUi('tutorTapHint'),
            tutorTrapBadge: tUi('tutorTrapBadge'),
            tutorTeacherTitle: tUi('tutorTeacherTitle'),
            tutorNextTip: tUi('tutorNextTip'),
            tutorCloseTip: tUi('tutorCloseTip'),
            tutorPinnedBadge: tUi('tutorPinnedBadge'),
            tutorDragTip: tUi('tutorDragTip'),
          },
        });
      }
    } catch (err) {
      showErr(err);
    }
    const full = E.subFull || '';
    if (reducedMotion() || !E.playing || E.teacherMode || E.subT >= 90) {
      if (subEl) subEl.textContent = full;
    } else {
      const n = Math.min(full.length, Math.floor(E.subT * 36) + 1);
      if (subEl) subEl.textContent = full.slice(0, n);
    }
    updateScaleBadge();
    updateProgressBar();
  }

  function frame(now) {
    if (document.hidden) {
      _rafId = null;
      return;
    }
    const { rawDt, dt } = audioEngine.stepClocks(now, { playing: true, speed: E.speed });
    try {
      update(rawDt, dt);
    } catch (err) {
      showErr(err);
    }
    draw();
    _rafId = requestAnimationFrame(frame);
  }

  function setSpeed(next) {
    const allowed = [0.5, 1, 1.5, 2];
    const clean = allowed.includes(next) ? next : 1;
    E.speed = clean;
    audioEngine.setPlaybackRate(clean);
    syncHtmlLang();
  }

  function resetProgress() {
    clearProgress();
    SCENES.forEach((sc) => { E.mastery[sc.id] = 'unvisited'; });
    E.quizAnswers = Array(QUIZ_BANK.length).fill(null);
    E.quizPicked = Array(QUIZ_BANK.length).fill(null);
    E.quizRevealed = Array(QUIZ_BANK.length).fill(false);
    E.quizHintOpen = Array(QUIZ_BANK.length).fill(false);
    E.longHintOpen = Array(LONG_QUESTIONS.length).fill(false);
    E.longAnsOpen = Array(LONG_QUESTIONS.length).fill(false);
    E.quizIndex = 0;
    E.quizFilter = 'all';
    E.quizView = 'question';
    E.quizStickyIdx = null;
    if (E.sc) upgradeMastery(E.mastery, E.sc.id, 'visited');
    renderLabDock();
    if (quizModal.classList.contains('open')) renderQuizModal();
    if (notesModal && notesModal.classList.contains('open')) renderNotesModal();
    setFeedback(tUi('resetProgressDone'), 'good');
  }

  /* ---------- Wire Top & Bottom Buttons ---------- */
  playBtn.addEventListener('click', () => {
    if (E.tourMode && E.finished) { startScene(0); return; }
    E.playing = !E.playing;
    if (E.playing) {
      if (E.tourMode && E.voiceOn) {
        if (audioEngine.audio && !audioEngine.audio.ended && audioEngine.activeChannel !== 'none') {
          audioEngine.resume();
        } else {
          playStationVoice();
        }
      }
    } else {
      audioEngine.pause();
    }
    updatePlayBtn();
  });
  if (speedBtn) {
    speedBtn.addEventListener('click', () => {
      const order = [0.5, 1, 1.5, 2];
      const idx = order.indexOf(E.speed);
      setSpeed(order[(idx + 1) % order.length]);
    });
  }
  $('btn-prev-scene').addEventListener('click', () => stepScene(-1));
  $('btn-next-scene').addEventListener('click', () => stepScene(1));
  if ($('btn-prev-beat')) $('btn-prev-beat').addEventListener('click', () => stepBeat(-1));
  if ($('btn-next-beat')) $('btn-next-beat').addEventListener('click', () => stepBeat(1));
  if (fbEl) {
    const tryResumeAudio = () => {
      if (!E._audioBlocked) return;
      audioEngine.resume().then((res) => {
        if (res && res.mode === 'audio') {
          E._audioBlocked = false;
          clearFeedback();
        }
      });
    };
    fbEl.addEventListener('click', tryResumeAudio);
    fbEl.addEventListener('keydown', (e) => {
      if (E._audioBlocked && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        tryResumeAudio();
      }
    });
  }
  $('btn-replay').addEventListener('click', () => {
    if (E.tourMode) {
      startScene(E.sceneIdx);
      return;
    }
    E.loopTime = 0;
    E.loopFrac = 0;
    if (E.sc && E.sc.id === 's8' && E.st && E.st.phase === 'construct') {
      E.st.stepLocked = false;
      E.st.constrStep = 1;
      if (E.sc._stepSlider) E.sc._stepSlider.set(1);
      if (E.sc._stepLbl && E.sc._stepsArr) E.sc._stepLbl.textContent = E.sc._stepsArr[0] || '';
    }
    E.playing = !E.teacherMode;
    syncLoopUI();
    updatePlayBtn();
    draw();
  });

  if (tourBtn) tourBtn.addEventListener('click', () => toggleTour());
  if (tourExitBtn) tourExitBtn.addEventListener('click', () => toggleTour(false));
  if (perspectiveGroup) {
    perspectiveGroup.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => setViewFilter(btn.dataset.view));
    });
  }
  if (loopScrub) {
    loopScrub.addEventListener('pointerdown', () => { E._scrubbing = true; });
    loopScrub.addEventListener('pointerup', () => { E._scrubbing = false; });
    loopScrub.addEventListener('pointercancel', () => { E._scrubbing = false; });
    loopScrub.addEventListener('input', () => {
      const f = Math.max(0, Math.min(1, Number(loopScrub.value) / 100));
      setLoopFrac(f);
    });
  }

  if (voiceBtn) voiceBtn.addEventListener('click', () => toggleVoice());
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
  if ($('btn-notes')) $('btn-notes').addEventListener('click', () => openNotesModal());
  if ($('btn-notes-close')) $('btn-notes-close').addEventListener('click', () => closeNotesModal());
  if (notesModal) notesModal.addEventListener('click', (e) => { if (e.target === notesModal) closeNotesModal(); });
  if (glossaryModal) glossaryModal.addEventListener('click', (e) => { if (e.target === glossaryModal) closeGlossaryModal(); });
  if (quizModal) quizModal.addEventListener('click', (e) => { if (e.target === quizModal) closeQuizModal({ restore: true }); });

  if (telemetryToggleBtn) {
    telemetryToggleBtn.addEventListener('click', () => {
      E.mobileDrawerOpen = !E.mobileDrawerOpen;
      $('drawer-panel').classList.toggle('open', E.mobileDrawerOpen);
      if (window.innerWidth < 860) E.showInfo = E.mobileDrawerOpen;
      syncHtmlLang();
      renderLabDock();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      const activeModal = getActiveModal();
      if (activeModal) {
        const items = getFocusable(activeModal);
        const card = activeModal.querySelector('.modal-card');
        if (!items.length) {
          e.preventDefault();
          if (card) card.focus({ preventScroll: true });
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        if (!activeModal.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus({ preventScroll: true });
        } else if (e.shiftKey && (document.activeElement === first || document.activeElement === card)) {
          e.preventDefault();
          last.focus({ preventScroll: true });
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus({ preventScroll: true });
        }
        return;
      }
    }
    if (e.code === 'Escape') {
      if (quizModal.classList.contains('open')) { closeQuizModal({ restore: true }); return; }
      if (glossaryModal.classList.contains('open')) { closeGlossaryModal(); return; }
      if (notesModal && notesModal.classList.contains('open')) { closeNotesModal(); return; }
      if (E.voiceOn) audioEngine.stop();
      if (E.theatreMode) { toggleTheatre(false); return; }
      if (tutor.isBubbleOpen()) {
        tutor.resetBubble();
        if (audioEngine.activeChannel === 'tutor') audioEngine.stop();
        draw();
        return;
      }
      if (E.tourMode) { toggleTour(false); return; }
      if (E.teacherMode) { toggleTeacher(false); return; }
    }
    const tag = (e.target && e.target.tagName) || '';
    const isEditable = (e.target && e.target.isContentEditable) || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
    if (isEditable) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const anyModal = quizModal.classList.contains('open')
      || glossaryModal.classList.contains('open')
      || Boolean(notesModal && notesModal.classList.contains('open'));
    if (anyModal) return;
    if (e.code === 'Space') {
      if (tag === 'BUTTON') return;
      e.preventDefault();
      playBtn.click();
    }
    else if (e.code === 'ArrowRight') {
      if (E.tourMode) stepBeat(1);
      else setLoopFrac((E.loopFrac + 0.1) % 1);
    }
    else if (e.code === 'ArrowLeft') {
      if (E.tourMode) stepBeat(-1);
      else setLoopFrac((E.loopFrac + 0.9) % 1);
    }
    else if (e.code === 'KeyH') {
      if (E.theatreMode) return;
      if (!E.tutorEnabled) toggleTutor(true);
      tutor.cycleBubble(E.teacherMode);
      const snap = tutor.getSnapshot();
      if (E.voiceOn && snap.bubbleLevel === 1) playTutorVoice();
      else if (snap.bubbleLevel === 0 && audioEngine.activeChannel === 'tutor') audioEngine.stop();
      draw();
    }
    else if (e.code === 'KeyT') toggleTeacher();
    else if (e.code === 'KeyL') setLanguage(E.lang === 'zh' ? 'en' : 'zh');
    else if (e.code === 'KeyR') startScene(E.sceneIdx);
    else if (/^Digit[0-9]$/.test(e.code)) {
      const idx = Number(e.code.slice(5));
      if (idx >= 0 && idx < SCENES.length && matchesViewFilter(SCENES[idx])) startScene(idx);
    }
  });

  /* ---------- Bootstrap + Saved Progress + Whitelisted Deep Link ---------- */
  resize();
  const scheduleResize = () => {
    if (_resizeRaf) return;
    _resizeRaf = requestAnimationFrame(() => {
      _resizeRaf = null;
      resize();
    });
  };
  if (window.ResizeObserver) new ResizeObserver(scheduleResize).observe(stageEl);
  window.addEventListener('resize', scheduleResize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (_rafId) {
        cancelAnimationFrame(_rafId);
        _rafId = null;
      }
    } else {
      audioEngine.resetMonotonicClock(performance.now());
      if (!_rafId) _rafId = requestAnimationFrame(frame);
    }
  });
  audioEngine.loadManifest('./audio/manifest.json');

  const saved = loadProgress(SCENES.map((s) => s.id), QUIZ_BANK.length);
  if (saved) {
    Object.assign(E.mastery, saved.mastery);
    E.quizAnswers = saved.quizAnswers;
  }

  const link = parseDeepLink(location.search, location.hash, SCENES.length);
  E.lang = link.lang || (saved && saved.lang) || 'zh';
  if (link.view) E.viewFilter = link.view;
  if (typeof link.info === 'boolean') E.showInfo = link.info;
  syncHtmlLang();
  startScene(link.sceneIdx != null ? link.sceneIdx : 0, { syncUrl: false });
  if (E.sc && !matchesViewFilter(E.sc)) {
    const firstMatch = SCENES.findIndex((sc) => matchesViewFilter(sc));
    if (firstMatch >= 0) startScene(firstMatch, { syncUrl: false });
  }
  if (link.tour) toggleTour(true);
  if (link.beatIdx != null && (link.tour || link.beatIdx > 0)) jumpToBeat(link.beatIdx);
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
    renderLabDock();
    updateTelemetryBar();
  }
  if (link.speed) setSpeed(link.speed);
  if (link.teacher) toggleTeacher(true);
  if (link.theatre) toggleTheatre(true);
  if (link.tutor === false) toggleTutor(false);
  else if (link.tutor === true) toggleTutor(true);
  if (link.paused) { E.playing = false; audioEngine.stop(); E.subT = 99; updatePlayBtn(); }
  if (link.subFull) E.subT = 99;
  if (link.quiz) openQuizModal();
  else if (link.glossary) openGlossaryModal();

  function parseStationHash(hashStr) {
    const raw = String(hashStr || '').trim();
    const m = /^#s(\d+)(?:b(\d+))?$/i.exec(raw);
    if (!m) return null;
    const sIdx = Number(m[1]);
    if (!Number.isInteger(sIdx) || sIdx < 0 || sIdx >= SCENES.length) return null;
    const res = { sceneIdx: sIdx, beatIdx: null, paused: null };
    if (m[2] !== undefined) {
      const bIdx = Number(m[2]);
      const sc = SCENES[sIdx];
      const maxB = sc && Array.isArray(sc.beats) ? sc.beats.length - 1 : 0;
      if (Number.isInteger(bIdx) && bIdx >= 0 && bIdx <= maxB) {
        res.beatIdx = bIdx;
        res.paused = true;
      }
    }
    return res;
  }

  function applyHashNavigation({ closeModals = true, force = true } = {}) {
    const h = parseStationHash(window.location.hash);
    if (!h) return false;
    if (!force && E.sceneIdx === h.sceneIdx && (h.beatIdx == null || E.beatIdx === h.beatIdx)) {
      return false;
    }
    if (closeModals) {
      if (quizModal && quizModal.classList.contains('open')) closeQuizModal({ restore: false });
      if (glossaryModal && glossaryModal.classList.contains('open')) closeGlossaryModal();
      if (notesModal && notesModal.classList.contains('open')) closeNotesModal();
    }
    startScene(h.sceneIdx);
    if (h.beatIdx != null) {
      if (h.beatIdx === E.beatIdx) {
        E._useBeatSubtitle = true;
        const b = E.sc && E.sc.beats && E.sc.beats[h.beatIdx];
        if (b) setSubtitle(b.say || '');
        syncCanvasA11y({ immediate: true });
      } else {
        jumpToBeat(h.beatIdx);
      }
    }
    if (h.paused === true) {
      E.playing = false;
      audioEngine.pause();
      updatePlayBtn();
    }
    draw();
    return true;
  }

  applyHashNavigation({ closeModals: false, force: false });
  _booted = true;
  window.addEventListener('hashchange', () => applyHashNavigation({ closeModals: true, force: true }));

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
      tutorEnabled: E.tutorEnabled,
      tutorState: tutor.getSnapshot(),
      voiceOn: E.voiceOn,
      tourMode: E.tourMode,
      viewFilter: E.viewFilter,
      showInfo: E.showInfo,
      loopFrac: E.loopFrac,
      loopCount: E.loopCount,
      audioState: audioEngine.getAudioState(),
      playing: E.playing,
      speed: E.speed,
      quizFilter: E.quizFilter,
      quizView: E.quizView,
      quizTab: E.quizTab,
      notesOpen: Boolean(notesModal && notesModal.classList.contains('open')),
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
    toggleVoice: (on) => toggleVoice(on),
    toggleTour: (on) => toggleTour(on),
    setViewFilter: (f) => setViewFilter(f),
    toggleInfo: (on) => toggleInfo(on),
    setLoopFrac: (f) => setLoopFrac(f),
    playTutorVoice: () => playTutorVoice(),
    toggleTutor: (on) => toggleTutor(on),
    clickTutor: () => {
      if (E.theatreMode) return tutor.getSnapshot();
      if (!E.tutorEnabled) toggleTutor(true);
      tutor.cycleBubble(E.teacherMode);
      const snap = tutor.getSnapshot();
      if (E.voiceOn && snap.bubbleLevel === 1) playTutorVoice();
      else if (snap.bubbleLevel === 0 && audioEngine.activeChannel === 'tutor') audioEngine.stop();
      draw();
      return snap;
    },
    getTutorCue: () => (E.sc && E.st
      ? resolveTutorCue(E.sc.id, E.st, E.lang, E.sc._p || null, {
          handles: Array.isArray(E.sc._handles) ? E.sc._handles : [],
          hoverNode: E.hoverNode,
        })
      : null),
    setQuizView: (view, filter) => {
      if (view === 'question' || view === 'report') E.quizView = view;
      if (filter === 'all' || filter === 'wrong' || filter === 'todo') E.quizFilter = filter;
      renderQuizModal();
    },
    retryWrongQuiz: () => retryWrongQuiz(),
    resetProgress: () => resetProgress(),
    goTo: (si, bi = 0, overrides = null) => {
      startScene(si);
      if (bi) jumpToBeat(bi);
      if (overrides && typeof overrides === 'object') {
        if (!('activePreset' in overrides)) E.st.activePreset = null;
        Object.assign(E.st, overrides);
        buildControls();
        renderLabDock();
        updateTelemetryBar();
      }
      draw();
    },
    applyPreset: (id) => {
      if (!E.sc || !E.sc.presets) return false;
      const pr = E.sc.presets.find((p) => p.id === id);
      if (!pr) return false;
      clearErr();
      Object.assign(E.st, pr.vals);
      E.st.activePreset = id;
      E._explicitBeatQuiz = false;
      E._useBeatSubtitle = false;
      E.durOverride = 0;
      tutor.requestStage('auto');
      buildControls();
      renderLabDock();
      updateTelemetryBar();
      syncLabSubtitle({ force: true });
      syncCanvasA11y({ immediate: true });
      draw();
      return true;
    },
    dragTutor: (x, y) => {
      tutor.setManualPosition(x, y, VW, VH, {
        compact: VW < 860,
        theatreMode: E.theatreMode,
        showInfo: E.showInfo,
      });
      draw();
      return tutor.getSnapshot();
    },
    resetTutorPosition: () => {
      tutor.unpinToAuto('fly-in');
      draw();
      return tutor.getSnapshot();
    },
    stepTutorMotion: (sec = 0.6) => {
      const n = Math.max(1, Math.ceil((Number(sec) || 0.6) / 0.1));
      const dt = (Number(sec) || 0.6) / n;
      for (let i = 0; i < n; i++) {
        tutor.step(dt, { speaking: audioEngine.isSpeaking() });
        draw();
      }
      return tutor.getSnapshot();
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
    openNotes: () => openNotesModal(),
    closeNotes: () => closeNotesModal(),
    openGlossary: () => openGlossaryModal(),
    closeGlossary: () => closeGlossaryModal(),
    setQuizTab: (tab) => {
      if (tab === 'mc' || tab === 'long') {
        E.quizTab = tab;
        renderQuizModal();
      }
    },
    answerQuiz: (idx) => {
      E.quizPicked[E.quizIndex] = idx;
      E.quizAnswers[E.quizIndex] = idx;
      E.quizRevealed[E.quizIndex] = true;
      E.quizStickyIdx = E.quizIndex;
      saveProgress(E.mastery, E.quizAnswers);
      renderQuizModal();
    },
  };

  window.__sim = simApi;
  if (new URLSearchParams(window.location.search).get('debug') === '1') {
    window.__film = {
      E,
      api,
      startScene,
      jumpToBeat,
      checkGoal,
      stepBeat,
      toggleTour,
      setViewFilter,
      toggleInfo,
      setLoopFrac,
      play() { E.playing = true; if (E.tourMode && E.voiceOn) playStationVoice(); updatePlayBtn(); },
      pause() { E.playing = false; audioEngine.pause(); updatePlayBtn(); },
      tick(dt) { update(dt || 0.05, dt || 0.05); },
      draw() { draw(); },
      scenes: SCENES,
    };
  }
  window.__ready = true;

  audioEngine.resetMonotonicClock(performance.now());
  draw();
  _rafId = requestAnimationFrame(frame);
}
