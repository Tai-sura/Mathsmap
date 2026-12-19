#!/usr/bin/env node
/**
 * Layer 1 Content, Curriculum & Security Regression Checker for 一個點嘅旅程 V2
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
const bridgeMod = await import(path.join(ROOT, 'src', 'mathmapBridge.js'));
const notesMod = await import(path.join(ROOT, 'src', 'stationNotes.js'));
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

const ok = failures === 0;
console.log(JSON.stringify({ ok, filesChecked, quizItems: bridgeMod.QUIZ_BANK.length, longQuestions: notesMod.LONG_QUESTIONS.length, glossaryTerms: bridgeMod.GLOSSARY.length, audioTracks: audioTracksCount, failures }, null, 2));
process.exit(ok ? 0 : 1);
