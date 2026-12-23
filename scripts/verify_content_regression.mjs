#!/usr/bin/env node
/**
 * Layer 1 Content, Curriculum & Security Regression Checker for 一個點嘅旅程 V2
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const BANNED_STRINGS = [
  '蹬骨',
  '顎帆張肌',
  'less hair cells',
  '[WEAK]',
  'MichaelY',
  'r² ≤ 0：呢個方程冇圓',
  'JSON.parse(q.get(',
  'networkidle0',
  'dy/dx',
];

const SCAN_FILES = [
  'index.html',
  'src/mathEngine.js',
  'src/plotEngine.js',
  'src/stateManager.js',
  'src/mathmapBridge.js',
  'src/stationNotes.js',
  'src/locusMiniCanvas.js',
  'src/tourAudioEngine.js',
  'src/tourTimeline.js',
  'src/tutorEngine.js',
  'src/tutorCues.js',
  'src/scenes.js',
  'src/app.js',
  'docs/CANTONESE-TOUR-SCRIPTS-MVP.md',
  'docs/POINT-JOURNEY-V2-PLAYBOOK.md',
];

let failures = 0;
let filesChecked = 0;

for (const rel of SCAN_FILES) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    console.error(`MISSING REQUIRED FILE: ${rel}`);
    failures++;
    continue;
  }
  filesChecked++;
  const text = fs.readFileSync(full, 'utf8');
  const stripped = rel.endsWith('.js')
    ? text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    : text;
  for (const banned of BANNED_STRINGS) {
    if (text.includes(banned)) {
      console.error(`FAIL [${rel}]: banned pattern "${banned}" detected`);
      failures++;
    }
  }
  if (rel !== 'docs/POINT-JOURNEY-V2-PLAYBOOK.md' && /\bBug\s*\d/i.test(stripped)) {
    console.error(`FAIL [${rel}]: leaked debug tag matching /\\bBug\\s*\\d/i detected`);
    failures++;
  }
}

// Verify UI_TEXT & QUIZ_BANK bilingual parity
const bridgeMod = await import(pathToFileURL(path.join(ROOT, 'src', 'mathmapBridge.js')).href);
const notesMod = await import(pathToFileURL(path.join(ROOT, 'src', 'stationNotes.js')).href);
const zhKeys = Object.keys(bridgeMod.UI_TEXT.zh).sort();
const enKeys = Object.keys(bridgeMod.UI_TEXT.en).sort();
if (JSON.stringify(zhKeys) !== JSON.stringify(enKeys)) {
  console.error('FAIL [mathmapBridge.js]: UI_TEXT zh and en keys differ!');
  failures++;
}
if (bridgeMod.QUIZ_BANK.length !== 24) {
  console.error(`FAIL [mathmapBridge.js]: expected 24 quiz items, got ${bridgeMod.QUIZ_BANK.length}`);
  failures++;
}
for (const q of bridgeMod.QUIZ_BANK) {
  if (!q.zh?.q || !q.en?.q || q.zh.opts.length !== 4 || q.en.opts.length !== 4 || !q.zh.explain || !q.en.explain) {
    console.error(`FAIL [mathmapBridge.js]: incomplete bilingual quiz item ${q.id}`);
    failures++;
  }
  if (!q.hint?.zh || !q.hint?.en) {
    console.error(`FAIL [mathmapBridge.js]: quiz item ${q.id} missing bilingual hint`);
    failures++;
  }
  if (q.level !== 'F' && q.level !== 'NF') {
    console.error(`FAIL [mathmapBridge.js]: quiz item ${q.id} missing valid F/NF level`);
    failures++;
  }
  if (typeof q.marks !== 'string' || !q.marks.trim()) {
    console.error(`FAIL [mathmapBridge.js]: quiz item ${q.id} missing marks field`);
    failures++;
  }
  if (!Array.isArray(q.markingPoints?.zh) || q.markingPoints.zh.length < 1 || !Array.isArray(q.markingPoints?.en) || q.markingPoints.en.length < 1) {
    console.error(`FAIL [mathmapBridge.js]: quiz item ${q.id} missing bilingual markingPoints`);
    failures++;
  }
  if (q.figureId && !notesMod.QUESTION_FIGURE_IDS.includes(q.figureId)) {
    console.error(`FAIL [mathmapBridge.js]: quiz item ${q.id} references unknown figureId ${q.figureId}`);
    failures++;
  }
}
if (!Array.isArray(bridgeMod.LOCUS_QUICK_REF) || bridgeMod.LOCUS_QUICK_REF.length !== 6) {
  console.error(`FAIL [mathmapBridge.js]: expected 6 LOCUS_QUICK_REF rows, got ${bridgeMod.LOCUS_QUICK_REF?.length}`);
  failures++;
}
for (const slot of bridgeMod.PAST_PAPER_SLOTS) {
  if (slot.level !== 'F' && slot.level !== 'NF') {
    console.error(`FAIL [mathmapBridge.js]: past paper slot missing valid F/NF level: ${slot.id}`);
    failures++;
  }
  if (!['intro', 'verified', 'pending'].includes(slot.verifiedStatus)) {
    console.error(`FAIL [mathmapBridge.js]: past paper slot missing valid verifiedStatus: ${slot.id}`);
    failures++;
  }
  if (!slot.verifiedRefs?.zh || !slot.verifiedRefs?.en) {
    console.error(`FAIL [mathmapBridge.js]: past paper slot missing bilingual verifiedRefs: ${slot.id}`);
    failures++;
  }
}
for (const g of bridgeMod.GLOSSARY) {
  if (!g.zh || !g.en) {
    console.error('FAIL [mathmapBridge.js]: incomplete glossary entry');
    failures++;
  }
}

// Verify STATION_NOTES (s0-s9 + 6 s6 subTypes), LONG_QUESTIONS (5), and QUESTION_FIGURE_IDS (6)
for (let i = 0; i < 10; i++) {
  const sid = `s${i}`;
  const note = notesMod.STATION_NOTES[sid];
  if (!note || !note.title?.zh || !note.title?.en) {
    console.error(`FAIL [stationNotes.js]: missing bilingual STATION_NOTES.${sid}`);
    failures++;
    continue;
  }
  if (sid === 's6') {
    if (!Array.isArray(note.subTypes) || note.subTypes.length !== 6) {
      console.error(`FAIL [stationNotes.js]: s6.subTypes expected 6 entries, got ${note.subTypes?.length}`);
      failures++;
    } else {
      for (const st of note.subTypes) {
        const stepsOk = Array.isArray(st.steps) && st.steps.length >= 1
          && st.steps.every((s) => s.h?.zh && s.h?.en && s.body?.zh && s.body?.en);
        if (!st.condition?.zh || !st.condition?.en || !st.result?.zh || !st.result?.en
          || !stepsOk
          || !Array.isArray(st.examTips?.zh) || st.examTips.zh.length < 1 || !Array.isArray(st.examTips?.en) || st.examTips.en.length < 1
          || !Array.isArray(st.traps?.zh) || st.traps.zh.length < 1 || !Array.isArray(st.traps?.en) || st.traps.en.length < 1) {
          console.error(`FAIL [stationNotes.js]: incomplete bilingual s6 subType ${st.typeNo}`);
          failures++;
        }
      }
    }
  }
}
if (!Array.isArray(notesMod.LONG_QUESTIONS) || notesMod.LONG_QUESTIONS.length !== 5) {
  console.error(`FAIL [stationNotes.js]: expected 5 LONG_QUESTIONS, got ${notesMod.LONG_QUESTIONS?.length}`);
  failures++;
} else {
  for (const lq of notesMod.LONG_QUESTIONS) {
    if (!lq.label?.zh || !lq.label?.en || !lq.stem?.zh || !lq.stem?.en
      || !Array.isArray(lq.parts) || lq.parts.length < 1
      || !lq.hint?.zh || !lq.hint?.en || !lq.answerSummary?.zh || !lq.answerSummary?.en
      || !Array.isArray(lq.steps?.zh) || lq.steps.zh.length < 1 || !Array.isArray(lq.steps?.en) || lq.steps.en.length < 1) {
      console.error(`FAIL [stationNotes.js]: incomplete bilingual long question ${lq.id}`);
      failures++;
    }
    if (!Array.isArray(lq.markingPoints?.zh) || lq.markingPoints.zh.length < 1 || !Array.isArray(lq.markingPoints?.en) || lq.markingPoints.en.length < 1) {
      console.error(`FAIL [stationNotes.js]: long question ${lq.id} missing bilingual markingPoints`);
      failures++;
    }
    if (!notesMod.QUESTION_FIGURE_IDS.includes(lq.figureId)) {
      console.error(`FAIL [stationNotes.js]: long question ${lq.id} missing valid figureId ${lq.figureId}`);
      failures++;
    }
  }
}
if (!Array.isArray(notesMod.QUESTION_FIGURE_IDS) || notesMod.QUESTION_FIGURE_IDS.length !== 6) {
  console.error(`FAIL [stationNotes.js]: expected 6 QUESTION_FIGURE_IDS, got ${notesMod.QUESTION_FIGURE_IDS?.length}`);
  failures++;
} else {
  for (const fid of notesMod.QUESTION_FIGURE_IDS) {
    for (const lang of ['zh', 'en']) {
      const fig = notesMod.renderQuestionFigure(fid, lang);
      if (!fig?.svg || !fig.svg.includes('<svg') || !fig.svg.includes('role="img"') || !fig.svg.includes('aria-label="')) {
        console.error(`FAIL [stationNotes.js]: figure ${fid} (${lang}) missing accessible SVG markup`);
        failures++;
      }
    }
  }
}

// Verify ASSET-LICENSE-MANIFEST.json is valid JSON
try {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'ASSET-LICENSE-MANIFEST.json'), 'utf8'));
  if (!manifest.assets || manifest.assets.length < 1) {
    console.error('FAIL [ASSET-LICENSE-MANIFEST.json]: assets array empty');
    failures++;
  }
} catch (err) {
  console.error(`FAIL [ASSET-LICENSE-MANIFEST.json]: ${err.message}`);
  failures++;
}

// Verify audio/manifest.json (30 V2.5 MP3 tracks)
let audioTracksCount = 0;
try {
  const am = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio', 'manifest.json'), 'utf8'));
  const tracks = Array.isArray(am.tracks) ? am.tracks : [];
  audioTracksCount = tracks.length;
  if (audioTracksCount !== 30) {
    console.error(`FAIL [audio/manifest.json]: expected 30 tracks, got ${audioTracksCount}`);
    failures++;
  }
  const counts = { tour_zh: 0, tutor_zh: 0, tour_en: 0 };
  for (const t of tracks) {
    if (Object.prototype.hasOwnProperty.call(counts, t.track)) counts[t.track]++;
    else {
      console.error(`FAIL [audio/manifest.json]: unknown track group "${t.track}" on ${t.id}`);
      failures++;
    }
    const mp3Path = path.join(ROOT, t.outFile || '');
    if (!fs.existsSync(mp3Path) || fs.statSync(mp3Path).size <= 0) {
      console.error(`FAIL [audio/manifest.json]: missing or empty MP3 ${t.outFile}`);
      failures++;
    }
    if (t.sampleRate !== 48000 || t.bitrateKbps !== 128 || t.channels !== 1) {
      console.error(`FAIL [audio/manifest.json]: invalid audio format on ${t.id}`);
      failures++;
    }
    if (!(typeof t.durationSec === 'number' && t.durationSec >= 1.0)) {
      console.error(`FAIL [audio/manifest.json]: durationSec < 1.0 on ${t.id}: ${t.durationSec}`);
      failures++;
    }
    if (!(typeof t.lufs === 'number' && t.lufs >= -21.2 && t.lufs <= -19.8)) {
      console.error(`FAIL [audio/manifest.json]: LUFS out of [-21.2, -19.8] on ${t.id}: ${t.lufs}`);
      failures++;
    }
  }
  if (counts.tour_zh !== 10 || counts.tutor_zh !== 10 || counts.tour_en !== 10) {
    console.error(`FAIL [audio/manifest.json]: bad track counts ${JSON.stringify(counts)}`);
    failures++;
  }
} catch (err) {
  console.error(`FAIL [audio/manifest.json]: ${err.message}`);
  failures++;
}

// Public-runtime leakage guard: zero share/embed UI or GitHub/repo/baseline/private-worksheet references in shipped files
const PUBLIC_BANNED_CI = [
  'tai-sura',
  'github.io',
  'github.com',
  'btn-share',
  'share-modal',
  'share-embed-box',
  'squarespace',
  '一個點嘅旅程.html',
  '分享／嵌入',
  'share / embed',
  'sm16 locus (intensive)',
  'sm16 ans',
  'rev set – sm16',
  'ans (1).pdf',
  'mathvow',
  'facebook',
  '豆包',
];
const PUBLIC_FILES = [
  'index.html',
  ...fs.readdirSync(path.join(ROOT, 'src'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => path.join('src', f)),
];
for (const rel of PUBLIC_FILES) {
  const textLower = fs.readFileSync(path.join(ROOT, rel), 'utf8').toLowerCase();
  for (const pat of PUBLIC_BANNED_CI) {
    if (textLower.includes(pat.toLowerCase())) {
      console.error(`FAIL [${rel}]: forbidden public-runtime string "${pat}" detected`);
      failures++;
    }
  }
}

// Validate V4.0 DSE_LOCUS_CARDS (12 verified cards)
const VALID_FAMS = new Set(['bisector', 'circle', 'angle', 'mid']);
if (!Array.isArray(bridgeMod.DSE_LOCUS_CARDS) || bridgeMod.DSE_LOCUS_CARDS.length !== 12) {
  console.error(`FAIL [mathmapBridge.js]: expected 12 DSE_LOCUS_CARDS, got ${bridgeMod.DSE_LOCUS_CARDS?.length}`);
  failures++;
} else {
  for (const card of bridgeMod.DSE_LOCUS_CARDS) {
    const okCard = card.id && card.year && card.paper && card.qno && VALID_FAMS.has(card.fam)
      && card.famLabel?.zh && card.famLabel?.en
      && card.cond?.zh && card.cond?.en
      && card.answer?.zh && card.answer?.en
      && Array.isArray(card.steps?.zh) && card.steps.zh.length >= 1
      && Array.isArray(card.steps?.en) && card.steps.en.length >= 1
      && card.teacher?.zh && card.teacher?.en
      && card.source?.zh && card.source?.en
      && card.jumpTarget && Number.isInteger(card.jumpTarget.sceneIdx);
    if (!okCard) {
      console.error(`FAIL [mathmapBridge.js]: incomplete DSE_LOCUS_CARDS entry ${card.id}`);
      failures++;
    }
  }
}

// Validate V4.0 TEACHER_HANDBOOK (s0..s9)
if (!notesMod.TEACHER_HANDBOOK || typeof notesMod.getTeacherCue !== 'function') {
  console.error('FAIL [stationNotes.js]: missing TEACHER_HANDBOOK or getTeacherCue');
  failures++;
} else {
  for (let i = 0; i < 10; i++) {
    const sid = `s${i}`;
    const hb = notesMod.TEACHER_HANDBOOK[sid];
    if (!hb || !Array.isArray(hb.flow) || hb.flow.length < 3
      || !hb.flow.every((f) => f.t && f.h?.zh && f.h?.en && f.p?.zh && f.p?.en)
      || !hb.board || !Array.isArray(hb.traps?.zh) || !Array.isArray(hb.traps?.en)
      || !Array.isArray(hb.exits) || hb.exits.length !== 3
      || !hb.exits.every((e) => e.q && e.body?.zh && e.body?.en && e.ans?.zh && e.ans?.en)) {
      console.error(`FAIL [stationNotes.js]: incomplete TEACHER_HANDBOOK.${sid}`);
      failures++;
    }
  }
}

// Validate V4.0 font & 6 Darwin Bird mascot WebPs
const caveatPath = path.join(ROOT, 'assets', 'fonts', 'caveat.woff2');
if (!fs.existsSync(caveatPath) || fs.statSync(caveatPath).size <= 10 * 1024) {
  console.error('FAIL [assets/fonts/caveat.woff2]: missing or <= 10 KB');
  failures++;
}
const MASCOT_FILES = ['darwin_idle.webp', 'darwin_fly.webp', 'darwin_happy.webp', 'darwin_think.webp', 'darwin_victory.webp', 'darwin_warn.webp'];
for (const mf of MASCOT_FILES) {
  const mp = path.join(ROOT, 'assets', 'mascot', mf);
  if (!fs.existsSync(mp) || fs.statSync(mp).size <= 0 || fs.statSync(mp).size > 80 * 1024) {
    console.error(`FAIL [assets/mascot/${mf}]: missing, empty, or > 80 KB`);
    failures++;
  }
}

// Guard against raw ASCII `x^2` / `B^c` / `10^m` / `^(` and bare `log_10` / `log_B` in shipped src/*.js strings
{
  const srcDir = path.join(ROOT, 'src');
  const bareCaretRe = /[A-Za-z0-9\u4e00-\u9fff]\^(?!\{)/;
  const bareLogSubRe = /\blog_(?!\{)(?:[A-Z0-9$])/;
  const stripCommentsAndRegex = (code) =>
    code
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1')
      .replace(/\/(?:\\.|[^/\\\n])+\/[gimsuy]*/g, '');
  for (const fname of fs.readdirSync(srcDir).filter((f) => f.endsWith('.js'))) {
    const raw = fs.readFileSync(path.join(srcDir, fname), 'utf8');
    const lines = stripCommentsAndRegex(raw).split('\n');
    lines.forEach((line, i) => {
      // Only check lines containing string quotes or backticks (user-visible text/templates)
      if (!/['"`]/.test(line)) return;
      const mCaret = line.match(bareCaretRe);
      if (mCaret) {
        // Ignore JS regex anchors inside string args or bitwise XOR (none used in src)
        console.error(`FAIL [src/${fname}:${i + 1}]: bare ASCII caret "${mCaret[0]}" — use ^{...} raised superscript`);
        failures++;
      }
      const mLog = line.match(bareLogSubRe);
      if (mLog) {
        console.error(`FAIL [src/${fname}:${i + 1}]: bare log_ subscript "${mLog[0]}" — use log_{...}`);
        failures++;
      }
    });
  }
}

// V4.6 Proof schema validation (5 LQs proofParts, 12 DSE cards proofRows, 24 MC quiz proofRows)
{
  const checkProofRows = (rows, label) => {
    if (!Array.isArray(rows) || rows.length < 1) {
      console.error(`FAIL [${label}]: missing or empty proof rows`);
      failures++;
      return;
    }
    for (let i = 0; i < rows.length; i++) {
      if (!rows[i] || typeof rows[i].expr !== 'string' || !rows[i].expr.trim()) {
        console.error(`FAIL [${label}[${i}]]: missing expr`);
        failures++;
      }
    }
  };
  for (const lq of notesMod.LONG_QUESTIONS || []) {
    for (const lng of ['zh', 'en']) {
      const parts = lq.proofParts?.[lng];
      if (!Array.isArray(parts) || parts.length < 1) {
        console.error(`FAIL [stationNotes.js]: LQ ${lq.id}.proofParts.${lng} missing`);
        failures++;
      } else {
        parts.forEach((p, pi) => checkProofRows(p.rows, `LQ ${lq.id}.proofParts.${lng}[${pi}]`));
      }
    }
  }
  for (const card of bridgeMod.DSE_LOCUS_CARDS || []) {
    for (const lng of ['zh', 'en']) {
      checkProofRows(card.proofRows?.[lng], `DSE ${card.id}.proofRows.${lng}`);
    }
  }
  for (const q of bridgeMod.QUIZ_BANK || []) {
    for (const lng of ['zh', 'en']) {
      checkProofRows(q.proofRows?.[lng], `Quiz ${q.id}.proofRows.${lng}`);
    }
  }
}

// Guard against raw unbraced math subscripts (m_L, m_AB, m_Γ, m_⊥, M_BC, x_M, y_M) in shipped text files
{
  const rawMathSubRe = /\b(?:m_(?:[A-Za-zΓ⊥]+)|M_(?:[A-Z]{2})|[xy]_M)\b/;
  for (const fname of ['stationNotes.js', 'mathmapBridge.js', 'tutorCues.js', 'scenes.js']) {
    const raw = fs.readFileSync(path.join(ROOT, 'src', fname), 'utf8');
    const lines = raw.split('\n');
    lines.forEach((line, i) => {
      if (!/['"`]/.test(line)) return;
      const m = line.match(rawMathSubRe);
      if (m) {
        console.error(`FAIL [src/${fname}:${i + 1}]: raw math subscript "${m[0]}" — use _{...}`);
        failures++;
      }
    });
  }
}

// Static audit: every tUi('...') call in src/app.js must exist in BOTH UI_TEXT.zh and UI_TEXT.en
{
  const appSrc = fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8');
  const zhSet = new Set(Object.keys(bridgeMod.UI_TEXT.zh));
  const enSet = new Set(Object.keys(bridgeMod.UI_TEXT.en));
  const usedKeys = new Set();
  for (const m of appSrc.matchAll(/\btUi\(\s*['"]([A-Za-z0-9_]+)['"]\s*\)/g)) {
    usedKeys.add(m[1]);
  }
  for (const k of usedKeys) {
    if (!zhSet.has(k) || !enSet.has(k)) {
      console.error(`FAIL [src/app.js]: tUi("${k}") missing in UI_TEXT.${!zhSet.has(k) ? 'zh' : 'en'}`);
      failures++;
    }
  }
}

const ok = failures === 0;
console.log(JSON.stringify({ ok, filesChecked, quizItems: bridgeMod.QUIZ_BANK.length, longQuestions: notesMod.LONG_QUESTIONS.length, dseCards: bridgeMod.DSE_LOCUS_CARDS?.length || 0, glossaryTerms: bridgeMod.GLOSSARY.length, audioTracks: audioTracksCount, mascotSprites: MASCOT_FILES.length, failures }, null, 2));
process.exit(ok ? 0 : 1);
