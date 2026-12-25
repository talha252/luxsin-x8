"""Pick the X8 firmware's sound styles with one tap, using a simulated X8."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ui_controls import BRIDGE
from ui_monitor import ASSETS, FAKE

STATE = "Object.assign(fixture.state,{effect_enable:0,effect_value:2,balance:0});"
FIT = """()=>{
  const box=document.querySelector('#presetPicker');
  const bad=[...box.querySelectorAll('button')].filter(b=>{
    const r=b.getBoundingClientRect();
    return r.top<0||r.bottom>innerHeight+1||r.left<0||r.right>innerWidth+1||
      b.scrollWidth>b.clientWidth+1||r.height<47;
  });
  return [box.scrollWidth-box.clientWidth>1,box.scrollHeight-box.clientHeight>1,bad.map(b=>b.textContent)];
}"""


def check(browser, assets, size, lang, shots):
    p = browser.new_page(viewport=dict(width=size[0], height=size[1]),
                         offline=True, is_mobile=True, has_touch=True, device_scale_factor=2)
    p.set_default_timeout(5000)
    p.add_init_script(FAKE + BRIDGE + STATE)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    q, js, tap = p.locator, p.evaluate, p.tap

    def start(extra="", demo=False):
        p.goto((assets / "index.html").as_uri())
        js("lang=>X8Locale.set(lang)", lang)
        if extra:
            js(extra + ";void 0")
        tap("#demo" if demo else "#connect")
        tap("#quickPresets")
        expect(q("#presetPicker")).to_be_visible()

    def tile(n):
        return q(f'[data-style="{n}"]')

    def on(n):
        expect(tile(n)).to_have_attribute("aria-pressed", "true")
        expect(q('[data-style][aria-pressed="true"]')).to_have_count(1)
        expect(tile(n)).to_be_enabled()

    def calls(expected):
        assert js("fixture.calls.map(c=>[c.key,c.value])") == expected, js("fixture.calls")
        assert js("fixture.state.volume===75 && fixture.state.peqSelect===0 && !fixture.unrelated")

    def fit(name):
        assert js(FIT) == [False, False, []], (size, lang, name, js(FIT))
        if shots:
            p.screenshot(path=shots / f"presets-{size[0]}-{lang}-{name}.png", animations="disabled")

    try:
        start()
        on(-1)
        expect(q("[data-style]")).to_have_count(8)
        fit("short")
        js("document.querySelector('[data-style=\"5\"]').click()")
        calls([])
        # Off to a style: choose it first, then switch the effect on.
        tile(5).tap()
        on(5)
        done = [["effect_value", 5], ["effect_enable", 1]]
        calls(done)
        fit("rock")
        # Style to style needs one write. The same style needs none.
        tile(0).tap()
        on(0)
        tile(0).tap()
        on(0)
        done += [["effect_value", 0]]
        calls(done)
        tap("#presetAll")
        expect(q("[data-style]")).to_have_count(17)
        fit("all")
        tile(15).tap()
        on(15)
        tile(-1).tap()
        on(-1)
        calls(done + [["effect_value", 15], ["effect_enable", 0]])
        tap("#presetDone")
        expect(q("#presetPicker")).to_be_hidden()

        # A style outside the short list opens the full list.
        start("fixture.state.effect_enable=1;fixture.state.effect_value=14")
        on(14)
        expect(q("[data-style]")).to_have_count(17)
        js("x8Back()")
        expect(q("#presetPicker")).to_be_hidden()

        start(demo=True)
        tile(5).tap()
        on(5)
        calls([])

        if size == (390, 844) and lang == "en":
            for extra in ["fixture.state.dsp_enable=0", "fixture.state.audioFormat='DSD256'",
                          "fixture.state.output=1", "delete fixture.state.effect_value"]:
                start(extra)
                expect(tile(5)).to_be_disabled()
                expect(q("#presetMessage")).to_have_class("warning")
                calls([])
            # A failed write is never retried and never shown as selected.
            for extra in ["fixture.error='timeout'", "fixture.error='changed'", "fixture.ignore=true"]:
                start(extra)
                tile(5).tap()
                expect(q("#presetMessage")).to_contain_text("Not confirmed")
                on(-1)
                p.wait_for_timeout(1200)
                expect(q("#presetMessage")).to_contain_text("Not confirmed")
                calls([["effect_value", 5]])
            # The second write fails after the first one succeeded.
            start("fixture.after=()=>{fixture.error='timeout'}")
            tile(5).tap()
            expect(q("#presetMessage")).to_contain_text("Not confirmed")
            on(-1)
            calls(done[:2])
            # Leaving the app between the writes stops the job.
            start("fixture.hold=true")
            tile(5).tap()
            p.wait_for_function("()=>!!fixture.delayed")
            js("x8Lifecycle(false);fixture.delayed();fixture.hold=false;x8Lifecycle(true)")
            on(-1)
            p.wait_for_timeout(700)
            calls([["effect_value", 5]])
            # An adjustment on the X8 itself shows up here.
            start()
            js("Object.assign(fixture.state,{effect_enable:1,effect_value:6});fixture.state.msgCount++;Monitor.refresh()")
            on(6)
            calls([])
        assert not errors, errors
        print("PASS", size, lang, "firmware sound styles, order of writes, failures and demo", flush=True)
    finally:
        p.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--assets", type=Path, default=ASSETS)
    parser.add_argument("--shots", type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=args.chromium, args=["--disable-dev-shm-usage"])
        try:
            for viewport in [(390, 844), (320, 568), (568, 320), (844, 390)]:
                for language in ["en", "tr"]:
                    check(b, args.assets.resolve(), viewport, language, args.shots)
        finally:
            b.close()
