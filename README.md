# 《一個點嘅旅程》V3.2 — Uni+ Interactive Mathematics Journey

Upgraded V3.2 interactive mathematics lab built with **Uni+ Interactive STEM Learning Engine V2.1** ([`Tai-sura/uniplus-stem-kit`](https://github.com/Tai-sura/uniplus-stem-kit)) while preserving the original baseline [`一個點嘅旅程.html`](./一個點嘅旅程.html) intact.

## What Was Upgraded (V2 → V3.2)

- **Pure-Function SSOT Maths Engine ([`src/mathEngine.js`](./src/mathEngine.js))**: Zero-DOM solver covering all 10 stations (`s0`–`s9`) with `PRECISION_POLICY`, general-form lines (`Ax+By+C=0`), `reduceLinearCoeffs`, vertical lines, `a=0` degenerate guard, non-symmetric function families + Point Mapping $P \to P'$, log base & positive-domain validation, free-drag 6-type HKDSE locus + dual perpendicular angle bisectors + coincident-line `wholePlane` guard, 3-state circles (`r²>0`, `r²=0`, `r²<0`) with `k=0` / negative leading-coefficient formatting, triangle centres (both `O` & `H` outside obtuse $\triangle$, equilateral Euler guard), and **76/76 passing unit tests** (`MAT-001`..`MAT-076`).
- **Bilingual HKDSE Bridge ([`src/mathmapBridge.js`](./src/mathmapBridge.js), [`src/stationNotes.js`](./src/stationNotes.js))**: Parity-checked `zh-HK` ↔ `en` UI text, **16-term** EMI/CMI glossary with 6 animated mini-locus cards, **24 two-step MC + 5 Paper 1 long questions** (with 6 inline SVG figures, hints, marking points, and live canvas jumps), `LOCUS_QUICK_REF` (6 rows), and `R1–R5` study routes.
- **State Stack, Strict Curriculum Filter & Audio-Master ([`src/stateManager.js`](./src/stateManager.js), [`src/tourAudioEngine.js`](./src/tourAudioEngine.js), [`src/app.js`](./src/app.js))**: `SessionStateStack`, storage schema v3 persisting mastery, quiz answers, and language preference, strict `F`/`NF` filter (auto-jump + disabled pills + filtered stepping), **30 verified MP3 tracks** (`tour_zh` / `tutor_zh` / `tour_en`, normalized to `−20.5 LUFS`) synced via Audio-Master beat timeline with clickable autoplay recovery, modal focus trap (`inert` + `Tab` wrap + opener restore), silent internal URL sync, debounced `ResizeObserver`, `visibilitychange` rAF pause, and Mobile Theatre Mode (≥ 68% clear canvas + `76px` bottom-right WhatsApp safe zone).
- **UI/UX Craft & Code Protection (`index.html`)**: Deep Obsidian + Warm Gold flagship UI, single-row top bar + slim utility strip (inline SVG icons, universal `:focus-visible`, dark scrollbars, `tabular-nums`, mobile `44px` touch targets, first-screen mobile/landscape play bar), and **zero public Share / Embed UI or GitHub/baseline links** in shipped web files (`index.html`, `src/*.js`), enforced by `scripts/verify_content_regression.mjs`.

## Verification Commands

```bash
# Layer 1: Pure-function math tests (MAT-001..076) & content/security regression (14 scanned files)
node scripts/test_math_engine.mjs
node scripts/verify_content_regression.mjs

# Layer 2: Cross-browser Playwright (Chromium + WebKit across responsive viewports & V3.2 checks)
python3 scripts/verify_point_journey_v2.py
```
