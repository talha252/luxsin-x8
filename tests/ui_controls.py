"""Offline X8 Controls regression with a simulated Android bridge and no LAN."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ui_monitor import ASSETS, FAKE


BRIDGE = """
Object.assign(fixture.state,{
  dacGain:0, dacVolumeDirect:0, bt_status:2, buttonLight:2, knob_breathlight:1,
  color_enable:1, color_bass_gain:-10, color_mid_gain:5, color_treble_gain:0,
  loudness_enable:0, loudness_bass_gain:20, loudness_treble_gain:10,
  loudness_threshold_gain:-25, crossfeed_enable:0, crossfeed_value:1,
  width_enable:1, width_value:55
});
fixture.calls=[];
X8.stepVolume=X8.enablePeq=X8.selectPeq=()=>fixture.unrelated=true;
X8.changeControl=(host,id,raw)=>{
  const intent=JSON.parse(raw);
  fixture.calls.push({host,id,...intent});
  const {key,value}=intent;
  const reply=()=>{
    if(fixture.error)return x8Reply(id,false,fixture.error);
    if(!fixture.ignore){
      fixture.state[key]=value;
      fixture.state.msgCount++;
      if(key==='input'){
        fixture.state.audioFormat='PCM 44.1 kHz';
        fixture.state.bt_status=1;
      }
    }
    if(fixture.after)fixture.after();
    x8Reply(id,true,JSON.parse(JSON.stringify(fixture.state)));
  };
  if(fixture.hold)fixture.delayed=reply;
  else setTimeout(reply,20);
};
"""


def check(browser, assets, size, lang, shots):
    p = browser.new_page(viewport=dict(width=size[0], height=size[1]),
                         offline=True, is_mobile=True, has_touch=True)
    p.set_default_timeout(4500)
    p.add_init_script(FAKE + BRIDGE)
    errors, network = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: network.append(r.url) if r.url.startswith("http") else None)
    q, js, tap = p.locator, p.evaluate, p.tap
    tr = lang == "tr"

    def start(extra="", entry="#quickInput", demo=False):
        p.goto((assets / "index.html").as_uri())
        js("lang=>X8Locale.set(lang)", lang)
        if extra:
            js(extra + ";void 0")
        tap("#demo" if demo else "#connect")
        tap(entry)
        expect(q("#controls")).to_be_visible()

    def count(n):
        assert js("fixture.calls.length") == n
        assert js("!fixture.unrelated")

    def verified(n, key, value):
        expect(q("#controlUndo")).to_be_visible()
        expect(q("#controlStatus")).to_contain_text("doğrulandı" if tr else "Verified")
        count(n)
        last = js("fixture.calls.at(-1)")
        assert (last["key"], last["value"]) == (key, value), last
        assert last["before"][key] != value and last["before"]["volume"] == 75
        assert js("fixture.state.volume===75 && fixture.state.peqEnable===1")

    def fit(name):
        # Short landscape dialogs may scroll vertically. All choices must fit horizontally.
        bad = js("""() => {
          const box=document.getElementById('controls');
          const clipped=[box,...box.querySelectorAll('button,.ctlCompare,#controlStatus,.ctlGrid,#controlContent,.ctlTags')]
            .filter(b=>b.getClientRects().length && b.scrollWidth>b.clientWidth+1);
          return clipped.map(b=>[b.id||b.textContent,b.scrollWidth,b.clientWidth]);
        }""")
        assert not bad, (name, size, lang, bad)
        assert js("""() => [...document.querySelectorAll(
          '#controls [data-pane],#controls [data-source],#controls [data-edit],#controlCancel,#controlApply'
        )].every(b => {
          const icon=b.querySelector('.si[aria-hidden=true]');
          return icon && icon.getBBox().width>0 && (b.innerText.trim()||b.getAttribute('aria-label'));
        })"""), (name, 'missing icon or accessible name')
        if shots:
            p.screenshot(path=shots / f"controls-{name}-{size[0]}-{lang}.png")

    def source():
        tap('[data-source="4"]')
        expect(q(".ctlCompare b").first).to_have_text("USB-C")
        expect(q("#controlTarget")).to_have_text("Bluetooth")
        expect(q("#controlApply")).to_have_text("Uygula" if tr else "Apply")

    try:
        start()
        expect(q(".ctlSource")).to_contain_text("Duraklatıldı" if tr else "Paused")
        expect(q('[data-source="1"]')).to_be_disabled()
        expect(q('#controlDone')).to_have_accessible_name('Bitti' if tr else 'Done')
        fit("inputs")
        source()
        fit("review")
        js("document.querySelector('#controlApply').click()")
        count(0)
        tap("#controlCancel")
        count(0)
        source()
        count(0)
        tap("#controlApply")
        verified(1, "input", 4)
        expect(q(".ctlSource")).to_contain_text("Çalıyor" if tr else "Playing")
        assert js("fixture.calls[0].before.input===1 && fixture.calls[0].before.msgCount===199")
        tap("#controlUndo")
        expect(q("#controlTarget")).to_have_text("USB-C")
        count(1)
        tap("#controlApply")
        verified(2, "input", 1)
        tap('[data-pane="audio"]')
        expect(q("[data-edit=crossfeed_enable]")).to_be_disabled()
        expect(q('[data-edit=color_bass_gain]')).to_have_accessible_name(
            "Ton · Bas · −1,0 dB" if tr else "Tone · Bass · −1.0 dB")
        expect(q('[data-edit=loudness_bass_gain]')).to_have_accessible_name(
            "Loudness · Bas · +2,0 dB" if tr else "Loudness · Bass · +2.0 dB")
        fit("audio")
        tap("[data-edit=color_bass_gain]")
        expect(q("#controlApply")).to_be_disabled()
        tap('[data-step="1"]')
        expect(q("#controlTarget")).to_have_text("−0,9 dB" if tr else "−0.9 dB")
        count(2)
        fit("tone")
        tap("#controlApply")
        verified(3, "color_bass_gain", -9)
        tap('[data-pane="display"]')
        fit("lights")
        tap("[data-edit=knob_breathlight]")
        tap('[data-choice="0"]')
        expect(q("#controlTarget")).to_have_text("Açık" if tr else "On")
        count(3)
        tap("#controlApply")
        verified(4, "knob_breathlight", 0)
        js("fixture.state.volume++;fixture.state.msgCount++;Monitor.refresh()")
        expect(q("#controlUndo")).to_be_hidden()
        count(4)
        assert js("x8Back()")
        expect(q("#controls")).to_be_hidden()

        if size == (390, 844) and not tr:
            start("fixture.state.output=2", "#quickControls")
            tap("[data-edit=crossfeed_value]")
            tap('[data-choice="2"]')
            tap("#controlApply")
            verified(1, "crossfeed_value", 2)
            assert js("fixture.state.crossfeed_enable===0")
            tap("[data-edit=loudness_enable]")
            expect(q(".ctlAmounts")).to_contain_text("+2.0 dB")
            tap("#controlApply")
            verified(2, "loudness_enable", 1)
            tap("[data-edit=width_value]")
            q("#controlRange").press("End")
            expect(q("#controlTarget")).to_have_text("100")
            expect(q('[data-step="1"]')).to_be_disabled()
            count(2)
            tap("#controlApply")
            verified(3, "width_value", 100)
            tap("[data-pane=display]")
            tap("[data-edit=screenLight]")
            tap('[data-choice="2"]')
            tap("#controlApply")
            verified(4, "screenLight", 2)

            # Unsupported groups, undocumented codes and identity fields.
            start("delete fixture.state.loudness_bass_gain;delete fixture.state.buttonLight;"
                  "fixture.state.bt_status=77;fixture.state.bt_artist='Private Artist';"
                  "fixture.state.bt_srcname='Private Device';fixture.state.bt_title='Private Song'")
            expect(q(".ctlSource")).to_contain_text("77")
            assert "Private" not in q("#controls").inner_text()
            assert "Private" not in js("JSON.stringify(Monitor.view().events)")
            tap("[data-pane=audio]")
            expect(q("[data-edit=loudness_enable]")).to_be_disabled()
            tap("[data-pane=display]")
            expect(q("[data-edit=buttonLight]")).to_be_disabled()
            count(0)
            start("delete fixture.state.bt_status;fixture.state.dacVolumeDirect=1")
            expect(q(".ctlSource")).to_contain_text("Unknown")
            expect(q('[data-source="4"]')).to_be_disabled()
            tap("[data-pane=audio]")
            expect(q("[data-edit=color_enable]")).to_be_disabled()
            count(0)
            for change in ["fixture.state.dsp_enable=0", "fixture.state.audio_enable=0",
                           "fixture.state.audioFormat='DSD256'", "fixture.state.audioFormat='PCM 384 kHz'"]:
                start(change, "#quickControls")
                expect(q("[data-edit=width_enable]")).to_be_disabled()
                tap("[data-pane=display]")
                expect(q("[data-edit=screenLight]")).to_be_enabled()
                count(0)

            # Invalidate the review even if only the observed volume changes.
            start()
            source()
            q("#controlApply").hover()
            p.mouse.down()
            js("fixture.state.volume++;Monitor.refresh()")
            expect(q("#controlReview")).to_be_hidden()
            p.mouse.up()
            count(0)
            start()
            source()
            js("Monitor.view().observed-=31000;onMonitorChange(Monitor.view(),'age')")
            expect(q("#controlReview")).to_be_hidden()
            count(0)
            start()
            source()
            js("x8Lifecycle(false);x8Lifecycle(true)")
            expect(q("#controlReview")).to_be_hidden()
            count(0)

            # Never infer success from ACK, changed context, stale reply or a resumed poll.
            for bad, outcome in [("fixture.error='changed'", "changed"),
                                 ("fixture.error='timeout'", "unconfirmed"),
                                 ("fixture.ignore=true", "unconfirmed"),
                                 ("fixture.after=()=>fixture.state.volume++", "unconfirmed"),
                                 ("fixture.after=()=>fixture.state.output=2", "unconfirmed")]:
                start(bad)
                source()
                tap("#controlApply")
                p.wait_for_function("expected=>Monitor.view().controlAction===expected && Monitor.view().live",
                                    arg=outcome)
                expect(q("#controlUndo")).to_be_hidden()
                js("Monitor.refresh()")
                p.wait_for_function("()=>!Monitor.view().busy")
                count(1)
            start("fixture.hold=true")
            source()
            tap("#controlApply")
            assert js("Monitor.view().controlAction==='sending' && !Monitor.canControl()")
            expect(q('[data-source="3"]')).to_be_disabled()
            js("x8Lifecycle(false);fixture.delayed();x8Lifecycle(true)")
            p.wait_for_function("()=>Monitor.view().live")
            assert js("Monitor.view().controlAction==='unconfirmed'")
            expect(q("#controlUndo")).to_be_hidden()
            count(1)

            start(demo=True)
            tap('[data-source="3"]')
            tap("#controlApply")
            expect(q('[data-source="3"]')).to_have_attribute("aria-pressed", "true")
            assert js("!fixture.reads.length && !fixture.saved.length")
            count(0)
        assert not errors and not network, (errors, network)
        print("PASS", size, lang, "controls review, Apply, audio, lights and Undo", flush=True)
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
            for viewport in [(390, 844), (320, 568), (568, 320), (844, 390)]:
                for language in ["en", "tr"]:
                    check(browser, args.assets.resolve(), viewport, language, args.shots)
        finally:
            browser.close()
