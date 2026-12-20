"""Studio navigation, temporary band comparisons and handoffs. Synthetic X8 only."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_workbench import ASSETS, FAKE, DIRECT, PREVIEW


BANK = """
(() => {
  const store = new Map();
  X8.getStudio = key => store.get(key) || '';
  X8.setStudio = (key,value) => {store.set(key,value);return true};
  fixture.presets[0]={name:'LYD 5 · Studio',canDel:1,autoPre:0,preamp:-3,filters:[
    {type:5,fc:80,gain:1.4,q:.7},{type:4,fc:310,gain:-2.2,q:1.35},
    {type:4,fc:2400,gain:1.2,q:1.2},{type:4,fc:6600,gain:-1.4,q:2.1}]};
  fixture.original=JSON.stringify(fixture.presets);
})();
"""


def exercise(browser, width, height, lang, shots):
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=True,
                            has_touch=True, offline=True)
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") else None)
    page.add_init_script(FAKE + DIRECT + PREVIEW + BANK)
    js, q, tap = page.evaluate, page.locator, page.tap

    def photo(name):
        if shots:
            page.screenshot(path=shots / f"{name}-{width}-{height}-{lang}.png", animations="disabled")

    def finish(n):
        page.wait_for_function("""n=>fixture.calls.length===n && !Monitor.view().busy &&
            Monitor.view().liveEqAction!=='sending'""", arg=n)
        assert js("""!fixture.bad && !fixture.enables.length && fixture.state.volume===75 &&
            JSON.stringify(fixture.presets)===fixture.original && fixture.state.peqSelect===0""")

    def start():
        page.goto((ASSETS / "index.html").as_uri())
        js("l=>X8Locale.set(l)", lang)
        tap("#connect")
        expect(q("#studioNav")).to_be_hidden()
        expect(q("#tabs [data-tab=studio]")).to_have_count(0)
        tap("[data-tab=equalizer]")
        expect(q("#studioPresets")).to_have_attribute("aria-pressed", "true")
        expect(q("#editPicked")).to_be_enabled()
        assert js("""()=>[...document.querySelectorAll('#studioNav button,#tabs button')]
            .every(el=>el.scrollWidth<=el.clientWidth+1 && el.offsetHeight>=44)""")

    try:
        start()
        photo("presets")
        tap("#studioEdit")
        expect(q("#touchGraph")).to_be_visible()
        tap('[data-band="1"]')
        expect(q("#wbLive")).to_have_attribute("aria-pressed", "false")
        original = q("#touchGraph .ceLine").get_attribute("d")
        assert original
        photo("studio")
        tap('[data-touch="full"]')
        expect(q("#eqWorkbench")).to_have_class("txFullscreen")
        photo("graph")
        assert js("x8Back()")
        tap('#wbBand')
        expect(q("#bandTitle")).to_contain_text("2")
        js("document.querySelector('#bandOut').click()")
        assert js("!fixture.calls.length")
        photo("band")
        for i, id_ in enumerate(["bandFull", "bandOut", "bandSolo"], 1):
            tap("#" + id_)
            finish(i)
            expect(q("#" + id_)).to_have_attribute("aria-pressed", "true")
        assert js("""()=>{
          const full=fixture.presets[0], cut=JSON.parse(fixture.original)[0];
          cut.filters[1].gain=0;
          return fixture.calls.every((x,i)=>x.op==='audition'&&x.preset.preamp===full.preamp&&
            JSON.stringify(x.preset.filters)===JSON.stringify([full.filters,cut.filters,[full.filters[1]]][i]));
        }""")
        assert js("x8Back()")
        finish(4)
        assert js("fixture.calls[3].op==='restore' && !Monitor.view().previewActive")
        expect(q("#bandListen")).to_be_hidden()
        expect(q("#touchGraph .ceLine")).to_have_attribute("d", original)
        expect(q("[data-touch=undo]")).to_be_disabled()

        # The assistant changes the current draft. Neither opening nor using it
        # initiates a saved or temporary device write.
        tap("#wbLive")
        tap("#wbAssist")
        for goal in ("vocal_up", "bass_down", "sibilance_down"):
            tap('[data-assist-goal="' + goal + '"]')
        tap("#assistReview")
        expect(q("#assistUse")).to_be_enabled()
        photo("assist")
        tap("#assistUse")
        expect(q("#wbLive")).to_have_attribute("aria-pressed", "false")
        expect(q("[data-touch=undo]")).to_be_enabled()
        finish(4)
        tap("#wbBlind")
        expect(q("#blindPlayA")).to_be_enabled()
        photo("blind")
        tap("#blindClose")
        tap("[data-touch=undo]")
        expect(q("#touchGraph .ceLine")).to_have_attribute("d", original)
        tap("#wbClose")
        expect(q("#eqWorkbench")).to_be_hidden()
        tap("#studioNav [data-tab=studio]")
        tap("[data-preset=music]")
        expect(q("#editDraft")).to_be_visible()
        tap("#studioEdit")
        expect(q("#wbSource")).to_have_value("draft")
        tap("#wbClose")
        tap("#studioPresets")
        tap("#pick")
        tap('[data-eq-slot="1"]')
        tap("#studioEdit")
        expect(q("#wbSource")).to_have_value("x1")
        finish(4)
        if width == 390:
            # With a pending preview, entering band mode first restores the
            # saved slot. A pause makes the trial unusable without replay.
            tap("#wbEdited")
            finish(5)
            tap("#wbBand")
            finish(6)
            assert js("fixture.calls[5].op==='restore'")
            tap("#bandOut")
            finish(7)
            js("x8Lifecycle(false);x8Lifecycle(true)")
            expect(q("#bandSolo")).to_be_disabled()
            tap("#bandDone")
            expect(q("#bandListen")).to_be_hidden()
            finish(7)
            tap("#wbOriginal")
            finish(8)
            assert js("fixture.calls[7].op==='restore'")
            start()
            tap("#studioEdit")
            tap("#wbBand")
            js("fixture.failOp='audition';fixture.failure='timeout'")
            tap("#bandOut")
            expect(q("#bandDone")).to_be_enabled()
            expect(q("#bandSolo")).to_be_disabled()
            tap("#bandDone")
            assert js("fixture.calls.length===1")
            # Recovery messages must be visible if a Live edit fails while
            # the graph is maximized. A later status read must not resend it.
            start()
            tap("#studioEdit")
            tap("#wbLive")
            tap('[data-touch="full"]')
            js("fixture.failOp='audition';fixture.failure='timeout'")
            q("#ruler").tap(position=dict(x=20, y=18))
            expect(q("#wbStatus")).to_be_visible()
            expect(q("#wbLive")).to_have_attribute("aria-pressed", "false")
            assert js("fixture.calls.length===1")
        assert not errors, errors
        print("PASS", width, height, lang, "Studio navigation, band preview, restore and AI handoff")
    finally:
        page.close()


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("--chromium")
    cli.add_argument("--shots", type=Path)
    args = cli.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as api:
        browser = api.chromium.launch(executable_path=args.chromium, args=["--no-sandbox"])
        for size in [(390, 844, "en"), (320, 640, "tr"), (844, 390, "en"), (640, 360, "tr")]:
            exercise(browser, *size, args.shots)
        browser.close()


if __name__ == "__main__":
    main()
