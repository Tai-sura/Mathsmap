# Uni+ Mathsmap (`UniplusMathsmap` — `一個點嘅旅程` V4.0) — Workspace Rules

Inherits Uni+ Interactive STEM Learning Engine V2.1 guardrails from `../uniplus-stem-kit/AGENTS.md`:

- **Do NOT modify or delete** `一個點嘅旅程.html`, `3D-EAR-AI-AGENT-REFERENCE.md`, `3d-eye-simulator-playbook.md`, or `PROJECTILE_MOTION_PLAYBOOK.md` (baseline preservation).
- All geometric plots (circles, perpendiculars, locus, Apollonius circles, triangle centres) MUST maintain equal aspect ratio `sx === sy`.
- All math computations derive from `src/mathEngine.js` (zero-DOM SSOT) using `PRECISION_POLICY` (full IEEE-754 precision internally; display formatting only at output).
- Support `zh-HK` and `en` seamlessly via `SessionStateStack`: language toggles preserve points, sliders, scene, and beat while updating `<html lang>`.
- Validate Deep Links via explicit allowlist (`src/stateManager.js`) — NEVER use unvalidated `JSON.parse`.
- **No Share / Embed UI & Brand/Code Protection**: Do NOT add any public Share / Embed buttons, modals, `<iframe>` copy generators, internal worksheet filenames (`SM16`), third-party reference brand names (`MathVow`, `Facebook`), AI watermark strings (`豆包`), or public GitHub / repo / personal-owner / baseline-file links in shipped web apps (`index.html`, `src/*.js`). Enforce zero leakage via `scripts/verify_content_regression.mjs`.
- Mobile (`< 768px`) MUST never overlay floating `panelR` boxes on the plot; reserve `76px` bottom-right WhatsApp safe zone and ≥ 68% clear canvas in Theatre Mode.
