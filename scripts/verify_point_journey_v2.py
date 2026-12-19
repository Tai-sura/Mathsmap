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
        const truncated = btns.filter(b => b.scrollWidth > b.clientWidth + 2).map(b => b.textContent.trim());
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

                page.goto(f"{base_url}?debug=1", wait_until="domcontentloaded")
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
                assert "All Rights Reserved" in footer_en, f"Footer not translated to EN: {footer_en}"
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
                page.goto(f"{base_url}?lang=en&s=5&preset=s5-exp-semilog&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                assert page.locator('#dock-row-3 .dock-pill[data-preset-id="s5-exp-semilog"].on').count() == 1, "AUD-V22-004 pure ?preset= did not highlight active preset in #dock-row-3!"
                assert "y = 3 · 2ˣ" in page.text_content("#mobile-telemetry"), f"AUD-V22-004 pure ?preset= left #mobile-telemetry stale: {page.text_content('#mobile-telemetry')}"

                page.goto(f"{base_url}?lang=en&s=8&preset=s8-obtuse&paused=1&teacher=1", wait_until="domcontentloaded")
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
                page.goto(base_url, wait_until="domcontentloaded")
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
                page.goto(f"{base_url}?lang=zh&s=8&preset=s8-obtuse&phase=construct&active=H&constrStep=5&paused=1", wait_until="domcontentloaded")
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

                page.goto(f"{base_url}?lang=zh&s=7&b=1&preset=s7-vert-tangent&lineKind=vertical&xVert=5&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                dl7 = page.evaluate("() => window.__sim.getState()")
                assert dl7["sceneIdx"] == 7 and dl7["st"]["lineKind"] == "vertical" and dl7["st"]["xVert"] == 5
                assert page.evaluate("() => window.__sim.getPlotMetrics().equalAspect") is True
                assert page.evaluate("() => document.querySelector('.bar').getBoundingClientRect().bottom <= window.innerHeight + 1"), "AUD-V23-003 desktop S7 control bar clipped below fold!"
                assert_layout_clean(page, f"{browser_name}-s7-vert-tangent")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "18_desktop_s7_tangent_perp.png"))

                page.goto(f"{base_url}?s=5&preset=s5-base2&base=2&speed=1.5&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                dl5 = page.evaluate("() => window.__sim.getState()")
                assert dl5["sceneIdx"] == 5 and dl5["st"]["base"] == 2 and dl5["speed"] == 1.5, f"S5 base/speed Deep Link fail: {dl5}"
                assert page.text_content("#btn-speed").strip() == "1.5×"

                page.goto(base_url, wait_until="domcontentloaded")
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
                assert "Voice: ON" in page.text_content("#btn-voice")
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
                page.goto(f"{base_url}?s=3&preset=s3-domain&tutor=0&paused=1", wait_until="domcontentloaded")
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

                page.goto(f"{base_url}?lang=zh&s=7&b=1&preset=s7-vert-tangent&lineKind=vertical&xVert=5&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                page.keyboard.press("KeyH")
                page.wait_for_timeout(150)
                s7_st = page.evaluate("() => window.__sim.getState()")
                assert s7_st["tutorState"]["mood"] == "eureka" and s7_st["tutorState"]["bubbleLevel"] == 1, f"S7 eureka tutor mismatch: {s7_st}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "22_desktop_tutor_eureka_s7.png"))

                page.goto(f"{base_url}?lang=zh&s=8&preset=s8-obtuse&teacher=1&paused=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                snap8 = page.evaluate("() => window.__sim.clickTutor()")
                page.wait_for_timeout(150)
                assert snap8["bubbleLevel"] == 1 and snap8["trap"] is True, f"Teacher S8 prompt card mismatch: {snap8}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "23_desktop_tutor_teacher_s8.png"))

                page.set_viewport_size({"width": 390, "height": 844})
                page.goto(f"{base_url}?lang=zh&s=3&preset=s3-domain&paused=1", wait_until="domcontentloaded")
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
                    page.goto(base_url, wait_until="domcontentloaded")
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
                page.goto(f"{base_url}?debug=1", wait_until="domcontentloaded")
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
                    assert 3 <= len(p_labels) <= 7, f"[{browser_name}] Station {s_i} preset count invalid: {p_labels}"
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
                assert len(gl_check["verified"]) == 3 and "Verified Papers" in gl_check["verified"][0], f"[{browser_name}] Bad verified badge: {gl_check['verified']}"
                assert len(gl_check["pending"]) == 5, f"[{browser_name}] Unexpected pending badges: {gl_check['pending']}"
                for rtxt in gl_check["refs"]:
                    assert re.search(r"[\u4e00-\u9fff]", rtxt) is None, f"[{browser_name}] CJK leaked into EN .p-refs: {rtxt}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "29_desktop_v27_glossary_en.png"))
                page.click("#btn-glossary-close")
                page.click("#btn-lang")

                # Deep-link ?scene= / ?station= aliases and live hashchange without reload
                page.goto(f"{base_url}?scene=s3", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                assert page.evaluate("() => window.__sim.getState().sceneIdx") == 3, f"[{browser_name}] ?scene=s3 failed"

                page.goto(f"{base_url}?station=6", wait_until="domcontentloaded")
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
                assert page.locator("#dock-pills-2 .dock-pill[data-mode-id]").count() == 6, f"[{browser_name}] S6 expected 6 modes A-F"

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
                page.goto(f"{base_url}?lang=zh&s=7&preset=s7-std&paused=1", wait_until="domcontentloaded")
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
                page.goto(f"{base_url}?lang=zh&s=7&preset=s7-lead2&paused=1", wait_until="domcontentloaded")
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
                page.goto(f"{base_url}?lang=zh&s=6&preset=s6-bisector&paused=1", wait_until="domcontentloaded")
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
                page.goto(f"{base_url}?lang=zh&paused=1", wait_until="domcontentloaded")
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
                assert "x² + y²" not in tele_k0_eq and ("4x" in tele_k0_eq or "−4x" in tele_k0_eq), f"[{browser_name}] V3.2 S7 k=0 wrong equation: {tele_k0_list}"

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
