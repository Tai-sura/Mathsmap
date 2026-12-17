#!/usr/bin/env node
/**
 * Layer 1 Content, Curriculum & Security Regression Checker for 一個點嘅旅程 V2
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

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
const zhKeys = Object.keys(bridgeMod.UI_TEXT.zh).sort();
const enKeys = Object.keys(bridgeMod.UI_TEXT.en).sort();
if (JSON.stringify(zhKeys) !== JSON.stringify(enKeys)) {
  console.error('FAIL [mathmapBridge.js]: UI_TEXT zh and en keys differ!');
  failures++;
}
if (bridgeMod.QUIZ_BANK.length !== 15) {
  console.error(`FAIL [mathmapBridge.js]: expected 15 quiz items, got ${bridgeMod.QUIZ_BANK.length}`);
  failures++;
}
for (const q of bridgeMod.QUIZ_BANK) {
  if (!q.zh?.q || !q.en?.q || q.zh.opts.length !== 4 || q.en.opts.length !== 4 || !q.zh.explain || !q.en.explain) {
    console.error(`FAIL [mathmapBridge.js]: incomplete bilingual quiz item ${q.id}`);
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
}
for (const slot of bridgeMod.PAST_PAPER_SLOTS) {
  if (slot.level !== 'F' && slot.level !== 'NF') {
    console.error(`FAIL [mathmapBridge.js]: past paper slot missing valid F/NF level: ${slot.id}`);
    failures++;
  }
}
for (const g of bridgeMod.GLOSSARY) {
  if (!g.zh || !g.en) {
    console.error('FAIL [mathmapBridge.js]: incomplete glossary entry');
    failures++;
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

const ok = failures === 0;
console.log(JSON.stringify({ ok, filesChecked, quizItems: bridgeMod.QUIZ_BANK.length, glossaryTerms: bridgeMod.GLOSSARY.length, failures }, null, 2));
process.exit(ok ? 0 : 1);
