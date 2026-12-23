#!/usr/bin/env python3
"""
Layer 2 Cross-Browser Playwright Verification for `一個點嘅旅程` V2
Tests Chromium + WebKit across 6 viewports + prefers-reduced-motion + desktop->mobile resize,
all 8 bug fixes, MAT-029 equal aspect, MAT-030 bilingual preservation, SessionStateStack,
Theatre Mode >= 68% clear canvas, WhatsApp 76px safe zone, and zero button truncation.
"""
import http.server
import json
import os
import re
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SHOTS_DIR = Path(os.environ.get("SHOTS_DIR", str(ROOT / "tmp-shots")))
SHOTS_DIR.mkdir(parents=True, exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, format, *args):
        pass


def start_server():
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    httpd.daemon_threads = True
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def assert_layout_clean(page, label):
    metrics = page.evaluate("""() => {
        const overflow = document.documentElement.scrollWidth - window.innerWidth;
        const btns = Array.from(document.querySelectorAll('button')).filter(b => b.offsetParent !== null);
        const truncated = btns.filter(b => {
            const after = getComputedStyle(b, '::after');
            const tipActive = b.hasAttribute('data-tip') && after.display !== 'none' && after.content && after.content !== 'none';
            if (!tipActive) return b.scrollWidth > b.clientWidth + 2;
            const br = b.getBoundingClientRect();
            return Array.from(b.children).some(ch => ch.getBoundingClientRect().right > br.right + 2);
        }).map(b => b.textContent.trim());
        const canvas = document.getElementById('screen');
        const ctx = canvas.getContext('2d');
        const sample = ctx.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 10, 10).data;
        const nonZero = sample.some(v => v > 0);
        return { overflow, truncated, nonZero, canvasW: canvas.width, canvasH: canvas.height };
    }""")
    assert metrics["overflow"] <= 1, f"[{label}] Horizontal overflow: {metrics['overflow']}"
    assert len(metrics["truncated"]) == 0, f"[{label}] Truncated buttons: {metrics['truncated']}"
    assert metrics["nonZero"], f"[{label}] Canvas appears blank!"


def check_theatre_metrics(page, browser_name, tag):
    m = page.evaluate("""() => {
        const st = document.getElementById('stage').getBoundingClientRect();
        const bar = document.querySelector('.bar').getBoundingClientRect();
        const hud = document.querySelector('.hud').getBoundingClientRect();
        const exitBtn = document.getElementById('btn-theatre-exit').getBoundingClientRect();
        const nextBtn = document.getElementById('btn-next-scene').getBoundingClientRect();
        const sceneInfo = document.getElementById('sceneinfo').getBoundingClientRect();
        return {
            clearRatio: st.height / window.innerHeight,
            barBottom: bar.bottom,
            winH: window.innerHeight,
            hudRight: hud.right,
            exitBtnLeft: exitBtn.left,
            exitVisible: exitBtn.width > 0 && exitBtn.height >= 44,
            waClearNext: window.innerWidth - nextBtn.right,
            waClearInfo: window.innerWidth - sceneInfo.right,
        };
    }""")
    assert m["clearRatio"] >= 0.68, f"[{browser_name}-{tag}] Theatre clearRatio too low: {m}"
    assert m["barBottom"] <= m["winH"] + 1, f"[{browser_name}-{tag}] Theatre bar clipped below viewport: {m}"
    assert m["hudRight"] < m["exitBtnLeft"] - 4, f"[{browser_name}-{tag}] Theatre HUD overlaps exit btn: {m}"
    assert m["exitVisible"], f"[{browser_name}-{tag}] Theatre exit button missing/too small: {m}"
    assert m["waClearNext"] >= 76, f"[{browser_name}-{tag}] Next button inside 76px WA zone: {m}"
    assert m["waClearInfo"] >= 76, f"[{browser_name}-{tag}] SceneInfo inside 76px WA zone: {m}"
    return m


def dbg_url(base_url, qs=""):
    return f"{base_url}?{qs}&debug=1" if qs else f"{base_url}?debug=1"


def main():
    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}/index.html"
    report = {"browsers": {}, "ok": True}

    try:
        with sync_playwright() as p:
            for browser_name in ("chromium", "webkit"):
                browser = getattr(p, browser_name).launch(headless=True)
                context = browser.new_context(viewport={"width": 1440, "height": 900})
                page = context.new_page()

                console_errors = []
                page_errors = []
                failed_reqs = []
                page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e: page_errors.append(str(e)))
                page.on("requestfailed", lambda r: failed_reqs.append(f"{r.url}: {r.failure}"))

                # P2-14: Production bare URL (no ?debug=1) exposes read-only __sim only and NO __film
                page.goto(base_url, wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                prod_api = page.evaluate("""() => ({
                    hasFilm: window.__film !== undefined,
                    hasGetState: typeof (window.__sim && window.__sim.getState) === 'function',
                    hasAnswerQuiz: typeof (window.__sim && window.__sim.answerQuiz) !== 'undefined',
                    hasResetProgress: typeof (window.__sim && window.__sim.resetProgress) !== 'undefined',
                    hasGoTo: typeof (window.__sim && window.__sim.goTo) !== 'undefined',
                    simKeys: window.__sim ? Object.keys(window.__sim).sort() : [],
                })""")
                assert prod_api["hasFilm"] is False, f"[{browser_name}] P2-14 __film exposed in prod: {prod_api}"
                assert prod_api["hasGetState"] is True, f"[{browser_name}] P2-14 read-only getState missing: {prod_api}"
                assert not prod_api["hasAnswerQuiz"] and not prod_api["hasResetProgress"] and not prod_api["hasGoTo"], f"[{browser_name}] P2-14 mutating __sim methods exposed in prod: {prod_api}"

                page.goto(dbg_url(base_url), wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                assert_layout_clean(page, f"{browser_name}-1440x900")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "01_desktop_1440_s0.png"))

                # 1. Verify MAT-029 equal aspect (sx === sy) on all geometric stations (and dynamic S2)
                page.evaluate("() => window.__sim.goTo(2, 1)")
                assert page.evaluate("() => window.__sim.getPlotMetrics().isGeometric") is False
                for si in (1, 2, 6, 7, 8):
                    if si == 2:
                        page.evaluate("() => window.__sim.goTo(2, 3)")
                    else:
                        page.evaluate(f"() => window.__sim.goTo({si}, 0)")
                    pm = page.evaluate("() => window.__sim.getPlotMetrics()")
                    assert pm["hasPlot"] and pm["isGeometric"] and pm["equalAspect"], f"[{browser_name}] MAT-029 failed at s{si}: {pm}"

                # 2. Verify Bug 1 Fix: s2 beat with phase:'q' draws chosen line
                page.evaluate("() => window.__sim.goTo(2, 4)")
                page.locator("#controls button", has_text="B: y = −2x + 4").click()
                s2_state = page.evaluate("() => window.__sim.getState()")
                assert s2_state["st"]["phase"] == "q" and s2_state["st"]["qChoice"] == 2, f"Bug 1 fail: {s2_state}"
                s2_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "Perpendicular" in s2_tele or "垂直" in s2_tele, f"Bug 1 telemetry missing perpendicular: {s2_tele}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "08_desktop_s2_q.png"))

                # 2b. Verify V2.2 S2 Two-Point Form & Perpendicular Through P1 (s2-twopoint) + AUD-V22-003 preset DOM sync
                page.evaluate("() => window.__sim.goTo(2, 5)")
                assert page.evaluate("() => window.__sim.applyPreset('s2-twopoint')") is True
                assert page.locator("#dock-row-3 .dock-pill[data-preset-id='s2-twopoint'].on").count() == 1, "Preset DOM .on missing after applyPreset"
                pm_2pt = page.evaluate("() => window.__sim.getPlotMetrics()")
                assert pm_2pt["equalAspect"] is True, f"[{browser_name}] S2 twopoint equalAspect fail: {pm_2pt}"
                page.evaluate("() => window.__sim.dragPointWorld('P1', -2, -1)")
                s2_2pt_st = page.evaluate("() => window.__sim.getState().st")
                assert s2_2pt_st["x1"] == -2 and s2_2pt_st["y1"] == -1 and s2_2pt_st["activePreset"] == "s2-twopoint", f"S2 P1 drag fail (expected activePreset kept): {s2_2pt_st}"
                assert page.locator("#dock-row-3 .dock-pill[data-preset-id='s2-twopoint'].on").count() == 1, "Row 3 preset .dock-pill.on turned off after S2 P1 drag!"
                assert "P₁(-2,-1)" in page.text_content("#controls"), f"AUD-V22-003 S2 readout did not update: {page.text_content('#controls')}"
                s2_2pt_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "⊥ (P₁):" in s2_2pt_tele and "m =" in s2_2pt_tele, f"S2 twopoint telemetry missing perp/slope: {s2_2pt_tele}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "13_desktop_s2_twopoint.png"))

                # 3. Verify Bug 3 Fix: s3 Garden PiP & a=0 linear guard
                page.evaluate("() => window.__sim.goTo(3, 1)")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "02_desktop_s3_garden_pip.png"))
                page.evaluate("() => window.__sim.goTo(3, 2, { a: 0, h: 2, k: 3 })")
                s3_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "退化" in s3_tele or "Degenerate" in s3_tele, f"Bug 3 a=0 guard missing: {s3_tele}"

                # 4. Verify Bug 6 Fix & V2.2 S4 Cubic (AUD-V22-001) + P drag
                page.evaluate("() => window.__sim.goTo(4, 1)")
                s4_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "P(" in s4_tele and "P′(" in s4_tele, f"Bug 6 P->P' missing: {s4_tele}"
                assert page.evaluate("() => window.__sim.applyPreset('s4-cubic')") is True
                s4_cub_st = page.evaluate("() => window.__sim.getState().st")
                s4_cub_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert s4_cub_st["family"] == "cubic" and s4_cub_st["refX"] == 2, f"AUD-V22-001 s4-cubic state fail: {s4_cub_st}"
                assert "P(2, 2)" in s4_cub_tele, f"AUD-V22-001 s4-cubic telemetry P(2, 2) missing: {s4_cub_tele}"
                page.evaluate("() => window.__sim.dragPointWorld('P', -2, 0)")
                s4_drag_st = page.evaluate("() => window.__sim.getState().st")
                s4_drag_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert abs(s4_drag_st["refX"] + 2) < 1e-6 and s4_drag_st["activePreset"] == "s4-cubic", f"S4 drag P fail (expected activePreset kept): {s4_drag_st}"
                assert "P(-2, -2)" in s4_drag_tele, f"AUD-V22-001 s4 drag telemetry P(-2, -2) missing: {s4_drag_tele}"
                assert page.locator("#dock-row-3 .dock-pill[data-preset-id='s4-cubic'].on").count() == 1, "Row 3 preset .dock-pill.on turned off after S4 P drag!"

                # 4b. Verify V2.2 S5 Exponential Semilog (s5-exp-semilog), panelR clearance (AUD-V22-002) & x=0 Domain Guard
                page.evaluate("() => window.__sim.goTo(5, 0)")
                assert page.evaluate("() => window.__sim.applyPreset('s5-exp-semilog')") is True
                pm_s5 = page.evaluate("() => window.__sim.getPlotMetrics()")
                assert pm_s5["area"]["x"] + pm_s5["area"]["w"] <= 1440 - 376, f"AUD-V22-002 S5 plot intrudes into panelR: {pm_s5['area']}"
                s5_exp_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "k=3, a=2" in s5_exp_tele, f"S5 exp semilog telemetry fail: {s5_exp_tele}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "14_desktop_s5_exp_semilog.png"))
                page.locator("#dock-row-2 .dock-pill[data-mode-id='C']").click()
                s5_guard_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "(0, 3)" in s5_guard_tele and ("定義域保護" in s5_guard_tele or "Domain guard" in s5_guard_tele), f"S5 x=0 domain guard fail: {s5_guard_tele}"

                # 5. Verify Bug 2 Fix & V2.2 S6 Parallel Locus: free drag, BOTH angle bisectors & parallel lines
                page.evaluate("() => window.__sim.goTo(6, 0)")
                page.evaluate("() => window.__sim.dragPointWorld('P', 1.0, 4.0)")
                s6_st = page.evaluate("() => window.__sim.getState().st")
                assert abs(s6_st["px"] - 1.0) < 0.2, f"Bug 2 free drag locked px: {s6_st}"
                page.evaluate("() => window.__sim.goTo(6, 1, { mode: 'angle', px: 2, py: -2 })")
                s6_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "y = x" in s6_tele and ("y = −x" in s6_tele or "y = -x" in s6_tele), f"Bug 2 second bisector missing: {s6_tele}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "03_desktop_s6_angle_bisectors.png"))
                assert page.evaluate("() => window.__sim.applyPreset('s6-parallel')") is True
                pm_par = page.evaluate("() => window.__sim.getPlotMetrics()")
                s6_par_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert pm_par["equalAspect"] is True and "y = 4" in s6_par_tele and "y = 0" in s6_par_tele, f"S6 parallel locus fail: {s6_par_tele}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "15_desktop_s6_parallel_locus.png"))

                # 6. Verify Bug 4 Fix: s7 r^2=0 point circle vs r^2<0 empty locus + drag syncs slider DOM
                page.evaluate("() => window.__sim.goTo(7, 0)")
                page.evaluate("() => window.__sim.applyPreset('s7-point')")
                s7_pt = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "點圓" in s7_pt or "Point Circle" in s7_pt, f"Bug 4 point circle fail: {s7_pt}"
                page.evaluate("() => window.__sim.applyPreset('s7-imag')")
                s7_im = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "虛圓" in s7_im or "No Real" in s7_im, f"Bug 4 imag circle fail: {s7_im}"
                page.evaluate("() => window.__sim.applyPreset('s7-lead2')")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "09_desktop_s7_circle.png"))
                page.evaluate("() => window.__sim.goTo(7, 1)")
                page.evaluate("() => window.__sim.dragPointWorld('line', 0, 5)")
                s7_drag = page.evaluate("() => ({ b: window.__sim.getState().st.lineB, dom: parseFloat(document.querySelector('#controls input[type=range]').value) })")
                assert abs(s7_drag["b"] - s7_drag["dom"]) < 0.1, f"AUD-013 slider desync: {s7_drag}"

                # 7. Verify Bug 5 Fix: s8 obtuse pushes BOTH O & H outside, equilateral disables Euler
                page.evaluate("() => window.__sim.goTo(8, 0)")
                page.evaluate("() => window.__sim.applyPreset('s8-obtuse')")
                s8_obt = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "外心 O 同垂心 H 均在形外" in s8_obt or "BOTH O & H" in s8_obt, f"Bug 5 obtuse O&H fail: {s8_obt}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "04_desktop_s8_obtuse_centres.png"))
                page.evaluate("() => window.__sim.applyPreset('s8-equil')")
                s8_eq = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "等邊" in s8_eq or "Equilateral" in s8_eq, f"Bug 5 equilateral guard fail: {s8_eq}"

                # Capture S9 Finale & verify S9 constellation canvas click-to-jump
                page.evaluate("() => window.__sim.goTo(9, 1)")
                page.wait_for_timeout(80)
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "10_desktop_s9_finale.png"))
                h3 = page.evaluate("() => window.__film.scenes[9]._handles[3]")
                cbox = page.locator("#screen").bounding_box()
                page.mouse.click(cbox["x"] + h3["x"], cbox["y"] + h3["y"])
                page.wait_for_timeout(80)
                assert page.evaluate("() => window.__sim.getState().sceneIdx") == 3, "S9 constellation node 3 click did not jump to S3!"

                # 8. Verify MAT-030 & Footer translation (AUD-R2-005): Language toggle preserves points, scene, beat & updates <html lang> + #footer-text
                page.evaluate("() => window.__sim.goTo(8, 0)")
                page.evaluate("() => window.__sim.applyPreset('s8-obtuse')")
                pre_lang_state = page.evaluate("() => window.__sim.getState()")
                footer_zh = page.text_content("#footer-text")
                assert "Uni+ Education 薈進教育" in footer_zh, f"Footer zh text mismatch: {footer_zh}"
                for bad in ("tai-sura", "github", "一個點嘅旅程.html"):
                    assert bad not in footer_zh.lower(), f"Footer zh leaked {bad}: {footer_zh}"
                page.click("#btn-lang")
                post_lang_state = page.evaluate("() => window.__sim.getState()")
                html_lang = page.evaluate("() => document.documentElement.lang")
                footer_en = page.text_content("#footer-text")
                assert html_lang == "en", f"MAT-030 <html lang> not updated: {html_lang}"
                assert "HKEAA" in footer_en and "Uni+ Education" in footer_en, f"Footer not translated to EN: {footer_en}"
                for bad in ("tai-sura", "github", "一個點嘅旅程.html"):
                    assert bad not in footer_en.lower(), f"Footer en leaked {bad}: {footer_en}"
                assert post_lang_state["sceneIdx"] == pre_lang_state["sceneIdx"]
                assert post_lang_state["beatIdx"] == pre_lang_state["beatIdx"]
                assert abs(post_lang_state["st"]["cx"] - pre_lang_state["st"]["cx"]) < 1e-6
                page.click("#btn-lang")
                assert page.evaluate("() => document.documentElement.lang") == "zh-HK"
                assert "Uni+ Education 薈進教育" in page.text_content("#footer-text")

                # 8b. Verify Speed button cycling & Glossary F/NF filter + station jump
                spd_seq = []
                for _ in range(4):
                    page.click("#btn-speed")
                    spd_seq.append(page.evaluate("() => window.__sim.getState().speed"))
                assert spd_seq == [1.5, 2, 0.5, 1], f"Speed button cycling fail: {spd_seq}"
                assert page.text_content("#btn-speed").strip() == "1×"

                page.click("#btn-glossary")
                assert page.locator("#glossary-modal.open").count() == 1
                all_rows = page.locator("#glossary-modal .paper-list .p-row").count()
                page.locator("#glossary-modal button", has_text="基礎課程 (F)").click()
                f_rows = page.locator("#glossary-modal .paper-list .p-row").count()
                page.locator("#glossary-modal button", has_text="非基礎課程 (NF)").click()
                nf_rows = page.locator("#glossary-modal .paper-list .p-row").count()
                assert all_rows > f_rows > 0 and all_rows > nf_rows > 0, f"Glossary filter counts invalid: all={all_rows}, F={f_rows}, NF={nf_rows}"
                page.locator("#glossary-modal .paper-list .p-row button.seg").first.click()
                assert page.locator("#glossary-modal.open").count() == 0, "Glossary jump did not close modal!"

                # 9. Verify SessionStateStack on Quiz open -> 24 dots -> Escape restore & Quiz Jump -> q3, q5, q9
                page.evaluate("() => window.__sim.goTo(8, 0)")
                page.evaluate("() => window.__sim.applyPreset('s8-obtuse')")
                before_quiz = page.evaluate("() => window.__sim.getState()")
                page.click("#btn-quiz")
                assert page.locator("#quiz-modal.open").count() == 1
                assert page.locator("#quiz-modal .q-dot").count() == 24, f"Expected 24 quiz dots, got {page.locator('#quiz-modal .q-dot').count()}"
                assert page.locator("#quiz-modal .q-explain").count() == 0, "AUD-014 empty q-explain box visible!"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "05_desktop_quiz_modal.png"))
                page.keyboard.press("Escape")
                assert page.locator("#quiz-modal.open").count() == 0
                after_quiz = page.evaluate("() => window.__sim.getState()")
                assert after_quiz["sceneIdx"] == before_quiz["sceneIdx"] and after_quiz["stackDepth"] == 0

                # Test Quiz Jump q3 -> station 3, beat 2, s3-vertex (AUD-003)
                page.click("#btn-quiz")
                page.locator("#quiz-modal .q-dot", has_text=re.compile(r"^3$")).click()
                page.locator("#quiz-modal [data-quiz-action='jump']").click()
                assert page.locator("#quiz-modal.open").count() == 0
                j3 = page.evaluate("() => window.__sim.getState()")
                assert j3["stackDepth"] == 0 and j3["sceneIdx"] == 3 and j3["beatIdx"] == 2 and j3["st"]["phase"] == "vertex", f"AUD-003 q3 jump fail: {j3}"

                # Test Quiz Jump q5 -> station 5, s5-loglog (AUD-003)
                page.click("#btn-quiz")
                page.locator("#quiz-modal .q-dot", has_text=re.compile(r"^5$")).click()
                page.locator("#quiz-modal [data-quiz-action='jump']").click()
                j5 = page.evaluate("() => window.__sim.getState()")
                assert j5["stackDepth"] == 0 and j5["sceneIdx"] == 5 and j5["st"]["sx"] == "log" and j5["st"]["sy"] == "log", f"AUD-003 q5 jump fail: {j5}"

                # Test Quiz Jump q9 -> station 6, s6-parallel
                page.click("#btn-quiz")
                page.locator("#quiz-modal .q-dot", has_text=re.compile(r"^9$")).click()
                page.locator("#quiz-modal [data-quiz-action='jump']").click()
                j9 = page.evaluate("() => window.__sim.getState()")
                assert j9["stackDepth"] == 0 and j9["sceneIdx"] == 6 and j9["st"]["mode"] == "parallel", f"q9 parallel jump fail: {j9}"

                # 10. Verify Responsive Viewports Matrix + Landscape PiP + Mobile Theatre Mode + WhatsApp 76px Safe Zone
                for vw, vh, tag in [
                    (1180, 740, "1180x740"),
                    (768, 1024, "768x1024"),
                    (390, 844, "390x844"),
                    (390, 743, "390x743_iframe"),
                    (844, 390, "844x390_landscape"),
                ]:
                    page.set_viewport_size({"width": vw, "height": vh})
                    page.wait_for_timeout(120)
                    assert_layout_clean(page, f"{browser_name}-{tag}")
                    if vw == 844 and vh == 390:
                        page.evaluate("() => window.__sim.goTo(3, 1)")
                        page.wait_for_timeout(100)
                        assert_layout_clean(page, f"{browser_name}-844x390_s3")
                        stage_bot = page.evaluate("() => document.getElementById('stage').getBoundingClientRect().bottom")
                        assert stage_bot <= 392, f"AUD-V22-007 844x390 stage crosses 390px fold: bottom={stage_bot}"
                        if browser_name == "chromium":
                            page.screenshot(path=str(SHOTS_DIR / "11_landscape_844_s3_garden.png"))

                # Check Mobile 390x844 normal + Theatre Mode (including visible #btn-speed)
                page.set_viewport_size({"width": 390, "height": 844})
                page.evaluate("() => window.__sim.goTo(3, 1)")
                page.wait_for_timeout(120)
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "06_mobile_390_s3_garden.png"))
                page.click("#btn-theatre")
                page.wait_for_timeout(120)
                assert page.locator("#btn-speed").is_visible(), f"[{browser_name}-390x844] #btn-speed hidden in Theatre!"
                theatre_metrics = check_theatre_metrics(page, browser_name, "390x844")
                assert_layout_clean(page, f"{browser_name}-390x844_theatre")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "07_mobile_390_theatre.png"))

                # Also verify 390x743 iframe Theatre Mode
                page.set_viewport_size({"width": 390, "height": 743})
                page.wait_for_timeout(120)
                assert page.locator("#btn-speed").is_visible(), f"[{browser_name}-390x743] #btn-speed hidden in Theatre!"
                check_theatre_metrics(page, browser_name, "390x743")
                assert_layout_clean(page, f"{browser_name}-390x743_theatre")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "12_mobile_390x743_theatre.png"))
                page.keyboard.press("Escape")

                # 11. Verify whitelisted Deep Link + Paused subtitle (AUD-004) + Teacher Mode spoiler hiding (AUD-011) + AUD-V22-004 pure ?preset=
                page.set_viewport_size({"width": 1440, "height": 900})
                page.goto(f"{base_url}?debug=1&lang=en&s=5&preset=s5-exp-semilog&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                assert page.locator('#dock-row-3 .dock-pill[data-preset-id="s5-exp-semilog"].on').count() == 1, "AUD-V22-004 pure ?preset= did not highlight active preset in #dock-row-3!"
                assert "y = 3 · 2<sup>x</sup>" in page.inner_html("#mobile-telemetry") and "log<sub>10</sub>" in page.inner_html("#mobile-telemetry"), f"AUD-V22-004 pure ?preset= left #mobile-telemetry stale: {page.inner_html('#mobile-telemetry')}"

                page.goto(f"{base_url}?debug=1&lang=en&s=8&preset=s8-obtuse&paused=1&teacher=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                dl_state = page.evaluate("() => window.__sim.getState()")
                assert dl_state["lang"] == "en" and dl_state["sceneIdx"] == 8 and dl_state["teacherMode"] is True
                sub_len = page.eval_on_selector("#subtitle", "el => el.textContent.trim().length")
                assert sub_len > 10, f"AUD-004 paused/teacher subtitle truncated: len={sub_len}"
                page.evaluate("() => window.__sim.goTo(4, 1)")
                s4_teacher = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "Goal:" not in s4_teacher and "目標" not in s4_teacher, f"AUD-011 Goal leaked in Teacher Mode: {s4_teacher}"

                # 11b. Verify localStorage persistence across reload & #btn-quiz-reset-progress
                page.set_viewport_size({"width": 1440, "height": 900})
                page.goto(dbg_url(base_url), wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.evaluate("() => { window.__sim.openQuiz(); window.__sim.answerQuiz(0); window.__sim.closeQuiz(true); }")
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                persisted = page.evaluate("() => window.__sim.getState()")
                assert persisted["quizAnswers"][0] == 0, f"localStorage quizAnswers did not persist across reload: {persisted['quizAnswers']}"
                assert persisted["mastery"]["s0"] != "unvisited", f"localStorage mastery did not persist: {persisted['mastery']}"
                page.click("#btn-quiz")
                page.click("#btn-quiz-reset-progress")
                after_reset = page.evaluate("() => window.__sim.getState()")
                assert all(a is None for a in after_reset["quizAnswers"]), f"Reset progress failed in memory: {after_reset['quizAnswers']}"
                page.click("#btn-quiz-close")
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                post_reset_reload = page.evaluate("() => window.__sim.getState()")
                assert post_reset_reload["quizAnswers"][0] is None, f"Reset progress did not clear localStorage: {post_reset_reload['quizAnswers']}"

                # 11c. Verify V2.3 Features (S8 O/I/G/H constructions, S7 tangent square, Deep Link speed/base, Quiz diagnostics/retry-wrong, Voice, Shortcuts, Share/iframe)
                page.set_viewport_size({"width": 1440, "height": 900})
                page.goto(f"{base_url}?debug=1&lang=zh&s=8&preset=s8-obtuse&phase=construct&active=H&constrStep=5&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                dl8 = page.evaluate("() => window.__sim.getState()")
                assert dl8["sceneIdx"] == 8 and dl8["st"]["phase"] == "construct" and dl8["st"]["active"] == "H" and dl8["st"]["constrStep"] == 5, f"S8 construct H Deep Link fail: {dl8}"
                assert page.evaluate("() => window.__sim.getPlotMetrics().equalAspect") is True
                page.locator("#controls button.btn", has_text=re.compile(r"^▶$")).click()
                page.wait_for_timeout(80)
                assert page.evaluate("() => window.__sim.getState().st.constrStep") == 6
                assert page.evaluate("() => window.scrollY") == 0, "AUD-V23-003 page scrolled after clicking ▶ in S8 construct!"
                assert_layout_clean(page, f"{browser_name}-s8-construct-H")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "16_desktop_s8_construct_H.png"))

                page.locator("#controls button.btn", has_text="內心 I").click()
                page.locator("#controls button.btn", has_text=re.compile(r"^▶$")).click()
                page.wait_for_timeout(80)
                dl8_i = page.evaluate("() => window.__sim.getState()")
                assert dl8_i["st"]["active"] == "I" and dl8_i["st"]["constrStep"] == 7, f"S8 construct I switch fail: {dl8_i}"
                assert page.evaluate("() => window.scrollY") == 0, "AUD-V23-003 page scrolled in S8 construct I!"
                assert_layout_clean(page, f"{browser_name}-s8-construct-I")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "17_desktop_s8_construct_I.png"))

                page.goto(f"{base_url}?debug=1&lang=zh&s=7&b=1&preset=s7-vert-tangent&lineKind=vertical&xVert=5&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                dl7 = page.evaluate("() => window.__sim.getState()")
                assert dl7["sceneIdx"] == 7 and dl7["st"]["lineKind"] == "vertical" and dl7["st"]["xVert"] == 5
                assert page.evaluate("() => window.__sim.getPlotMetrics().equalAspect") is True
                assert page.evaluate("() => document.querySelector('.bar').getBoundingClientRect().bottom <= window.innerHeight + 1"), "AUD-V23-003 desktop S7 control bar clipped below fold!"
                assert_layout_clean(page, f"{browser_name}-s7-vert-tangent")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "18_desktop_s7_tangent_perp.png"))

                page.goto(f"{base_url}?debug=1&s=5&preset=s5-base2&base=2&speed=1.5&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                dl5 = page.evaluate("() => window.__sim.getState()")
                assert dl5["sceneIdx"] == 5 and dl5["st"]["base"] == 2 and dl5["speed"] == 1.5, f"S5 base/speed Deep Link fail: {dl5}"
                assert page.text_content("#btn-speed").strip() == "1.5×"

                page.goto(dbg_url(base_url), wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.click("#btn-quiz")
                page.click("#btn-quiz-reset-progress")
                page.locator("#quiz-modal .q-opts .q-opt").nth(1).click()  # q1 pick only
                assert page.locator("#quiz-modal .q-explain").count() == 0, "Two-step MC revealed answer before clicking Check!"
                page.click("#btn-quiz-check")
                assert page.locator("#quiz-modal .q-explain").count() == 1
                assert page.locator("#quiz-modal .q-marking li").count() >= 1, "Marking points missing after answering q1!"
                page.click("#btn-quiz-retry-one")
                assert page.locator("#quiz-modal .q-explain").count() == 0, "#btn-quiz-retry-one did not hide explanation!"
                assert page.evaluate("() => window.__sim.getState().quizAnswers[0]") is None, "#btn-quiz-retry-one did not clear q1!"
                page.locator("#quiz-modal .q-opts .q-opt").nth(1).click()  # q1 correct again
                page.click("#btn-quiz-check")
                assert page.locator("#quiz-modal .q-explain").count() == 1
                page.locator("#quiz-modal .q-nav button", has_text=re.compile(r"^→$")).click()
                page.locator("#quiz-modal .q-opts .q-opt").nth(0).click()  # q2 wrong pick
                assert page.locator("#quiz-modal .q-explain").count() == 0
                page.click("#btn-quiz-check")
                assert page.locator("#quiz-modal .q-dot.ok").count() == 1 and page.locator("#quiz-modal .q-dot.bad").count() == 1
                page.locator("#quiz-modal [data-quiz-filter='wrong']").click()
                assert page.locator("#quiz-modal .q-dot").count() == 1, "Mistakes filter should show 1 dot!"
                page.click("#btn-quiz-report")
                assert page.locator("#quiz-modal .q-report-grid .q-stat").count() == 3
                assert page.locator("#quiz-modal .q-st-list .q-st-row").count() >= 5
                rep_txt = page.text_content("#quiz-modal .q-report-grid")
                assert "done" not in rep_txt and "已完成" in rep_txt, f"AUD-V23-005 zh report leaked English 'done': {rep_txt}"
                assert_layout_clean(page, f"{browser_name}-quiz-report")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "19_desktop_quiz_report.png"))
                page.click("#btn-quiz-retry-wrong")
                after_retry = page.evaluate("() => window.__sim.getState()")
                assert after_retry["quizAnswers"][0] == 1 and after_retry["quizAnswers"][1] is None, f"Retry Mistakes partial clear fail: {after_retry['quizAnswers']}"
                # AUD-V23-001: Answering retried Q2 inside todo filter keeps feedback & markingPoints visible
                page.locator("#quiz-modal .q-opts .q-opt").nth(1).click()
                assert page.locator("#quiz-modal .q-explain").count() == 0
                page.click("#btn-quiz-check")
                assert page.locator("#quiz-modal .q-dot.cur").text_content().strip() == "2", "AUD-V23-001 jumped away after answering retried Q2!"
                assert page.locator("#quiz-modal .q-explain").count() == 1 and page.locator("#quiz-modal .q-marking li").count() >= 1
                page.click("#btn-quiz-close")
                assert page.evaluate("() => window.__sim.getState().stackDepth") == 0

                # Voice toggle via #btn-tour + V2.5 3-track Audio-Master (tour_zh / tutor_zh / tour_en) + Keyboard shortcuts even while button focused (AUD-V23-002)
                page.wait_for_function("() => { const a = window.__sim.getState().audioState; return a && a.manifestLoaded === true && a.trackCount === 30; }", timeout=10000)
                page.click("#btn-tour")
                assert page.locator("#tour-bar").is_visible()
                assert page.get_attribute("#btn-voice", "aria-pressed") == "true"
                assert page.evaluate("() => window.__sim.getState().tourMode") is True
                assert page.evaluate("() => window.__sim.getState().voiceOn") is True
                page.wait_for_function("() => { const a = window.__sim.getState().audioState; return a && a.trackId === 'tour_zh_00_s0' && a.channel === 'tour' && a.cachedCount >= 1 && ['READY','PLAYING','PAUSED','COMPLETED'].includes(a.state); }", timeout=10000)

                # Open stick-figure tutor tip -> switches mutually exclusively to tutor_zh (Male)
                page.keyboard.press("KeyH")
                page.wait_for_function("() => { const a = window.__sim.getState().audioState; return a && a.trackId === 'tutor_zh_00_s0' && a.channel === 'tutor' && a.cachedCount >= 2 && ['READY','PLAYING','PAUSED','COMPLETED'].includes(a.state); }", timeout=10000)

                # Switch language to English -> switches to tour_en (English_WiseScholar)
                page.click("#btn-lang")
                assert page.evaluate("() => document.documentElement.lang") == "en"
                assert "Voice: ON" in (page.get_attribute("#btn-voice", "data-tip") or "")
                page.wait_for_function("() => { const a = window.__sim.getState().audioState; return a && a.trackId === 'tour_en_00_s0' && a.channel === 'tour' && a.voiceId === 'English_WiseScholar' && a.cachedCount >= 3 && ['READY','PLAYING','PAUSED','COMPLETED'].includes(a.state); }", timeout=10000)

                # Restore Chinese and turn voice OFF + exit tour cleanly
                page.keyboard.press("KeyL")
                assert page.evaluate("() => document.documentElement.lang") == "zh-HK"
                page.wait_for_function("() => { const a = window.__sim.getState().audioState; return a && a.trackId === 'tour_zh_00_s0' && a.channel === 'tour' && ['READY','PLAYING','PAUSED','COMPLETED'].includes(a.state); }", timeout=10000)
                page.click("#btn-voice")
                assert page.get_attribute("#btn-voice", "aria-pressed") == "false"
                st_voff = page.evaluate("() => window.__sim.getState()")
                assert st_voff["voiceOn"] is False and st_voff["audioState"]["channel"] == "none", f"Voice OFF did not stop audio: {st_voff}"
                page.click("#btn-tour-exit")
                assert page.locator("#tour-bar").is_hidden()
                assert page.evaluate("() => window.__sim.getState().tourMode") is False
                assert page.evaluate("() => window.__sim.getState().stackDepth") == 0
                page.keyboard.press("Escape")
                assert page.evaluate("() => window.__sim.getState().tutorState.bubbleLevel") == 0
                page.keyboard.press("Digit3")
                page.keyboard.press("KeyT")
                st_sc = page.evaluate("() => window.__sim.getState()")
                assert st_sc["sceneIdx"] == 3 and st_sc["teacherMode"] is True, f"Keyboard shortcut fail with focused button: {st_sc}"
                page.keyboard.press("KeyT")

                # Verify Share/Embed UI and GitHub/repo/baseline references are completely removed
                assert page.locator("#btn-share").count() == 0, f"[{browser_name}] #btn-share should be removed!"
                assert page.locator("#share-modal").count() == 0, f"[{browser_name}] #share-modal should be removed!"
                assert page.locator("#share-embed-box").count() == 0, f"[{browser_name}] #share-embed-box should be removed!"
                html_lower = page.content().lower()
                for forbidden in ("tai-sura", "github.io", "github.com", "squarespace", "一個點嘅旅程.html", "分享／嵌入", "share / embed"):
                    assert forbidden not in html_lower, f"[{browser_name}] Forbidden public string leaked: {forbidden}"

                # 11d. Verify V2.4 Interactive Stick-Figure Tutor, ?tutor=0 Deep Link, Canvas Hits, KeyH/Escape & Captures
                page.goto(f"{base_url}?debug=1&s=3&preset=s3-domain&tutor=0&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                t0_st = page.evaluate("() => window.__sim.getState()")
                assert t0_st["tutorEnabled"] is False, f"?tutor=0 failed: {t0_st}"
                assert page.get_attribute("#btn-tutor", "aria-pressed") == "false"

                page.click("#btn-tutor")
                assert page.get_attribute("#btn-tutor", "aria-pressed") == "true"
                page.wait_for_timeout(550)
                t1_cue = page.evaluate("() => window.__sim.getTutorCue()")
                assert t1_cue["cueId"] == "s3-garden-oob" and t1_cue["trap"] is True and t1_cue["mood"] == "warn", f"Unexpected S3 trap cue: {t1_cue}"

                # Real canvas pointer click on live stickman hitbox -> level 1, click inside live bubble -> level 2, Escape -> 0
                cbox = page.locator("#screen").bounding_box()
                assert cbox is not None
                t_st_hit = page.evaluate("() => window.__sim.getState().tutorState")
                hb = t_st_hit["hitBox"]
                assert hb is not None, f"Missing live hitBox: {t_st_hit}"
                page.mouse.click(cbox["x"] + hb["x"] + hb["w"] / 2, cbox["y"] + hb["y"] + hb["h"] / 2)
                page.wait_for_timeout(120)
                assert page.evaluate("() => window.__sim.getState().tutorState.bubbleLevel") == 1, "Canvas click on tutor did not open bubble!"
                assert_layout_clean(page, f"{browser_name}-tutor-trap-s3")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "21_desktop_tutor_trap_s3.png"))
                t_st_bub = page.evaluate("() => window.__sim.getState().tutorState")
                bb = t_st_bub["bubbleBox"]
                assert bb is not None, f"Missing live bubbleBox: {t_st_bub}"
                page.mouse.click(cbox["x"] + bb["x"] + bb["w"] / 2, cbox["y"] + bb["y"] + bb["h"] / 2)
                page.wait_for_timeout(120)
                assert page.evaluate("() => window.__sim.getState().tutorState.bubbleLevel") == 2, "Canvas click inside bubble did not cycle to tip 2!"
                page.keyboard.press("KeyL")
                assert page.evaluate("() => document.documentElement.lang") == "en"
                assert "Tutor: ON" in page.text_content("#btn-tutor")
                page.keyboard.press("KeyL")
                assert page.evaluate("() => document.documentElement.lang") == "zh-HK"
                page.keyboard.press("Escape")
                assert page.evaluate("() => window.__sim.getState().tutorState.bubbleLevel") == 0

                # Verify cross-station eureka timer reset on goTo/startScene
                page.evaluate("() => window.__sim.applyPreset('s3-max')")
                page.wait_for_timeout(80)
                page.evaluate("() => window.__sim.goTo(0, 0)")
                page.wait_for_timeout(80)
                assert page.evaluate("() => window.__sim.getState().tutorState.mood") != "eureka", "Eureka mood leaked across startScene!"

                page.goto(f"{base_url}?debug=1&lang=zh&s=7&b=1&preset=s7-vert-tangent&lineKind=vertical&xVert=5&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.keyboard.press("KeyH")
                page.wait_for_timeout(150)
                s7_st = page.evaluate("() => window.__sim.getState()")
                assert s7_st["tutorState"]["mood"] == "eureka" and s7_st["tutorState"]["bubbleLevel"] == 1, f"S7 eureka tutor mismatch: {s7_st}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "22_desktop_tutor_eureka_s7.png"))

                page.goto(f"{base_url}?debug=1&lang=zh&s=8&preset=s8-obtuse&teacher=1&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                snap8 = page.evaluate("() => window.__sim.clickTutor()")
                page.wait_for_timeout(150)
                assert snap8["bubbleLevel"] == 1 and snap8["trap"] is True, f"Teacher S8 prompt card mismatch: {snap8}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "23_desktop_tutor_teacher_s8.png"))

                page.set_viewport_size({"width": 390, "height": 844})
                page.goto(f"{base_url}?debug=1&lang=zh&s=3&preset=s3-domain&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.keyboard.press("KeyH")
                page.wait_for_timeout(150)
                assert page.evaluate("() => window.__sim.getState().tutorState.bubbleLevel") == 1
                assert_layout_clean(page, f"{browser_name}-mobile-tutor-390")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "24_mobile_tutor_390.png"))
                page.click("#btn-theatre")
                page.wait_for_timeout(120)
                assert page.evaluate("() => window.__sim.getState().tutorState.bubbleLevel") == 0, "Theatre mode must collapse tutor bubble!"
                check_theatre_metrics(page, browser_name, "390x844-tutor-theatre")

                # 11e. Verify V2.6 Lab Dock (3 non-merging rows), Continuous Loop, Tour Restore, F/NF Filter, Info Toggle, S7 Δ=0 & S8 stepLocked
                for vw, vh, tag in [(1440, 900, "v26-1440x900"), (1920, 1080, "v26-1920x1080")]:
                    page.set_viewport_size({"width": vw, "height": vh})
                    page.goto(dbg_url(base_url), wait_until="domcontentloaded")
                    page.wait_for_function("() => window.__ready === true", timeout=10000)
                    dock_m = page.evaluate("""() => {
                        const r1 = document.getElementById('dock-row-1').getBoundingClientRect();
                        const r2 = document.getElementById('dock-row-2').getBoundingClientRect();
                        const r3 = document.getElementById('dock-row-3').getBoundingClientRect();
                        const dock = document.getElementById('lab-dock').getBoundingClientRect();
                        return {
                            row1Bottom: r1.bottom, row2Top: r2.top, row2Bottom: r2.bottom, row3Top: r3.top,
                            dockBottom: dock.bottom, winH: window.innerHeight,
                            r1Pills: document.querySelectorAll('#dock-pills-1 .dock-pill').length,
                            tourHidden: document.getElementById('tour-bar').hidden,
                        };
                    }""")
                    assert dock_m["r1Pills"] == 10, f"[{tag}] Expected 10 stations in Row 1: {dock_m}"
                    assert dock_m["tourHidden"] is True, f"[{tag}] #tour-bar should be hidden in Lab Mode"
                    assert dock_m["row1Bottom"] <= dock_m["row2Top"] + 1 and dock_m["row2Bottom"] <= dock_m["row3Top"] + 1, f"[{tag}] 3 dock rows merged or overlapping: {dock_m}"
                    if vw == 1440:
                        assert dock_m["dockBottom"] <= dock_m["winH"] + 2, f"[{tag}] #lab-dock clipped below 900px fold: {dock_m}"
                    assert_layout_clean(page, f"{browser_name}-{tag}")

                # Continuous Loop on s0 without auto-switching stations or overwriting rateA slider
                page.set_viewport_size({"width": 1440, "height": 900})
                page.goto(f"{base_url}?debug=1&debug=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.evaluate("""() => {
                    const sliders = Array.from(document.querySelectorAll('#controls label.slider'));
                    const sRateA = sliders.find(c => c.textContent.includes('Plan A'));
                    const inp = sRateA.querySelector('input[type="range"]');
                    inp.value = '140';
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                }""")
                for _ in range(5):
                    page.evaluate("() => window.__film.tick(4.5)")
                loop_st = page.evaluate("() => window.__sim.getState()")
                assert loop_st["tourMode"] is False and loop_st["sceneIdx"] == 0, f"Continuous loop switched away from s0: {loop_st}"
                assert loop_st["loopCount"] >= 2, f"Expected loopCount >= 2 after 22.5s: {loop_st['loopCount']}"
                assert loop_st["st"]["rateA"] == 140, f"Continuous loop overwrote user rateA=140: {loop_st['st']}"

                # Tour Mode SessionStateStack save/restore preserves user station & sliders
                page.click("#btn-tour")
                assert page.evaluate("() => window.__sim.getState().tourMode") is True
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='2']").click()
                assert page.evaluate("() => window.__sim.getState().sceneIdx") == 2
                page.click("#btn-tour-exit")
                restored_st = page.evaluate("() => window.__sim.getState()")
                assert restored_st["tourMode"] is False and restored_st["sceneIdx"] == 0 and restored_st["st"]["rateA"] == 140, f"Tour exit failed to restore Lab s0/rateA=140: {restored_st}"

                # Perspective filter (F / NF / all) — Option 3A strict auto-jump + disabled pills
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='1']").click()
                page.evaluate("""() => {
                    const sliders = Array.from(document.querySelectorAll('#controls label.slider'));
                    const c1Ctrl = sliders.find(c => c.textContent.includes('c₁'));
                    const inp = c1Ctrl.querySelector('input[type="range"]');
                    inp.value = '4';
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                }""")
                page.click("#btn-view-nf")
                f_m = page.evaluate("""() => ({
                    pills: document.querySelectorAll('#dock-pills-1 .dock-pill').length,
                    dimmed: document.querySelectorAll('#dock-pills-1 .dock-pill.dimmed').length,
                    disabled: document.querySelectorAll('#dock-pills-1 .dock-pill:disabled').length,
                    st: window.__sim.getState()
                })""")
                assert f_m["pills"] == 10 and f_m["dimmed"] == 4 and f_m["disabled"] == 4 and f_m["st"]["sceneIdx"] == 4, f"NF strict filter failed: {f_m}"
                page.click("#btn-view-f")
                f_f = page.evaluate("""() => ({
                    dimmed: document.querySelectorAll('#dock-pills-1 .dock-pill.dimmed').length,
                    disabled: document.querySelectorAll('#dock-pills-1 .dock-pill:disabled').length,
                    sceneIdx: window.__sim.getState().sceneIdx
                })""")
                assert f_f["dimmed"] == 5 and f_f["disabled"] == 5 and f_f["sceneIdx"] == 0, f"F strict filter failed: {f_f}"
                page.click("#btn-view-all")
                assert page.locator("#dock-pills-1 .dock-pill.dimmed").count() == 0
                assert page.locator("#dock-pills-1 .dock-pill:disabled").count() == 0

                # Row 2 Info Box Layer Toggle
                page.click("#btn-layer-info")
                assert page.evaluate("() => window.__sim.getState().showInfo") is False and page.get_attribute("#btn-layer-info", "aria-pressed") == "false"
                page.click("#btn-layer-info")
                assert page.evaluate("() => window.__sim.getState().showInfo") is True and page.get_attribute("#btn-layer-info", "aria-pressed") == "true"

                # Station 7 Free m Slider + Analytic Tangent Δ=0 button
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='7']").click()
                page.locator("#dock-row-2 .dock-pill[data-mode-id='B']").click()
                page.evaluate("""() => {
                    const sliders = Array.from(document.querySelectorAll('#controls label.slider'));
                    const mCtrl = sliders.find(c => c.textContent.includes('m ('));
                    const inp = mCtrl.querySelector('input[type="range"]');
                    inp.value = '0.75';
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                }""")
                page.locator("#controls button", has_text=re.compile(r"相切|Tangent")).click()
                page.wait_for_timeout(80)
                s7_tan = page.evaluate("() => ({ st: window.__sim.getState().st, tele: window.__sim.getTelemetry().map(x => x.t).join(' | ') })")
                assert abs(s7_tan["st"]["lineM"] - 0.75) < 1e-6 and ("相切" in s7_tan["tele"] or "Tangent" in s7_tan["tele"]), f"S7 analytic tangent failed: {s7_tan}"
                assert_layout_clean(page, f"{browser_name}-v26-s7-tangent")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "25_desktop_v26_dock_s7_tangent.png"))

                # Station 8 Construction Loop Auto-Step + Manual stepLocked + Replay Unlock
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='8']").click()
                page.locator("#dock-row-2 .dock-pill[data-mode-id='B']").click()
                page.evaluate("() => window.__film.tick(3.5)")
                s8_auto = page.evaluate("() => window.__sim.getState().st")
                assert s8_auto["constrStep"] > 1 and s8_auto["stepLocked"] is False, f"S8 loop auto-step failed: {s8_auto}"
                page.locator("#controls button.btn", has_text=re.compile(r"^▶$")).click()
                locked_step = page.evaluate("() => window.__sim.getState().st.constrStep")
                assert page.evaluate("() => window.__sim.getState().st.stepLocked") is True
                page.evaluate("() => window.__film.tick(3.0)")
                assert page.evaluate("() => window.__sim.getState().st.constrStep") == locked_step, "Locked constrStep overwritten by loop!"
                page.click("#btn-replay")
                s8_rep = page.evaluate("() => window.__sim.getState().st")
                assert s8_rep["stepLocked"] is False and s8_rep["constrStep"] == 1, f"Replay did not reset S8 step lock: {s8_rep}"

                # Mobile 390x844 V2.6 3-Row Dock Check
                page.set_viewport_size({"width": 390, "height": 844})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.wait_for_timeout(180)
                mob_dock = page.evaluate("""() => {
                    const r1 = document.getElementById('dock-row-1').getBoundingClientRect();
                    const r2 = document.getElementById('dock-row-2').getBoundingClientRect();
                    const r3 = document.getElementById('dock-row-3').getBoundingClientRect();
                    return { r1h: r1.height, r2h: r2.height, r3h: r3.height, r1b: r1.bottom, r2t: r2.top, r2b: r2.bottom, r3t: r3.top };
                }""")
                assert mob_dock["r1b"] <= mob_dock["r2t"] + 1 and mob_dock["r2b"] <= mob_dock["r3t"] + 1, f"Mobile 3-row dock merged: {mob_dock}"
                assert_layout_clean(page, f"{browser_name}-v26-mobile-390-dock")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "26_mobile_390_v26_dock.png"))

                # 11f. V2.7 Audit Fixes Verification
                page.set_viewport_size({"width": 1280, "height": 800})
                page.wait_for_timeout(150)

                # Verify clean #sceneinfo format without duplicate station number
                s_info = page.inner_text("#sceneinfo")
                assert "／10 站" in s_info and s_info.startswith("第 "), f"[{browser_name}] Unexpected #sceneinfo format: {s_info}"

                # Verify all 10 stations Row 3 presets have zero Pn prefixes
                for s_i in range(10):
                    page.locator(f"#dock-pills-1 .dock-pill[data-scene-idx='{s_i}']").click()
                    page.wait_for_timeout(60)
                    p_labels = page.evaluate("""() => Array.from(document.querySelectorAll('#dock-pills-3 .dock-pill')).map(el => el.textContent.trim())""")
                    assert 3 <= len(p_labels) <= 9, f"[{browser_name}] Station {s_i} preset count invalid: {p_labels}"
                    for lbl in p_labels:
                        assert re.search(r"\bP[1-8]\b", lbl) is None, f"[{browser_name}] Station {s_i} leaked Pn prefix: {lbl}"

                # Circle station (S7) SSOT subtitle transitions
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='7']").click()
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-std']").click()
                page.wait_for_timeout(80)
                sub_std = page.inner_text("#subtitle")
                assert "(3, 4)" in sub_std and "5" in sub_std, f"[{browser_name}] s7-std subtitle mismatch: {sub_std}"

                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-lead2']").click()
                page.wait_for_timeout(100)
                sub_lead2 = page.inner_text("#subtitle")
                assert "(2, -3)" in sub_lead2 and "4.24" in sub_lead2 and "(3, 4)" not in sub_lead2, f"[{browser_name}] s7-lead2 stale/wrong subtitle: {sub_lead2}"
                assert_layout_clean(page, f"{browser_name}-v27-s7-lead2")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "27_desktop_v27_s7_lead2.png"))

                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-point']").click()
                page.wait_for_timeout(80)
                sub_pt = page.inner_text("#subtitle")
                assert "點圓" in sub_pt and "r² = 0" in sub_pt, f"[{browser_name}] s7-point subtitle mismatch: {sub_pt}"

                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-imag']").click()
                page.wait_for_timeout(80)
                sub_imag = page.inner_text("#subtitle")
                assert "虛圓" in sub_imag and "< 0" in sub_imag, f"[{browser_name}] s7-imag subtitle mismatch: {sub_imag}"

                # Teacher Mode hides answers in #subtitle and restores on toggle off
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-std']").click()
                page.click("#btn-teacher")
                page.wait_for_timeout(80)
                sub_teacher = page.inner_text("#subtitle")
                assert "課堂提問" in sub_teacher and "(3, 4)" not in sub_teacher and "4.24" not in sub_teacher, f"[{browser_name}] Teacher Mode leaked answers: {sub_teacher}"
                page.click("#btn-teacher")
                page.wait_for_timeout(80)
                sub_restored = page.inner_text("#subtitle")
                assert "(3, 4)" in sub_restored, f"[{browser_name}] Teacher Mode OFF did not restore s7-std subtitle: {sub_restored}"

                # Locus station (S6) SSOT subtitle transitions + Canvas Accessibility
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-circle']").click()
                page.wait_for_timeout(100)
                sub_s6c = page.inner_text("#subtitle")
                assert "x² + y² = 9" in sub_s6c and "PA = PB" not in sub_s6c, f"[{browser_name}] s6-circle subtitle mismatch: {sub_s6c}"
                assert_layout_clean(page, f"{browser_name}-v27-s6-circle")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "28_desktop_v27_s6_circle.png"))

                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-parallel']").click()
                page.wait_for_timeout(100)
                sub_s6p = page.inner_text("#subtitle")
                assert "y = 4" in sub_s6p and "y = 0" in sub_s6p and "PA = PB" not in sub_s6p, f"[{browser_name}] s6-parallel subtitle mismatch: {sub_s6p}"

                canvas_a11y = page.evaluate("""() => {
                    const c = document.getElementById('screen');
                    const sr = document.getElementById('sr-canvas-summary');
                    return {
                        role: c.getAttribute('role'),
                        ariaLabel: c.getAttribute('aria-label') || '',
                        ariaDesc: c.getAttribute('aria-describedby') || '',
                        srText: sr ? sr.textContent.trim() : '',
                    };
                }""")
                assert canvas_a11y["role"] == "img" and canvas_a11y["ariaDesc"] == "sr-canvas-summary", f"[{browser_name}] Bad canvas a11y attrs: {canvas_a11y}"
                assert "軌跡" in canvas_a11y["ariaLabel"] and "y = 4" in canvas_a11y["srText"], f"[{browser_name}] Canvas a11y stale: {canvas_a11y}"

                # EN Glossary / Honest Exam Index badges (no CJK in .p-refs)
                page.click("#btn-lang")
                page.click("#btn-glossary")
                page.wait_for_timeout(120)
                gl_check = page.evaluate("""() => {
                    const m = document.getElementById('glossary-modal');
                    const verified = Array.from(m.querySelectorAll('.p-status.verified')).map(x => x.textContent.trim());
                    const pending = Array.from(m.querySelectorAll('.p-status.pending')).map(x => x.textContent.trim());
                    const refs = Array.from(m.querySelectorAll('.p-refs')).map(x => x.textContent.trim());
                    return { text: m.innerText, verified, pending, refs };
                }""")
                assert "Centroid (divides each median 2:1)" in gl_check["text"], f"[{browser_name}] Missing aligned EN Centroid in glossary"
                assert len(gl_check["verified"]) == 8 and "Verified Papers" in gl_check["verified"][0], f"[{browser_name}] Bad verified badge: {gl_check['verified']}"
                assert len(gl_check["pending"]) == 0, f"[{browser_name}] Unexpected pending badges: {gl_check['pending']}"
                for rtxt in gl_check["refs"]:
                    assert re.search(r"[\u4e00-\u9fff]", rtxt) is None, f"[{browser_name}] CJK leaked into EN .p-refs: {rtxt}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "29_desktop_v27_glossary_en.png"))
                page.click("#btn-glossary-close")
                page.click("#btn-lang")

                # Deep-link ?scene= / ?station= aliases and live hashchange without reload
                page.goto(f"{base_url}?debug=1&scene=s3", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                assert page.evaluate("() => window.__sim.getState().sceneIdx") == 3, f"[{browser_name}] ?scene=s3 failed"

                page.goto(f"{base_url}?debug=1&station=6", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                assert page.evaluate("() => window.__sim.getState().sceneIdx") == 6, f"[{browser_name}] ?station=6 failed"

                page.evaluate("() => { window.location.hash = '#s8'; }")
                page.wait_for_function("() => window.__sim.getState().sceneIdx === 8", timeout=5000)
                s8_aria = page.get_attribute("#screen", "aria-label") or ""
                assert "四心" in s8_aria, f"[{browser_name}] Live #s8 hash did not update canvas aria-label: {s8_aria}"

                page.evaluate("() => { window.location.hash = '#s4b2'; }")
                page.wait_for_function("() => { const s = window.__sim.getState(); return s.sceneIdx === 4 && s.beatIdx === 2 && s.playing === false; }", timeout=5000)

                # 11g. V2.8 Option A — Full 6-Type HKDSE Locus, Cross-Topic Circle/Centres, Quiz Hints & Glossary Quick-Ref
                page.set_viewport_size({"width": 1280, "height": 800})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.wait_for_timeout(100)
                assert page.locator("#dock-pills-2 .dock-pill[data-mode-id]").count() == 7, f"[{browser_name}] S6 expected 7 modes A-G"

                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-diameter']").click()
                page.wait_for_timeout(100)
                sub_diam = page.inner_text("#subtitle")
                tele_diam = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                pm_diam = page.evaluate("() => window.__sim.getPlotMetrics()")
                assert "∠APB = 90°" in sub_diam and "剔除" in sub_diam and pm_diam["equalAspect"] is True, f"[{browser_name}] s6-diameter failed: {sub_diam}"
                assert "∠APB" in tele_diam, f"[{browser_name}] s6-diameter telemetry fail: {tele_diam}"
                assert_layout_clean(page, f"{browser_name}-v28-s6-diameter")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "30_desktop_v28_s6_diameter.png"))

                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-midline']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.dragPointWorld('P', 2.0, 3.0)")
                page.wait_for_timeout(60)
                st_mid = page.evaluate("() => window.__sim.getState().st")
                assert len(st_mid["trail"]) >= 1, f"[{browser_name}] s6-midline drag did not record trail: {st_mid}"
                page.click("#btn-locus-method")
                assert page.evaluate("() => window.__sim.getState().st.locusMethod") == "dist"
                page.click("#btn-locus-method")
                assert_layout_clean(page, f"{browser_name}-v28-s6-midline")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "31_desktop_v28_s6_midline_2018.png"))

                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-parabola']").click()
                page.wait_for_timeout(100)
                sub_para = page.inner_text("#subtitle")
                assert "拋物線" in sub_para and "(x − 3)²" in sub_para, f"[{browser_name}] s6-parabola fail: {sub_para}"
                assert_layout_clean(page, f"{browser_name}-v28-s6-parabola")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "32_desktop_v28_s6_parabola.png"))

                # Teacher Mode hides S6 Full Locus initially, then reveal toggles on
                page.click("#btn-teacher")
                page.wait_for_timeout(80)
                assert page.evaluate("() => window.__sim.getState().st.teacherShowLocus") is False
                page.click("#btn-locus-reveal")
                assert page.evaluate("() => window.__sim.getState().st.teacherShowLocus") is True
                page.click("#btn-teacher")

                # S7 Mode D Cross-Topic Presets
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='7']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-chord-2017']").click()
                page.wait_for_timeout(100)
                sub_c2017 = page.inner_text("#subtitle")
                assert "2017" in sub_c2017 and "G(3, 2)" in sub_c2017, f"[{browser_name}] s7-chord-2017 fail: {sub_c2017}"

                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-tangent-2024']").click()
                page.wait_for_timeout(100)
                tele_t2024 = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                pm_t2024 = page.evaluate("() => window.__sim.getPlotMetrics()")
                assert "102.1" in tele_t2024 and "> 100" in tele_t2024 and pm_t2024["equalAspect"] is True, f"[{browser_name}] s7-tangent-2024 fail: {tele_t2024}"
                assert_layout_clean(page, f"{browser_name}-v28-s7-tangent-2024")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "33_desktop_v28_s7_tangent_2024.png"))

                # S8 2019 Incentre Preset & S9 R5 Route
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='8']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s8-2019-incentre']").click()
                page.wait_for_timeout(100)
                tele_s8 = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "8x − y − 60 = 0" in tele_s8 and "pr=2a" in tele_s8, f"[{browser_name}] s8-2019-incentre fail: {tele_s8}"

                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='9']").click()
                page.wait_for_timeout(80)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s9-r5']").click()
                page.wait_for_timeout(80)
                st_r5 = page.evaluate("() => window.__sim.getState().st")
                assert st_r5["selected"] == 5 and st_r5["r5"] is True, f"[{browser_name}] S9 R5 fail: {st_r5}"

                # Glossary #locus-quick-ref jump + Quiz 19 non-spoiler hint toggle
                page.click("#btn-glossary")
                page.wait_for_timeout(100)
                assert page.locator("#locus-quick-ref .locus-ref-row").count() == 6, f"[{browser_name}] Expected 6 LOCUS_QUICK_REF rows"
                page.locator("#locus-quick-ref button[data-locus-preset='s6-parabola']").click()
                page.wait_for_timeout(100)
                assert page.locator("#glossary-modal.open").count() == 0
                st_jmp = page.evaluate("() => window.__sim.getState()")
                assert st_jmp["sceneIdx"] == 6 and st_jmp["st"]["mode"] == "parabola", f"[{browser_name}] Quick-ref jump fail: {st_jmp}"

                page.click("#btn-quiz")
                page.wait_for_timeout(100)
                assert page.locator("#quiz-modal .q-dot").count() == 24
                page.locator("#quiz-modal .q-dot", has_text=re.compile(r"^16$")).click()
                page.wait_for_timeout(60)
                assert page.locator("#quiz-modal .q-hint").count() == 0
                assert page.locator("#quiz-modal .q-explain").count() == 0
                page.click("#btn-quiz-hint")
                page.wait_for_timeout(80)
                assert page.locator("#quiz-modal .q-hint").count() == 1
                assert page.locator("#quiz-modal .q-explain").count() == 0, f"[{browser_name}] Quiz hint revealed answer!"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "34_desktop_v28_quiz_hint_19.png"))
                page.click("#btn-quiz-close")

                # Mobile 390x844 clean layout on V2.8 6-mode S6
                page.set_viewport_size({"width": 390, "height": 844})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-midline']").click()
                page.wait_for_timeout(120)
                assert_layout_clean(page, f"{browser_name}-v28-mobile-390-s6")
                page.set_viewport_size({"width": 1280, "height": 800})

                # 11h. V2.9 Agile Stick-Figure Tutor (fly-in, trap pop-in, free-drag, auto-facing, Pref 1 auto-restore, mobile safe zone)
                page.goto(f"{base_url}?debug=1&lang=zh&s=7&preset=s7-std&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(650)
                st_v29_init = page.evaluate("() => window.__sim.getState().tutorState")
                assert st_v29_init["mode"] == "auto", f"[{browser_name}] V2.9 initial tutor mode should be auto: {st_v29_init}"
                assert st_v29_init["hitBox"] is not None, f"[{browser_name}] V2.9 missing initial hitBox"

                # Trap preset triggers pop-in at optimal non-occluding spot
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-lead2']").click()
                page.wait_for_timeout(450)
                trap_cue = page.evaluate("() => window.__sim.getTutorCue()")
                assert trap_cue["trap"] is True, f"[{browser_name}] s7-lead2 must be trap cue: {trap_cue}"
                cbox = page.locator("#screen").bounding_box()
                assert cbox is not None
                ts_trap = page.evaluate("() => window.__sim.getState().tutorState")
                assert ts_trap["x"] <= cbox["width"] - 300, f"[{browser_name}] auto-stage intruded panelR: {ts_trap} w={cbox['width']}"
                hb_trap = ts_trap["hitBox"]
                page.mouse.click(cbox["x"] + hb_trap["x"] + hb_trap["w"] / 2, cbox["y"] + hb_trap["y"] + hb_trap["h"] / 2)
                page.wait_for_timeout(150)
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "35_desktop_v29_tutor_trap_popin.png"))
                page.keyboard.press("Escape")
                page.wait_for_timeout(80)

                # Real mouse drag to right side of plot (clear of panelR) -> pinned, bubbleLevel 0, facing -1
                ts_before_drag = page.evaluate("() => window.__sim.getState().tutorState")
                hb_drag = ts_before_drag["hitBox"]
                sx_drag = cbox["x"] + hb_drag["x"] + hb_drag["w"] / 2
                sy_drag = cbox["y"] + hb_drag["y"] + hb_drag["h"] / 2
                tx_drag = cbox["x"] + cbox["width"] - 360
                ty_drag = cbox["y"] + cbox["height"] * 0.62
                page.mouse.move(sx_drag, sy_drag)
                page.mouse.down()
                page.mouse.move(tx_drag, ty_drag, steps=12)
                page.mouse.up()
                page.wait_for_timeout(280)
                ts_pinned = page.evaluate("() => window.__sim.getState().tutorState")
                assert ts_pinned["mode"] == "pinned", f"[{browser_name}] Drag did not pin tutor: {ts_pinned}"
                assert ts_pinned["bubbleLevel"] == 0, f"[{browser_name}] Drag accidentally opened bubble: {ts_pinned}"
                assert ts_pinned["facing"] == -1, f"[{browser_name}] Tutor dragged right did not flip facing=-1: {ts_pinned}"

                # Click pinned tutor to open bubble -> stays inside canvas & clear of panelR
                hb_p = ts_pinned["hitBox"]
                page.mouse.click(cbox["x"] + hb_p["x"] + hb_p["w"] / 2, cbox["y"] + hb_p["y"] + hb_p["h"] / 2)
                page.wait_for_timeout(150)
                ts_pb = page.evaluate("() => window.__sim.getState().tutorState")
                bb_p = ts_pb["bubbleBox"]
                assert ts_pb["bubbleLevel"] == 1 and bb_p is not None, f"[{browser_name}] Pinned tutor click failed to open bubble: {ts_pb}"
                assert bb_p["x"] >= 0 and bb_p["x"] + bb_p["w"] <= cbox["width"] - 295, f"[{browser_name}] Pinned bubble overflowed canvas/panelR: {bb_p} w={cbox['width']}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "36_desktop_v29_tutor_dragged_right.png"))
                page.keyboard.press("Escape")

                # Switching preset preserves pin; switching station auto-restores smart staging (Pref 1)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-std']").click()
                page.wait_for_timeout(120)
                assert page.evaluate("() => window.__sim.getState().tutorState.mode") == "pinned", f"[{browser_name}] Preset switch unexpectedly cleared pin!"
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.wait_for_timeout(200)
                ts_restored = page.evaluate("() => window.__sim.getState().tutorState")
                assert ts_restored["mode"] == "auto", f"[{browser_name}] Pref 1 station switch did not restore auto mode: {ts_restored}"

                # Mobile 390x844 agile tutor drag + WhatsApp 76px safe zone + bubble + Theatre Mode
                page.set_viewport_size({"width": 390, "height": 844})
                page.wait_for_timeout(650)
                mbox = page.locator("#screen").bounding_box()
                assert mbox is not None
                ts_m0 = page.evaluate("() => window.__sim.getState().tutorState")
                hbm = ts_m0["hitBox"]
                assert hbm is not None
                page.mouse.move(mbox["x"] + hbm["x"] + hbm["w"] / 2, mbox["y"] + hbm["y"] + hbm["h"] / 2)
                page.mouse.down()
                page.mouse.move(mbox["x"] + mbox["width"] - 18, mbox["y"] + mbox["height"] - 18, steps=10)
                page.mouse.up()
                page.wait_for_timeout(260)
                ts_mp = page.evaluate("() => window.__sim.getState().tutorState")
                assert ts_mp["mode"] == "pinned", f"[{browser_name}] Mobile drag did not pin tutor: {ts_mp}"
                assert not (ts_mp["x"] > mbox["width"] - 82 and ts_mp["y"] > mbox["height"] - 76), f"[{browser_name}] Mobile WhatsApp 76px safe zone breached: {ts_mp} mbox={mbox}"
                hbmp = ts_mp["hitBox"]
                page.mouse.click(mbox["x"] + hbmp["x"] + hbmp["w"] / 2, mbox["y"] + hbmp["y"] + hbmp["h"] / 2)
                page.wait_for_timeout(150)
                ts_mb = page.evaluate("() => window.__sim.getState().tutorState")
                assert ts_mb["bubbleLevel"] == 1 and ts_mb["bubbleBox"] is not None
                assert ts_mb["bubbleBox"]["x"] >= 0 and ts_mb["bubbleBox"]["x"] + ts_mb["bubbleBox"]["w"] <= mbox["width"] + 1
                assert_layout_clean(page, f"{browser_name}-v29-mobile-390-tutor")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "37_mobile_390_v29_tutor_agile.png"))
                page.click("#btn-theatre")
                page.wait_for_timeout(150)
                tm_v29 = page.evaluate("""() => {
                    const c = document.querySelector('#screen').getBoundingClientRect();
                    const hud = document.querySelector('.hud').getBoundingClientRect();
                    const sub = document.querySelector('.subtitle').getBoundingClientRect();
                    const area = c.width * c.height;
                    const covered = hud.width * hud.height + sub.width * sub.height;
                    return { clearRatio: (area - covered) / Math.max(1, area) };
                }""")
                assert tm_v29["clearRatio"] >= 0.68, f"[{browser_name}] V2.9 mobile theatre clearRatio < 0.68: {tm_v29}"
                page.click("#btn-theatre-exit")
                page.wait_for_timeout(120)
                page.set_viewport_size({"width": 1280, "height": 800})

                # 11i. V3.0 Uni+ Flagship Design System, Console Order, 2-Row Slider Cards & Bottom-Left Scale Badge
                page.goto(f"{base_url}?debug=1&lang=zh&s=7&preset=s7-lead2&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(550)
                v30_m = page.evaluate("""() => {
                    const st = document.getElementById('stage').getBoundingClientRect();
                    const dk = document.getElementById('lab-dock').getBoundingClientRect();
                    const ct = document.getElementById('controls').getBoundingClientRect();
                    const tb = document.getElementById('transport-bar').getBoundingClientRect();
                    const deck = document.getElementById('console-deck').getBoundingClientRect();
                    const sc = document.getElementById('stage-scale').getBoundingClientRect();
                    const sub = document.getElementById('subtitle').getBoundingClientRect();
                    const sl = document.querySelector('#controls label.slider');
                    const sh = sl ? sl.querySelector('.slider-head').getBoundingClientRect() : null;
                    const inp = sl ? sl.querySelector('input[type=range]').getBoundingClientRect() : null;
                    const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
                    return {
                        orderOk: st.bottom <= dk.top + 2 && dk.bottom <= ct.top + 2 && ct.bottom <= tb.top + 2,
                        deckBottom: deck.bottom, winH: window.innerHeight,
                        topicOn: document.querySelectorAll('#dock-pills-1 .pill-topic.on').length,
                        modeOn: document.querySelectorAll('#dock-pills-2 .pill-mode.on').length,
                        layerOn: document.querySelectorAll('#dock-pills-2 .pill-layer.on').length,
                        presetOn: document.querySelectorAll('#dock-pills-3 .pill-preset.on').length,
                        sliderTwoRow: Boolean(sh && inp && sh.top < inp.top - 2),
                        scaleText: document.getElementById('stage-scale').textContent.trim(),
                        scaleSubOverlap: overlap(sc, sub),
                    };
                }""")
                assert v30_m["orderOk"], f"[{browser_name}] V3.0 console order wrong: {v30_m}"
                assert v30_m["topicOn"] == 1 and v30_m["modeOn"] >= 1 and v30_m["layerOn"] >= 1 and v30_m["presetOn"] == 1, f"[{browser_name}] V3.0 semantic pill classes missing: {v30_m}"
                assert v30_m["sliderTwoRow"], f"[{browser_name}] V3.0 slider not two-row card: {v30_m}"
                assert "1:1 等比例" in v30_m["scaleText"], f"[{browser_name}] V3.0 S7 missing 1:1 badge: {v30_m}"
                assert v30_m["scaleSubOverlap"] < 1, f"[{browser_name}] V3.0 #stage-scale overlapped #subtitle: {v30_m}"
                assert v30_m["deckBottom"] <= v30_m["winH"] + 2, f"[{browser_name}] V3.0 #console-deck below 800px fold: {v30_m}"
                assert_layout_clean(page, f"{browser_name}-v30-1280-s7")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "38_desktop_v30_s7_uniplus.png"))

                # S0 dual-scale, S5 log axes, S9 star map
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='0']").click()
                page.wait_for_timeout(450)
                s0_sc = page.inner_text("#stage-scale")
                assert "雙軸尺度" in s0_sc, f"[{browser_name}] V3.0 S0 scale badge wrong: {s0_sc}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "39_desktop_v30_s0_dualscale.png"))

                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='5']").click()
                page.wait_for_timeout(200)
                s5_sc = page.inner_text("#stage-scale")
                assert "對數坐標" in s5_sc, f"[{browser_name}] V3.0 S5 scale badge wrong: {s5_sc}"

                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='9']").click()
                page.wait_for_timeout(200)
                s9_sc = page.inner_text("#stage-scale")
                assert "知識星圖" in s9_sc, f"[{browser_name}] V3.0 S9 scale badge wrong: {s9_sc}"

                # Narrow embed 1180x740 S7
                page.set_viewport_size({"width": 1180, "height": 740})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='7']").click()
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-lead2']").click()
                page.wait_for_timeout(550)
                emb_ov = page.evaluate("""() => {
                    const sc = document.getElementById('stage-scale').getBoundingClientRect();
                    const sub = document.getElementById('subtitle').getBoundingClientRect();
                    return Math.max(0, Math.min(sc.right, sub.right) - Math.max(sc.left, sub.left)) * Math.max(0, Math.min(sc.bottom, sub.bottom) - Math.max(sc.top, sub.top));
                }""")
                assert emb_ov < 1, f"[{browser_name}] 1180x740 #stage-scale overlapped #subtitle: {emb_ov}"
                assert_layout_clean(page, f"{browser_name}-v30-1180-s7")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "41_embed_1180_v30_uniplus.png"))

                # Mobile 390x844 S6
                page.set_viewport_size({"width": 390, "height": 844})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-circle']").click()
                page.wait_for_timeout(550)
                mob_v30 = page.evaluate("""() => {
                    const sc = document.getElementById('stage-scale').getBoundingClientRect();
                    const sub = document.getElementById('subtitle').getBoundingClientRect();
                    const deck = document.getElementById('console-deck');
                    return {
                        vis: sc.width > 0 && sc.height > 0,
                        ov: Math.max(0, Math.min(sc.right, sub.right) - Math.max(sc.left, sub.left)) * Math.max(0, Math.min(sc.bottom, sub.bottom) - Math.max(sc.top, sub.top)),
                        deckScrollW: deck.scrollWidth,
                        deckClientW: deck.clientWidth,
                        deckScrollLeft: deck.scrollLeft,
                    };
                }""")
                assert mob_v30["vis"] and mob_v30["ov"] < 1, f"[{browser_name}] Mobile V3.0 scale badge issue: {mob_v30}"
                assert mob_v30["deckScrollW"] <= mob_v30["deckClientW"] + 1 and mob_v30["deckScrollLeft"] == 0, f"[{browser_name}] Mobile V3.0 #console-deck horizontal overflow: {mob_v30}"
                assert_layout_clean(page, f"{browser_name}-v30-390-s6")
                page.evaluate("() => window.scrollTo(0, 0)")
                page.wait_for_timeout(80)
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "40_mobile_390_v30_uniplus.png"))
                page.set_viewport_size({"width": 1280, "height": 800})

                # 11j. V3.1 Full Fusion Verification (SM16 S6 5-point, Notes Modal, Quiz 24+5+SVGs, Glossary Mini-Canvases, Mobile Drawer)
                page.goto(f"{base_url}?debug=1&lang=zh&s=6&preset=s6-bisector&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(300)

                # Sub-preset bis-vert (vertical AB -> undefined slope)
                page.locator("#controls button[data-s6-subpreset='bis-vert']").click()
                page.wait_for_timeout(120)
                tele_bv = " | ".join(x.get("t", "") for x in page.evaluate("() => window.__sim.getTelemetry()"))
                assert ("undefined" in tele_bv.lower() or "未定義" in tele_bv), f"[{browser_name}] V3.1 bis-vert slope missing undefined: {tele_bv}"

                # Sub-presets para-down & para-classic (dynamic equal-aspect wide viewport)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-parabola']").click()
                page.wait_for_timeout(120)
                page.locator("#controls button[data-s6-subpreset='para-down']").click()
                page.wait_for_timeout(120)
                sub_pd = page.inner_text("#subtitle")
                tele_pd = " | ".join(x.get("t", "") for x in page.evaluate("() => window.__sim.getTelemetry()"))
                assert ("向下" in sub_pd or "向下" in tele_pd), f"[{browser_name}] V3.1 para-down missing opens-down text: {sub_pd} | {tele_pd}"

                page.locator("#controls button[data-s6-subpreset='para-classic']").click()
                page.wait_for_timeout(200)
                pm_pc = page.evaluate("() => window.__sim.getPlotMetrics()")
                st_pc = page.evaluate("() => window.__sim.getState().st")
                assert pm_pc["equalAspect"] is True, f"[{browser_name}] V3.1 para-classic lost equal aspect: {pm_pc}"
                assert st_pc["parabolaWide"] is True and st_pc["locusFocusX"] == 8 and st_pc["locusFocusY"] == 3 and st_pc["locusDirK"] == -1, f"[{browser_name}] V3.1 para-classic state mismatch: {st_pc}"
                for fw, fh in [(1280, 800), (1180, 740)]:
                    page.set_viewport_size({"width": fw, "height": fh})
                    page.wait_for_timeout(120)
                    fold = page.evaluate("() => ({ b: document.getElementById('console-deck').getBoundingClientRect().bottom, h: window.innerHeight })")
                    assert fold["b"] <= fold["h"] + 2, f"[{browser_name}] V3.1 S6 fold overflow at {fw}x{fh}: {fold}"
                    assert_layout_clean(page, f"{browser_name}-v31-{fw}-s6-classic")
                page.set_viewport_size({"width": 1280, "height": 800})
                page.wait_for_timeout(150)
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "42_desktop_v31_s6_classic_parabola.png"))

                # Sub-preset ang-60 + H2_ANG drag + glide-snap from far away
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-angle']").click()
                page.wait_for_timeout(120)
                page.locator("#controls button[data-s6-subpreset='ang-60']").click()
                page.wait_for_timeout(120)
                st_a0 = page.evaluate("() => window.__sim.getState().st")
                assert st_a0["locusA1Deg"] == 10 and st_a0["locusAngleDeg"] == 60, f"[{browser_name}] V3.1 ang-60 mismatch: {st_a0}"
                page.evaluate("() => window.__sim.dragPointWorld('H2_ANG', -1.0, 5.0)")
                page.wait_for_timeout(80)
                st_a1 = page.evaluate("() => window.__sim.getState().st")
                assert abs(st_a1["locusAngleDeg"] - 60) > 1.0, f"[{browser_name}] V3.1 H2_ANG drag did not rotate angle: {st_a1}"

                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-circle']").click()
                page.wait_for_timeout(120)
                page.click("#btn-locus-snap")
                page.wait_for_timeout(80)
                page.evaluate("() => window.__sim.dragPointWorld('P', 7.5, 5.5)")
                page.wait_for_timeout(80)
                st_sn = page.evaluate("() => window.__sim.getState().st")
                dist_err = abs(((st_sn["px"] - st_sn["locusAx"]) ** 2 + (st_sn["py"] - st_sn["locusAy"]) ** 2) ** 0.5 - st_sn["locusR"])
                assert dist_err <= 0.015, f"[{browser_name}] V3.1 glide-snap failed to snap onto circle: err={dist_err}, st={st_sn}"

                # Notes modal open (SessionStateStack), 6 S6 sub-tabs, live zh/en toggle, Escape restore
                page.click("#btn-notes")
                page.wait_for_timeout(120)
                assert page.locator("#notes-modal.open").count() == 1
                assert page.evaluate("() => window.__sim.getState().stackDepth") >= 1
                assert page.locator("#notes-modal .notes-subtabs button[data-notes-type]").count() == 6
                page.locator("#notes-modal .notes-subtabs button[data-notes-type='6']").click()
                page.wait_for_timeout(100)
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "43_desktop_v31_notes_s6.png"))
                page.evaluate("() => window.__sim.setLanguage('en')")
                page.wait_for_timeout(100)
                assert page.locator("#notes-modal.open").count() == 1
                notes_en = page.inner_text("#notes-body")
                assert "Parabola" in notes_en, f"[{browser_name}] V3.1 Notes modal did not live-switch to EN: {notes_en[:120]}"
                page.evaluate("() => window.__sim.setLanguage('zh')")
                page.wait_for_timeout(80)
                page.keyboard.press("Escape")
                page.wait_for_timeout(100)
                assert page.locator("#notes-modal.open").count() == 0
                assert page.evaluate("() => window.__sim.getState().stackDepth") == 0

                # Quiz modal q17 SVG + Paper 1 long tab (5 cards, 5 SVGs, hint + reveal steps + jump to lq5)
                page.click("#btn-quiz")
                page.wait_for_timeout(120)
                assert page.locator("#quiz-modal .q-dot").count() == 24
                page.locator("#quiz-modal .q-dot", has_text=re.compile(r"^17$")).click()
                page.wait_for_timeout(80)
                assert page.locator("#quiz-modal .q-figure svg").count() == 1, f"[{browser_name}] V3.1 q17 SVG figure missing!"

                page.locator("#quiz-modal button[data-quiz-tab='long']").click()
                page.wait_for_timeout(120)
                assert page.locator("#quiz-modal .lq-card").count() == 5, f"[{browser_name}] V3.1 expected 5 long questions!"
                assert page.locator("#quiz-modal .lq-card .q-figure svg").count() == 5, f"[{browser_name}] V3.1 expected 5 long-question SVG figures!"
                lq5 = page.locator("#quiz-modal .lq-card[data-lq-id='lq5_parabola_classic']")
                page.click("#lq-hint-lq5_parabola_classic")
                page.wait_for_timeout(80)
                assert lq5.locator(".q-hint").count() == 1 and lq5.locator(".lq-ans").count() == 0, f"[{browser_name}] V3.1 lq5 hint spoiled answer!"
                page.click("#lq-ans-lq5_parabola_classic")
                page.wait_for_timeout(80)
                assert lq5.locator(".lq-ans").count() == 1 and lq5.locator(".lq-steps li").count() >= 1, f"[{browser_name}] V3.1 lq5 reveal steps missing!"
                if browser_name == "chromium":
                    lq5.scroll_into_view_if_needed()
                    page.wait_for_timeout(80)
                    page.screenshot(path=str(SHOTS_DIR / "44_desktop_v31_quiz_long_svg.png"))
                lq5.locator("button[data-lq-act='jump']").click()
                page.wait_for_timeout(180)
                assert page.locator("#quiz-modal.open").count() == 0
                st_lj = page.evaluate("() => window.__sim.getState()")
                assert st_lj["sceneIdx"] == 6 and st_lj["st"]["parabolaWide"] is True and st_lj["st"]["locusFocusX"] == 8, f"[{browser_name}] V3.1 lq5 jump failed: {st_lj}"

                # Glossary 6 animated mini-locus canvases + data-mini-preset jump
                page.click("#btn-glossary")
                page.wait_for_timeout(200)
                assert page.locator("#glossary-modal .locus-mini-canvas").count() == 6, f"[{browser_name}] V3.1 expected 6 mini-locus canvases!"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "45_desktop_v31_glossary_mini.png"))
                page.locator("#glossary-modal button[data-mini-preset='s6-parabola']").click()
                page.wait_for_timeout(120)
                assert page.locator("#glossary-modal.open").count() == 0
                st_mj = page.evaluate("() => window.__sim.getState()")
                assert st_mj["sceneIdx"] == 6 and st_mj["st"]["mode"] == "parabola"

                # Mobile 390x844 S6 classic parabola + drawer #btn-mobile-open-notes + Theatre clearRatio
                page.set_viewport_size({"width": 390, "height": 844})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-parabola']").click()
                page.wait_for_timeout(120)
                page.locator("#controls button[data-s6-subpreset='para-classic']").click()
                page.wait_for_timeout(220)
                mob_v31 = page.evaluate("""() => {
                    const deck = document.getElementById('console-deck');
                    return { deckScrollW: deck.scrollWidth, deckClientW: deck.clientWidth, deckScrollLeft: deck.scrollLeft };
                }""")
                assert mob_v31["deckScrollW"] <= mob_v31["deckClientW"] + 1 and mob_v31["deckScrollLeft"] == 0, f"[{browser_name}] V3.1 mobile horizontal overflow: {mob_v31}"
                assert_layout_clean(page, f"{browser_name}-v31-390-s6")
                page.evaluate("() => window.scrollTo(0, 0)")
                page.wait_for_timeout(80)
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "46_mobile_390_v31_s6.png"))
                page.click("#btn-telemetry-toggle")
                page.wait_for_timeout(120)
                page.click("#btn-mobile-open-notes")
                page.wait_for_timeout(120)
                assert page.locator("#notes-modal.open").count() == 1, f"[{browser_name}] V3.1 mobile drawer notes button failed!"
                page.keyboard.press("Escape")
                page.wait_for_timeout(100)
                page.click("#btn-telemetry-toggle")
                page.wait_for_timeout(100)
                page.click("#btn-theatre")
                page.wait_for_timeout(150)
                v31_th = check_theatre_metrics(page, browser_name, "v31-390-s6")
                assert v31_th["clearRatio"] >= 0.68, f"[{browser_name}] V3.1 mobile theatre clearRatio < 0.68: {v31_th}"
                page.click("#btn-theatre-exit")
                page.set_viewport_size({"width": 1280, "height": 800})

                # 11k. Exhaustive All-Stations x All-Modes Live Runtime Sweep & S3 Delta Fix
                page.goto(f"{base_url}?debug=1&lang=zh&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(120)
                for s_idx in range(10):
                    page.locator(f"#dock-pills-1 .dock-pill[data-scene-idx='{s_idx}']").click()
                    page.wait_for_timeout(80)
                    err_info = page.evaluate("() => { const e = document.getElementById('err'); return { disp: getComputedStyle(e).display, txt: (e.textContent || '').trim() }; }")
                    assert err_info["disp"] != "block" and err_info["txt"] == "", f"[{browser_name}] #err visible on scene {s_idx}: {err_info}"
                    mode_ids = page.evaluate("() => Array.from(document.querySelectorAll('#dock-pills-2 .pill-mode')).map(b => b.dataset.modeId)")
                    for mid in mode_ids:
                        page.locator(f"#dock-pills-2 .pill-mode[data-mode-id='{mid}']").click()
                        page.wait_for_timeout(80)
                        err_m = page.evaluate("() => { const e = document.getElementById('err'); return { disp: getComputedStyle(e).display, txt: (e.textContent || '').trim() }; }")
                        assert err_m["disp"] != "block" and err_m["txt"] == "", f"[{browser_name}] #err visible on scene {s_idx} mode {mid}: {err_m}"

                # Explicit Station 4 (s3) Mode C discriminant Δ verification + tangent button + screenshot 47
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='3']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-2 .pill-mode[data-mode-id='C']").click()
                page.wait_for_timeout(150)
                err_s3 = page.evaluate("() => { const e = document.getElementById('err'); return { disp: getComputedStyle(e).display, txt: (e.textContent || '').trim() }; }")
                assert err_s3["disp"] != "block" and err_s3["txt"] == "", f"[{browser_name}] S3 Mode C #err visible: {err_s3}"
                tele_s3c = " | ".join(x.get("t", "") for x in page.evaluate("() => window.__sim.getTelemetry()"))
                assert "y = (x − 2)² − 1" in tele_s3c and "Δ = 12" in tele_s3c and "2 個交點（Δ > 0）" in tele_s3c, f"[{browser_name}] S3 Mode C telemetry mismatch: {tele_s3c}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "47_desktop_s3_delta_fixed.png"))
                page.locator("#controls button", has_text="相切").click()
                page.wait_for_timeout(100)
                err_s3t = page.evaluate("() => { const e = document.getElementById('err'); return { disp: getComputedStyle(e).display, txt: (e.textContent || '').trim() }; }")
                assert err_s3t["disp"] != "block" and err_s3t["txt"] == "", f"[{browser_name}] S3 Mode C tangent #err visible: {err_s3t}"
                tele_s3t = " | ".join(x.get("t", "") for x in page.evaluate("() => window.__sim.getTelemetry()"))
                assert "Δ = 0" in tele_s3t, f"[{browser_name}] S3 Mode C tangent Δ != 0: {tele_s3t}"

                # 11l. V3.2 Audit & impeccable Craft Verification
                page.goto(base_url, wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(100)
                dbg_gate = page.evaluate("() => ({ hasSim: typeof window.__sim === 'object', hasFilm: window.__film !== undefined })")
                assert dbg_gate["hasSim"] is True and dbg_gate["hasFilm"] is False, f"[{browser_name}] V3.2 __film must be hidden without ?debug=1: {dbg_gate}"
                page.goto(dbg_url(base_url), wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(80)

                # P0 #2: preset -> mode clears activePreset & .pill-preset.on on S6 and S7
                for si, pr_idx, mode_id in [(6, 1, "A"), (7, 0, "B")]:
                    page.locator(f"#dock-pills-1 .dock-pill[data-scene-idx='{si}']").click()
                    page.wait_for_timeout(80)
                    page.locator("#dock-pills-3 .pill-preset").nth(pr_idx).click()
                    page.wait_for_timeout(80)
                    assert page.locator("#dock-pills-3 .pill-preset.on").count() == 1, f"[{browser_name}] V3.2 S{si} preset not highlighted"
                    page.locator(f"#dock-pills-2 .pill-mode[data-mode-id='{mode_id}']").click()
                    page.wait_for_timeout(80)
                    p02 = page.evaluate("() => ({ ap: window.__sim.getState().st.activePreset, onCnt: document.querySelectorAll('#dock-pills-3 .pill-preset.on').length })")
                    assert p02["ap"] is None and p02["onCnt"] == 0, f"[{browser_name}] V3.2 P0#2 stale preset on S{si}->{mode_id}: {p02}"

                # Row 3 persistence: adjusting sliders/sub-presets keeps the active Row 3 preset pill lit
                def set_range(selector, val):
                    ok = page.evaluate(
                        """([sel, v]) => {
                            const inp = document.querySelector(sel);
                            if (!inp) return false;
                            inp.value = String(v);
                            inp.dispatchEvent(new Event('input', { bubbles: true }));
                            return true;
                        }""",
                        [selector, val],
                    )
                    assert ok, f"[{browser_name}] Slider not found: {selector}"

                # S7: s7-tangent-2024 -> adjust U.x = 3.5, U.y = 2
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='7']").click()
                page.wait_for_timeout(80)
                page.locator("#dock-pills-3 .pill-preset[data-preset-id='s7-tangent-2024']").click()
                page.wait_for_timeout(100)
                set_range("#controls input[aria-label='U.x']", 3.5)
                set_range("#controls input[aria-label='U.y']", 2)
                page.wait_for_timeout(100)
                s7_keep = page.evaluate("() => ({ ux: window.__sim.getState().st.extUx, uy: window.__sim.getState().st.extUy, ap: window.__sim.getState().st.activePreset, onCnt: document.querySelectorAll(\"#dock-pills-3 .pill-preset[data-preset-id='s7-tangent-2024'].on\").length })")
                assert s7_keep == {"ux": 3.5, "uy": 2, "ap": "s7-tangent-2024", "onCnt": 1}, f"[{browser_name}] S7 preset turned off after slider: {s7_keep}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "52_desktop_s7_preset_stays_lit_after_slider.png"))

                # S0: s0-default -> adjust usage x slider
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='0']").click()
                page.wait_for_timeout(80)
                page.locator("#dock-pills-3 .pill-preset[data-preset-id='s0-default']").click()
                page.wait_for_timeout(80)
                set_range("#controls input[aria-label='用量 x (GB)'], #controls input[aria-label='Usage x (GB)']", 6)
                page.wait_for_timeout(80)
                s0_keep = page.evaluate("() => ({ x: window.__sim.getState().st.x, ap: window.__sim.getState().st.activePreset, onCnt: document.querySelectorAll(\"#dock-pills-3 .pill-preset[data-preset-id='s0-default'].on\").length })")
                assert s0_keep == {"x": 6, "ap": "s0-default", "onCnt": 1}, f"[{browser_name}] S0 preset turned off after slider: {s0_keep}"

                # S6: s6-parabola -> para-classic sub-preset -> adjust P.x slider
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.wait_for_timeout(80)
                page.locator("#dock-pills-3 .pill-preset[data-preset-id='s6-parabola']").click()
                page.wait_for_timeout(80)
                page.locator("#controls [data-s6-subpreset='para-classic']").click()
                page.wait_for_timeout(80)
                set_range("#controls input[aria-label='P.x']", 10)
                page.wait_for_timeout(80)
                s6_keep = page.evaluate("() => ({ px: window.__sim.getState().st.px, ap: window.__sim.getState().st.activePreset, onCnt: document.querySelectorAll(\"#dock-pills-3 .pill-preset[data-preset-id='s6-parabola'].on\").length })")
                assert s6_keep == {"px": 10, "ap": "s6-parabola", "onCnt": 1}, f"[{browser_name}] S6 preset turned off after sub-preset + slider: {s6_keep}"

                # S8: s8-obtuse -> adjust C.x slider
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='8']").click()
                page.wait_for_timeout(80)
                page.locator("#dock-pills-3 .pill-preset[data-preset-id='s8-obtuse']").click()
                page.wait_for_timeout(80)
                set_range("#controls input[aria-label='C.x']", -1)
                page.wait_for_timeout(80)
                s8_keep = page.evaluate("() => ({ cx: window.__sim.getState().st.cx, ap: window.__sim.getState().st.activePreset, onCnt: document.querySelectorAll(\"#dock-pills-3 .pill-preset[data-preset-id='s8-obtuse'].on\").length })")
                assert s8_keep == {"cx": -1, "ap": "s8-obtuse", "onCnt": 1}, f"[{browser_name}] S8 preset turned off after slider: {s8_keep}"

                # Verify Row 2 Mode click STILL clears Row 3 after slider kept it lit
                page.locator("#dock-pills-2 .pill-mode[data-mode-id='B']").click()
                page.wait_for_timeout(80)
                s8_clr = page.evaluate("() => ({ ap: window.__sim.getState().st.activePreset, onCnt: document.querySelectorAll('#dock-pills-3 .pill-preset.on').length })")
                assert s8_clr == {"ap": None, "onCnt": 0}, f"[{browser_name}] Row 2 Mode click failed to clear Row 3 on S8: {s8_clr}"

                # P0 #3 (Option 3A): strict F/NF prev/next skipping
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='0']").click()
                page.wait_for_timeout(60)
                page.click("#btn-view-nf")
                page.wait_for_timeout(60)
                nf_seq = [page.evaluate("() => window.__sim.getState().sceneIdx")]
                for _ in range(5):
                    page.click("#btn-next-scene")
                    page.wait_for_timeout(40)
                    nf_seq.append(page.evaluate("() => window.__sim.getState().sceneIdx"))
                assert nf_seq == [4, 5, 6, 7, 8, 9], f"[{browser_name}] V3.2 NF next sequence mismatch: {nf_seq}"
                page.click("#btn-prev-scene")
                page.wait_for_timeout(40)
                assert page.evaluate("() => window.__sim.getState().sceneIdx") == 8, f"[{browser_name}] V3.2 NF prev failed"

                page.click("#btn-view-f")
                page.wait_for_timeout(60)
                f_seq = [page.evaluate("() => window.__sim.getState().sceneIdx")]
                for _ in range(4):
                    page.click("#btn-next-scene")
                    page.wait_for_timeout(40)
                    f_seq.append(page.evaluate("() => window.__sim.getState().sceneIdx"))
                assert f_seq == [0, 1, 2, 3, 9], f"[{browser_name}] V3.2 F next sequence mismatch: {f_seq}"
                page.click("#btn-view-all")
                page.wait_for_timeout(60)

                # P1 Math: S7 k=0 degenerate linear equation (no x² + y²)
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='7']").click()
                page.wait_for_timeout(80)
                page.locator("#dock-pills-2 .pill-mode[data-mode-id='A']").click()
                page.wait_for_timeout(80)
                page.locator("#controls button.seg", has_text="k=0").click()
                page.wait_for_timeout(80)
                tele_k0_list = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t || '')")
                tele_k0_eq = tele_k0_list[0] if tele_k0_list else ""
                assert tele_k0_eq == "2x + 3y + 2 = 0", f"[{browser_name}] V3.2 S7 k=0 wrong reduced equation: {tele_k0_list}"

                # P1 #5: Modal Focus Trap (#quiz-modal 15 Tabs + #btn-quiz-back-all + opener restore; #notes-modal 5 Tabs)
                page.evaluate("() => window.__sim.resetProgress()")
                page.click("#btn-quiz")
                page.wait_for_timeout(100)
                inert_on = page.evaluate("() => ({ inert: Boolean(document.getElementById('app').inert), ah: document.getElementById('app').getAttribute('aria-hidden') })")
                assert inert_on["inert"] is True and inert_on["ah"] == "true", f"[{browser_name}] V3.2 #app not inert during quiz modal: {inert_on}"
                for ti in range(15):
                    page.keyboard.press("Tab")
                    in_modal = page.evaluate("() => document.getElementById('quiz-modal').contains(document.activeElement)")
                    assert in_modal, f"[{browser_name}] V3.2 quiz focus escaped on Tab #{ti+1}"
                page.locator("#quiz-modal [data-quiz-filter='wrong']").click()
                page.wait_for_timeout(80)
                assert page.locator("#btn-quiz-back-all").is_visible(), f"[{browser_name}] V3.2 #btn-quiz-back-all missing on empty mistakes"
                page.click("#btn-quiz-back-all")
                page.wait_for_timeout(80)
                assert page.locator("#quiz-modal .q-dot").count() == 24, f"[{browser_name}] V3.2 #btn-quiz-back-all did not restore 24 Qs"
                page.keyboard.press("Escape")
                page.wait_for_timeout(80)
                after_esc = page.evaluate("() => ({ inert: Boolean(document.getElementById('app').inert), activeId: document.activeElement && document.activeElement.id })")
                assert after_esc["inert"] is False and after_esc["activeId"] == "btn-quiz", f"[{browser_name}] V3.2 quiz Escape did not restore focus/inert: {after_esc}"

                page.click("#btn-notes")
                page.wait_for_timeout(80)
                for ti in range(5):
                    page.keyboard.press("Tab")
                    assert page.evaluate("() => document.getElementById('notes-modal').contains(document.activeElement)"), f"[{browser_name}] V3.2 notes focus escaped on Tab #{ti+1}"
                page.keyboard.press("Escape")
                page.wait_for_timeout(80)
                assert page.evaluate("() => document.activeElement && document.activeElement.id") == "btn-notes", f"[{browser_name}] V3.2 notes Escape did not restore focus"

                # P1 #7: Language persistence across reload + silent internal URL sync
                page.click("#btn-lang")
                page.wait_for_timeout(100)
                assert "lang=en" in page.evaluate("() => location.search"), f"[{browser_name}] V3.2 URL did not sync lang=en"
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(100)
                assert page.evaluate("() => document.documentElement.lang") == "en" and page.evaluate("() => window.__sim.getState().lang") == "en", f"[{browser_name}] V3.2 EN did not persist across reload"
                page.click("#btn-lang")
                page.wait_for_timeout(100)
                assert "lang=zh-HK" in page.evaluate("() => location.search"), f"[{browser_name}] V3.2 URL did not sync lang=zh-HK"
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(100)
                assert page.evaluate("() => document.documentElement.lang") == "zh-HK" and page.evaluate("() => window.__sim.getState().lang") == "zh", f"[{browser_name}] V3.2 zh-HK did not persist across reload"

                # P1 #4/#6 + impeccable: Mobile 390x844 (zh & en) first-screen play bar & 44px touch targets
                page.set_viewport_size({"width": 390, "height": 844})
                page.evaluate("() => { window.__sim.goTo(0, 0); window.scrollTo(0, 0); }")
                page.wait_for_function("() => Array.from(document.querySelectorAll('.util-chip')).filter(el => el.offsetParent !== null).every(el => parseFloat(getComputedStyle(el).minHeight) >= 44)", timeout=5000)
                page.wait_for_timeout(150)
                mob_v32 = page.evaluate("""() => {
                    const bar = document.getElementById('transport-bar').getBoundingClientRect();
                    const chip = document.getElementById('btn-telemetry-toggle');
                    const inUtil = Boolean(document.querySelector('.util-actions')?.contains(chip));
                    const chipVis = Boolean(chip && chip.offsetParent !== null && chip.getBoundingClientRect().height >= 44);
                    const sels = '.top-actions .btn, .seg-btn, .util-chip, .dock-pill, .pbtn';
                    const small = Array.from(document.querySelectorAll(sels))
                        .filter(el => el.offsetParent !== null && el.getBoundingClientRect().height < 43.5)
                        .map(el => ({ id: el.id, txt: el.textContent.trim().slice(0, 20), h: el.getBoundingClientRect().height }));
                    return { barBottom: bar.bottom, inUtil, chipVis, small };
                }""")
                assert mob_v32["barBottom"] <= 844, f"[{browser_name}] V3.2 390x844 play bar below fold: {mob_v32}"
                assert mob_v32["inUtil"] and mob_v32["chipVis"], f"[{browser_name}] V3.2 #btn-telemetry-toggle missing from .util-actions: {mob_v32}"
                assert len(mob_v32["small"]) == 0, f"[{browser_name}] V3.2 390x844 touch targets < 44px: {mob_v32['small']}"
                assert_layout_clean(page, f"{browser_name}-v32-390-zh")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "48_mobile_390_v32_playbar_firstscreen.png"))

                page.click("#btn-lang")
                page.wait_for_timeout(120)
                page.evaluate("() => window.scrollTo(0, 0)")
                assert_layout_clean(page, f"{browser_name}-v32-390-en")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "49_mobile_390_v32_en.png"))
                page.click("#btn-lang")
                page.wait_for_timeout(100)

                # Landscape 844x390: #btn-theatre clickable + stage & play bar visible inside 390px
                page.set_viewport_size({"width": 844, "height": 390})
                page.evaluate("() => window.scrollTo(0, 0)")
                page.wait_for_timeout(150)
                land_m = page.evaluate("""() => ({
                    stageBot: document.getElementById('stage').getBoundingClientRect().bottom,
                    barBot: document.getElementById('transport-bar').getBoundingClientRect().bottom,
                    thVis: document.getElementById('btn-theatre').offsetParent !== null
                })""")
                assert land_m["thVis"] and land_m["stageBot"] <= 392 and land_m["barBot"] <= 390, f"[{browser_name}] V3.2 844x390 landscape bounds fail: {land_m}"
                assert_layout_clean(page, f"{browser_name}-v32-844-land")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "50_landscape_844_v32_controls.png"))
                page.click("#btn-theatre", timeout=5000)
                page.wait_for_timeout(120)
                land_th = check_theatre_metrics(page, browser_name, "v32-844-theatre")
                assert land_th["clearRatio"] >= 0.68
                page.click("#btn-theatre-exit")
                page.wait_for_timeout(100)

                # Desktop 1280x800 & 1180x740 folds & console order in zh and en + S6 clean directrix shot
                for dw, dh in [(1280, 800), (1180, 740)]:
                    page.set_viewport_size({"width": dw, "height": dh})
                    for lng in ("zh", "en"):
                        page.evaluate(f"() => window.__sim.setLanguage('{lng}')")
                        page.evaluate("() => window.__sim.goTo(6, 0)")
                        page.evaluate("() => window.__sim.applyPreset('s6-parabola')")
                        page.wait_for_timeout(120)
                        page.locator("#controls button[data-s6-subpreset='para-classic']").click()
                        page.wait_for_timeout(120)
                        df = page.evaluate("""() => {
                            const st = document.getElementById('stage').getBoundingClientRect();
                            const dk = document.getElementById('lab-dock').getBoundingClientRect();
                            const ct = document.getElementById('controls').getBoundingClientRect();
                            const tb = document.getElementById('transport-bar').getBoundingClientRect();
                            const deck = document.getElementById('console-deck').getBoundingClientRect();
                            return {
                                orderOk: st.bottom <= dk.top + 2 && dk.bottom <= ct.top + 2 && ct.bottom <= tb.top + 2,
                                deckBottom: deck.bottom,
                                winH: window.innerHeight
                            };
                        }""")
                        assert df["orderOk"] and df["deckBottom"] <= df["winH"] + 2, f"[{browser_name}] V3.2 desktop {dw}x{dh} ({lng}) fold/order fail: {df}"
                        assert_layout_clean(page, f"{browser_name}-v32-{dw}x{dh}-{lng}")
                        if browser_name == "chromium" and dw == 1280 and lng == "zh":
                            page.screenshot(path=str(SHOTS_DIR / "51_desktop_v32_s6_clean_labels.png"))
                page.evaluate("() => window.__sim.setLanguage('zh')")

                # 11m. V4.0 Warm Cinema, Darwin Bird Mascot, Apollonius, 12 DSE Cards & Teacher Handbook
                page.set_viewport_size({"width": 1280, "height": 800})
                page.goto(dbg_url(base_url), wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(180)
                v4_env = page.evaluate("""async () => {
                    const bg = getComputedStyle(document.body).backgroundColor;
                    await document.fonts.ready;
                    const hasCaveat = Array.from(document.fonts).some(f => f.family.toLowerCase().includes('caveat'));
                    const mascotFiles = ['darwin_idle.webp','darwin_fly.webp','darwin_happy.webp','darwin_think.webp','darwin_victory.webp','darwin_warn.webp'];
                    const statuses = await Promise.all(mascotFiles.map(async (mf) => {
                        const r = await fetch('./assets/mascot/' + mf);
                        return { mf, status: r.status };
                    }));
                    const teleFont = getComputedStyle(document.querySelector('.tele-line') || document.body).fontFamily;
                    return { bg, hasCaveat, teleFont, statuses };
                }""")
                assert v4_env["bg"] == "rgb(7, 6, 5)", f"[{browser_name}] V4 body bg not warm #070605: {v4_env['bg']}"
                assert v4_env["hasCaveat"], f"[{browser_name}] V4 Caveat font not registered in document.fonts: {v4_env}"
                assert "caveat" in v4_env["teleFont"].lower(), f"[{browser_name}] V4 .tele-line font not Caveat: {v4_env['teleFont']}"
                for st_obj in v4_env["statuses"]:
                    assert st_obj["status"] == 200, f"[{browser_name}] V4 mascot HTTP != 200: {st_obj}"
                if browser_name == "chromium":
                    page.wait_for_timeout(160)
                    page.screenshot(path=str(SHOTS_DIR / "58_v4_desktop_s0_hand_panel.png"))

                # S6 s6-dse2015 with Algebra Cancel proof card + Darwin Bird mascot
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-dse2015']").click()
                page.wait_for_timeout(300)
                alg_state = page.evaluate("""() => ({
                    showAlg: window.__sim.getState().st.showAlgProof,
                    btnTxt: (document.getElementById('btn-alg-proof')?.textContent || '').trim(),
                    mascot: window.__sim.getState().tutorState?.mascot || null,
                    subKeys: document.querySelectorAll('#subtitle .sub-key').length
                })""")
                assert alg_state["showAlg"] is True and "開" in alg_state["btnTxt"], f"[{browser_name}] V4 s6-dse2015 alg card state fail: {alg_state}"
                assert alg_state["mascot"] is not None, f"[{browser_name}] V4 Darwin Bird snapshot.mascot missing: {alg_state}"
                assert alg_state["subKeys"] >= 1, f"[{browser_name}] V4 subtitle keyword highlight missing: {alg_state}"
                assert_layout_clean(page, f"{browser_name}-v4-s6-dse2015")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "53_v4_desktop_s6_hook_alg_darwin.png"))

                # S6 s6-apollonius: k=2 -> slide k=1 (collapses to perp. bisector, keeps Row 3 pill lit!) -> back to k=2
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-apollonius']").click()
                page.wait_for_timeout(180)
                set_range("#controls input[aria-label='Apollonius Ratio k']", 1)
                page.wait_for_timeout(160)
                apo_k1 = page.evaluate("""() => ({
                    k: window.__sim.getState().st.locusRatio,
                    ap: window.__sim.getState().st.activePreset,
                    onCnt: document.querySelectorAll("#dock-pills-3 .pill-preset[data-preset-id='s6-apollonius'].on").length,
                    tele: window.__sim.getTelemetry().map(x => x.t || '').join(' | ')
                })""")
                assert apo_k1["k"] == 1 and apo_k1["ap"] == "s6-apollonius" and apo_k1["onCnt"] == 1, f"[{browser_name}] V4 Apollonius k=1 preset did not stay lit: {apo_k1}"
                assert "垂直平分線" in apo_k1["tele"], f"[{browser_name}] V4 Apollonius k=1 collapse telemetry missing: {apo_k1}"
                set_range("#controls input[aria-label='Apollonius Ratio k']", 2)
                page.wait_for_timeout(200)
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "54_v4_desktop_s6_apollonius.png"))

                # S6 s6-bisector: honest off-locus rejection at (3.29, 6.62) & exact magnetic snap at (3.03, 6.62)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-bisector']").click()
                page.wait_for_timeout(160)
                page.evaluate("() => window.__sim.dragPointWorld('P', 3.29, 6.62)")
                page.wait_for_timeout(160)
                off_bis = page.evaluate("""() => ({
                    px: window.__sim.getState().st.px,
                    py: window.__sim.getState().st.py,
                    trailLen: window.__sim.getState().st.trail.length,
                    tele: window.__sim.getTelemetry().map(x => x.t || '').join(' | '),
                    clearTxt: (document.getElementById('btn-locus-clear')?.textContent || '').trim()
                })""")
                assert off_bis["trailLen"] == 0, f"[{browser_name}] V4 off-locus bisector pushed trail dot: {off_bis}"
                assert "✓" not in off_bis["tele"], f"[{browser_name}] V4 off-locus bisector falsely showed check mark: {off_bis}"
                assert "|PA − PB|" in off_bis["tele"], f"[{browser_name}] V4 off-locus bisector missing |PA − PB|: {off_bis}"
                assert "(0)" in off_bis["clearTxt"], f"[{browser_name}] V4 off-locus clear button count wrong: {off_bis}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "59_v4_desktop_s6_offlocus_honest.png"))

                page.evaluate("() => window.__sim.dragPointWorld('P', 3.03, 6.62)")
                page.wait_for_timeout(160)
                on_bis = page.evaluate("""() => ({
                    px: window.__sim.getState().st.px,
                    py: window.__sim.getState().st.py,
                    trail: window.__sim.getState().st.trail,
                    tele: window.__sim.getTelemetry().map(x => x.t || '').join(' | '),
                    clearTxt: (document.getElementById('btn-locus-clear')?.textContent || '').trim()
                })""")
                assert abs(on_bis["px"] - 3.0) < 1e-6, f"[{browser_name}] V4 bisector did not magnetically snap to x=3: {on_bis}"
                assert len(on_bis["trail"]) == 1 and abs(on_bis["trail"][0]["x"] - 3.0) < 1e-6, f"[{browser_name}] V4 bisector exact trail dot mismatch: {on_bis}"
                assert "PA = PB ✓" in on_bis["tele"], f"[{browser_name}] V4 exact bisector telemetry missing PA = PB ✓: {on_bis}"
                assert "(1)" in on_bis["clearTxt"], f"[{browser_name}] V4 clear button did not live-update to (1): {on_bis}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "60_v4_desktop_s6_exact_bisector.png"))

                # Teacher Mode ON -> #teacher-cue-bar visible + #notes-modal defaults to Teacher Handbook tab
                page.click("#btn-teacher")
                page.wait_for_timeout(120)
                cue_ok = page.evaluate("""() => {
                    const bar = document.getElementById('teacher-cue-bar');
                    return { hidden: bar.hidden, disp: getComputedStyle(bar).display, txt: (bar.textContent || '').trim() };
                }""")
                assert cue_ok["hidden"] is False and cue_ok["disp"] != "none" and len(cue_ok["txt"]) > 10, f"[{browser_name}] V4 #teacher-cue-bar not visible: {cue_ok}"
                page.click("#btn-notes")
                page.wait_for_timeout(140)
                hb_ok = page.evaluate("""() => ({
                    tabOn: document.querySelector('#notes-modal [data-notes-main="handbook"]')?.classList.contains('on'),
                    flowCards: document.querySelectorAll('#notes-modal .hb-grid .hb-card').length,
                    hasBoard: Boolean(document.querySelector('#notes-modal .hb-board')),
                    exitCards: document.querySelectorAll('#notes-modal .hb-exit-grid .hb-exit-card').length
                })""")
                assert hb_ok["tabOn"] and hb_ok["flowCards"] >= 3 and hb_ok["hasBoard"] and hb_ok["exitCards"] == 3, f"[{browser_name}] V4 Teacher Handbook failed: {hb_ok}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "55_v4_desktop_teacher_handbook.png"))
                page.click("#btn-notes-close")
                page.wait_for_timeout(80)
                page.click("#btn-teacher")
                page.wait_for_timeout(80)

                # #glossary-modal 12 DSE Locus Cards + family filters + jump button
                page.click("#btn-glossary")
                page.wait_for_timeout(140)
                cnt_all = page.locator("#dse-locus-cards .dse-card").count()
                page.locator("#dse-locus-cards button[data-dse-fam='circle']").click()
                page.wait_for_timeout(60)
                cnt_cir = page.locator("#dse-locus-cards .dse-card").count()
                page.locator("#dse-locus-cards button[data-dse-fam='bisector']").click()
                page.wait_for_timeout(60)
                cnt_bis = page.locator("#dse-locus-cards .dse-card").count()
                assert (cnt_all, cnt_cir, cnt_bis) == (12, 4, 6), f"[{browser_name}] V4 DSE card filter counts mismatch: {(cnt_all, cnt_cir, cnt_bis)}"
                page.locator("#dse-locus-cards button[data-dse-jump='s6-dse2015']").first.click()
                page.wait_for_timeout(120)
                assert page.locator("#glossary-modal.open").count() == 0, f"[{browser_name}] V4 DSE card jump did not close glossary"
                assert page.evaluate("() => window.__sim.getState().sceneIdx === 6 && window.__sim.getState().st.activePreset === 's6-dse2015'"), f"[{browser_name}] V4 DSE card jump target wrong"

                # Deep-link ?s=6&beat=2&still=1 lands paused at beatIdx 1
                page.goto(f"{base_url}?debug=1&s=6&beat=2&still=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(100)
                dl_v4 = page.evaluate("() => ({ s: window.__sim.getState().sceneIdx, b: window.__sim.getState().beatIdx, playing: window.__sim.getState().playing })")
                assert dl_v4 == {"s": 6, "b": 1, "playing": False}, f"[{browser_name}] V4 ?s=6&beat=2&still=1 failed: {dl_v4}"

                # S8 warm four centres screenshot
                page.goto(dbg_url(base_url), wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='8']").click()
                page.wait_for_timeout(200)
                assert_layout_clean(page, f"{browser_name}-v4-s8-warm")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "56_v4_desktop_s8_centres_warm.png"))

                # Mobile 390x844 warm cinema + Theatre clearRatio + WA safe zone
                page.set_viewport_size({"width": 390, "height": 844})
                page.wait_for_timeout(180)
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.wait_for_timeout(120)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-dse2015']").click()
                page.wait_for_timeout(220)
                assert_layout_clean(page, f"{browser_name}-v4-mobile-390-warm")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "57_v4_mobile_390_warm.png"))
                page.click("#btn-theatre")
                page.wait_for_timeout(140)
                v4_th = check_theatre_metrics(page, browser_name, "v4-390-warm")
                assert v4_th["clearRatio"] >= 0.68, f"[{browser_name}] V4 mobile theatre clearRatio < 0.68: {v4_th}"
                page.click("#btn-theatre-exit")
                page.wait_for_timeout(80)

                # 11n. Option A: Widescreen 1:1 Equal-Aspect, Zoom +/-/Fit/Reset, Wheel Anchor Zoom, Blank Pan & Mobile
                page.set_viewport_size({"width": 1280, "height": 800})
                page.goto(dbg_url(base_url), wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.wait_for_timeout(120)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-circle']").click()
                page.wait_for_timeout(160)
                set_range("#controls input[type='range']", 5.5)
                page.wait_for_timeout(180)
                c55 = page.evaluate("""() => ({
                    pm: window.__sim.getPlotMetrics(),
                    view: window.__sim.getView(),
                    r: window.__sim.getState().st.locusR,
                    fitCls: document.getElementById('btn-zoom-fit').className,
                    zoomVis: !document.getElementById('stage-zoom').hidden,
                })""")
                assert c55["zoomVis"] and c55["r"] == 5.5, f"[{browser_name}] V4 S6 circle r=5.5 setup fail: {c55}"
                assert c55["pm"]["equalAspect"] is True, f"[{browser_name}] V4 S6 widescreen lost equalAspect: {c55}"
                assert c55["pm"]["area"]["w"] > c55["pm"]["area"]["h"], f"[{browser_name}] V4 S6 plot box not widescreen: {c55['pm']['area']}"
                b55 = c55["pm"]["bounds"]
                assert b55["x0"] <= -5.5 and b55["x1"] >= 5.5 and b55["y0"] <= -5.5 and b55["y1"] >= 5.5, f"[{browser_name}] V4 S6 circle r=5.5 clipped: {b55}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "61_v4_desktop_s6_circle_r55_wide.png"))

                # Zoom in twice -> needs-fit pulse -> Fit restores full circle
                page.click("#btn-zoom-in")
                page.click("#btn-zoom-in")
                page.wait_for_timeout(120)
                z_in = page.evaluate("""() => ({
                    view: window.__sim.getView(),
                    pm: window.__sim.getPlotMetrics(),
                    pct: document.getElementById('btn-zoom-reset').textContent.trim(),
                    needsFit: document.getElementById('btn-zoom-fit').classList.contains('needs-fit')
                })""")
                assert z_in["view"]["zoom"] > 1.5 and z_in["pm"]["equalAspect"] is True, f"[{browser_name}] Zoom-in fail: {z_in}"
                assert z_in["pct"].endswith("%") and z_in["pct"] != "100%", f"[{browser_name}] Zoom pct label stale: {z_in}"
                assert z_in["needsFit"] is True, f"[{browser_name}] Zoom-in did not highlight Fit button: {z_in}"

                page.click("#btn-zoom-fit")
                page.wait_for_timeout(140)
                z_fit = page.evaluate("""() => ({
                    view: window.__sim.getView(),
                    pm: window.__sim.getPlotMetrics(),
                    needsFit: document.getElementById('btn-zoom-fit').classList.contains('needs-fit')
                })""")
                bf = z_fit["pm"]["bounds"]
                assert z_fit["needsFit"] is False and bf["x0"] <= -5.5 and bf["x1"] >= 5.5 and bf["y0"] <= -5.5 and bf["y1"] >= 5.5, f"[{browser_name}] Fit button did not enclose r=5.5: {z_fit}"

                # Zoom out
                page.click("#btn-zoom-out")
                page.wait_for_timeout(100)
                z_out = page.evaluate("() => window.__sim.getView().zoom")
                assert z_out < z_fit["view"]["zoom"], f"[{browser_name}] Zoom-out did not shrink zoom: {z_out} vs {z_fit['view']}"

                # Wheel anchor zoom inside plot area (away from A(0,0) and P(3,0))
                page.click("#btn-zoom-reset")
                page.wait_for_timeout(100)
                cbox = page.locator("#screen").bounding_box()
                anchor_info = page.evaluate("""() => {
                    const pm = window.__sim.getPlotMetrics();
                    const a = pm.area;
                    const qx = a.x + a.w * 0.78;
                    const qy = a.y + a.h * 0.25;
                    const wx = pm.bounds.x0 + ((qx - a.x) / a.w) * (pm.bounds.x1 - pm.bounds.x0);
                    const wy = pm.bounds.y0 + ((a.y + a.h - qy) / a.h) * (pm.bounds.y1 - pm.bounds.y0);
                    return { qx, qy, wx, wy, z0: window.__sim.getView().zoom };
                }""")
                page.mouse.move(cbox["x"] + anchor_info["qx"], cbox["y"] + anchor_info["qy"])
                page.mouse.wheel(0, -120)
                page.wait_for_timeout(120)
                after_w = page.evaluate("""(info) => {
                    const pm = window.__sim.getPlotMetrics();
                    const a = pm.area;
                    const wx = pm.bounds.x0 + ((info.qx - a.x) / a.w) * (pm.bounds.x1 - pm.bounds.x0);
                    const wy = pm.bounds.y0 + ((a.y + a.h - info.qy) / a.h) * (pm.bounds.y1 - pm.bounds.y0);
                    return { wx, wy, z1: window.__sim.getView().zoom };
                }""", anchor_info)
                assert after_w["z1"] > anchor_info["z0"], f"[{browser_name}] Wheel zoom did not increase zoom: {after_w}"
                assert abs(after_w["wx"] - anchor_info["wx"]) < 0.05 and abs(after_w["wy"] - anchor_info["wy"]) < 0.05, f"[{browser_name}] Wheel zoom drifted anchor: {anchor_info} -> {after_w}"

                # Blank-area pan must shift panX/panY without dragging point P
                st_before_pan = page.evaluate("() => ({ px: window.__sim.getState().st.px, py: window.__sim.getState().st.py, v: window.__sim.getView() })")
                sx_pan = cbox["x"] + anchor_info["qx"]
                sy_pan = cbox["y"] + anchor_info["qy"]
                page.mouse.move(sx_pan, sy_pan)
                page.mouse.down()
                page.mouse.move(sx_pan + 60, sy_pan + 40, steps=6)
                page.mouse.up()
                page.wait_for_timeout(120)
                st_after_pan = page.evaluate("() => ({ px: window.__sim.getState().st.px, py: window.__sim.getState().st.py, v: window.__sim.getView() })")
                assert abs(st_after_pan["px"] - st_before_pan["px"]) < 1e-6 and abs(st_after_pan["py"] - st_before_pan["py"]) < 1e-6, f"[{browser_name}] Blank pan moved point P: {st_before_pan} -> {st_after_pan}"
                assert abs(st_after_pan["v"]["panX"] - st_before_pan["v"]["panX"]) > 0.1 and abs(st_after_pan["v"]["panY"] - st_before_pan["v"]["panY"]) > 0.1, f"[{browser_name}] Blank pan did not shift viewport: {st_before_pan} -> {st_after_pan}"

                page.click("#btn-zoom-reset")
                page.wait_for_timeout(100)
                v_rst = page.evaluate("() => window.__sim.getView()")
                assert v_rst == {"zoom": 1, "panX": 0, "panY": 0}, f"[{browser_name}] Zoom reset failed: {v_rst}"

                # S8 obtuse Fit shows O, H, and circumcircle with equalAspect
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='8']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s8-obtuse']").click()
                page.wait_for_timeout(140)
                page.click("#btn-zoom-fit")
                page.wait_for_timeout(180)
                s8_fit = page.evaluate("""() => ({
                    pm: window.__sim.getPlotMetrics(),
                    needsFit: document.getElementById('btn-zoom-fit').classList.contains('needs-fit')
                })""")
                assert s8_fit["pm"]["equalAspect"] is True and s8_fit["needsFit"] is False, f"[{browser_name}] S8 obtuse Fit fail: {s8_fit}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "62_v4_desktop_s8_obtuse_fit.png"))

                # S9 hides #stage-zoom; S0 shows it
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='9']").click()
                page.wait_for_timeout(120)
                assert page.evaluate("() => document.getElementById('stage-zoom').hidden") is True, f"[{browser_name}] S9 did not hide #stage-zoom"
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='0']").click()
                page.wait_for_timeout(120)
                assert page.evaluate("() => document.getElementById('stage-zoom').hidden") is False, f"[{browser_name}] S0 hid #stage-zoom"
                page.click("#btn-zoom-out")
                page.wait_for_timeout(80)
                assert page.evaluate("() => window.__sim.getView().zoom") < 1, f"[{browser_name}] S0 zoom-out failed"

                # Mobile 390x844: zoom bar clear of scale badge/hud/subtitle + Theatre Mode clear of exit btn
                page.set_viewport_size({"width": 390, "height": 844})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-circle']").click()
                page.wait_for_timeout(180)
                mob_z = page.evaluate("""() => {
                    const ov = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
                    const z = document.getElementById('stage-zoom').getBoundingClientRect();
                    const sc = document.getElementById('stage-scale').getBoundingClientRect();
                    const hud = document.querySelector('.hud').getBoundingClientRect();
                    const sub = document.getElementById('subtitle').getBoundingClientRect();
                    return { zW: z.width, ovSc: ov(z, sc), ovHud: ov(z, hud), ovSub: ov(z, sub) };
                }""")
                assert mob_z["zW"] > 0 and mob_z["ovSc"] < 1 and mob_z["ovHud"] < 1 and mob_z["ovSub"] < 1, f"[{browser_name}] Mobile zoom bar overlap: {mob_z}"
                assert_layout_clean(page, f"{browser_name}-v4-mobile-390-zoom")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "63_v4_mobile_390_zoom_wide.png"))
                page.click("#btn-theatre")
                page.wait_for_timeout(140)
                th_z = check_theatre_metrics(page, browser_name, "v4-390-zoom-theatre")
                th_ov = page.evaluate("""() => {
                    const z = document.getElementById('stage-zoom').getBoundingClientRect();
                    const ex = document.getElementById('btn-theatre-exit').getBoundingClientRect();
                    return Math.max(0, Math.min(z.right, ex.right) - Math.max(z.left, ex.left)) * Math.max(0, Math.min(z.bottom, ex.bottom) - Math.max(z.top, ex.top));
                }""")
                assert th_ov < 1 and th_z["clearRatio"] >= 0.68, f"[{browser_name}] Theatre zoom overlaps exit btn: ov={th_ov}, {th_z}"
                page.click("#btn-theatre-exit")
                page.wait_for_timeout(80)

                # 11o. Option B — S6 MathVow Kinetic Locus Modes (all 7 modes / 8 sub-modes), takeover & replay restore
                page.set_viewport_size({"width": 1280, "height": 800})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.wait_for_timeout(120)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-dse2015']").click()
                page.wait_for_timeout(140)
                ks0 = page.evaluate("""() => ({
                    active: window.__sim.getS6KineticState().active,
                    btnOn: document.getElementById('btn-locus-kinetic')?.classList.contains('on'),
                })""")
                assert ks0["active"] is True and ks0["btnOn"] is True, f"[{browser_name}] S6 kinetic demo not active by default: {ks0}"

                page.evaluate("() => window.__sim.setLoopFrac(0.10)")
                page.wait_for_timeout(80)
                p_lo = page.evaluate("() => window.__sim.getS6KineticState().pose")
                page.evaluate("() => window.__sim.setLoopFrac(0.45)")
                page.wait_for_timeout(80)
                p_hi = page.evaluate("() => window.__sim.getS6KineticState().pose")
                assert p_lo and p_hi and abs(p_lo["ev"]["PA"] - p_lo["ev"]["PB"]) < 1e-6 and abs(p_hi["ev"]["PA"] - p_hi["ev"]["PB"]) < 1e-6, f"[{browser_name}] S6 bisector kinetic off-locus: {p_lo} / {p_hi}"
                assert (p_lo["P"]["x"] - 1.5) * (p_hi["P"]["x"] - 1.5) < 0, f"[{browser_name}] S6 bisector kinetic did not cross M(1.5, 2.5): {p_lo['P']} -> {p_hi['P']}"
                page.evaluate("() => window.__sim.setLoopFrac(0.16)")
                page.wait_for_timeout(120)
                assert_layout_clean(page, f"{browser_name}-v4-s6-kinetic-bisector")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "64_v4_desktop_s6_kinetic_bisector_2015.png"))

                # Diameter ∠APB = 90°
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-diameter']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLoopFrac(0.32)")
                page.wait_for_timeout(120)
                kd = page.evaluate("() => window.__sim.getS6KineticState().pose")
                assert kd and kd["valid"] and abs(kd["ev"]["angleDeg"] - 90.0) < 0.1, f"[{browser_name}] S6 diameter kinetic angle != 90: {kd}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "65_v4_desktop_s6_kinetic_diameter_90.png"))

                # Apollonius PA = 2·PB
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-apollonius']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLoopFrac(0.28)")
                page.wait_for_timeout(120)
                ka = page.evaluate("() => window.__sim.getS6KineticState().pose")
                assert ka and ka["valid"] and abs(ka["ev"]["PA"] - 2.0 * ka["ev"]["PB"]) < 1e-5, f"[{browser_name}] S6 apollonius kinetic ratio drift: {ka}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "66_v4_desktop_s6_kinetic_apollonius.png"))

                # Parabola PA = d(P, L)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-parabola']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLoopFrac(0.22)")
                page.wait_for_timeout(120)
                kp = page.evaluate("() => window.__sim.getS6KineticState().pose")
                assert kp and kp["valid"] and abs(kp["ev"]["PA"] - kp["ev"]["dL"]) < 1e-5, f"[{browser_name}] S6 parabola kinetic PA != dL: {kp}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "67_v4_desktop_s6_kinetic_parabola.png"))

                # Dual angle bisector branch swap
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-angle']").click()
                page.wait_for_timeout(80)
                page.evaluate("() => window.__sim.setLoopFrac(0.25)")
                page.wait_for_timeout(60)
                b0 = page.evaluate("() => window.__sim.getS6KineticState().pose.branchIdx")
                page.evaluate("() => window.__sim.setLoopFrac(0.75)")
                page.wait_for_timeout(60)
                b1 = page.evaluate("() => window.__sim.getS6KineticState().pose.branchIdx")
                assert b0 == 0 and b1 == 1, f"[{browser_name}] S6 angle kinetic branches failed: {b0} -> {b1}"

                # Manual takeover on drag P -> Replay restores kinetic demo
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-bisector']").click()
                page.wait_for_timeout(80)
                page.evaluate("() => window.__sim.dragPointWorld('P', 3.29, 6.62)")
                page.wait_for_timeout(100)
                taken = page.evaluate("""() => ({
                    kd: window.__sim.getState().st.kineticDemo,
                    active: window.__sim.getS6KineticState().active,
                    btnOn: document.getElementById('btn-locus-kinetic')?.classList.contains('on'),
                    trailLen: window.__sim.getState().st.trail.length,
                })""")
                assert taken == {"kd": False, "active": False, "btnOn": False, "trailLen": 0}, f"[{browser_name}] Manual takeover failed: {taken}"
                page.click("#btn-replay")
                page.wait_for_timeout(120)
                restored = page.evaluate("""() => ({
                    kd: window.__sim.getState().st.kineticDemo,
                    active: window.__sim.getS6KineticState().active,
                })""")
                assert restored == {"kd": True, "active": True}, f"[{browser_name}] Replay did not restore kinetic demo: {restored}"

                # Mobile 390x844 S6 kinetic bisector (2015 P2 Q24)
                page.set_viewport_size({"width": 390, "height": 844})
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-dse2015']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLoopFrac(0.18)")
                page.wait_for_timeout(140)
                assert_layout_clean(page, f"{browser_name}-v4-mobile-390-s6-kinetic")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "68_v4_mobile_390_s6_kinetic_bisector.png"))

                # 11p. A-tier Kinetic Upgrades — S2 perp dial, S7 chord/tangent/line, S8 swing/construct + mobile 390x844
                page.set_viewport_size({"width": 1280, "height": 800})

                # S2 perp: trap dwell (u=0.24) + exact 90° lock (u=0.70) + manual m2 takeover + replay restore
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='2']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s2-perp']").click()
                page.wait_for_timeout(100)
                ks2_0 = page.evaluate("() => ({ scene: window.__sim.getKineticState().sceneId, active: window.__sim.getKineticState().active, btnOn: document.getElementById('btn-s2-kinetic')?.classList.contains('on') })")
                assert ks2_0 == {"scene": "s2", "active": True, "btnOn": True}, f"[{browser_name}] S2 kinetic not active: {ks2_0}"

                page.evaluate("() => window.__sim.setLoopFrac(0.24)")
                page.wait_for_timeout(120)
                s2_trap = page.evaluate("() => window.__sim.getKineticState().pose")
                assert s2_trap and s2_trap["atTrap"] is True and s2_trap["isPerp"] is False, f"[{browser_name}] S2 trap dwell fail: {s2_trap}"
                assert_layout_clean(page, f"{browser_name}-v4-s2-kinetic-trap")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "70_v4_desktop_s2_kinetic_perp_trap.png"))

                page.evaluate("() => window.__sim.setLoopFrac(0.70)")
                page.wait_for_timeout(120)
                s2_lock = page.evaluate("() => window.__sim.getKineticState().pose")
                assert s2_lock and s2_lock["isPerp"] is True and abs(s2_lock["prod"] + 1) < 1e-4, f"[{browser_name}] S2 90° lock fail: {s2_lock}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "69_v4_desktop_s2_kinetic_perp_90.png"))

                page.evaluate("""() => {
                    const inp = document.querySelector("#controls input[aria-label='L₂ 斜率 m₂'], #controls input[aria-label='L₂ slope m₂']");
                    inp.value = '-1.5';
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                }""")
                page.wait_for_timeout(80)
                s2_off = page.evaluate("() => ({ kd: window.__sim.getState().st.kineticDemo, active: window.__sim.getKineticState().active, btnOn: document.getElementById('btn-s2-kinetic')?.classList.contains('on') })")
                assert s2_off == {"kd": False, "active": False, "btnOn": False}, f"[{browser_name}] S2 manual m2 slider failed takeover: {s2_off}"
                page.click("#btn-replay")
                page.wait_for_timeout(100)
                assert page.evaluate("() => window.__sim.getKineticState().active") is True, f"[{browser_name}] S2 replay did not restore kineticDemo"

                # S7 chord2017: rotating chord with bisector always through G(3, 2)
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='7']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-chord-2017']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLoopFrac(0.0)")
                page.wait_for_timeout(80)
                ch0 = page.evaluate("() => window.__sim.getKineticState().pose")
                page.evaluate("() => window.__sim.setLoopFrac(0.25)")
                page.wait_for_timeout(120)
                ch1 = page.evaluate("() => window.__sim.getKineticState().pose")
                assert ch0 and ch1 and ch0["bisectorPassesG"] is True and ch1["bisectorPassesG"] is True and abs(ch1["angA"] - ch0["angA"]) > 0.2, f"[{browser_name}] S7 chord2017 kinetic fail: {ch0} -> {ch1}"
                assert_layout_clean(page, f"{browser_name}-v4-s7-kinetic-chord")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "71_v4_desktop_s7_kinetic_chord_2017.png"))

                # S7 tangent2024: pincers sweep + manual U.x takeover keeping activePreset + replay restore
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-tangent-2024']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLoopFrac(0.0)")
                page.wait_for_timeout(80)
                t0_pose = page.evaluate("() => window.__sim.getKineticState().pose")
                page.evaluate("() => window.__sim.setLoopFrac(0.40)")
                page.wait_for_timeout(120)
                t1_pose = page.evaluate("() => window.__sim.getKineticState().pose")
                assert t0_pose and t1_pose and t0_pose["tan"]["valid"] is True and t1_pose["tan"]["valid"] is True, f"[{browser_name}] S7 tangent2024 invalid: {t0_pose} / {t1_pose}"
                assert abs(t1_pose["U"]["x"] - t0_pose["U"]["x"]) > 0.5 or abs(t1_pose["U"]["y"] - t0_pose["U"]["y"]) > 0.5, f"[{browser_name}] S7 tangent2024 U did not move"
                assert_layout_clean(page, f"{browser_name}-v4-s7-kinetic-tangent")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "72_v4_desktop_s7_kinetic_tangent_2024.png"))

                page.evaluate("""() => {
                    const inp = document.querySelector("#controls input[aria-label='U.x']");
                    inp.value = '11';
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                }""")
                page.wait_for_timeout(80)
                s7_off = page.evaluate("() => ({ kd: window.__sim.getState().st.kineticDemo, ap: window.__sim.getState().st.activePreset, onCnt: document.querySelectorAll(\"#dock-pills-3 .pill-preset[data-preset-id='s7-tangent-2024'].on\").length })")
                assert s7_off == {"kd": False, "ap": "s7-tangent-2024", "onCnt": 1}, f"[{browser_name}] S7 manual slider broke takeover/preset: {s7_off}"
                page.click("#btn-replay")
                page.wait_for_timeout(100)
                assert page.evaluate("() => window.__sim.getState().st.kineticDemo") is True, f"[{browser_name}] S7 replay did not restore kineticDemo"

                # S7 line kinetic: tangency dwell at u=0.45 and secant at u=0.78
                page.locator("#dock-pills-2 .pill-mode[data-mode-id='B']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLoopFrac(0.45)")
                page.wait_for_timeout(80)
                ln_tan = page.evaluate("() => window.__sim.getKineticState().pose")
                page.evaluate("() => window.__sim.setLoopFrac(0.78)")
                page.wait_for_timeout(80)
                ln_sec = page.evaluate("() => window.__sim.getKineticState().pose")
                assert ln_tan and ln_tan["atTangent"] is True and ln_sec and ln_sec["res"]["relation"] == "secant", f"[{browser_name}] S7 line kinetic fail: {ln_tan} / {ln_sec}"

                # S8 free swing acute -> obtuse (O & H outside) + construct stroke-reveal
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='8']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s8-acute']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLoopFrac(0.68)")
                page.wait_for_timeout(120)
                s8_obt_k = page.evaluate("() => window.__sim.getKineticState().pose")
                assert s8_obt_k and s8_obt_k["mode"] == "swing" and s8_obt_k["isObtuse"] is True and s8_obt_k["t"]["outside"]["O"] is True and s8_obt_k["t"]["outside"]["H"] is True, f"[{browser_name}] S8 acute->obtuse swing fail: {s8_obt_k}"
                assert_layout_clean(page, f"{browser_name}-v4-s8-kinetic-obtuse")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "73_v4_desktop_s8_kinetic_obtuse_swing.png"))

                page.locator("#dock-pills-2 .pill-mode[data-mode-id='B']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLoopFrac(0.32)")
                page.wait_for_timeout(80)
                s8_con_k = page.evaluate("() => window.__sim.getKineticState().pose")
                assert s8_con_k and s8_con_k["mode"] == "construct" and 0 < s8_con_k["stepProgress"] < 1, f"[{browser_name}] S8 construct stroke-reveal fail: {s8_con_k}"

                # V4.1 (A + B + C1): Diameter crash guard, #err auto-clear, dynamic slider bounds, and C1 live tracking
                page.set_viewport_size({"width": 1440, "height": 900})

                # (1) S6 s6-diameter: sliding B.x onto A.x=0 never crashes and guards coincidence
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-diameter']").click()
                page.wait_for_timeout(100)
                page.evaluate("""() => {
                    const inp = document.querySelector("#controls input[aria-label='B.x']");
                    inp.value = '0';
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                }""")
                page.wait_for_timeout(100)
                diam_res = page.evaluate("""() => {
                    const st = window.__sim.getState().st;
                    const err = document.querySelector('#err');
                    const bxInp = document.querySelector("#controls input[aria-label='B.x']");
                    return {
                        bx: st.locusBx,
                        ax: st.locusAx,
                        bxVal: Number(bxInp.value),
                        errVisible: err ? getComputedStyle(err).display !== 'none' : false,
                    };
                }""")
                assert abs(diam_res["bx"] - diam_res["ax"]) >= 0.49, f"[{browser_name}] V4.1 S6 B.x coincided with A: {diam_res}"
                assert abs(diam_res["bxVal"] - diam_res["bx"]) < 1e-6, f"[{browser_name}] V4.1 S6 B.x slider desync: {diam_res}"
                assert diam_res["errVisible"] is False, f"[{browser_name}] V4.1 S6 #err visible after B.x=0: {diam_res}"

                # (2) Error banner auto-recovery on valid redraw
                page.evaluate("""() => {
                    const err = document.querySelector('#err');
                    err.textContent = 'simulated error';
                    err.style.display = 'block';
                    window.__sim.setLoopFrac(0.22);
                }""")
                page.wait_for_timeout(100)
                err_after = page.evaluate("() => getComputedStyle(document.querySelector('#err')).display")
                assert err_after == "none", f"[{browser_name}] V4.1 #err did not auto-clear after valid draw: {err_after}"

                # (8) C1 kinetic slider tracking + seamless handoff on S6 s6-diameter
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-diameter']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLoopFrac(0.35)")
                page.wait_for_timeout(140)
                k_track = page.evaluate("""() => {
                    const pxInp = document.querySelector("#controls input[aria-label='P.x']");
                    const pyInp = document.querySelector("#controls input[aria-label='P.y']");
                    const kp = window.__sim.getS6KineticState().pose?.P;
                    return {
                        pxLive: pxInp.closest('.slider').classList.contains('kinetic-live'),
                        pyLive: pyInp.closest('.slider').classList.contains('kinetic-live'),
                        pxVal: Number(pxInp.value),
                        pyVal: Number(pyInp.value),
                        kp,
                    };
                }""")
                assert k_track["pxLive"] is True and k_track["pyLive"] is True, f"[{browser_name}] V4.1 C1 .kinetic-live missing: {k_track}"
                assert k_track["kp"] and abs(k_track["pxVal"] - k_track["kp"]["x"]) < 0.15 and abs(k_track["pyVal"] - k_track["kp"]["y"]) < 0.15, f"[{browser_name}] V4.1 C1 slider not tracking kinetic P: {k_track}"
                assert_layout_clean(page, f"{browser_name}-v41-s6-kinetic-sliders")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "75_v41_desktop_s6_kinetic_sliders.png"))

                # Touch P.x only -> kineticDemo turns OFF, .kinetic-live clears, st.py locks atomically to live kp.y (not old preset py=5)
                handoff = page.evaluate("""() => {
                    const liveP = window.__sim.getS6KineticState().pose?.P;
                    const expectedPy = liveP ? liveP.y : null;
                    const pxInp = document.querySelector("#controls input[aria-label='P.x']");
                    pxInp.value = '4.2';
                    pxInp.dispatchEvent(new Event('input', { bubbles: true }));
                    const st = window.__sim.getState().st;
                    const pyInp = document.querySelector("#controls input[aria-label='P.y']");
                    return {
                        expectedPy,
                        kd: st.kineticDemo,
                        py: st.py,
                        pxLive: pxInp.closest('.slider').classList.contains('kinetic-live'),
                        pyLive: pyInp.closest('.slider').classList.contains('kinetic-live'),
                    };
                }""")
                assert handoff["kd"] is False and handoff["pxLive"] is False and handoff["pyLive"] is False, f"[{browser_name}] V4.1 C1 handoff failed: {handoff}"
                assert handoff["expectedPy"] is not None and abs(handoff["py"] - handoff["expectedPy"]) < 0.06, f"[{browser_name}] V4.1 C1 sibling P.y jumped instead of locking to live kp.y: {handoff}"

                # (5) S6 widescreen P drag beyond old max 9.5 expands P.x slider max dynamically
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s6-diameter']").click()
                page.wait_for_timeout(100)
                px_exp = page.evaluate("""() => {
                    window.__sim.dragPointWorld('P', 12.0, 5.0);
                    const inp = document.querySelector("#controls input[aria-label='P.x']");
                    return { max: Number(inp.max), val: Number(inp.value), stPx: window.__sim.getState().st.px };
                }""")
                assert px_exp["max"] >= 11 and abs(px_exp["val"] - px_exp["stPx"]) < 0.1, f"[{browser_name}] V4.1 S6 P.x drag did not expand slider: {px_exp}"

                # (3) S3 Fence P 24 -> 40 -> x=18 -> Fence P 12 clamps st.x & syncs --pct
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='3']").click()
                page.wait_for_timeout(100)
                s3_dyn = page.evaluate("""() => {
                    const sF = document.querySelector("#controls input[aria-label*='總圍欄 P']");
                    const sX = document.querySelector("#controls input[aria-label*='闊度 x']");
                    sF.value = '40'; sF.dispatchEvent(new Event('input', { bubbles: true }));
                    const max40 = Number(sX.max);
                    sX.value = '18'; sX.dispatchEvent(new Event('input', { bubbles: true }));
                    sF.value = '12'; sF.dispatchEvent(new Event('input', { bubbles: true }));
                    return {
                        max40,
                        max12: Number(sX.max),
                        val12: Number(sX.value),
                        stX: window.__sim.getState().st.x,
                        pct: sX.style.getPropertyValue('--pct'),
                    };
                }""")
                assert s3_dyn["max40"] >= 22 and s3_dyn["max12"] == 13 and s3_dyn["stX"] == 13 and s3_dyn["val12"] == 13 and s3_dyn["pct"] == "100%", f"[{browser_name}] V4.1 S3 Fence P sync fail: {s3_dyn}"

                # (4) S0 dynamic Usage x max when break-even exceeds 20 GB
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='0']").click()
                page.wait_for_timeout(100)
                s0_max = page.evaluate("""() => {
                    const sA = document.querySelector("#controls input[aria-label*='Plan A']");
                    const sBase = document.querySelector("#controls input[aria-label*='月費']");
                    const sB = document.querySelector("#controls input[aria-label*='Plan B 每']");
                    const sX = document.querySelector("#controls input[aria-label*='用量 x']");
                    sA.value = '80'; sA.dispatchEvent(new Event('input', { bubbles: true }));
                    sBase.value = '700'; sBase.dispatchEvent(new Event('input', { bubbles: true }));
                    sB.value = '60'; sB.dispatchEvent(new Event('input', { bubbles: true }));
                    return Number(sX.max);
                }""")
                assert s0_max >= 35, f"[{browser_name}] V4.1 S0 Usage x max did not expand for 35 GB break-even: {s0_max}"

                # (6) S7 line mode m=3 analytic tangent + drag near tangency + chord2017 max 6.28
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='7']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-2 .pill-mode[data-mode-id='B']").click()
                page.wait_for_timeout(100)
                s7_tan = page.evaluate("""() => {
                    const sM = document.querySelector("#controls input[aria-label='m (斜率)']");
                    sM.value = '3'; sM.dispatchEvent(new Event('input', { bubbles: true }));
                    const btns = [...document.querySelectorAll('#controls button')];
                    const snap = btns.find(b => b.textContent.includes('Δ=0'));
                    if (snap) snap.click();
                    const afterSnapB = window.__sim.getState().st.lineB;
                    window.__sim.dragPointWorld('line', 0, 15.8);
                    const sB = document.querySelector("#controls input[aria-label='b (截距)']");
                    return { bMax: Number(sB.max), afterSnapB, afterDragB: window.__sim.getState().st.lineB };
                }""")
                assert s7_tan["bMax"] >= 16 and s7_tan["afterSnapB"] > 15 and s7_tan["afterDragB"] > 15, f"[{browser_name}] V4.1 S7 m=3 tangent/drag fail: {s7_tan}"
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-chord-2017']").click()
                page.wait_for_timeout(80)
                ch_max = page.evaluate("() => Number(document.querySelector(\"#controls input[aria-label='θ_A']\").max)")
                assert ch_max == 6.28, f"[{browser_name}] V4.1 S7 chord2017 θ_A max expected 6.28, got {ch_max}"

                # (7) S8 drag C below y=0 expands C.y slider min + s8-2019-incentre -> s8-right restores showAll === 1
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='8']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s8-2019-incentre']").click()
                page.wait_for_timeout(80)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s8-right']").click()
                page.wait_for_timeout(80)
                s8_res = page.evaluate("""() => {
                    const showAll = window.__sim.getState().st.showAll;
                    window.__sim.dragPointWorld('C', 3, -2);
                    const sCy = document.querySelector("#controls input[aria-label='C.y']");
                    return { showAll, cyMin: Number(sCy.min), cyVal: Number(sCy.value), stCy: window.__sim.getState().st.cy };
                }""")
                assert s8_res["showAll"] == 1, f"[{browser_name}] V4.1 S8 showAll did not restore to 1: {s8_res}"
                assert s8_res["cyMin"] <= -2 and abs(s8_res["cyVal"] - s8_res["stCy"]) < 0.1, f"[{browser_name}] V4.1 S8 C.y drag did not expand min: {s8_res}"

                # Mobile 390x844 S7 tangent2024 kinetic
                page.set_viewport_size({"width": 390, "height": 844})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='7']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s7-tangent-2024']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLoopFrac(0.35)")
                page.wait_for_timeout(140)
                assert_layout_clean(page, f"{browser_name}-v4-mobile-390-s7-kinetic")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "74_v4_mobile_390_s7_kinetic_tangent.png"))

                # V4.2: S5 curve rendering on mismatched log axes + real raised superscripts (n=2 and n=2.5)
                page.set_viewport_size({"width": 1440, "height": 900})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='5']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-2 .pill-mode[data-mode-id='B']").click()
                page.wait_for_timeout(120)
                s5_v42 = page.evaluate("""() => {
                    const sub = document.querySelector('#subtitle');
                    const sups = [...sub.querySelectorAll('sup')].map(el => el.textContent);
                    const subTxt = sub.textContent || '';
                    const tb = document.querySelector('#mobile-telemetry');
                    const tbSups = tb ? [...tb.querySelectorAll('sup')].map(el => el.textContent) : [];
                    const tbSubs = tb ? [...tb.querySelectorAll('sub')].map(el => el.textContent) : [];
                    return { sups, tbSups, tbSubs, subTxt, hasCaret: subTxt.includes('^'), hasBrace: subTxt.includes('{') };
                }""")
                assert '2' in s5_v42["sups"] and '2' in s5_v42["tbSups"] and '10' in s5_v42["tbSubs"] and not s5_v42["hasCaret"] and not s5_v42["hasBrace"], f"[{browser_name}] V4.2 S5 subtitle/telemetry missing raised <sup>2</sup>/<sub>10</sub>: {s5_v42}"
                assert_layout_clean(page, f"{browser_name}-v42-s5-semilog")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "76_v42_desktop_s5_semilog_curve.png"))

                page.evaluate("""() => {
                    const sN = document.querySelector("#controls input[aria-label*='冪次 n']");
                    sN.value = '2.5';
                    sN.dispatchEvent(new Event('input', { bubbles: true }));
                }""")
                page.wait_for_timeout(140)
                s5_dec = page.evaluate("""() => {
                    const sub = document.querySelector('#subtitle');
                    const sups = [...sub.querySelectorAll('sup')].map(el => el.textContent);
                    const subTxt = sub.textContent || '';
                    const tb = document.querySelector('#mobile-telemetry');
                    const tbSups = tb ? [...tb.querySelectorAll('sup')].map(el => el.textContent) : [];
                    const tbSubs = tb ? [...tb.querySelectorAll('sub')].map(el => el.textContent) : [];
                    return { sups, tbSups, tbSubs, subTxt, hasCaret: subTxt.includes('^'), hasBrace: subTxt.includes('{') };
                }""")
                assert '2.5' in s5_dec["sups"] and '2.5' in s5_dec["tbSups"] and '10' in s5_dec["tbSubs"] and not s5_dec["hasCaret"] and not s5_dec["hasBrace"], f"[{browser_name}] V4.2 S5 decimal sup 2.5 fail: {s5_dec}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "77_v42_desktop_s5_decimal_sup_25.png"))

                page.locator("#dock-pills-3 .dock-pill[data-preset-id='s5-domain-trap']").click()
                page.wait_for_timeout(120)
                assert_layout_clean(page, f"{browser_name}-v42-s5-domain-trap")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "78_v42_desktop_s5_domain_trap.png"))

                # V4.3: Drag-scrubbable #loop-scrub, #film-progress, #timeline + dynamic slider narration
                page.set_viewport_size({"width": 1440, "height": 900})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='2']").click()
                page.wait_for_timeout(100)
                page.locator("#dock-pills-2 .pill-mode[data-mode-id='B']").click()
                page.wait_for_timeout(100)

                # Pause playback first to test pure drag-scrubbing & releasing OUTSIDE the track
                page.click("#btn-play")
                page.wait_for_timeout(60)
                box_scrub = page.locator("#loop-scrub").bounding_box()
                assert box_scrub is not None, f"[{browser_name}] #loop-scrub bounding_box missing"
                page.mouse.move(box_scrub["x"] + box_scrub["width"] * 0.15, box_scrub["y"] + box_scrub["height"] / 2)
                page.mouse.down()
                page.mouse.move(box_scrub["x"] + box_scrub["width"] * 0.50, box_scrub["y"] + box_scrub["height"] / 2, steps=5)
                page.wait_for_timeout(50)
                sub_s2_mid = page.inner_text("#subtitle")
                page.mouse.move(box_scrub["x"] + box_scrub["width"] * 0.72, box_scrub["y"] - 80, steps=5)
                page.mouse.up()
                page.wait_for_timeout(80)
                scrub_res = page.evaluate("""() => ({
                    scrubbing: window.__sim.isScrubbing(),
                    frac: window.__sim.getState().loopFrac,
                    sub: document.querySelector('#subtitle').textContent || '',
                })""")
                assert scrub_res["scrubbing"] is False, f"[{browser_name}] V4.3 sticky _scrubbing after outside release: {scrub_res}"
                assert 0.55 <= scrub_res["frac"] <= 0.88, f"[{browser_name}] V4.3 #loop-scrub drag frac wrong: {scrub_res}"
                assert len(scrub_res["sub"].strip()) >= 8 and scrub_res["sub"] != "", f"[{browser_name}] V4.3 #loop-scrub subtitle empty"
                assert_layout_clean(page, f"{browser_name}-v43-s2-scrub")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "79_v43_desktop_s2_scrub_narr.png"))

                # Drag #film-progress directly
                box_fp = page.locator("#film-progress").bounding_box()
                assert box_fp is not None, f"[{browser_name}] #film-progress bounding_box missing"
                page.mouse.move(box_fp["x"] + box_fp["width"] * 0.12, box_fp["y"] + box_fp["height"] / 2)
                page.mouse.down()
                page.mouse.move(box_fp["x"] + box_fp["width"] * 0.78, box_fp["y"] + box_fp["height"] / 2, steps=5)
                page.mouse.up()
                page.wait_for_timeout(80)
                fp_res = page.evaluate("() => ({ scrubbing: window.__sim.isScrubbing(), frac: window.__sim.getState().loopFrac })")
                assert fp_res["scrubbing"] is False and 0.68 <= fp_res["frac"] <= 0.88, f"[{browser_name}] V4.3 #film-progress drag fail: {fp_res}"

                # Dynamic parameter slider narration across S0, S2, S4, S5, S6, S7, S8 + EN toggle
                slider_checks = [
                    (0, None, "Plan A 每 GB", "80", "rateA", "80"),
                    (2, "B", "L₂ 斜率 m₂", "-2", "m2", "−1"),
                    (4, None, "b (1/b)", "2", "b", "b = 2"),
                    (5, "B", "冪次 n", "2.5", "powerN", "2.5"),
                    (6, None, "P.x", "3", "px", "PA = 3."),
                    (7, "B", "b (截距)", "5", "lineB", "d ="),
                ]
                for s_idx, mode_id, aria_sub, val_str, expect_key, expect_txt in slider_checks:
                    page.locator(f"#dock-pills-1 .dock-pill[data-scene-idx='{s_idx}']").click()
                    page.wait_for_timeout(80)
                    if mode_id:
                        page.locator(f"#dock-pills-2 .pill-mode[data-mode-id='{mode_id}']").click()
                        page.wait_for_timeout(80)
                    sl_res = page.evaluate("""([ariaSub, valStr]) => {
                        const inp = document.querySelector(`#controls input[aria-label*='${ariaSub}']`);
                        if (!inp) return { found: false };
                        inp.value = valStr;
                        inp.dispatchEvent(new Event('input', { bubbles: true }));
                        const wrap = inp.closest('.slider');
                        return {
                            found: true,
                            key: wrap?.dataset?.sliderKey || '',
                            highlighted: Boolean(wrap && wrap.classList.contains('slider-narrating')),
                            sub: document.querySelector('#subtitle')?.textContent || '',
                        };
                    }""", [aria_sub, val_str])
                    assert sl_res["found"] and sl_res["key"] == expect_key and sl_res["highlighted"], f"[{browser_name}] V4.3 slider highlight/key fail s{s_idx}.{expect_key}: {sl_res}"
                    assert expect_txt in sl_res["sub"], f"[{browser_name}] V4.3 slider narration mismatch s{s_idx}.{expect_key}: {sl_res}"
                    if browser_name == "chromium" and s_idx == 6:
                        page.screenshot(path=str(SHOTS_DIR / "80_v43_desktop_s6_slider_narr.png"))

                # S8 construct step slider narration
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='8']").click()
                page.wait_for_timeout(80)
                page.locator("#dock-pills-2 .pill-mode[data-mode-id='B']").click()
                page.wait_for_timeout(80)
                s8_sl = page.evaluate("""() => {
                    const inp = document.querySelector("#controls input[aria-label*='步驟']");
                    inp.value = '5';
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                    return {
                        highlighted: Boolean(inp.closest('.slider')?.classList.contains('slider-narrating')),
                        sub: document.querySelector('#subtitle')?.textContent || '',
                    };
                }""")
                assert s8_sl["highlighted"] and "5." in s8_sl["sub"] and "外心 O" in s8_sl["sub"], f"[{browser_name}] V4.3 S8 step narration fail: {s8_sl}"

                # Tour Mode scrubbing via #loop-scrub and #timeline
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='0']").click()
                page.wait_for_timeout(80)
                page.click("#btn-tour")
                page.wait_for_timeout(140)
                box_tl = page.locator("#timeline").bounding_box()
                assert box_tl is not None, f"[{browser_name}] #timeline bounding_box missing in tour mode"
                page.mouse.move(box_tl["x"] + box_tl["width"] * 0.10, box_tl["y"] + box_tl["height"] / 2)
                page.mouse.down()
                page.mouse.move(box_tl["x"] + box_tl["width"] * 0.72, box_tl["y"] + box_tl["height"] / 2, steps=5)
                page.mouse.up()
                page.wait_for_timeout(100)
                tour_res = page.evaluate("""() => ({
                    beatIdx: window.__sim.getState().beatIdx,
                    scrubbing: window.__sim.isScrubbing(),
                    badge: document.querySelector('#loop-badge')?.textContent || '',
                    scrubVal: Number(document.querySelector('#loop-scrub')?.value || 0),
                })""")
                assert tour_res["scrubbing"] is False and tour_res["beatIdx"] > 0 and "導覽" in tour_res["badge"] and tour_res["scrubVal"] > 45, f"[{browser_name}] V4.3 Tour timeline drag fail: {tour_res}"
                assert_layout_clean(page, f"{browser_name}-v43-tour-scrub")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "81_v43_desktop_tour_scrub.png"))
                page.click("#btn-tour-exit")
                page.wait_for_timeout(80)

                # Mobile 390x844 scrubber layout check
                page.set_viewport_size({"width": 390, "height": 844})
                page.locator("#dock-pills-1 .dock-pill[data-scene-idx='6']").click()
                page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.scrubToFrac(0.45, true)")
                page.wait_for_timeout(100)
                assert_layout_clean(page, f"{browser_name}-v43-mobile-390-scrub")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "82_v43_mobile_390_scrub.png"))
                page.set_viewport_size({"width": 1440, "height": 900})

                # 11o. V4.4 Subtitle Stability, Audio-Master Wait Weights, i18n, Focus Restore, Touch Targets & URL Sync
                page.set_viewport_size({"width": 1280, "height": 800})
                page.goto(f"{base_url}?debug=1&s=0&lang=zh-HK", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(120)

                # P0-1 (V4.5 Seamless Synced Tour): verify positive weights across all 10 stations (zero 999s sentinels)
                tour_weights = page.evaluate("""() => {
                    const out = [];
                    const scs = window.__film.scenes;
                    for (let i = 0; i < scs.length; i++) {
                        const sc = scs[i];
                        const ws = window.__film.getTourBeatWeights(sc);
                        const tl = window.__film.getTourTimeline(sc.id, 'zh');
                        out.push({
                            id: sc.id,
                            ws,
                            cueCount: tl.cues.length,
                            dur: tl.durationSec,
                            firstStart: window.__film.beatStartFrac(sc, 0),
                            lastEnd: window.__film.beatEndFrac(sc, tl.cues.length - 1),
                        });
                    }
                    return out;
                }""")
                for tw in tour_weights:
                    assert tw["cueCount"] >= 3 and tw["dur"] > 5.0, f"[{browser_name}] V4.5 bad timeline on {tw['id']}: {tw}"
                    assert all(0 < w <= 12.0 for w in tw["ws"]), f"[{browser_name}] V4.5 bad cue weight on {tw['id']}: {tw}"
                    assert abs(tw["firstStart"] - 0.0) < 1e-6 and abs(tw["lastEnd"] - 1.0) < 1e-6, f"[{browser_name}] V4.5 unnormalized timeline on {tw['id']}: {tw}"

                # V4.5 runtime: tour on s0 runs continuously with zero wait/goalrow/skip interruptions
                page.click("#btn-tour")
                page.wait_for_timeout(550)
                t0_state = page.evaluate("""() => ({
                    beatIdx: window.__sim.getState().beatIdx,
                    waiting: window.__film.E.waiting,
                    playing: window.__film.E.playing,
                    tourMode: window.__film.E.tourMode,
                    tourTime: window.__film.E.tourTime,
                    sub: document.getElementById('subtitle')?.textContent || '',
                    hasGoalRow: Boolean(document.querySelector('#controls .goalrow')),
                    hasSkipBtn: Boolean(document.querySelector('#controls .btn.skip')),
                })""")
                assert t0_state["tourMode"] is True and t0_state["playing"] is True and t0_state["waiting"] is False, f"[{browser_name}] V4.5 tour did not run cleanly: {t0_state}"
                assert t0_state["hasGoalRow"] is False and t0_state["hasSkipBtn"] is False, f"[{browser_name}] V4.5 interrupt bar leaked into Tour Mode: {t0_state}"
                assert t0_state["beatIdx"] == 0 and "電話月費單" in t0_state["sub"], f"[{browser_name}] V4.5 s0 cue 0 mismatch after 550ms: {t0_state}"

                # Scrub s0 to 0.72 -> x === 10 & subtitle contains 10 GB
                page.evaluate("() => window.__sim.scrubToFrac(0.72, true)")
                page.wait_for_timeout(120)
                s0_sync = page.evaluate("""() => ({
                    x: window.__sim.getState().st.x,
                    waiting: window.__film.E.waiting,
                    sub: document.getElementById('subtitle')?.textContent || '',
                    hasGoalRow: Boolean(document.querySelector('#controls .goalrow')),
                })""")
                assert s0_sync["x"] == 10 and "10 GB" in s0_sync["sub"] and s0_sync["waiting"] is False and s0_sync["hasGoalRow"] is False, f"[{browser_name}] V4.5 s0 sync fail: {s0_sync}"

                # Manual Pause freezes tourTime; Play resumes smoothly without resetting to 0
                page.click("#btn-play")
                paused_t1 = page.evaluate("() => ({ t: window.__film.E.tourTime, playing: window.__film.E.playing })")
                page.wait_for_timeout(350)
                paused_t2 = page.evaluate("() => ({ t: window.__film.E.tourTime, playing: window.__film.E.playing })")
                assert paused_t1["playing"] is False and paused_t2["playing"] is False and abs(paused_t2["t"] - paused_t1["t"]) < 0.02, f"[{browser_name}] V4.5 manual pause failed to freeze tourTime: {paused_t1} -> {paused_t2}"
                page.click("#btn-play")
                page.wait_for_timeout(250)
                resumed = page.evaluate("() => ({ t: window.__film.E.tourTime, playing: window.__film.E.playing })")
                assert resumed["playing"] is True and resumed["t"] >= paused_t2["t"], f"[{browser_name}] V4.5 resume reset or stalled tourTime: {paused_t2} -> {resumed}"

                # Check s1 sync + screenshot 87 (pause first so screenshot captures exact cue deterministically)
                page.evaluate("() => { window.__film.startScene(1); window.__film.pause(); window.__sim.scrubToFrac(0.38, true); }")
                page.wait_for_timeout(120)
                s1_a = page.evaluate("() => ({ m2: window.__sim.getState().st.m2, c2: window.__sim.getState().st.c2, activePreset: window.__sim.getState().st.activePreset, sub: document.getElementById('subtitle')?.textContent || '', hasGoalRow: Boolean(document.querySelector('#controls .goalrow')) })")
                assert s1_a["m2"] == 1 and s1_a["c2"] == -2 and s1_a["activePreset"] is None and s1_a["hasGoalRow"] is False, f"[{browser_name}] V4.5 s1 0.38 sync fail: {s1_a}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "87_v45_desktop_tour_s1_sync.png"))
                page.evaluate("() => window.__sim.scrubToFrac(0.78, true)")
                page.wait_for_timeout(80)
                s1_b = page.evaluate("() => ({ lineKind: window.__sim.getState().st.lineKind, sub: document.getElementById('subtitle')?.textContent || '' })")
                assert s1_b["lineKind"] == "vertical", f"[{browser_name}] V4.5 s1 0.78 sync fail: {s1_b}"

                # Check s2 sync
                page.evaluate("() => { window.__film.startScene(2); window.__film.pause(); window.__sim.scrubToFrac(0.10, true); }")
                page.wait_for_timeout(80)
                s2_a = page.evaluate("() => ({ phase: window.__sim.getState().st.phase })")
                assert s2_a["phase"] == "twopoint", f"[{browser_name}] V4.5 s2 0.10 sync fail: {s2_a}"
                page.evaluate("() => window.__sim.scrubToFrac(0.85, true)")
                page.wait_for_timeout(80)
                s2_b = page.evaluate("() => ({ phase: window.__sim.getState().st.phase, m2: window.__sim.getState().st.m2 })")
                assert s2_b["phase"] == "perp" and s2_b["m2"] == -2, f"[{browser_name}] V4.5 s2 0.85 sync fail: {s2_b}"

                # Check s7 sync + screenshot 88
                page.evaluate("() => { window.__film.startScene(7); window.__film.pause(); window.__sim.scrubToFrac(0.60, true); }")
                page.wait_for_timeout(120)
                s7_sync = page.evaluate("() => ({ phase: window.__sim.getState().st.phase, xVert: window.__sim.getState().st.xVert, sub: document.getElementById('subtitle')?.textContent || '', hasGoalRow: Boolean(document.querySelector('#controls .goalrow')) })")
                assert s7_sync["phase"] == "line" and s7_sync["xVert"] == 5 and s7_sync["hasGoalRow"] is False, f"[{browser_name}] V4.5 s7 0.60 sync fail: {s7_sync}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "88_v45_desktop_tour_s7_sync.png"))

                # Automatic transition s0 -> s1 and persistent HTMLAudioElement reuse check
                page.evaluate("() => { window.__film.startScene(0); window.__film.E.playing = true; window.__film.finishTourStation(); }")
                page.wait_for_timeout(750)
                after_s0 = page.evaluate("() => ({ sceneIdx: window.__sim.getState().sceneIdx, tourMode: window.__film.E.tourMode, playing: window.__film.E.playing, waiting: window.__film.E.waiting })")
                assert after_s0["sceneIdx"] == 1 and after_s0["tourMode"] is True and after_s0["playing"] is True and after_s0["waiting"] is False, f"[{browser_name}] V4.5 s0->s1 auto-advance fail: {after_s0}"

                # Wrap-around s9 -> s0 without stopping
                page.evaluate("() => { window.__film.startScene(9); window.__film.E.playing = true; window.__film.finishTourStation(); }")
                page.wait_for_timeout(750)
                after_s9 = page.evaluate("() => ({ sceneIdx: window.__sim.getState().sceneIdx, tourMode: window.__film.E.tourMode, playing: window.__film.E.playing, finished: window.__film.E.finished })")
                assert after_s9["sceneIdx"] == 0 and after_s9["tourMode"] is True and after_s9["playing"] is True and after_s9["finished"] is False, f"[{browser_name}] V4.5 s9->s0 wrap fail: {after_s9}"

                # Persistent HTMLAudioElement reuse check when voice is enabled across two stations
                page.evaluate("() => { window.__film.audioEngine.setVoiceEnabled(true); window.__film.startScene(0); }")
                page.wait_for_timeout(300)
                el_s0 = page.evaluate("() => { window.__tmpAudioEl = window.__film.audioEngine.audio; return Boolean(window.__tmpAudioEl); }")
                page.evaluate("() => { window.__film.startScene(1); }")
                page.wait_for_timeout(300)
                reused_ok = page.evaluate("() => !window.__tmpAudioEl || window.__film.audioEngine.audio === window.__tmpAudioEl")
                assert reused_ok is True, f"[{browser_name}] V4.5 HTMLAudioElement was not reused across stations (el_s0={el_s0})"

                page.click("#btn-tour-exit")
                page.wait_for_timeout(100)

                # Subtitle flicker check on s0 auto-play (!isScrubbing)
                page.evaluate("() => { window.__sim.goTo(0, 0); window.__sim.setLoopFrac(0.145); }")
                samples = []
                for _ in range(6):
                    page.wait_for_timeout(60)
                    samples.append(page.evaluate("() => document.getElementById('subtitle')?.textContent || ''"))
                assert not any("$301." in s for s in samples), f"[{browser_name}] V4.4 s0 subtitle flickered floating cost: {samples}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "83_v44_desktop_s0_stable_sub.png"))

                # P1-1: Glossary DSE locus cards show zero raw dseCards* keys in ZH & EN
                for lng_check, want_open, want_closed in [("zh", "收起思路", "展開思路與出處"), ("en", "Hide Steps", "Show Steps & Source")]:
                    page.evaluate(f"() => window.__sim.setLanguage('{lng_check}')")
                    page.wait_for_timeout(80)
                    page.click("#btn-glossary")
                    page.wait_for_timeout(140)
                    g_txt = page.evaluate("() => document.getElementById('glossary-body')?.textContent || ''")
                    assert "dseCards" not in g_txt, f"[{browser_name}] V4.4 P1-1 raw dseCards key leaked in {lng_check} glossary!"
                    first_toggle = page.locator("#dse-locus-cards [data-dse-toggle]").first
                    if lng_check == "zh":
                        assert want_closed in (first_toggle.text_content() or ""), f"[{browser_name}] V4.4 P1-1 toggle label mismatch: {first_toggle.text_content()}"
                        first_toggle.click()
                        page.wait_for_timeout(100)
                        assert want_open in (page.locator("#dse-locus-cards [data-dse-toggle]").first.text_content() or ""), f"[{browser_name}] V4.4 P1-1 open toggle mismatch"
                        if browser_name == "chromium":
                            page.locator("#glossary-modal .modal-card").evaluate("el => document.getElementById('dse-locus-cards')?.scrollIntoView({block:'start'})")
                            page.wait_for_timeout(100)
                            page.screenshot(path=str(SHOTS_DIR / "84_v44_desktop_glossary_dse_cards.png"))
                        page.locator("#dse-locus-cards [data-dse-toggle]").first.click()
                        page.wait_for_timeout(80)
                    else:
                        assert want_closed in (first_toggle.text_content() or ""), f"[{browser_name}] V4.4 P1-1 EN toggle label mismatch: {first_toggle.text_content()}"
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(100)
                page.evaluate("() => window.__sim.setLanguage('zh')")
                page.wait_for_timeout(80)

                # P1-2 & P2-12: Mouse-click opener restore & close-button initial focus + aria-labelledby
                for opener_id, close_id, modal_id in [
                    ("btn-quiz", "btn-quiz-close", "quiz-modal"),
                    ("btn-notes", "btn-notes-close", "notes-modal"),
                    ("btn-glossary", "btn-glossary-close", "glossary-modal"),
                ]:
                    labelled_by = page.evaluate(f"() => document.getElementById('{modal_id}')?.getAttribute('aria-labelledby')")
                    assert labelled_by, f"[{browser_name}] V4.4 P2-12 {modal_id} missing aria-labelledby"
                    page.click(f"#{opener_id}")
                    page.wait_for_timeout(120)
                    init_focus = page.evaluate("() => document.activeElement && document.activeElement.id")
                    assert init_focus == close_id, f"[{browser_name}] V4.4 P1-2/P2-12 {modal_id} initial focus expected {close_id}, got {init_focus}"
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(100)
                    restored = page.evaluate("() => ({ activeId: document.activeElement && document.activeElement.id, inert: Boolean(document.getElementById('app').inert) })")
                    assert restored["activeId"] == opener_id and restored["inert"] is False, f"[{browser_name}] V4.4 P1-2 {modal_id} Escape failed to restore {opener_id}: {restored}"

                # P2-10: All 5 Paper 1 long questions render .q-marking when revealed
                page.click("#btn-quiz")
                page.wait_for_timeout(100)
                page.locator("#quiz-modal [data-quiz-tab='long']").click()
                page.wait_for_timeout(120)
                ans_btns = page.locator("#quiz-body button[data-lq-act='answer']")
                assert ans_btns.count() == 5, f"[{browser_name}] V4.4 P2-10 expected 5 LQ answer buttons, got {ans_btns.count()}"
                for i in range(5):
                    ans_btns.nth(i).click()
                    page.wait_for_timeout(40)
                mk_cnt = page.locator("#quiz-body .q-marking").count()
                assert mk_cnt == 5, f"[{browser_name}] V4.4 P2-10 expected 5 .q-marking blocks on long Qs, got {mk_cnt}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "86_v44_desktop_lq_marking.png"))
                page.keyboard.press("Escape")
                page.wait_for_timeout(80)

                # P1-5: URL sync on mode & preset + reload restoration
                page.goto(f"{base_url}?debug=1&s=2&lang=zh-HK", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.locator("#dock-pills-2 .pill-mode[data-mode-id='B']").click()
                page.wait_for_timeout(100)
                qs_mode = page.evaluate("() => location.search")
                assert "phase=perp" in qs_mode, f"[{browser_name}] V4.4 P1-5 phase=perp missing from URL: {qs_mode}"
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(80)
                assert page.evaluate("() => window.__sim.getState().st.phase") == "perp", f"[{browser_name}] V4.4 P1-5 reload lost phase=perp"
                page.locator("#dock-pills-3 .pill-preset[data-preset-id='s2-trap']").click()
                page.wait_for_timeout(100)
                qs_pr = page.evaluate("() => location.search")
                assert "preset=s2-trap" in qs_pr, f"[{browser_name}] V4.4 P1-5 preset=s2-trap missing from URL: {qs_pr}"
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.wait_for_timeout(80)
                assert page.evaluate("() => window.__sim.getState().st.activePreset") == "s2-trap", f"[{browser_name}] V4.4 P1-5 reload lost preset=s2-trap"

                # P2-16: 1180x820 scrollHeight <= 820
                page.set_viewport_size({"width": 1180, "height": 820})
                page.evaluate("() => window.__sim.goTo(0, 0)")
                page.wait_for_timeout(120)
                sh_1180 = page.evaluate("() => document.documentElement.scrollHeight")
                assert sh_1180 <= 820, f"[{browser_name}] V4.4 P2-16 1180x820 scrollHeight={sh_1180} > 820"

                # P1-3 & P1-4: 390x844 #btn-theatre inside viewport + clickable + >=44px touch targets
                page.set_viewport_size({"width": 390, "height": 844})
                page.evaluate("() => window.scrollTo(0, 0)")
                page.wait_for_timeout(160)
                v44_mob = page.evaluate("""() => {
                    const th = document.getElementById('btn-theatre');
                    const r = th.getBoundingClientRect();
                    const cx = r.left + r.width / 2;
                    const cy = r.top + r.height / 2;
                    const hit = document.elementFromPoint(cx, cy);
                    const hitOk = Boolean(hit && (hit === th || th.contains(hit)));
                    const sels = '.top-actions .btn, .seg-btn, .util-chip, .sz-btn, .pbtn, .dock-pill';
                    const small = Array.from(document.querySelectorAll(sels))
                        .filter(el => el.offsetParent !== null)
                        .map(el => ({ id: el.id || el.className, txt: el.textContent.trim().slice(0, 14), w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height }))
                        .filter(m => m.w < 43.5 || m.h < 43.5);
                    return { right: r.right, left: r.left, hitOk, small };
                }""")
                assert v44_mob["right"] <= 390 and v44_mob["hitOk"], f"[{browser_name}] V4.4 P1-3 390x844 #btn-theatre not visible/clickable: {v44_mob}"
                assert len(v44_mob["small"]) == 0, f"[{browser_name}] V4.4 P1-4 390x844 touch targets <44px: {v44_mob['small']}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "85_v44_mobile_390_theatre_visible.png"))

                # P2-13: EN Theatre Mode #btn-theatre-exit has zero CJK characters
                page.click("#btn-lang")
                page.wait_for_timeout(100)
                page.click("#btn-theatre")
                page.wait_for_timeout(120)
                en_th_exit = page.evaluate("() => document.getElementById('btn-theatre-exit')?.textContent || ''")
                assert not re.search(r"[\u4e00-\u9fff]", en_th_exit) and "Exit" in en_th_exit, f"[{browser_name}] V4.4 P2-13 EN theatre exit contains CJK: {en_th_exit}"
                en_th_m = check_theatre_metrics(page, browser_name, "v44-en-390-theatre")
                assert en_th_m["clearRatio"] >= 0.68
                page.click("#btn-theatre-exit")
                page.wait_for_timeout(80)
                page.click("#btn-lang")
                page.wait_for_timeout(80)

                # 11p. V4.6 Compact Icon Toolbar, 3-State Max Canvas, Mobile Zoom Collapse & HKDSE Vertical Proof Steps
                page.set_viewport_size({"width": 1280, "height": 800})
                page.evaluate("() => { window.__sim.setLanguage('zh'); window.__sim.setConsoleMode('full'); window.__sim.goTo(6, 0); window.__sim.applyPreset('s6-circle'); window.scrollTo(0, 0); }")
                page.wait_for_timeout(160)
                v46_desk_full = page.evaluate("""() => {
                    const top = document.getElementById('top-bar').getBoundingClientRect();
                    const stage = document.getElementById('stage').getBoundingClientRect();
                    const specCnt = document.querySelectorAll('.spec-strip').length;
                    const tipBtns = ['#btn-tour', '#btn-quiz', '#btn-notes', '#btn-glossary', '#btn-teacher', '#btn-theatre', '#btn-console-mode', '#btn-play', '#btn-replay', '#btn-speed', '#btn-prev-scene', '#btn-next-scene'];
                    const missingTips = tipBtns.filter(s => {
                        const el = document.querySelector(s);
                        return !el || !(el.getAttribute('data-tip') || '').trim();
                    });
                    const pm = window.__sim.getPlotMetrics();
                    const mobChipHidden = document.getElementById('btn-telemetry-toggle')?.offsetParent === null;
                    return { topH: top.height, stageH: stage.height, specCnt, missingTips, equalAspect: pm.equalAspect, mobChipHidden, mode: document.body.dataset.consoleMode };
                }""")
                assert v46_desk_full["specCnt"] == 0, f"[{browser_name}] V4.6 .spec-strip should be removed"
                assert v46_desk_full["mobChipHidden"] is True, f"[{browser_name}] V4.6 #btn-telemetry-toggle should be hidden on desktop"
                assert v46_desk_full["topH"] <= 58, f"[{browser_name}] V4.6 desktop .top height={v46_desk_full['topH']} > 58"
                assert len(v46_desk_full["missingTips"]) == 0, f"[{browser_name}] V4.6 missing data-tip: {v46_desk_full['missingTips']}"
                assert v46_desk_full["equalAspect"] is True, f"[{browser_name}] V4.6 desktop full equalAspect broken"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "89_v46_desktop_iconbar_full.png"))

                # EN tooltip / aria / text zero-CJK audit on toolbar buttons
                page.evaluate("() => window.__sim.setLanguage('en')")
                page.wait_for_timeout(100)
                en_cjk_bad = page.evaluate("""() => {
                    const sels = ['#btn-lang', '#btn-tour', '#btn-quiz', '#btn-notes', '#btn-glossary', '#btn-teacher', '#btn-theatre', '#btn-console-mode', '#btn-play', '#btn-replay', '#btn-speed', '#btn-prev-scene', '#btn-next-scene', '#btn-view-all', '#btn-view-f', '#btn-view-nf'];
                    const re = /[\\u4e00-\\u9fff]/;
                    const bad = [];
                    for (const s of sels) {
                        const el = document.querySelector(s);
                        if (!el) continue;
                        const tip = el.getAttribute('data-tip') || '';
                        const aria = el.getAttribute('aria-label') || '';
                        const txt = s === '#btn-lang' ? '' : (el.textContent || '');
                        if (re.test(tip) || re.test(aria) || re.test(txt)) bad.push({ s, tip, aria, txt });
                    }
                    return bad;
                }""")
                assert len(en_cjk_bad) == 0, f"[{browser_name}] V4.6 EN icon toolbar CJK leak: {en_cjk_bad}"
                page.evaluate("() => window.__sim.setLanguage('zh')")
                page.wait_for_timeout(80)

                # 3-state console cycle via #btn-console-mode and KeyC
                page.click("#btn-console-mode")
                page.wait_for_timeout(260)
                v46_desk_sliders = page.evaluate("() => ({ mode: document.body.dataset.consoleMode, stageH: document.getElementById('stage').getBoundingClientRect().height, eq: window.__sim.getPlotMetrics().equalAspect })")
                assert v46_desk_sliders["mode"] == "sliders" and v46_desk_sliders["eq"] is True and v46_desk_sliders["stageH"] > v46_desk_full["stageH"], f"[{browser_name}] V4.6 sliders mode failed: {v46_desk_sliders} vs full {v46_desk_full['stageH']}"

                page.click("#btn-console-mode")
                page.wait_for_timeout(260)
                v46_desk_hidden = page.evaluate("() => ({ mode: document.body.dataset.consoleMode, stageH: document.getElementById('stage').getBoundingClientRect().height, eq: window.__sim.getPlotMetrics().equalAspect })")
                assert v46_desk_hidden["mode"] == "hidden" and v46_desk_hidden["eq"] is True and v46_desk_hidden["stageH"] > v46_desk_sliders["stageH"], f"[{browser_name}] V4.6 hidden mode failed: {v46_desk_hidden} vs sliders {v46_desk_sliders['stageH']}"
                assert v46_desk_hidden["stageH"] / 800.0 >= 0.72, f"[{browser_name}] V4.6 desktop max canvas ratio < 0.72: {v46_desk_hidden['stageH'] / 800.0:.3f}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "90_v46_desktop_max_canvas.png"))

                page.keyboard.press("KeyC")
                page.wait_for_timeout(220)
                assert page.evaluate("() => document.body.dataset.consoleMode") == "full", f"[{browser_name}] V4.6 KeyC did not cycle hidden -> full"
                page.keyboard.press("KeyC")
                page.wait_for_timeout(140)
                assert page.evaluate("() => document.body.dataset.consoleMode") == "sliders", f"[{browser_name}] V4.6 KeyC did not cycle full -> sliders"
                page.evaluate("() => window.__sim.setConsoleMode('full')")
                page.wait_for_timeout(180)

                # Mobile 390x844: exact 2-row top bar, 7 single-row 44x44 icons, collapsed #stage-zoom pill, 3-state console growth
                page.set_viewport_size({"width": 390, "height": 844})
                page.evaluate("() => { window.__sim.setConsoleMode('full'); window.__sim.goTo(6, 0); window.__sim.applyPreset('s6-circle'); window.scrollTo(0, 0); }")
                page.wait_for_timeout(220)
                v46_mob = page.evaluate("""() => {
                    const top = document.getElementById('top-bar').getBoundingClientRect();
                    const stage = document.getElementById('stage').getBoundingClientRect();
                    const btns = Array.from(document.querySelectorAll('.top-tools button')).filter(el => el.offsetParent !== null);
                    const rects = btns.map(el => {
                        const r = el.getBoundingClientRect();
                        return { id: el.id, top: r.top, left: r.left, right: r.right, w: r.width, h: r.height };
                    });
                    const yMin = Math.min(...rects.map(r => r.top));
                    const yMax = Math.max(...rects.map(r => r.top));
                    const z = document.getElementById('stage-zoom').getBoundingClientRect();
                    const ov = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
                    const hud = document.querySelector('.hud').getBoundingClientRect();
                    const sc = document.getElementById('stage-scale').getBoundingClientRect();
                    return {
                        topH: top.height,
                        stageH: stage.height,
                        btnCount: rects.length,
                        ySpan: yMax - yMin,
                        rects,
                        zW: z.width,
                        ovHud: ov(z, hud),
                        ovSc: ov(z, sc),
                    };
                }""")
                assert v46_mob["topH"] <= 122, f"[{browser_name}] V4.6 mobile .top height={v46_mob['topH']} > 122"
                assert v46_mob["btnCount"] == 7, f"[{browser_name}] V4.6 mobile expected 7 icon buttons in .top-tools, got {v46_mob['btnCount']}"
                assert v46_mob["ySpan"] < 4, f"[{browser_name}] V4.6 mobile .top-tools wrapped onto multiple rows: {v46_mob['rects']}"
                bad_mob_btns = [r for r in v46_mob["rects"] if r["right"] > 390.5 or r["w"] < 43.5 or r["h"] < 43.5]
                assert len(bad_mob_btns) == 0, f"[{browser_name}] V4.6 mobile icon buttons overflow or <44px: {bad_mob_btns}"
                assert v46_mob["zW"] <= 95 and v46_mob["ovHud"] < 1 and v46_mob["ovSc"] < 1, f"[{browser_name}] V4.6 mobile #stage-zoom collapsed check failed: {v46_mob}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "91_v46_mobile_390_compact_top.png"))

                # Toggle zoom pill open & back closed
                page.click("#btn-zoom-toggle")
                page.wait_for_timeout(120)
                z_open = page.evaluate("() => ({ open: document.getElementById('stage-zoom').classList.contains('zoom-open'), fitVis: document.getElementById('btn-zoom-fit').offsetParent !== null })")
                assert z_open["open"] and z_open["fitVis"], f"[{browser_name}] V4.6 mobile zoom toggle failed to expand: {z_open}"
                page.click("#btn-zoom-toggle")
                page.wait_for_timeout(80)

                # Mobile 3-state console growth
                page.click("#btn-console-mode")
                page.wait_for_timeout(200)
                mob_sl_h = page.evaluate("() => document.getElementById('stage').getBoundingClientRect().height")
                page.click("#btn-console-mode")
                page.wait_for_timeout(200)
                mob_hd_h = page.evaluate("() => document.getElementById('stage').getBoundingClientRect().height")
                assert mob_hd_h > mob_sl_h > v46_mob["stageH"], f"[{browser_name}] V4.6 mobile stage did not grow: full={v46_mob['stageH']}, sliders={mob_sl_h}, hidden={mob_hd_h}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "92_v46_mobile_390_max_canvas.png"))
                page.evaluate("() => window.__sim.setConsoleMode('full')")
                page.wait_for_timeout(100)

                # HKDSE Vertical Proof Steps check (zh & en): LQ3, MC q10_sm16_2018, DSE card 2015p2q24
                page.set_viewport_size({"width": 1280, "height": 800})
                for lng in ("zh", "en"):
                    page.evaluate(f"() => window.__sim.setLanguage('{lng}')")
                    page.wait_for_timeout(60)
                    page.click("#btn-quiz")
                    page.wait_for_timeout(100)
                    page.locator("#quiz-modal [data-quiz-tab='long']").click()
                    page.wait_for_timeout(100)
                    lq3_btn = page.locator("#lq-ans-lq3_2025_p1_q13")
                    if "隱藏" not in (lq3_btn.text_content() or "") and "Hide" not in (lq3_btn.text_content() or ""):
                        lq3_btn.click()
                        page.wait_for_timeout(100)
                    lq3_chk = page.evaluate("""() => {
                        const card = document.querySelector("[data-lq-id='lq3_2025_p1_q13']");
                        const txt = card ? card.textContent : '';
                        return {
                            partHdr: card ? card.querySelectorAll('.proof-part-hdr').length : 0,
                            dash: card ? card.querySelectorAll('.proof-row.has-dash').length : 0,
                            reason: card ? card.querySelectorAll('.proof-reason').length : 0,
                            frac: card ? card.querySelectorAll('.mfrac').length : 0,
                            mark: card ? card.querySelectorAll('.proof-mark').length : 0,
                            rawSub: /\\b(?:m_(?:[A-Za-zΓ⊥]+)|M_(?:[A-Z]{2})|[xy]_M)\\b/.test(txt),
                        };
                    }""")
                    assert lq3_chk["partHdr"] >= 2 and lq3_chk["dash"] >= 1 and lq3_chk["reason"] >= 1 and lq3_chk["frac"] >= 1 and lq3_chk["mark"] >= 1 and not lq3_chk["rawSub"], f"[{browser_name}] V4.6 LQ3 proof ({lng}) failed: {lq3_chk}"
                    if browser_name == "chromium" and lng == "zh":
                        page.locator("[data-lq-id='lq3_2025_p1_q13'] .proof-sheet").scroll_into_view_if_needed()
                        page.wait_for_timeout(80)
                        page.screenshot(path=str(SHOTS_DIR / "93_v46_desktop_lq3_proof_steps.png"))

                    # Mobile screenshot of LQ3 proof sheet in zh
                    if browser_name == "chromium" and lng == "zh":
                        page.set_viewport_size({"width": 390, "height": 844})
                        page.wait_for_timeout(140)
                        page.locator("[data-lq-id='lq3_2025_p1_q13'] .proof-sheet").scroll_into_view_if_needed()
                        page.wait_for_timeout(100)
                        page.screenshot(path=str(SHOTS_DIR / "94_v46_mobile_390_lq3_proof.png"))
                        page.set_viewport_size({"width": 1280, "height": 800})
                        page.wait_for_timeout(100)

                    # MC q10_sm16_2018 proofRows check
                    page.locator("#quiz-modal [data-quiz-tab='mc']").click()
                    page.wait_for_timeout(80)
                    page.locator("#quiz-modal .q-dot").nth(9).click()
                    page.wait_for_timeout(80)
                    if page.locator("#quiz-modal .q-explain .proof-sheet").count() == 0:
                        page.locator("#quiz-modal .q-opt").nth(3).click()
                        page.wait_for_timeout(50)
                        page.click("#btn-quiz-check")
                        page.wait_for_timeout(80)
                    mc_chk = page.evaluate("""() => {
                        const exp = document.querySelector('#quiz-modal .q-explain');
                        const txt = exp ? exp.textContent : '';
                        return {
                            rows: exp ? exp.querySelectorAll('.proof-row').length : 0,
                            frac: exp ? exp.querySelectorAll('.mfrac').length : 0,
                            mark: exp ? exp.querySelectorAll('.proof-mark').length : 0,
                            rawSub: /\\b(?:m_(?:[A-Za-zΓ⊥]+)|M_(?:[A-Z]{2})|[xy]_M)\\b/.test(txt),
                        };
                    }""")
                    assert mc_chk["rows"] >= 3 and mc_chk["mark"] >= 1 and not mc_chk["rawSub"], f"[{browser_name}] V4.6 MC q10 proof ({lng}) failed: {mc_chk}"
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(80)

                    # Glossary DSE card 2015p2q24 proofRows check
                    page.click("#btn-glossary")
                    page.wait_for_timeout(100)
                    tog_btn = page.locator("#glossary-modal button[data-dse-toggle='2015p2q24']")
                    if page.locator("#glossary-modal [data-dse-card='2015p2q24'] .proof-sheet").count() == 0:
                        tog_btn.click()
                        page.wait_for_timeout(80)
                    dse_chk = page.evaluate("""() => {
                        const card = document.querySelector("#glossary-modal [data-dse-card='2015p2q24']");
                        const txt = card ? card.textContent : '';
                        return {
                            rows: card ? card.querySelectorAll('.proof-row').length : 0,
                            reason: card ? card.querySelectorAll('.proof-reason').length : 0,
                            rawSub: /\\b(?:m_(?:[A-Za-zΓ⊥]+)|M_(?:[A-Z]{2})|[xy]_M)\\b/.test(txt),
                        };
                    }""")
                    assert dse_chk["rows"] >= 3 and dse_chk["reason"] >= 1 and not dse_chk["rawSub"], f"[{browser_name}] V4.6 DSE card 2015p2q24 proof ({lng}) failed: {dse_chk}"
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(80)
                page.evaluate("() => window.__sim.setLanguage('zh')")
                page.wait_for_timeout(60)

                # 12. Verify reduced motion context
                rm_ctx = browser.new_context(viewport={"width": 1180, "height": 740}, reduced_motion="reduce")
                rm_page = rm_ctx.new_page()
                rm_page.goto(base_url, wait_until="domcontentloaded")
                rm_page.wait_for_function("() => window.__ready === true", timeout=10000)
                assert_layout_clean(rm_page, f"{browser_name}-reduced-motion")
                rm_ctx.close()

                assert len(console_errors) == 0, f"[{browser_name}] Console errors: {console_errors}"
                assert len(page_errors) == 0, f"[{browser_name}] Page errors: {page_errors}"
                assert len(failed_reqs) == 0, f"[{browser_name}] Failed requests: {failed_reqs}"

                report["browsers"][browser_name] = {
                    "ok": True,
                    "consoleErrors": len(console_errors),
                    "pageErrors": len(page_errors),
                    "failedRequests": len(failed_reqs),
                    "theatreClearRatio": round(theatre_metrics["clearRatio"], 3),
                }
                context.close()
                browser.close()
    finally:
        httpd.shutdown()

    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
