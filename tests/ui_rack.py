"""Offline phone microphone rack. A fake bridge supplies metrics, never audio."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ui_monitor import FAKE, START


MIC = """
window.inputTest={state:'idle',starts:0,resets:0,stops:0,seq:0,seconds:0,freeze:false,
  data:{channels:1,rate:48000,source:'unprocessed',bands:Array.from({length:72},(_,i)=>
    -42+11*Math.sin(i*.29)+6*Math.sin(i*.89)-.32*i),
    peak:-10.2,rms:-24.1,truePeak:-9.6,peakHold:-6.8,momentary:-22.6,shortTerm:-24.9,
    integrated:-25.3,aWeighted:-33.1,calibration:null,clip:false}};
window.X8Mic={
  start(){inputTest.starts++;inputTest.state='asking';return true;},
  stop(){inputTest.stops++;inputTest.state='stopped';},
  reset(){inputTest.resets++;inputTest.seconds=0;return true;},
  state(){
    const f=inputTest;
    if(!f.freeze){f.seq++;f.seconds+=.1;}
    return JSON.stringify({status:f.state,seq:f.seq,
      frame:f.state==='running'?{...f.data,seconds:f.seconds}:null});
  }
};
window.X8Audio={start(){throw new Error('Unexpected playback capture');},stop(){},
                 state(){return '{"status":"idle"}';}};
window.X8.stepVolume=window.X8.enablePeq=()=>{throw new Error('Unexpected hardware write');};
"""


def test_rack(browser, lang, width, height, shots, thorough):
    page = browser.new_page(is_mobile=True, has_touch=True, offline=True, viewport=dict(width=width, height=height))
    page.set_default_timeout(6500)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.add_init_script(FAKE + MIC)
    js, ui, tap = page.evaluate, page.locator, page.tap

    def state(value):
        expect(ui('#audioRack')).to_have_attribute('data-state', value)

    def fits():
        assert js("""audioRack.clientWidth>=audioRack.scrollWidth-1 &&
            audioRack.clientHeight>=audioRack.scrollHeight-1 &&
            [...audioRack.querySelectorAll('button,.rkPlotBar,.rkBar,.rkButtons,.rkValues,.rkModes')]
            .every(b=>b.clientWidth>=b.scrollWidth-1)"""), (lang, width, height)

    try:
        page.goto(START)
        js('lang=>X8Locale.set(lang)', lang)
        js('openRack.click()')
        assert not js('X8Rack.isOpen()')
        tap('#openRack')
        state('demo')
        expect(ui('#rkTitle')).to_have_text('Ses paneli' if lang == 'tr' else 'Audio rack')
        expect(ui('#rkCal')).to_be_disabled()
        fits()
        if shots:
            page.screenshot(path=shots/f'rack-{lang}-{width}.png')
        tap('#rkSpectrum')
        expect(ui('#rkPlotUnit')).to_have_text('dBFS')
        if shots:
            page.screenshot(path=shots/f'rack-spectrum-{lang}-{width}.png')
        tap('#rkInfo')
        expect(ui('#rkSheet')).to_be_visible()
        assert js('x8Back() && X8Rack.isOpen()')
        js('rkStart.click()')
        assert js('inputTest.starts===0')
        tap('#rkStart')
        state('starting')
        expect(ui('#rkBig')).to_have_text('—')
        js("inputTest.state='running'")
        state('running')
        expect(ui('#rkBig')).to_have_text('−22.6')
        expect(ui('#rkVal0')).to_have_text('−24.1')
        expect(ui('#rkVal1')).to_have_text('−10.2')
        expect(ui('#rkTP')).to_have_text('−9.6')
        expect(ui('#rkMax')).to_have_text('−6.8')
        fits()
        tap('[data-rk-mode="1"]')
        expect(ui('#rkBig')).to_have_text('−24.9')
        tap('[data-rk-mode="2"]')
        expect(ui('#rkBig')).to_have_text('−25.3')
        tap('#rkHistory')
        expect(ui('#rkPlotUnit')).to_have_text('LUFS · M')
        tap('#rkCal')
        ui('#rkRef').fill('72,5')
        expect(ui('#rkApply')).to_be_disabled()
        js('inputTest.data.calibration=-33.1')
        expect(ui('#rkApply')).to_be_enabled()
        ui('#rkRef').fill('900')
        expect(ui('#rkApply')).to_be_disabled()
        ui('#rkRef').fill('72.5')
        tap('#rkApply')
        expect(ui('#rkRoom')).to_have_text('≈72.5')
        js('inputTest.data.aWeighted=-36.1;inputTest.data.clip=true')
        expect(ui('#rkRoom')).to_have_text('≈69.5')
        expect(ui('#rkClip')).to_be_visible()
        js('inputTest.data.clip=false')
        tap('#rkReset')
        expect(ui('#rkClip')).to_be_hidden()
        expect(ui('#rkRoom')).to_have_text('≈69.5')
        assert js('inputTest.resets===1')
        tap('#rkCal')
        tap('#rkClear')
        expect(ui('#rkRoom')).to_have_text('Kalibre et' if lang == 'tr' else 'Calibrate')
        tap('#rkDemo')
        state('demo')
        assert js('inputTest.stops===1')
        tap('#rkBack')
        assert js('!X8Rack.isOpen() && document.activeElement===openRack')
        if thorough:
            tap('#openVis')
            tap('#visRack')
            state('demo')
            assert js('visualizer.hidden')
            for error in ('blocked', 'denied', 'failed', 'interrupted'):
                tap('#rkStart')
                js('s=>inputTest.state=s', error)
                state(error)
                expect(ui('#rkMsg')).not_to_be_empty()
                expect(ui('#rkBig')).to_have_text('—')
                expect(ui('#rkCal')).to_be_disabled()
                fits()
            tap('#rkStart')
            js("inputTest.data.momentary=null;inputTest.data.integrated=null;inputTest.state='running'")
            state('running')
            expect(ui('#rkBig')).to_have_text('—')
            js('inputTest.freeze=true')
            state('interrupted')
            expect(ui('#rkBig')).to_have_text('—')
            js('inputTest.freeze=false')
            tap('#rkStart')
            js("inputTest.state='running';inputTest.data.channels=2")
            state('failed')
            js('inputTest.data.channels=1')
            tap('#rkStart')
            js("inputTest.state='running'")
            state('running')
            js("window.dispatchEvent(new Event('pagehide'))")
            state('stopped')
            assert js("inputTest.state==='stopped'")
            tap('#rkStart')
            js("inputTest.state='running'")
            state('running')
            assert js("x8Back() && !X8Rack.isOpen() && inputTest.state==='stopped'")
        assert not errors and not js('fixture.reads.length'), errors
        print(f'PASS {width}×{height} {lang} rack, mic consent, meter modes, SPL calibration, source isolation', flush=True)
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            for w, h, lang in [(390, 844, 'en'), (320, 568, 'tr'), (568, 320, 'tr'), (844, 390, 'en')]:
                test_rack(b, lang, w, h, args.shots, w == 390)
        finally:
            b.close()
