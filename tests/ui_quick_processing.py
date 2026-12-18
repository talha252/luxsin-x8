"""Exercise the Overview processing strip with a synthetic X8 and no network."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ui_controls import BRIDGE
from ui_monitor import ASSETS, FAKE

PEQ = "peqEnable"
TONE = "color_enable"
LOUD = "loudness_enable"
WIDTH = "width_enable"
CROSS = "crossfeed_enable"
EFFECT = "effect_enable"
KEYS = {PEQ, TONE, LOUD, WIDTH, CROSS, EFFECT}

# PEQ activation takes a separate route through the selected preset. An ACK must
# not mark it green until the app checks both the current state and preset bank.
QUICK = """
Object.assign(fixture.state,{effect_enable:0,effect_value:2,scene_enable:0,scene_value:0,balance:0});
fixture.presets[0]={name:'Studio',canDel:1,autoPre:0,preamp:-2,
    filters:[{type:4,fc:150,gain:-2,q:1}]};
fixture.enables=[];
X8.previewPending=()=>!!fixture.preview;
X8.enablePeq=(host,id,raw)=>{
  fixture.enables.push({host,id,target:JSON.parse(raw)});
  const reply=()=>{
    if(!fixture.ignore){fixture.state.peqEnable=1;fixture.state.msgCount++;}
    x8Reply(id,true,true);
  };
  if(fixture.hold)fixture.delayed=reply;
  else setTimeout(reply,20);
};
const read=X8.read;
X8.read=(host,kind,id)=>{
  if(kind==='peq' && fixture.holdBank){
    fixture.bankReply=()=>read(host,kind,id);
    return;
  }
  read(host,kind,id);
};
X8.liveEq=X8.copyDesign=X8.openEqEditor=()=>fixture.unrelated=true;
"""


def run(browser, assets, size, lang, shots):
    p = browser.new_page(offline=True, is_mobile=True, has_touch=True,
                         viewport=dict(width=size[0], height=size[1]))
    p.set_default_timeout(5000)
    p.add_init_script(FAKE + BRIDGE + QUICK)
    errors, network = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: network.append(r.url) if r.url.startswith("http") else None)
    js, q, tap = p.evaluate, p.locator, p.tap

    def button(key):
        return q(f'#overviewProcessing button[data-quick-key="{key}"]')

    def start(extra="", demo=False):
        p.goto((assets / "index.html").as_uri())
        js("lang=>X8Locale.set(lang)", lang)
        if extra:
            js(extra + ";void 0")
        tap("#demo" if demo else "#connect")
        expect(q("#processingDetails")).to_be_visible()
        assert set(js("""() => Array.from(document.querySelectorAll('#overviewProcessing [data-quick-key]'),
                           el=>el.dataset.quickKey)""")) == KEYS
        expect(q("#overviewProcessing [data-quick-key]")).to_have_count(len(KEYS))

    def check_calls(actions=(), enables=0):
        assert js("fixture.calls.map(c=>[c.key,c.value])") == [list(a) for a in actions]
        assert js("fixture.enables.length") == enables
        assert js("!fixture.unrelated")
        assert js("fixture.state.volume===75 && fixture.state.input===1 && fixture.state.peqSelect===0")

    def pressed(key, on):
        expect(button(key)).to_have_attribute("aria-pressed", str(on).lower())
        expect(button(key)).to_be_visible()

    def green(key):
        return button(key).evaluate(r"""el=>{
          for(const node of [el,...el.querySelectorAll('svg,path')]){
            const s=getComputedStyle(node);
            for(const color of [s.color,s.backgroundColor,s.stroke,s.fill]){
              const rgb=color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
              if(rgb && +rgb[2]>+rgb[1]+15 && +rgb[2]>+rgb[3])return true;
            }
          }
          return false;
        }""")

    def capture(name):
        if shots:
            p.screenshot(path=shots / f"quick-{size[0]}-{size[1]}-{lang}-{name}.png", animations="disabled")

    def ready():
        p.wait_for_function("()=>Monitor.view().live && Monitor.canControl()")

    try:
        start()
        for key, on in [(PEQ, True), (TONE, True), (LOUD, False), (WIDTH, True),
                        (CROSS, False), (EFFECT, False)]:
            pressed(key, on)
            assert button(key).get_attribute("aria-label"), key
            expect(button(key).locator("svg")).to_be_visible()
        expect(button(CROSS)).to_be_disabled()
        expect(button(LOUD)).to_be_enabled()
        assert green(TONE) and not green(LOUD)
        capture("overview")
        button(LOUD).evaluate("el=>el.click()")
        check_calls()
        tap("#processingDetails")
        expect(q("#processingSheet")).to_be_visible()
        expect(q("#processingSheet")).to_contain_text("Loudness")
        capture("details")
        js("x8WidgetDial()")
        expect(q("#processingSheet")).to_be_visible()
        tap("#processingClose")
        expect(q("#processingSheet")).to_be_hidden()
        tap("#processingDetails")
        tap("#processingControls")
        expect(q("#processingSheet")).to_be_hidden()
        expect(q("#controls")).to_be_visible()
        expect(q("[data-edit=color_enable]")).to_be_visible()
        tap("#controlDone")
        tap('[data-tab="events"]')
        expect(q("#dashboard")).to_be_hidden()
        js("x8WidgetDial()")
        expect(q("#volumeDial")).to_be_visible()
        check_calls()

        # One trusted tap per toggle, without an intervening settings dialog.
        actions = []
        for key, value in [(LOUD, 1), (LOUD, 0), (TONE, 0), (WIDTH, 0), (EFFECT, 1), (PEQ, 0)]:
            button(key).tap()
            actions.append((key, value))
            pressed(key, bool(value))
            ready()
            assert green(key) == bool(value), key
            assert js("fixture.calls.at(-1).before[fixture.calls.at(-1).key]") == 1 - value
            assert js("Monitor.view().controlAction") == "verified"
            expect(q("#controls")).to_be_hidden()
            check_calls(actions)
        button(PEQ).tap()
        pressed(PEQ, True)
        ready()
        check_calls(actions, 1)
        assert js("fixture.enables[0].target") == dict(version=31, output=0, peqSelect=0,
                                                      name="Studio", msgCount=199 + len(actions))
        assert js("Monitor.view().peq.peqEnable===1 && Monitor.view().state.peqEnable===1")

        start(demo=True)
        button(CROSS).tap()
        pressed(CROSS, True)
        button(CROSS).tap()
        pressed(CROSS, False)
        check_calls()
        assert js("!fixture.reads.length && !fixture.saved.length")

        if size == (390, 844) and lang == "en":
            start("fixture.state.output=2")
            button(CROSS).tap()
            pressed(CROSS, True)
            check_calls([(CROSS, 1)])

            for extra, key in [("fixture.preview=true", LOUD),
                               ("fixture.state.dacVolumeDirect=1", WIDTH),
                               ("delete fixture.state.loudness_bass_gain", LOUD),
                               ("delete fixture.state.effect_enable", EFFECT),
                               ("fixture.state.audioFormat='DSD256'", TONE),
                               ("fixture.state.dsp_enable=0", LOUD),
                               ("fixture.state.audio_enable=0", EFFECT)]:
                start(extra)
                expect(button(key)).to_be_disabled()
                check_calls()

            start()
            js("Monitor.view().observed-=31000;onMonitorChange(Monitor.view(),'age')")
            expect(button(LOUD)).to_be_disabled()
            check_calls()
            start()
            js("x8Lifecycle(false)")
            for key in KEYS:
                expect(button(key)).to_be_disabled()
            js("x8Lifecycle(true)")
            ready()
            check_calls()

            # The pointer was pressed while Loudness was off. A new reading
            # before lift must not redirect that gesture into turning it off.
            start()
            button(LOUD).hover()
            p.mouse.down()
            js("fixture.state.loudness_enable=1;fixture.state.msgCount++;Monitor.refresh()")
            pressed(LOUD, True)
            ready()
            p.mouse.up()
            check_calls()

            start("fixture.hold=true")
            button(LOUD).tap()
            p.wait_for_function("()=>!!fixture.delayed")
            assert not green(LOUD)
            expect(button(LOUD)).to_be_disabled()
            check_calls([(LOUD, 1)])
            js("fixture.delayed()")
            pressed(LOUD, True)
            ready()
            check_calls([(LOUD, 1)])

            for extra in ["fixture.error='changed'", "fixture.error='timeout'", "fixture.ignore=true"]:
                start(extra)
                button(LOUD).tap()
                p.wait_for_function("""()=>fixture.calls.length===1 && Monitor.view().live &&
                    ['changed','unconfirmed'].includes(Monitor.view().controlAction)""")
                pressed(LOUD, False)
                assert not green(LOUD)
                js("Monitor.refresh()")
                ready()
                check_calls([(LOUD, 1)])

            start("fixture.state.peqEnable=0;fixture.hold=true")
            button(PEQ).tap()
            p.wait_for_function("()=>!!fixture.delayed")
            check_calls(enables=1)
            assert not green(PEQ)
            js("fixture.holdBank=true;fixture.delayed()")
            p.wait_for_function("()=>!!fixture.bankReply")
            assert not green(PEQ)
            js("fixture.holdBank=false;fixture.bankReply()")
            pressed(PEQ, True)
            ready()
            check_calls(enables=1)

            # Pause while waiting for the preset list. A late reply or
            # reconnect should have no authority to activate PEQ.
            start("fixture.state.peqEnable=0;fixture.holdBank=true")
            button(PEQ).tap()
            p.wait_for_function("()=>!!fixture.bankReply")
            js("x8Lifecycle(false);fixture.holdBank=false;fixture.bankReply();x8Lifecycle(true)")
            ready()
            pressed(PEQ, False)
            check_calls()

        assert not errors and not network, (errors, network)
        print("PASS", size, lang, "quick processing, verified taps, PEQ readback, details and demo", flush=True)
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
        browser = pw.chromium.launch(executable_path=args.chromium, args=["--disable-dev-shm-usage"])
        try:
            for viewport in [(390, 844), (320, 568), (568, 320), (844, 390)]:
                for language in ["en", "tr"]:
                    run(browser, args.assets.resolve(), viewport, language, args.shots)
        finally:
            browser.close()
