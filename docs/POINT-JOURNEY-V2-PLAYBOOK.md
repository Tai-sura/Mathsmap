# Uni+《一個點嘅旅程》V4.6 Interactive Mathsmap Playbook

> **Document Purpose**: End-to-end engineering, curriculum, QA, and deployment playbook for **Uni+《一個點嘅旅程》(`Mathsmap`) V4.6** — built on the Uni+ Interactive STEM Learning Engine V2.1 contract.
>
> **Baseline Preservation Rule**: Never modify or delete `一個點嘅旅程.html` (V1 baseline), `3D-EAR-AI-AGENT-REFERENCE.md`, `3d-eye-simulator-playbook.md`, or `PROJECTILE_MOTION_PLAYBOOK.md`.

---

## 1. Architecture & Module Responsibilities

| File | Role | Contract Highlights |
|---|---|---|
| `src/mathEngine.js` | Zero-DOM Mathematical SSOT | Pure IEEE-754 internal arithmetic with `PRECISION_POLICY`, general-form lines `Ax+By+C=0`, `cleanZero`, `reduceLinearCoeffs` (extended scales + `√3` angle-bisector surds), `perpendicularThroughPoint`, `footOfPerpendicular`, `analyzeGarden`, `transformPoint`, `analyzeLogDataset`, `evaluateLocus` (`bisector`, `circle`, `apollonius`, `angle`, `parallel`, `diameter`, `midline`, `parabola` + coincident guards), `analyzeGeneralCircle` & `formatGeneralCircle` (reduced `k=0` / `D=E=0` no-locus formatting), `solveExternalTangents`, `analyzeTriangleCentres`, recursive `parseRichMathRuns` AST (`\frac`, `\sqrt`, `^{sup}`, `_{sub}`) + `toPlainMathText` flattening. |
| `src/plotEngine.js` | 2D Neon Blackboard Canvas Engine | `Plot` class enforcing equal aspect ratio `sx === sy` on geometric scenes (`square: true`), live scale metadata (`isSquare`, `gridCellX`/`Y`, `tickStepX`/`Y`), deep obsidian glass `panelR` cards with gold hairline accent, neon glow primitives, Rise/Run & right-angle glyphs. |
| `src/tutorEngine.js` | Zero-DOM Kinematics & Agile Stick-Figure Tutor | Planar 2-Bone IK (`solveTwoBoneArm` with `outsideElbow`), 4-stage `gestureEnvelope`, smooth damped `computeHeadAngle`, `computeSmartDodge`, free-drag canvas pinning, 8-candidate non-occluding staging, auto-facing mirror IK, semantic `fly-in` / `hop` / `pop-in` / `land`, 4-quadrant bubble placement, mixed CJK+ASCII `wrapText`, and Preference ① auto-restore on station switch. |
| `src/tutorCues.js` | Zero-DOM SSOT Tutor Cue Resolver (`S0`–`S9`) | Derives focal coordinates (`worldTarget` -> `screenTarget`), DSE trap alerts, Eureka reactions, Teacher Mode questions, and phase-locked flicker-free `resolveTimelineNarration` (`isScrubbing` quantization for `s0`) strictly from `mathEngine.js` across all 10 stations. |
| `src/stateManager.js` | Allowlist Deep Link, Progress (v4) & Stack | Explicit `NUMERIC_ALLOWLIST`, `ENUM_ALLOWLIST` (normalizing `geom`/`algebra` aliases), `BOOL_ALLOWLIST`, `tutor` (`0`/`1`), `console` (`full`/`sliders`/`hidden`), `speed` & `preset` serialization (internal query-param parsing only), `SessionStateStack` (`quiz` / `glossary` / `notes` / `teacher` / `tour`), and `localStorage` progress store (`uniplus_mathsmap_v4_progress`, `STORAGE_SCHEMA_VERSION = 4`, persisting `mastery`, `quizAnswers`, and `lang` with v2/v3 backward compatibility). |
| `src/mathmapBridge.js` | HKDSE Bilingual Bridge | Parity-checked `UI_TEXT` (`zh-HK` / `en`, incl. compact icon micro-labels, console-mode tooltips, localized ARIA keys + `glossaryClose`, clean Uni+ `footerText` with zero Share/Embed or GitHub keys), `ROUTES` (`R1`–`R5`), **24-item two-step `QUIZ_BANK`** (non-spoiler hints, `level` `F`/`NF`, `marks`, bilingual `markingPoints` & vertical `proofRows`, SVG figure refs), `DSE_LOCUS_CARDS` (12 verified cards with bilingual vertical `proofRows`), `LOCUS_QUICK_REF` (6 rows), and **16-term `GLOSSARY`** with `F`/`NF` filter & station jumps. |
| `src/stationNotes.js` | Derivation Notes, Long Qs & SVG Figures | Station-by-station bilingual derivations, traps & exam tips (`#notes-modal`), **5 Paper 1 long questions** (`LONG_QUESTIONS` with bilingual `markingPoints` & structured vertical `proofParts`), and 6 crisp inline SVG exam figures (with exact orthogonal inradius foot in `t5-2019-p1-q17`). |
| `src/locusMiniCanvas.js` | Animated Mini-Locus Cards | Live looping mini-canvas previews for all 6 HKDSE locus types inside `#glossary-modal`. |
| `src/tourTimeline.js` | Zero-DOM Continuous Tour Cue SSOT | Exact `libmpg123`-measured per-sentence timestamps matching all 20 `tour_zh`/`tour_en` MP3 tracks (`durationSec` synced to `audio/manifest.json`), zero wait/interrupt beats, instant subtitle & canvas state cues across `s0`–`s9`. |
| `src/tourAudioEngine.js` | Audio-Master Timeline Engine | Three decoupled clocks (`narrationTime`, `simTime`, `pulseTime`) scaled cleanly by playback rate, WebAudio `blob:` preloading (**30 MP3 tracks** across `tour_zh` / `tutor_zh` / `tour_en`), persistent `HTMLAudioElement` reuse + `preloadTrack` next-station caching, `seekToFraction`, `getTourSyncSnapshot` (incl. `paused`/`ended`), `autoplayBlocked` recovery callbacks, plus optional Web Speech API narration fallback. |
| `src/scenes.js` | Bilingual Interactive Stations (`S0`–`S9`) | 10 stations covering tariffs, simultaneous equations, straight lines & two-point perpendiculars, quadratics & Garden PiP, transformations & `P -> P'`, log linearization, 6-type HKDSE locus (+ Apollonius), circles with tangent/concyclic cross-topics, 4-centre `O/I/G/H` constructions (`NF`, KS3 core × DSE Sec B coordinates), and clickable constellation map (`ALL`), with 2-row instrument slider cards (`--pct`). |
| `src/app.js` | Shell Controller & Verification API | Wires `TutorController`, strict `F`/`NF` curriculum filtering, continuous uninterrupted Audio-Visual Synced Tour (`enterTourCue` / `finishTourStation` wrapping cleanly across all 10 stations with manual-pause control and monotonic fallback clock), `setIconBtn` / unified SVG icon chrome, `setConsoleMode` / `cycleConsoleMode` (`KeyC`, `full -> sliders -> hidden`), mobile `#btn-zoom-toggle`, `renderProofSheet` / `setRichMathText` (stacked `.mfrac` fractions, `.msqrt` radicals, italic math vars, blue italic reasons, green dashed dividers, `1M/1A` pills), modal focus trap (`inert` + `Tab` wrap + cross-browser opener restore + close-button initial focus), language persistence + allowlisted `syncInternalUrl`, localized ARIA labels, debounced `ResizeObserver`, `visibilitychange` rAF pause, read-only production `window.__sim` (mutating methods & `window.__film` gated behind `?debug=1`). **No public Share / Embed UI or modal.** |
| `index.html` | Responsive Layout & Styles | Uni+ flagship Deep Obsidian + Warm Gold theme, **single-row desktop icon bar (`≤ 58px`)** with dark-gold `[data-tip]` tooltips, **exact 2-row mobile icon bar (`≤ 122px`)** with 7 single-row `44×44px` icon + micro-label buttons, collapsible mobile `#stage-zoom` capsule, unified `#console-deck` (`overflow: visible`), 3-state `data-console-mode="full|sliders|hidden"` stage sizing, HKDSE vertical proof sheet styles (`.proof-sheet`, `.mfrac`, `.msqrt`, `.has-dash`), `#stage-scale` pill, universal `:focus-visible`, dark `.modal-card` scrollbars, `tabular-nums`, ≥ 44×44 touch targets (`≤ 1180px`, portrait & landscape), first-screen `#transport-bar` (`order: -1`), Mobile Theatre Mode (`>= 68%` clear canvas + `76px` bottom-right WhatsApp safe zone), `prefers-reduced-motion` support. **No `#btn-share` or `#share-modal`.** |

---

## 2. Historical V1 Bug Fixes & V2.2–V3.0 Expansions

### 2.1 Eight V1 -> V2.0 Bug Fixes (Preserved)

1. **Bug 1 (Station 1 Dead Quiz Branch)**: Explicitly set `phase: 'q'` so selecting candidate lines A/B/C renders line `L₂` live with perpendicular right-angle indicator when `m₁m₂ = -1`.
2. **Bug 2 (Station 5 Locus Drag Lock & Missing Angle Bisector)**: Enabled true free dragging across the entire coordinate plane (`snapToLocus` defaults OFF) and rendered **both** perpendicular angle bisectors `y = x` and `y = -x`.
3. **Bug 3 (Station 2 Domain & `a = 0` Guard)**: Highlighted practical garden domain `0 < x < 12` alongside dashed algebraic extensions, and guarded `a = 0` so degenerate lines do not render a fake vertex.
4. **Bug 4 (Station 6 Circle Radius States & Leading Coeff)**: Separated `r² > 0` (real circle), `r² = 0` (point circle), and `r² < 0` (empty real locus); auto-divided `2x² + 2y²` by `leadCoeff = 2` before completing the square.
5. **Bug 5 (Station 7 Triangle Centres)**: Demonstrated that obtuse triangles push **both** Circumcentre `O` and Orthocentre `H` outside `△ABC`, while equilateral triangles unify `O = I = G = H` and guard against an undefined Euler line.
6. **Bug 6 (Station 3 Asymmetric Transform & `P -> P'`)**: Added non-symmetric curve families and live point mapping `P(x₀, y₀) -> P'(h + x₀/b, a·y₀ + k)` with `b = 0` collapse guard.
7. **Bug 7 (Prologue Vertical Line General Form)**: Moved line solver and plotter onto general form `Ax + By + C = 0` to support vertical lines `x = k` cleanly.
8. **Bug 8 (Mobile Theatre Mode & Container Resize)**: Added `ResizeObserver`-driven responsive canvas scaling, drawer controls, `>= 68%` Theatre canvas, and `76px` WhatsApp safe zone.

### 2.2 V2.2 Expansion Highlights

- **`S2` Station 1 Two-Point Form & Perpendicular Through `P₁`**: Added `s2-twopoint` preset (`twopoint` beat at `beats[5]`), canvas-draggable `P₁` & `P₂` (`0.5` grid snap), fraction & decimal slope readout, general form `Ax + By + C = 0`, Rise/Run triangle, and `perpendicularThroughPoint(L, P₁)` toggle with right-angle square.
- **`S4` Station 3 Transformation Expansion**: Added `s4-cubic` (`f(x) = x³/4`, `refX = 2`) and `s4-hv-compare` presets plus direct canvas dragging of reference point `P` (`refX ∈ [-5, 5]`).
- **`S5` Station 4 Exponential Semilog & Domain Guard**: Powered telemetry and plot via `M.analyzeLogDataset`, adding `s5-exp-semilog` (`y = 3·2ˣ`) dataset toggle and explicit warning pills when `(0, 3)` is excluded under `log(x)` due to `x > 0`.
- **`S6` Station 5 Parallel & Vertical Tangent Extensions**: Added `parallel` mode (`s6-parallel`) and `s7-vert-tangent` (`x = 5` tangent to `x² + y² = 25`), plus clickable `S9` constellation nodes.

### 2.3 V2.3 Upgrade Highlights

- **`footOfPerpendicular` SSOT & `S7` Tangent Square**: Exported `M.footOfPerpendicular(P, A, B)` in `src/mathEngine.js`; rendered exact `p.rightAngle(...)` marker at the tangency point when `res.relation === 'tangent'` in `S7`.
- **`S8` 4-Centre Step-by-Step Constructions (`O / I / G / H`)**: Extended `construct` mode (`S8_CONSTRUCT_STEPS`, 7 bilingual steps each) for `O`, `I`, `G`, and `H`, preserving `st.active` across mode tabs.
- **Exam-Grade Quiz Mode**: Added `All` / `Mistakes` / `Unanswered` filters, HKDSE `F`/`NF` + `marks` badge, `markingPoints` breakdown, live **Diagnostic Report**, and partial mistake retry (`#btn-quiz-retry-wrong`).
- **Cantonese Web Speech Fallback (`#btn-voice`) & Classroom Shortcuts**: Interactive voice toggle synced to `speed`, plus classroom keyboard shortcuts (`T/L/R/0–9`).

### 2.4 V2.4 Interactive Stick-Figure Tutor Highlights

- **Algorithmic Stick-Figure Kinematics (`src/tutorEngine.js`)**: Upgrades the passive mascot into an interactive tutor with planar 2-bone IK (`solveTwoBoneArm`), 4-stage `gestureEnvelope` (`anticipation -> attack -> hold -> release`), damped gaze tracking (`computeHeadAngle`), blink/eyebrow/mouth separation (speech never flips `warn` into a smile), and `computeSmartDodge` away from dragged canvas handles.
- **Zero-DOM SSOT Tutor Cues (`src/tutorCues.js`)**: Computes real-time focal coordinates, bilingual 2-stage hints (`level 1 -> 2`), DSE trap badges (`s0-neg-trap`, `s3-domain`, `s4-order`, `s5-x0-excl`, `s7-lead2`/`k0`, `s8-obtuse-*`), goal-completion Eureka bursts (`triggerEureka`), constellation node hover tracking (`S9`), and Teacher Mode classroom prompt cards strictly from `mathEngine.js`.
- **UI & Shortcut Controls**: Top-bar `#btn-tutor` toggle (`aria-pressed`), `?tutor=0/1` internal URL param serialization, `KeyH` hint cycling, `Escape` bubble dismiss, and clean `window.__sim.clickTutor()` / `toggleTutor()` / `getTutorCue()` verification handles (MIT-inspired kinematics credited in `ASSET-LICENSE-MANIFEST.json`).

### 2.5 V2.6–V3.0 Highlights & Code/IP Protection Rule

- **V2.6–V2.9**: Fixed 3-row console dock + infinite free-lab loop playback, V2.7 audit fixes (unique `P1`–`P5` / prefix-free Row 3, SSOT subtitles, canvas `aria-label`, `#sN` hash jumps), V2.8 full 6-type HKDSE Locus + cross-topic Circle/Centres + 19-question hint Quiz + `LOCUS_QUICK_REF`, and V2.9 agile draggable stick-figure tutor (`fly-in` / `hop` / `pop-in` / `land`, auto-facing mirror IK, mixed CJK+ASCII `wrapText`, and Preference ① station-switch auto-restore).
- **V3.0 (Uni+ Flagship UI Unification — PR #10)**: Deep Obsidian + Warm Gold palette matching Projectile Motion, single-row top bar + slim low-noise utility strip, reordered unified `#console-deck` (`overflow: clip`, semantic gold / cobalt+purple / emerald rows), 2-row full-width gold instrument slider cards, bottom-left `#stage-scale` (`1:1 等比例`), and mobile `390×844` zero-overflow bar wrap.
- **Code & IP Protection Rule (Mandatory — PR #11)**: NEVER include public Share / Embed buttons (`#btn-share`), modals (`#share-modal`), `<iframe>` copy boxes, or public GitHub / repo / personal-owner / baseline-file links (`tai-sura`, `github.io`, `github.com`, `squarespace`, `一個點嘅旅程.html`) in shipped web files (`index.html`, `src/*.js`), so code cannot be easily copied or traced after moving to Uni+ domains. Enforced permanently via `PUBLIC_BANNED_CI` in `scripts/verify_content_regression.mjs` and negative DOM/HTML assertions in `scripts/verify_point_journey_v2.py`.

### 2.6 V3.1–V3.2 Highlights

- **V3.1 Full Fusion (PR #13)**: `Plot.tick`, `clampRect`, `formatFractionSlope`, S6 sub-presets / glide-snap / `H1_ANG` / `H2_ANG` / wide parabola, `#notes-modal`, 24 two-step MC + 5 Paper 1 long questions with 6 inline SVG figures, and 6 animated mini-locus glossary cards.
- **V3.1 Hotfix (PR #14)**: Exported `cleanZero` in `src/mathEngine.js`, fixed `S3` Mode `C` (`Δ`) telemetry via `formatQuadraticVertex`, cleared stale `#err` overlays on mode/preset/station switches, and added `MAT-073` + Playwright `11k` all-stations × all-modes sweep.
- **V3.2 Audit & `impeccable` Polish**: Fixed `formatGeneralCircle` for `k = 0` and negative leading coefficients, added `reduceLinearCoeffs` + coincident-line `wholePlane` locus guards, cleared `activePreset` on mode switch (P0 #2), implemented strict `F`/`NF` filtering (Option 3A: auto-jump, disabled pills, filtered stepping), Audio-Master beat synchronization + clickable autoplay recovery banner, modal focus trap (`inert` + `Tab` wrap + opener restore), storage schema v3 language persistence + silent internal URL sync, debounced `ResizeObserver`, `visibilitychange` rAF pause, `window.__film` gated behind `?debug=1`, clean S6 directrix label placement, inline SVG chrome icons, universal `:focus-visible`, dark scrollbars, `tabular-nums`, mobile `44px` touch targets, and first-screen `#transport-bar` on mobile & short landscape.

---

## 3. Deep Link Schema (Whitelisted URL Parameters — Internal Only)

All parameters are validated against allowlists in `src/stateManager.js` (no public Share/Embed generator UI):

- `lang`: `'zh'` | `'en'` (accepts `'zh-HK'`)
- `s`: station index `0..9` (also accepts `?scene=`, `?station=`, and live `#sN` hash jumps)
- `b`: beat index within selected station
- `view`: `'all'` | `'F'` | `'NF'` (enforces Option 3A strict filtering)
- `preset`: valid preset ID in target station (e.g. `s2-twopoint`, `s4-cubic`, `s5-exp-semilog`, `s5-base2`, `s6-parallel`, `s7-vert-tangent`, `s8-obtuse`)
- `speed`: `'0.5'` | `'1'` | `'1.5'` | `'2'`
- `paused`: `'1'` | `'0'`
- `teacher` / `theatre` / `tutor`: `'1'` | `'0'` (`tutor=0` hides tutor on open)
- `debug`: `'1'` (internal only — exposes `window.__film` test driver; hidden by default)
- Bounded numeric overrides (`NUMERIC_ALLOWLIST`, including `base: [2, 10]`, `selected: [1, 5]`, `euler: [0, 1]`), enums (`phase`, `family`, `mode`, `dataset`, `lineKind`, `active`), and booleans (`showPerp`, `snapToLocus`, `hideIntersection`)

**Example Deep Links**:
- 4-Centre Orthocentre Construction (Obtuse `H`, step 4): `?lang=zh&s=8&preset=s8-obtuse&phase=construct&active=H&constrStep=4&paused=1`
- Exp Semilog Domain Guard (`en`, base 2, `1.5×`): `?lang=en&s=5&preset=s5-exp-semilog&base=2&speed=1.5&paused=1`
- Domain Trap Practice With Tutor Hidden (`zh-HK`): `?lang=zh&s=3&preset=s3-domain&tutor=0&paused=1`

---

## 4. Responsive & Mobile Theatre QA Contract

Verified on Chromium and WebKit across desktop (`1440×900`, `1280×800`, `1180×740`), tablet (`768×1024`), phone portrait (`390×844`), embedded iframe (`390×743`), and phone landscape (`844×390`):
1. Zero horizontal overflow (`scrollWidth - innerWidth <= 1`), zero `#console-deck` overflow (`scrollWidth <= clientWidth + 1` and `scrollLeft === 0`), and zero truncated buttons.
2. Mobile Theatre Mode clear stage height ratio `>= 0.68` of viewport height (`tutor` bubble suppressed cleanly in Theatre Mode).
3. Mobile `390×844` and short landscape `844×390` show `#transport-bar` above the fold (`order: -1`) with `44px` portrait touch targets and clickable `#btn-theatre` in landscape; `844×390` keeps `stage.bottom <= 392`.
4. Bottom-right `76px` WhatsApp safe zone reserved (`window.innerWidth - right >= 76` on `#btn-next-scene` and `#sceneinfo`).
5. Equal aspect `sx === sy` enforced on all geometric stations (`S1`, `S2` when not `mc`, `S6`, `S7`, `S8`).

---

## 5. Three-Layer Verification Commands

1. **Layer 1 — Zero-DOM Math, Tour Timeline, Scene Fuzz & Content/Security/`tUi()` Regression (`90` checks + `17,600+` fuzz renders + `15` scanned files + `PUBLIC_BANNED_CI` leak scan)**:
   ```bash
   node scripts/test_math_engine.mjs && node scripts/test_scenes_fuzz.mjs && node scripts/verify_content_regression.mjs
   ```
2. **Layer 2 — Cross-Browser Playwright Matrix (Chromium + WebKit, incl. production read-only API check, WebKit opener restore, V4.5 uninterrupted synced tour & audio reuse)**:
   ```bash
   python3 scripts/verify_point_journey_v2.py
   ```
3. **Layer 3 — Visual & Release Audit**:
   - Inspect desktop, narrow-embed (`1180×740`), mobile (`390×844` `zh`/`en`), landscape (`844×390`), and V4.5 tour sync screenshots with zero P0/P1/P2 defects before merging into `main`.

---

## 6. Cantonese Audio Status (Integrated)

- TTS narration scripts live in `docs/CANTONESE-TOUR-SCRIPTS-MVP.md` (10 stations × 3 tracks = **30 MP3 files**).
- All 30 MP3 tracks (`audio/tour_zh/`, `audio/tutor_zh/`, `audio/tour_en/`) are synthesized (`MiniMax speech-2.8-hd`), loudness-normalized to `−20.5 LUFS` (`48 kHz / 128 kbps / Mono`), and integrated via `audio/manifest.json` with Audio-Master beat synchronization and clickable autoplay recovery.
