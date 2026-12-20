"""Simulate the Android bridge for the X8 settings introduced in v0.23.

The simulated X8 has no physical output. The browser runs offline. Commands
without readback return a distinct result and never change the mock state.
"""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ui_controls import BRIDGE
from ui_monitor import ASSETS, FAKE


ADVANCED = """
Object.assign(fixture.state,{
  input:4, bt_status:1, volume:35, pcm:0, dreMode:0, balance:0,
  effect_value:3, effect_enable:0, scene_enable:1, scene_value:9,
  led_enable:0, led_red:70, led_green:128, led_blue:255,
  language:0, screenOff:0, autoHome:0, sleep:0, vu:2, vu_count:16, vuSensor:0,
  soundStep:0, dacImpedance:0, xlr:0, hdmimutepolar:0, hdmiType:0
});
fixture.media = {
  bt_srcname:'HONOR Magic8 Pro',
  bt_artist:'Amber & Cedar',
  bt_title:'Blue Hour • "Studio mix"'
};
X8.liveEq=()=>fixture.unrelated=true;
const normalRead = X8.read, normalWrite = X8.changeControl;
X8.read=(host,kind,id)=>{
  if(kind!=='bluetooth')return normalRead(host,kind,id);
  fixture.reads.push({host,kind,id});
  const {device,version,input,bt_status,msgCount}=fixture.state;
  const data={device,version,input,bt_status,msgCount,...fixture.media};
  const reply=()=>x8Reply(id,true,data);
  if(fixture.holdTrack)fixture.lateTrack=reply;
  else setTimeout(reply,20);
};
X8.changeControl=(host,id,raw)=>{
  const intent=JSON.parse(raw), k=intent.key;
  if(!['bt_next','bt_play','power'].includes(k)&&
      !(['bootSound','buttonShort'].includes(k)&&!(k in fixture.state)))
    return normalWrite(host,id,raw);
  fixture.calls.push({host,id,...intent});
  const reply=()=>x8Reply(id,false,fixture.error||'sent');
  if(fixture.hold)fixture.delayed=reply;
  else setTimeout(reply,20);
};
"""


def exercise(browser, assets, size, lang, shots):
    p = browser.new_page(viewport=dict(width=size[0], height=size[1]),
                         offline=True, is_mobile=True, has_touch=True)
    p.set_default_timeout(5000)
    p.add_init_script(FAKE + BRIDGE + ADVANCED)
    errors, network = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: network.append(r.url) if r.url.startswith("http") else None)
    q, js, tap = p.locator, p.evaluate, p.tap
    tr = lang == "tr"
    total = 0

    def count(n):
        assert js("fixture.calls.length") == n, (size, lang, js("fixture.calls"))
        assert not js("fixture.unrelated") and not network and not errors, (network, errors)

    def pane(name):
        el = q(f"[data-pane={name}]")
        if el.get_attribute("aria-pressed") != "true":
            el.tap()
        expect(el).to_have_attribute("aria-pressed", "true")

    def start(tab="audio", extra=""):
        p.goto((assets / "index.html").as_uri())
        js("lang=>X8Locale.set(lang)", lang)
        if extra:
            js(extra + ";void 0")
        tap("#connect")
        tap("#quickControls")
        expect(q("#controls")).to_be_visible()
        pane(tab)
        count(0)

    def fit(name, capture=False):
        # Short landscape screens may scroll vertically inside the dialog.
        bad = js("""() => {
          const box=document.getElementById('controls');
          const nodes=[box, ...box.querySelectorAll(
            'button,#controlStatus,.ctlCompare,.ctlCompare b,#controlReview,#ctlNowPlaying')];
          return nodes.filter(n=>n.getClientRects().length && n.scrollWidth>n.clientWidth+2)
            .map(n=>[n.id||n.dataset.edit||n.textContent,n.scrollWidth,n.clientWidth]);
        }""")
        assert not bad, (name, lang, size, bad)
        assert js("""[...document.querySelectorAll('#controls [data-edit],#controls [data-bt]')].every(el=>
          el.getAttribute('aria-label')&&el.title&&el.querySelector('.si[aria-hidden=true]').getBBox().width>0)""")
        if capture and shots:
            p.screenshot(path=shots / f"advanced-{name}-{size[0]}-{lang}.png",
                         animations="disabled")

    def review(key, value):
        if key in ("bt_play", "bt_next"):
            button = "play" if key == "bt_play" else ("next" if value else "prev")
            tap(f"[data-bt={button}]")
        else:
            tap(f"[data-edit={key}]")
        expect(q("#controlReview")).to_be_visible()
        option = q(f'[data-choice="{value}"]')
        slider = q("#controlRange")
        if option.count():
            option.tap()
        elif slider.count():
            lo = int(slider.get_attribute("min"))
            hi = int(slider.get_attribute("max"))
            assert lo <= value <= hi
            if value in (lo, hi):
                slider.press("Home" if value == lo else "End")
            else:
                step = value - int(slider.input_value())
                assert abs(step) <= 4
                for _ in range(abs(step)):
                    slider.press("ArrowRight" if step > 0 else "ArrowLeft")
            expect(slider).to_have_value(str(value))
        expect(q("#controlApply")).to_be_enabled()
        if key in ("balance", "vuSensor"):
            scale = 10 if key == "balance" else 2
            level = f"{value/scale:+.1f} dB".replace("-", "−")
            expect(q("#controlTarget")).to_have_text(level.replace(".", ",") if tr else level)
        fit("review-" + key)

    def arm():
        tap("#controlApply")
        expect(q("#controlConfirm")).to_be_visible()

    def send(key, value, advanced=False, sent=False):
        nonlocal total
        n = js("fixture.calls.length")
        before = js("fixture.state")
        review(key, value)
        count(n)
        if advanced:
            arm()
            count(n)
            expect(q("#controlConfirm")).to_be_enabled()
            tap("#controlConfirm")
        else:
            tap("#controlApply")
        if key == "power":
            expect(q("#welcome")).to_be_visible()
            expect(q("#error")).to_contain_text("gönderildi" if tr else "Power off sent")
            assert not js("Monitor.view().connected")
        else:
            outcome = "sent" if sent else "verified"
            p.wait_for_function("s=>Monitor.view().controlAction===s && Monitor.view().live", arg=outcome)
            status = q("#controlStatus").inner_text()
            if sent:
                assert ("gönderildi" if tr else "sent") in status.lower(), status
                assert ("doğrulandı" if tr else "verified on x8") not in status.lower(), status
            else:
                assert js("k=>Monitor.view().state[k]", key) == value
            if sent or advanced:
                expect(q("#controlUndo")).to_be_hidden()
        count(n+1)
        call = js("fixture.calls.at(-1)")
        assert (call["key"], call["value"]) == (key, value), call
        assert (call.get("confirmed") is True) == advanced, call
        assert call["host"] == js("fixture.host")
        assert call["before"] == before, (call, before)
        assert js("fixture.state.volume") == before["volume"]
        assert "bt_srcname" not in str(call) and "Blue Hour" not in str(call)
        total += 1

    try:
        start()
        fit("audio", True)
        assert not q("[data-edit^=scene]").count()
        send("balance", -1)
        pane("display")
        expect(q(".ctlSwatch")).to_have_css("background-color", "rgb(70, 128, 255)")
        fit("display", True)
        send("led_red", 255)
        expect(q(".ctlSwatch")).to_have_css("background-color", "rgb(255, 128, 255)")
        send("vuSensor", 1)
        pane("advanced")
        fit("advanced", True)
        expect(q("[data-edit=dacGain]")).to_be_disabled()
        review("output", 1)
        arm()
        expect(q("#controlConfirm")).to_be_enabled()
        fit("confirm", True)
        js("document.querySelector('#controlConfirm').click()")
        count(3)
        tap("#controlCancel")
        expect(q("#controlConfirm")).to_be_hidden()
        count(3)
        pane("input")
        expect(q("#controlTrack")).to_be_enabled()
        assert js("fixture.reads.every(x=>x.kind!=='bluetooth')")
        tap("#controlTrack")
        expect(q("#ctlNowPlaying")).to_contain_text("HONOR Magic8 Pro")
        expect(q("#ctlNowPlaying")).to_contain_text('Blue Hour • "Studio mix"')
        expect(q("#ctlNowPlaying")).to_contain_text("Amber & Cedar")
        fit("bluetooth", True)
        assert js("fixture.reads.filter(x=>x.kind==='bluetooth').length===1")
        assert "Blue Hour" not in js("JSON.stringify([Monitor.view().state,Monitor.view().events,Monitor.report()])")
        tap("#controlDone")
        assert not js("!!Monitor.view().bluetooth")
        tap("#quickInput")
        expect(q("#ctlNowPlaying")).not_to_contain_text("Blue Hour")
        send("bt_play", 1, sent=True)
        send("bt_next", 0, sent=True)
        pane("audio")
        send("peqEnable", 0)
        pane("advanced")
        send("power", 0, advanced=True, sent=True)
        assert js("fixture.calls.filter(x=>x.key==='power').length===1")

        if size == (390, 844) and not tr:
            # The public monitor entry point must also reject an unconfirmed
            # high-impact write, regardless of how the page was entered.
            start("advanced")
            assert not js("Monitor.changeControl('output',1,Monitor.view().state)")
            assert not js("Monitor.changeControl('power',0,Monitor.view().state)")
            count(0)

            # Every newly writable value travels through a real, trusted tap.
            start("display")
            for key, value in [
                    ("language", 2), ("autoHome", 1), ("sleep", 1), ("screenOff", 1),
                    ("vu", 15), ("vuSensor", -40), ("led_green", 0), ("led_blue", 0),
                    ("led_enable", 1)]:
                send(key, value)
            pane("audio")
            for key, value in [("effect_value", 15), ("effect_enable", 1), ("balance", -150),
                               ("audio_enable", 0), ("dsp_enable", 0)]:
                send(key, value)
            expect(q("[data-edit=audio_enable]")).to_be_disabled()
            expect(q("[data-edit=effect_enable]")).to_be_disabled()
            start("advanced")
            for key, value in [("pcm", 5), ("dreMode", 1), ("soundStep", 3)]:
                send(key, value)
            for key, value in [("buttonShort", 1), ("bootSound", 10)]:
                send(key, value, advanced=True, sent=True)
            for key, value in [("xlr", 1), ("hdmiType", 7), ("hdmimutepolar", 1),
                               ("uac_ver", 1), ("output", 1), ("dacVolumeDirect", 1)]:
                send(key, value, advanced=True)
            expect(q("[data-edit=output]")).to_be_disabled()
            start("advanced", "fixture.state.output=2")
            expect(q("[data-edit=dacVolumeDirect]")).to_be_disabled()
            send("dacGain", 1, advanced=True)
            send("dacImpedance", 1, advanced=True)

            # Older firmware and fewer VU styles narrow the documented ranges.
            start("display", "fixture.state.version=25; fixture.state.vu_count=4")
            tap("[data-edit=vu]")
            expect(q("#controlRange")).to_have_attribute("max", "3")
            tap("#controlCancel")
            pane("advanced")
            tap("[data-edit=bootSound]")
            expect(q("#controlApply")).to_be_disabled()
            expect(q('[data-choice="6"]')).to_be_enabled()
            assert not q('[data-choice="7"]:enabled').count()
            count(0)
            start("advanced", "fixture.state.bootSound=2;fixture.state.buttonShort=0")
            send("bootSound", 3, advanced=True)
            send("buttonShort", 2, advanced=True)

            # The draft is bound to the playback state. A pause on another
            # controller must invalidate our pending play/pause toggle.
            start("input")
            review("bt_play", 1)
            js("fixture.state.bt_status=2; Monitor.refresh()")
            expect(q("#controlReview")).to_be_hidden()
            count(0)

            start("audio", "delete fixture.state.effect_value; fixture.state.audioFormat='DSD256'")
            expect(q("[data-edit=effect_enable]")).to_be_disabled()
            pane("advanced")
            expect(q("[data-edit=pcm]")).to_be_disabled()
            count(0)

            # No confirmation survives a status change, pause, stale data or Back.
            for invalidate in ["fixture.state.volume++; Monitor.refresh()",
                               "x8Lifecycle(false); x8Lifecycle(true)",
                               "Monitor.view().observed-=31000;onMonitorChange(Monitor.view(),'age')",
                               "x8Back()"]:
                start("advanced")
                review("output", 1)
                arm()
                js(invalidate)
                expect(q("#controlConfirm")).to_be_hidden()
                count(0)

            # An ambiguous write has no retry path. A late response during
            # pause must not turn into a success or a repeated command.
            start("advanced", "fixture.hold=true")
            review("power", 0)
            arm()
            expect(q("#controlConfirm")).to_be_enabled()
            tap("#controlConfirm")
            p.wait_for_function("()=>!!fixture.delayed")
            count(1)
            js("x8Lifecycle(false);fixture.delayed();x8Lifecycle(true)")
            p.wait_for_function("()=>Monitor.view().live")
            assert js("Monitor.view().controlAction==='unconfirmed'")
            count(1)

            # Verify plain text rendering even if an invalid payload gets
            # past the native metadata filter. A late reply must not persist.
            start("input", """fixture.media.bt_artist='Test <em id="fakeArtist">band</em>'""")
            tap("#controlTrack")
            expect(q("#ctlNowPlaying")).to_contain_text("Test <em")
            assert not q("#fakeArtist").count()
            count(0)
            start("input", "fixture.holdTrack=true")
            tap("#controlTrack")
            p.wait_for_function("()=>!!fixture.lateTrack")
            tap("#controlDone")
            js("fixture.lateTrack()")
            assert not js("!!Monitor.view().bluetooth")
            count(0)
            start("input", "fixture.holdTrack=true")
            tap("#controlTrack")
            p.wait_for_function("()=>!!fixture.lateTrack")
            pane("audio")
            js("fixture.lateTrack()")
            assert not js("!!Monitor.view().bluetooth")
            count(0)
            start("input", "fixture.error='timeout'")
            review("bt_next", 1)
            tap("#controlApply")
            p.wait_for_function("()=>Monitor.view().live && Monitor.view().controlAction==='unconfirmed'")
            expect(q("#controlUndo")).to_be_hidden()
            js("Monitor.refresh()")
            p.wait_for_function("()=>!Monitor.view().busy")
            count(1)
            start("input")
            send("bt_next", 1, sent=True)
            js("fixture.state.bt_status=0;fixture.state.msgCount++;Monitor.refresh()")
            p.wait_for_function("()=>Monitor.view().state.bt_status===0")
            assert not q("[data-bt]:enabled,#controlTrack:enabled").count()
            count(1)
            start("input", "fixture.state.input=1")
            assert not q("[data-bt]:enabled,#controlTrack:enabled").count()
            count(0)

        assert not errors and not network, (errors, network)
        print("PASS", size, lang, total, "settings, readback, consent, Bluetooth and layout", flush=True)
    finally:
        p.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--assets", type=Path, default=ASSETS)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--shots", type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=["--disable-dev-shm-usage"])
        try:
            for viewport in [(390, 844), (320, 568), (568, 320), (800, 1024)]:
                for language in ("en", "tr"):
                    exercise(browser, args.assets.resolve(), viewport, language, args.shots)
        finally:
            browser.close()
