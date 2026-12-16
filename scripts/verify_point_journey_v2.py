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
import socketserver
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
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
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

                page.goto(base_url, wait_until="domcontentloaded")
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

                # 3. Verify Bug 3 Fix: s3 Garden PiP & a=0 linear guard
                page.evaluate("() => window.__sim.goTo(3, 1)")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "02_desktop_s3_garden_pip.png"))
                page.evaluate("() => window.__sim.goTo(3, 2, { a: 0, h: 2, k: 3 })")
                s3_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "退化" in s3_tele or "Degenerate" in s3_tele, f"Bug 3 a=0 guard missing: {s3_tele}"

                # 4. Verify Bug 6 Fix: s4 asymmetric family + P -> P'
                page.evaluate("() => window.__sim.goTo(4, 1)")
                s4_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "P(" in s4_tele and "P′(" in s4_tele, f"Bug 6 P->P' missing: {s4_tele}"

                # 5. Verify Bug 2 Fix: s6 true free drag (px !== 3) & BOTH angle bisectors
                page.evaluate("() => window.__sim.goTo(6, 0)")
                page.evaluate("() => window.__sim.dragPointWorld('P', 1.0, 4.0)")
                s6_st = page.evaluate("() => window.__sim.getState().st")
                assert abs(s6_st["px"] - 1.0) < 0.2, f"Bug 2 free drag locked px: {s6_st}"
                page.evaluate("() => window.__sim.goTo(6, 1, { mode: 'angle', px: 2, py: -2 })")
                s6_tele = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "y = x" in s6_tele and "y = −x" in s6_tele, f"Bug 2 second bisector missing: {s6_tele}"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "03_desktop_s6_angle_bisectors.png"))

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

                # Capture S9 Finale
                page.evaluate("() => window.__sim.goTo(9, 1)")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "10_desktop_s9_finale.png"))

                # 8. Verify MAT-030: Language toggle preserves points, scene, beat & updates <html lang>
                page.evaluate("() => window.__sim.goTo(8, 0)")
                page.evaluate("() => window.__sim.applyPreset('s8-obtuse')")
                pre_lang_state = page.evaluate("() => window.__sim.getState()")
                page.click("#btn-lang")
                post_lang_state = page.evaluate("() => window.__sim.getState()")
                html_lang = page.evaluate("() => document.documentElement.lang")
                assert html_lang == "en", f"MAT-030 <html lang> not updated: {html_lang}"
                assert post_lang_state["sceneIdx"] == pre_lang_state["sceneIdx"]
                assert post_lang_state["beatIdx"] == pre_lang_state["beatIdx"]
                assert abs(post_lang_state["st"]["cx"] - pre_lang_state["st"]["cx"]) < 1e-6
                page.click("#btn-lang")
                assert page.evaluate("() => document.documentElement.lang") == "zh-HK"

                # 9. Verify SessionStateStack on Quiz open -> Escape restore & Quiz Jump -> beatIdx + preset + stackDepth === 0
                page.evaluate("() => window.__sim.goTo(8, 0)")
                page.evaluate("() => window.__sim.applyPreset('s8-obtuse')")
                before_quiz = page.evaluate("() => window.__sim.getState()")
                page.click("#btn-quiz")
                assert page.locator("#quiz-modal.open").count() == 1
                assert page.locator("#quiz-modal .q-explain").count() == 0, "AUD-014 empty q-explain box visible!"
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "05_desktop_quiz_modal.png"))
                page.keyboard.press("Escape")
                assert page.locator("#quiz-modal.open").count() == 0
                after_quiz = page.evaluate("() => window.__sim.getState()")
                assert after_quiz["sceneIdx"] == before_quiz["sceneIdx"] and after_quiz["stackDepth"] == 0

                # Test Quiz Jump q3 -> station 3, beat 2, s3-vertex (AUD-003)
                page.click("#btn-quiz")
                page.locator("#quiz-modal .q-dot", has_text="3").click()
                page.locator("#quiz-modal [data-quiz-action='jump']").click()
                assert page.locator("#quiz-modal.open").count() == 0
                j3 = page.evaluate("() => window.__sim.getState()")
                assert j3["stackDepth"] == 0 and j3["sceneIdx"] == 3 and j3["beatIdx"] == 2 and j3["st"]["phase"] == "vertex", f"AUD-003 q3 jump fail: {j3}"

                # Test Quiz Jump q5 -> station 5, s5-loglog (AUD-003)
                page.click("#btn-quiz")
                page.locator("#quiz-modal .q-dot", has_text="5").click()
                page.locator("#quiz-modal [data-quiz-action='jump']").click()
                j5 = page.evaluate("() => window.__sim.getState()")
                assert j5["stackDepth"] == 0 and j5["sceneIdx"] == 5 and j5["st"]["sx"] == "log" and j5["st"]["sy"] == "log", f"AUD-003 q5 jump fail: {j5}"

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
                        if browser_name == "chromium":
                            page.screenshot(path=str(SHOTS_DIR / "11_landscape_844_s3_garden.png"))

                # Check Mobile 390x844 normal + Theatre Mode
                page.set_viewport_size({"width": 390, "height": 844})
                page.evaluate("() => window.__sim.goTo(3, 1)")
                page.wait_for_timeout(120)
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "06_mobile_390_s3_garden.png"))
                page.click("#btn-theatre")
                page.wait_for_timeout(120)
                theatre_metrics = check_theatre_metrics(page, browser_name, "390x844")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "07_mobile_390_theatre.png"))

                # Also verify 390x743 iframe Theatre Mode
                page.set_viewport_size({"width": 390, "height": 743})
                page.wait_for_timeout(120)
                check_theatre_metrics(page, browser_name, "390x743")
                if browser_name == "chromium":
                    page.screenshot(path=str(SHOTS_DIR / "12_mobile_390x743_theatre.png"))
                page.keyboard.press("Escape")

                # 11. Verify whitelisted Deep Link + Paused subtitle (AUD-004) + Teacher Mode spoiler hiding (AUD-011)
                page.goto(f"{base_url}?lang=en&s=8&preset=s8-obtuse&paused=1&teacher=1", wait_until="domcontentloaded")
                page.wait_for_function("() => window.__ready === true", timeout=10000)
                dl_state = page.evaluate("() => window.__sim.getState()")
                assert dl_state["lang"] == "en" and dl_state["sceneIdx"] == 8 and dl_state["teacherMode"] is True
                sub_len = page.eval_on_selector("#subtitle", "el => el.textContent.trim().length")
                assert sub_len > 10, f"AUD-004 paused/teacher subtitle truncated: len={sub_len}"
                page.evaluate("() => window.__sim.goTo(4, 1)")
                s4_teacher = page.evaluate("() => window.__sim.getTelemetry().map(x => x.t).join(' | ')")
                assert "Goal:" not in s4_teacher and "目標" not in s4_teacher, f"AUD-011 Goal leaked in Teacher Mode: {s4_teacher}"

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
