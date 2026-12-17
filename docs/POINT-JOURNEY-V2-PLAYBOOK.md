# Uni+《一個點嘅旅程》V2.2 Interactive Mathsmap Playbook

> **Document Purpose**: End-to-end engineering, curriculum, QA, and deployment playbook for **Uni+《一個點嘅旅程》(`Mathsmap`) V2.2** — built on the Uni+ Interactive STEM Learning Engine V2.1 contract.
>
> **Baseline Preservation Rule**: Never modify or delete `一個點嘅旅程.html` (V1 baseline), `3D-EAR-AI-AGENT-REFERENCE.md`, `3d-eye-simulator-playbook.md`, or `PROJECTILE_MOTION_PLAYBOOK.md`.

---

## 1. Architecture & Module Responsibilities

| File | Role | Contract Highlights |
|---|---|---|
| `src/mathEngine.js` | Zero-DOM Mathematical SSOT | Pure IEEE-754 internal arithmetic with `PRECISION_POLICY`, general-form lines `Ax+By+C=0`, `perpendicularThroughPoint`, `analyzeGarden`, `transformPoint`, `analyzeLogDataset`, `evaluateLocus` (`bisector`, `circle`, `angle`, `parallel`), `analyzeGeneralCircle`, `analyzeTriangleCentres`. |
| `src/plotEngine.js` | 2D Neon Blackboard Canvas Engine | `Plot` class enforcing equal aspect ratio `sx === sy` on geometric scenes (`square: true`), neon glow primitives, Rise/Run & right-angle glyphs, and clamped canvas telemetry (`panelR`). |
| `src/stateManager.js` | Allowlist Deep Link, Progress & Stack | Explicit `NUMERIC_ALLOWLIST`, `ENUM_ALLOWLIST`, `BOOL_ALLOWLIST` URL validation (never unvalidated `JSON.parse`), `SessionStateStack` (`quiz` / `teacher`), and `localStorage` progress store (`uniplus_point_journey_v2_progress`). |
| `src/mathmapBridge.js` | HKDSE Bilingual Bridge | Parity-checked `UI_TEXT` (`zh-HK` / `en`), `ROUTES` (`R1`–`R4`), 15-item `QUIZ_BANK` synced to live presets, `GLOSSARY` with HKDSE Foundation (`F`) / Non-Foundation (`NF`) tags and station jumps. |
| `src/tourAudioEngine.js` | Audio-Master Timeline Engine | Three decoupled clocks (`narrationTime`, `simTime`, `pulseTime`) scaled cleanly by playback rate, supporting WebAudio `blob:` preloading and graceful fallback when audio assets await human Stop Point 3 review. |
| `src/scenes.js` | Bilingual Interactive Stations (`S0`–`S9`) | 10 stations covering tariffs, simultaneous equations, straight lines & two-point perpendiculars, quadratics & Garden PiP, transformations & `P -> P'`, log linearization, locus, circles, triangle centres, and interactive constellation map. |
| `src/app.js` | Shell Controller & Verification API | Playback speed cycling (`1×` / `1.5×` / `2×` / `0.5×`), telemetry drawer, modals, canvas hit/drag & constellation `goto` navigation, and controlled verification handle `window.__sim`. |
| `index.html` | Responsive Layout & Styles | Flex shell (`#app`), `.bar` / `.timeline` / `.speed-btn`, `44px` minimum touch targets, Mobile Theatre Mode (`>= 68%` clear canvas + `76px` bottom-right WhatsApp safe zone), `prefers-reduced-motion` support. |

---

## 2. Historical V1 Bug Fixes & V2.2 Expansions

### 2.1 Eight V1 -> V2.0 Bug Fixes (Preserved in V2.2)

1. **Bug 1 (Station 1 Dead Quiz Branch)**: Explicitly set `phase: 'q'` so selecting candidate lines A/B/C renders line `L₂` live with perpendicular right-angle indicator when `m₁m₂ = -1`.
2. **Bug 2 (Station 5 Locus Drag Lock & Missing Angle Bisector)**: Enabled true free dragging across the entire coordinate plane (`snapToLocus` defaults OFF) and rendered **both** perpendicular angle bisectors `y = x` and `y = -x`.
3. **Bug 3 (Station 2 Domain & `a = 0` Guard)**: Highlighted practical garden domain `0 < x < 12` alongside dashed algebraic extensions, and guarded `a = 0` so degenerate lines do not render a fake vertex.
4. **Bug 4 (Station 6 Circle Radius States & Leading Coeff)**: Separated `r² > 0` (real circle), `r² = 0` (point circle), and `r² < 0` (empty real locus); auto-divided `2x² + 2y²` by `leadCoeff = 2` before completing the square.
5. **Bug 5 (Station 7 Triangle Centres)**: Demonstrated that obtuse triangles push **both** Circumcentre `O` and Orthocentre `H` outside `△ABC`, while equilateral triangles unify `O = I = G = H` and guard against an undefined Euler line.
6. **Bug 6 (Station 3 Asymmetric Transform & `P -> P'`)**: Added non-symmetric curve families and live point mapping `P(x₀, y₀) -> P'(h + x₀/b, a·y₀ + k)` with `b = 0` collapse guard.
7. **Bug 7 (Prologue Vertical Line General Form)**: Moved line solver and plotter onto general form `Ax + By + C = 0` to support vertical lines `x = k` cleanly.
8. **Bug 8 (Mobile Theatre Mode & Container Resize)**: Added `ResizeObserver`-driven responsive canvas scaling, drawer controls, `>= 68%` Theatre canvas, and `76px` WhatsApp safe zone.

### 2.2 V2.2 Expansion Highlights

- **`S2` Station 1 Two-Point Form & Perpendicular Through `P₁`**: Added `s2-twopoint` preset (`twopoint` beat at `beats[5]`, preserving indices `0..4`), canvas-draggable `P₁` & `P₂` (`0.5` grid snap), fraction & decimal slope readout, general form `Ax + By + C = 0`, Rise/Run triangle, and `perpendicularThroughPoint(L, P₁)` toggle with right-angle square.
- **`S4` Station 3 Transformation Expansion**: Added `s4-cubic` (`f(x) = x³/4`, `refX = 2`, `P(2, 2)`) and `s4-hv-compare` presets plus direct canvas dragging of reference point `P` (`refX ∈ [-5, 5]`).
- **`S5` Station 4 Exponential Semilog & Domain Guard**: Powered telemetry and plot via `M.analyzeLogDataset`, adding `s5-exp-semilog` (`y = 3·2ˣ`) dataset toggle and explicit warning pills when `(0, 3)` is excluded under `log(x)` due to `x > 0`.
- **`S6` Station 5 Parallel Equidistant Locus**: Added `parallel` mode and `s6-parallel` preset (`y = 4` and `y = 0` equidistant `d = 2` from `y = 2`) plus `snapToLocus` support.
- **`S7` Station 6 Vertical Tangent Preset**: Exposed `s7-vert-tangent` (`x = 5` tangent to `x² + y² = 25`) inside `lineCtrl`.
- **`S9` Finale Interactive Constellation**: Made all 9 constellation nodes clickable (`action: 'goto'`) to jump directly to `S0..S8`.
- **Platform UX & Pedagogy**:
  - Playback speed cycling (`1×` -> `1.5×` -> `2×` -> `0.5×`) without overflowing the 2-row Mobile Theatre control bar.
  - Persistent `localStorage` progress (mastery rank + quiz answers) with safe schema validation and `#btn-quiz-reset-progress`.
  - Expanded 15-question bilingual `QUIZ_BANK` synced to live presets (including `q12`–`q15`), Glossary `All` / `F` / `NF` HKDSE level filter with direct station jump buttons, and bilingual footer + `activePreset` clearing on manual slider/drag divergence.

---

## 3. Deep Link Schema (Whitelisted URL Parameters)

All parameters are validated against allowlists in `src/stateManager.js`:

- `lang`: `'zh'` | `'en'` (accepts `'zh-HK'`)
- `s`: station index `0..9`
- `b`: beat index within selected station
- `preset`: valid preset ID in target station (e.g. `s2-twopoint`, `s4-cubic`, `s5-exp-semilog`, `s6-parallel`, `s7-vert-tangent`, `s8-obtuse`)
- `paused`: `'1'` | `'0'`
- `teacher`: `'1'` | `'0'`
- Bounded numeric overrides (`NUMERIC_ALLOWLIST`), enums (`phase`, `family`, `mode`, `dataset`, `lineKind`), and booleans (`showPerp`, `snapToLocus`, `hideIntersection`)

**Example Deep Links**:
- Two-Point Perpendicular (`zh-HK`): `?lang=zh&s=2&b=5&preset=s2-twopoint&paused=1`
- Exp Semilog Domain Guard (`en`): `?lang=en&s=5&preset=s5-exp-semilog&paused=1`
- Parallel Locus (`zh-HK`): `?lang=zh&s=6&b=1&preset=s6-parallel&paused=1`

---

## 4. Responsive & Mobile Theatre QA Contract

Verified on Chromium and WebKit across desktop (`1440×900`, `1180×740`), tablet (`768×1024`), phone portrait (`390×844`), Squarespace embed iframe (`390×743`), and phone landscape (`844×390`):
1. Zero horizontal overflow (`scrollWidth - innerWidth <= 1`) and zero truncated buttons.
2. Mobile Theatre Mode clear stage height ratio `>= 0.68` of viewport height.
3. Control `.bar` stays completely inside viewport (`bar.bottom <= window.innerHeight + 1`) even with `#btn-speed` active.
4. Bottom-right `76px` WhatsApp safe zone reserved (`window.innerWidth - right >= 76` on `#btn-next-scene` and `#sceneinfo`).
5. Equal aspect `sx === sy` enforced on all geometric stations (`S1`, `S2` when not `mc`, `S6`, `S7`, `S8`).

---

## 5. Three-Layer Verification Commands

1. **Layer 1 — Zero-DOM Math & Content Regression**:
   ```bash
   node scripts/test_math_engine.mjs && node scripts/verify_content_regression.mjs
   ```
2. **Layer 2 — Cross-Browser Playwright Matrix (Chromium + WebKit)**:
   ```bash
   python3 scripts/verify_point_journey_v2.py
   ```
3. **Layer 3 — Read-Only Red-Team Visual & Code Audit**:
   - Dedicated `red-team-auditor` reviews all rendered screenshots (`01`–`15`) and code diff with strict 0 P0 / P1 / P2 tolerance before merging into `main`.

---

## 6. Cantonese Audio Status (Stop Point 3 Gate)

- TTS narration scripts live in `docs/CANTONESE-TOUR-SCRIPTS-MVP.md` (10 chapters covering MVP 1–3, extension stations, and V2.2 `s5-exp-semilog` / `s6-parallel` additions).
- Synthesis (`MiniMax speech-2.8-hd` -> `-20.5 LUFS` -> Whisper CER check) remains intentionally held pending human review at Stop Point 3 and runtime TTS credentials.
