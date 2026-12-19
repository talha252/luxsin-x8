"""Offline Android UI with a synthetic X8, including success and queued/no-op responses."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_monitor import FAKE, START, check_width

ACTION = """
fixture.state.peqEnable = 0;
fixture.state.peqSelect = 1;
fixture.state.audioFormat = 'PCM 48 kHz';
fixture.presets[0].name = 'Other reference';
fixture.presets[1] = {name:'LYD 5 · Studio',preamp:-2,filters:[
    {type:4,fc:160,gain:-1,q:1},{type:4,fc:2100,gain:1.25,q:0.8}]};
fixture.writes=[];
X8.enablePeq = (host,id,expected)=>{
    fixture.writes.push({host,id,expected:JSON.parse(expected)});
    setTimeout(()=>{
        if(fixture.outcome==='changed'){
            fixture.state.output=2;
            fixture.state.msgCount++;
            x8Reply(id,false,'changed');
        }else{
            if(!fixture.outcome){
                fixture.state.peqEnable=1;
                fixture.state.msgCount++;
            }
            x8Reply(id,true,true);
        }
    },100);
};
"""


def run(browser, width, height, shots):
    ctx = browser.new_context(offline=True, is_mobile=True, has_touch=True,
                              viewport=dict(width=width, height=height))
    p = ctx.new_page()
    p.set_default_timeout(4500)
    p.add_init_script(FAKE + ACTION)
    errors, requests = [], []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('request', lambda r: requests.append(r.url))
    el = p.locator
    writes = lambda: p.evaluate('fixture.writes')

    def capture(label):
        check_width(p, label)
        if shots:
            p.screenshot(path=shots / f'peq-{width}-{label}.png', animations='disabled')

    try:
        p.goto(START)
        el('#demo').click()
        el('#peqLink').click()
        el('#compareTab').click()
        expect(el('#enablePeq')).to_have_count(0)
        el('#status').click()
        el('#stop').click()
        el('#connect').click()
        el('#peqLink').click()
        el('#compareTab').click()
        el('#localPreset').select_option('3')
        expect(el('#enablePeq')).to_be_enabled()
        expect(el('#peqTarget')).to_contain_text('LYD 5 · Studio')
        capture('off')
        el('#referencePreset').select_option('0')
        # A script click and a change to either preview picker are never authorization.
        p.evaluate('document.querySelector("#enablePeq").click()')
        assert not writes()
        el('#enablePeq').tap()
        expect(el('#enablePeq')).to_have_count(0)
        expect(el('.peqState')).to_contain_text('Checking PEQ')
        expect(el('.peqState')).to_contain_text('PEQ on')
        expect(el('#referencePreset')).to_have_value('0')
        expect(el('#localPreset')).to_have_value('3')
        assert len(writes()) == 1
        assert writes()[0]['expected'] == dict(version=31, output=0, peqSelect=1,
            name='LYD 5 · Studio', msgCount=199)
        assert writes()[0]['host'] == '192.168.1.100'
        capture('on')
        el('#bankTab').click()
        el('#pick').tap()
        el('[data-eq-slot="0"]').tap()
        expect(el('#enablePeq')).to_have_count(0)
        # Acknowledged but not applied. One command and bounded observation only.
        p.evaluate("""() => {
          fixture.outcome='unchanged'; fixture.state.peqEnable=0;
          fixture.state.msgCount++; Monitor.refresh();
        }""")
        expect(el('#enablePeq')).to_be_enabled()
        el('#enablePeq').tap()
        expect(el('.peqControl .warning')).to_contain_text('Couldn’t confirm')
        expect(el('.peqState')).to_contain_text('PEQ off')
        assert len(writes()) == 2
        assert writes()[1]['expected']['peqSelect'] == 1
        p.evaluate("fixture.outcome='changed'; X8Locale.set('tr')")
        expect(el('#enablePeq')).to_have_text('PEQ’yu aç')
        el('#enablePeq').tap()
        expect(el('.peqControl .warning')).to_contain_text('X8 seçimi değişti')
        expect(el('.peqState')).to_contain_text('Kulaklık')
        assert len(writes()) == 3
        capture('changed')
        p.evaluate("""() => {
          fixture.state.audio_enable=0;fixture.state.msgCount++;
          fixture.presets[1].name='<b id="untrusted">'+'x'.repeat(135);
          X8Locale.set('en');Monitor.refresh();
        }""")
        expect(el('#peqTarget')).to_contain_text('<b id=')
        expect(el('#untrusted')).to_have_count(0)
        expect(el('.peqControl')).to_contain_text('Check Bypass')
        check_width(p,'long name')
        p.evaluate('window.x8Lifecycle(false)')
        expect(el('#enablePeq')).to_have_count(0)
        p.evaluate('window.x8Lifecycle(true)')
        expect(el('#enablePeq')).to_be_enabled()
        assert len(writes()) == 3
        assert not errors, errors
        assert all(r.startswith('file:') for r in requests)
        print(f'PASS  {width}×{height} one-tap PEQ, pinned vs selected, no-op, route change, TR, bypass, resume')
    finally:
        ctx.close()


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--chromium', type=Path)
    args.add_argument('--shots', type=Path)
    options = args.parse_args()
    if options.shots:
        options.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=options.chromium, args=['--disable-dev-shm-usage'])
        try:
            for size in [(390,844),(320,680),(430,932),(844,390)]:
                run(b,*size,options.shots)
        finally:
            b.close()
