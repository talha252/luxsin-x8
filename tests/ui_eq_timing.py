"""Live EQ timing and render order. Offline bridge, no physical or audible measurements."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_workbench import ASSETS, FAKE, DIRECT, PREVIEW


def exercise(browser, width, height, lang, shots):
    p = browser.new_page(viewport=dict(width=width, height=height), offline=True,
                         has_touch=True, is_mobile=True)
    p.set_default_timeout(5500)
    p.add_init_script(FAKE + DIRECT + PREVIEW)
    errors = []
    p.on("pageerror", lambda err: errors.append(str(err)))
    p.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") else None)
    tap, js, q = p.tap, p.evaluate, p.locator
    try:
        p.goto((ASSETS / "index.html").as_uri())
        js("lang=>X8Locale.set(lang)", lang)
        js("""()=>{
          const callback=x8Reply, send=X8.liveEq, studio=X8GraphStudio;
          fixture.order=[];
          // Verify the handler dispatches before synchronous graph rebuilding
          // without using measurements of wall-clock time to check performance.
          addEventListener('pointerup',e=>{
            if(e.target.id==='ruler')fixture.order=['release'];
          }, true);
          window.X8GraphStudio=options=>{
            const graph=studio(options);
            return {...graph,draw(o){fixture.order.push('draw');return graph.draw(o)}};
          };
          X8.liveEq=(host,id,raw)=>{
            fixture.order.push('dispatch');
            fixture.id=id;
            send(host,id,raw);
          };
          window.x8Reply=(id,ok,value)=>callback(id,ok,value,id!==fixture.id?undefined:{
            preflightMs:7,writeMs:5,readbackMs:6,timeout:false,lostReply:false,
            mismatch:false,readbackOk:true
          });
        }""")
        tap("#connect")
        tap("#quickEdit")
        expect(q("#wbLive")).to_be_enabled()
        tap("#wbLive")
        tap("[data-axis=gain]")
        q("#ruler").tap(position={"x": 18, "y": 20})
        expect(q("#wbEdited")).to_have_attribute("aria-pressed", "true")
        assert js("fixture.order.slice(0,3)") == ["release", "dispatch", "draw"]
        tap("#wbOriginal")
        expect(q("#wbOriginal")).to_have_attribute("aria-pressed", "true")
        tap("#wbClose")
        tap("#wbDiscard")
        tap("[data-tab=events]")
        tap("[data-event-view=audio]")
        tap("#openEqTiming")
        expect(q("#eqTiming")).to_be_visible()
        expect(q("#eqTimingTitle")).to_have_text("Canlı EQ süreleri" if lang == "tr" else "Live EQ timing")
        expect(q(".eqTimeCount")).to_contain_text("2 / 2")
        expect(q("[data-eq-time=total] td").first).to_have_text("1")
        expect(q("[data-eq-time=write] td")).to_have_text(["2", "5", "5"])
        expect(q("[data-eq-time=readback] td")).to_have_text(["2", "6", "6"])
        assert js("""()=>{
          const dialog=document.getElementById('eqTiming');
          return dialog.scrollWidth<=dialog.clientWidth+1 &&
            dialog.getBoundingClientRect().bottom<=innerHeight &&
            !dialog.innerText.includes(fixture.host);
        }""")
        if shots:
            p.screenshot(path=shots / f"eq-timing-{width}-{height}-{lang}.png", animations="disabled")
        if lang == "tr":
            assert js('x8Back()')
        else:
            tap("#closeEqTiming")
        expect(q("#eqTiming")).to_be_hidden()
        assert js("fixture.calls.map(o=>o.op)") == ["audition", "restore"]
        assert js("!fixture.bad && !fixture.enables.length && !Monitor.view().previewActive")
        assert not errors, errors
        print("PASS", width, height, lang, "release before redraw, preview, restore, timing sheet")
    finally:
        p.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--shots", type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=args.chromium, args=["--disable-dev-shm-usage"])
        try:
            for size in [(390, 844, "en"), (320, 568, "tr"), (640, 360, "tr")]:
                exercise(b, *size, args.shots)
        finally:
            b.close()
