# 《一個點嘅旅程》V2 — Uni+ Interactive Mathematics Journey

Upgraded V2 showcase built with **Uni+ Interactive STEM Learning Engine V2.1** ([`Tai-sura/uniplus-stem-kit`](https://github.com/Tai-sura/uniplus-stem-kit)) while preserving the original baseline [`一個點嘅旅程.html`](./一個點嘅旅程.html) intact.

## What Was Upgraded in V2

- **Pure-Function SSOT Maths Engine ([`src/mathEngine.js`](./src/mathEngine.js))**: Zero-DOM solver covering all 10 scenes (`s0`–`s9`) with `PRECISION_POLICY`, general-form lines (`Ax+By+C=0`), vertical lines, `a=0` degenerate guard, non-symmetric function families + Point Mapping $P \to P'$, log base & positive-domain validation, free-drag locus + dual angle bisectors (`y=x`, `y=-x`), 3-state circles (`r²>0`, `r²=0`, `r²<0`), triangle centres (both `O` & `H` outside obtuse $\triangle$, equilateral Euler guard), and 30/30 passing automated tests (`MAT-001`..`MAT-030`).
- **8 Real V1 Bugs Fixed**: Station 1 quiz dead branch (`phase: 'q'`), Station 5 free drag + second angle bisector, Station 2 `a=0` & stray out-of-bounds dot, Station 6 `r²=0` point circle & tangent handle, Station 7 obtuse `O` & equilateral Euler guard + Construction/Constraint modes, Station 3 `asym` + $P \to P'$, mobile `panelR` overlap removal, and whitelisted Deep Link parser (replacing unvalidated `JSON.parse`).
- **`Tai-sura/MATHMAP` Integration ([`src/mathmapBridge.js`](./src/mathmapBridge.js))**: Bilingual (`zh-HK` ↔ `en`) 14-term EMI/CMI glossary, 11 synced HKDSE quiz items (with Inspect-in-Station jump), HKEAA exam archetype slots, and `R1–R4` study routes.
- **State Stack, Teacher Mode & Mobile Theatre ([`src/stateManager.js`](./src/stateManager.js), [`src/app.js`](./src/app.js))**: `SessionStateStack` snapshots, `<html lang>` sync preserving state on language toggles, Mobile Theatre Mode (≥ 68–70% clear canvas + `76px` bottom-right WhatsApp safe zone), `ResizeObserver`, and `window.__sim`.
- **Cantonese Audio-Master & Stop Point 3 Scripts ([`src/tourAudioEngine.js`](./src/tourAudioEngine.js), [`docs/CANTONESE-TOUR-SCRIPTS-MVP.md`](./docs/CANTONESE-TOUR-SCRIPTS-MVP.md))**: 5-track spoken/subtitle separation and pronunciation glossary awaiting human script sign-off before MiniMax MP3 synthesis.

## Verification Commands

```bash
# Layer 1: Pure-function math tests (MAT-001..030) & content/security regression
node scripts/test_math_engine.mjs
node scripts/verify_content_regression.mjs

# Layer 2: Cross-browser Playwright (Chromium + WebKit across 6 viewports)
python3 scripts/verify_point_journey_v2.py
```
