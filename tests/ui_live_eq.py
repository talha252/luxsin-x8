"""Drive the packaged X8 live EQ flow against an in-memory Android bridge."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ui_monitor import ASSETS, FAKE


BRIDGE = """
(() => {
  const f=fixture, clone=o=>JSON.parse(JSON.stringify(o));
  Object.assign(f.state,{output:2,dacGain:0,dacVolumeDirect:0,audioFormat:'PCM 48 kHz · 24 bit'});
  f.presets=['Studio','Voice'].map((name,i)=>({
    name,canDel:1,autoPre:0,preamp:-1,filters:[{type:'PEAKING',fc:i?800:500,gain:-2,q:1}]
  }));
  const bank=()=>({peq:f.presets,peqSelect:f.state.peqSelect,
    peqEnable:f.state.peqEnable,msgCount:f.state.msgCount});
  f.original=clone(f.presets);
  f.calls=[];
  f.vault=[];
  X8.previewPending=output=>output===f.previewOutput;
  X8.stepVolume=X8.enablePeq=X8.selectPeq=X8.changeControl=()=>f.unrelated=true;
  X8.eqBackup=(output,manual)=>{
    f.vault.push(['load',output,manual]);
    return manual && output===f.backupOutput ? f.snapshot : '';
  };
  X8.saveEqBackup=(output,raw)=>{
    f.vault.push(['save',output]);
    f.backupOutput=output;
    f.snapshot=JSON.stringify({at:Date.now(),bank:JSON.parse(raw)});
    return true;
  };
  X8.liveEq=(host,id,raw)=>{
    const request=JSON.parse(raw);
    f.calls.push({host,id,...request});
    if(request.op==='audition')f.previewOutput=request.state.output;
    const reply=()=>{
      if(f.error)return x8Reply(id,false,f.error);
      if(request.op==='restore')delete f.previewOutput;
      if(request.op==='create')f.presets.push(clone(request.preset));
      ++f.state.msgCount;
      x8Reply(id,true,clone({state:f.state,bank:bank()}));
    };
    if(f.hold)f.delayed=reply;
    else setTimeout(reply,20);
  };
})();
"""


def check(browser, assets, size, lang, shots):
    p = browser.new_page(viewport=dict(width=size[0], height=size[1]),
                         offline=True, is_mobile=True, has_touch=True)
    p.set_default_timeout(5000)
    p.add_init_script(FAKE + BRIDGE)
    errors, network = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: network.append(r.url) if r.url.startswith("http") else None)
    q, js, tap = p.locator, p.evaluate, p.tap

    def start(extra="", demo=False, ai=False):
        p.goto((assets / "index.html").as_uri())
        js("lang=>X8Locale.set(lang)", lang)
        if extra:
            js(extra + ";void 0")
        tap("#demo" if demo else "#connect")
        if ai:
            tap("[data-tab=equalizer]")
            tap("[data-tab=studio]")
            tap("#chatMode")
            q("#aiReply").fill("X8EQ1 t5 2 vocal_up bass_down")
            tap("#previewReply")
            tap("#auditionAI")
        else:
            tap("[data-tab=equalizer]")
            expect(q("#pick")).to_be_visible()
            tap("#openLiveEq")
        expect(q("#liveEq")).to_be_visible()
        calls()

    def calls(*ops):
        assert js("fixture.calls.map(x=>x.op)") == list(ops)
        assert js("!fixture.unrelated && fixture.state.volume===75 && fixture.state.peqSelect===0")
        assert js("fixture.calls.every(x=>x.host===fixture.host && x.state.output===2 && "
                  "x.bank.msgCount===x.state.msgCount && x.bank.peqSelect===0)")
        assert js("JSON.stringify(fixture.presets.slice(0,2))===JSON.stringify(fixture.original)")

    def settled(count):
        p.wait_for_function("""n=>fixture.calls.length===n && !Monitor.view().busy &&
            Monitor.view().peq?.msgCount===fixture.state.msgCount && Monitor.view().live""", arg=count)

    def fit(name):
        clipped = js("""() => {
          const box=document.getElementById('liveEq');
          return [box,...box.querySelectorAll('button')].filter(b=>b.getClientRects().length &&
            b.scrollWidth>b.clientWidth+1).map(b=>[b.id||b.textContent,b.scrollWidth,b.clientWidth]);
        }""")
        assert not clipped, (name, size, lang, clipped)
        if shots:
            p.screenshot(path=shots / f"live-eq-{name}-{size[0]}-{lang}.png")

    def choose(value="x1"):
        # Plain select_option emits an untrusted change. Drive the real picker
        # and verify that the audition button followed the selected source.
        expect(q("#chooseB")).to_have_value("x1")
        q("#chooseB").press("ArrowDown")
        if value == "x1":
            q("#chooseB").press("Home")
        expect(q("#chooseB")).to_have_value(value)
        expect(q("#hearB")).to_contain_text("Voice" if value == "x1" else "Flat reference")
        expect(q("#hearB")).to_be_enabled()
        calls()

    try:
        start()
        choose()
        fit("compare")
        js("document.getElementById('hearB').click()")
        calls()
        tap("#hearB")
        settled(1)
        calls("audition")
        assert js("Monitor.view().liveEqAction==='sent' && Monitor.view().previewActive")
        assert js("fixture.calls[0].preset.filters[0].fc===800 && fixture.presets.length===2")
        expect(q("#voteb")).to_be_hidden()
        expect(q("#saveB")).to_be_disabled()
        expect(q("#livePresets")).to_be_disabled()
        tap("#hearA")
        settled(2)
        calls("audition", "restore")
        assert js("Monitor.view().liveEqAction==='sent' && !Monitor.view().previewActive")
        assert js("fixture.calls[1].state.msgCount===200 && fixture.presets.length===2")
        tap("#voteb")
        expect(q("#voteb")).to_be_hidden()
        history = js("JSON.parse(fixture.library).data")
        result, = history["t5"]["results"]
        assert (result["a"], result["b"], result["choice"]) == ("Studio", "Voice", "b")
        assert not history["lyd5"]["results"]
        calls("audition", "restore")
        tap("#editB")
        q(".curveEditor [name=gain]").fill("-3")
        tap("[data-ce=done]")
        tap("#saveB")
        for existing in ["Voice", " studio ", "ＶＯＩＣＥ"]:
            q("#pmName").fill(existing)
            expect(q("#pmReview")).to_be_disabled()
        q("#pmName").fill("Voice 2")
        tap("#pmReview")
        fit("review")
        js("document.getElementById('pmConfirm').click()")
        calls("audition", "restore")
        tap("#pmConfirm")
        settled(3)
        calls("audition", "restore", "create")
        assert js("Monitor.view().liveEqAction==='verified'")
        assert js("fixture.presets.length===3 && fixture.presets[2].name==='Voice 2' && "
                  "fixture.presets[2].filters[0].gain===-3")
        expect(q('[data-pm-slot="2"]')).to_contain_text("Voice 2")
        fit("saved")

        if size == (390, 844) and lang == "en":
            tap("#pmBackup")
            expect(q("#pmBrowse")).to_be_enabled()
            assert js("fixture.backupOutput===2 && JSON.parse(fixture.snapshot).bank.peq.length===3")
            tap("#pmBrowse")
            expect(q('[data-pm-slot="2"]')).to_contain_text("Voice 2")
            calls("audition", "restore", "create")

            # The reviewed new name became occupied before the user tapped Create.
            start()
            choose()
            tap("#saveB")
            q("#pmName").fill("Taken")
            tap("#pmReview")
            expect(q("#pmConfirm")).to_be_enabled()
            js("""fixture.presets.push({...fixture.presets[1],name:'Taken'});
                  fixture.state.msgCount++;Monitor.refresh()""")
            settled(0)
            expect(q("#pmConfirm:enabled")).to_have_count(0)
            calls()

            # A pending preview survives reconnection. An ordinary read cannot clear it.
            start("fixture.previewOutput=2")
            assert js("Monitor.view().previewActive")
            assert js("!Monitor.liveEq({op:'delete',slot:1})")
            calls()
            tap("#hearA")
            settled(1)
            calls("restore")
            assert js("!Monitor.view().previewActive")

            start(ai=True)
            tap("#hearB")
            settled(1)
            calls("audition")
            assert js("""() => {
              const draft=X8Designer.parse('X8EQ1 t5 2 vocal_up bass_down').preset;
              const b=fixture.calls[0].preset;
              return b.preamp===draft.preamp && b.filters.length===draft.filters.length &&
                b.filters.every((f,i)=>['fc','gain','q'].every(k=>f[k]===draft.filters[i][k]));
            }""")
            tap("#liveDone")
            expect(q("#liveLeave")).to_be_visible()
            calls("audition")
            tap("#hearA")
            settled(2)
            calls("audition", "restore")
            expect(q("#liveEq")).to_be_hidden()

            start()
            tap("#editB")
            q(".curveEditor [name=gain]").fill("4.5")
            expect(q("[data-ce=hear]")).to_be_disabled()
            tap("[data-ce=fit]")
            js("document.querySelector('[data-ce=hear]').click()")
            calls()
            tap("[data-ce=hear]")
            settled(1)
            calls("audition")
            assert js("fixture.calls[0].preset.preamp===-4.5 && fixture.calls[0].preset.filters[0].gain===4.5")
            expect(q(".curveEditor [name=gain]")).to_have_value("4.5")
            fit("edit")
            tap("[data-ce=done]")
            expect(q("#saveB")).to_be_disabled()
            tap("#hearA")
            settled(2)
            calls("audition", "restore")
            expect(q("#votetie")).to_be_visible()

            for bypass in ["fixture.state.audioFormat='DSD256'", "fixture.state.peqEnable=0"]:
                start(bypass)
                expect(q("#chooseB")).to_have_value("x1")
                expect(q("#hearB")).to_be_disabled()
                calls()

            # Losing focus or timing out must not enqueue a second write.
            for mode in ["fixture.error='timeout'", "fixture.hold=true"]:
                start(mode)
                choose()
                tap("#hearB")
                if js("fixture.hold"):
                    expect(q("#hearB")).to_be_disabled()
                    js("x8Lifecycle(false);fixture.delayed();x8Lifecycle(true)")
                settled(1)
                js("Monitor.refresh()")
                settled(1)
                calls("audition")
                assert js("Monitor.view().liveEqAction==='unconfirmed' && Monitor.view().previewActive")

            start(demo=True)
            library = js("fixture.library || ''")
            choose("x2")
            tap("#hearB")
            tap("#hearA")
            tap("#votetie")
            tap("#livePresets")
            tap("#pmBackup")
            assert js("fixture.library || ''") == library
            assert js("!fixture.reads.length && !fixture.saved.length && !fixture.vault.length")
            calls()
        assert not errors and not network, (errors, network)
        print("PASS", size, lang, "live A/B, curve copy and save-as-new", flush=True)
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
            for viewport in [(390, 844), (320, 568), (568, 320)]:
                for language in ["en", "tr"]:
                    check(browser, args.assets.resolve(), viewport, language, args.shots)
        finally:
            browser.close()
