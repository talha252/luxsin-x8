"""Concealed A/B, split listening history and interruption tests on a simulated X8."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_monitor import ASSETS, FAKE
from ui_eq_setup import DIRECT
from ui_workbench import PREVIEW

STORE = """
(() => {
  const f=fixture;
  f.storage={};
  X8.getStudio=key=>f.storage[key]||'';
  X8.setStudio=(key,value)=>{
    if(f.full||value.length>102400)return false;
    f.storage[key]=value;return true;
  };
  const get=crypto.getRandomValues.bind(crypto);
  f.order=[0,1,0,1];
  crypto.getRandomValues=bytes=>{
    if(bytes.length!==1)return get(bytes);
    bytes[0]=f.order.shift();return bytes;
  };
})();
"""


def exercise(browser, assets, w, h, lang, shots):
    p=browser.new_page(viewport=dict(width=w,height=h),offline=True,is_mobile=True,has_touch=True)
    p.set_default_timeout(6000)
    failures=[]
    p.on('pageerror',lambda e: failures.append(str(e)))
    p.on('request',lambda r: failures.append(r.url) if r.url.startswith('http') else None)
    p.add_init_script(FAKE+DIRECT+PREVIEW+STORE)
    el,tap,js=p.locator,p.tap,p.evaluate
    tr=lang=='tr'

    def snap(name):
        if shots:
            p.screenshot(path=shots/f'blind-{w}-{h}-{lang}-{name}.png',animations='disabled')
        assert js("""()=>{
          const d=document.querySelector('#blindTest');
          return d.scrollWidth<=d.clientWidth+1&&d.scrollHeight<=d.clientHeight+1&&
            Array.from(d.querySelectorAll('button')).filter(b=>b.getClientRects().length)
            .every(b=>b.scrollWidth<=b.clientWidth+1);
        }""")

    def begin(extra='',edited=True,storage=None):
        p.goto((assets/'index.html').as_uri())
        js('lang=>X8Locale.set(lang)',lang)
        if storage:
            js('x=>fixture.storage=x',storage)
        js(extra+';fixture.bank=JSON.stringify(fixture.presets)')
        tap('#connect')
        tap('#quickEdit')
        expect(el('#wbSource')).to_be_enabled()
        if edited:
            el('#wbSource').press('ArrowDown')
            expect(el('#wbSource')).to_have_value('x1')
        tap('#wbBlind')
        expect(el('#blindTest')).to_be_visible()
        expect(el('#blindPickA')).to_be_disabled()
        assert js('!fixture.calls.length')
        assert js("""!document.querySelector('#blindReveal').textContent &&
            !document.querySelector('#blindTest').innerText.includes('Studio') &&
            !document.querySelector('#blindTest').innerText.includes('Voice')""")

    def play(letter):
        tap('#blindPlay'+letter)
        expect(el('#blindPlay'+letter)).to_have_attribute('aria-pressed','true')
        expect(el('#blindPlay'+letter)).to_be_enabled()

    def check(*ops):
        assert js('fixture.calls.map(c=>c.op)')==list(ops)
        assert js("""!fixture.bad && !fixture.enables.length && fixture.state.volume===75 &&
            fixture.bank===JSON.stringify(fixture.presets) && fixture.state.peqSelect===0""")
        assert js("""fixture.calls.every(c=>c.op!=='audition' ||
             c.preset.name==='A/B' && c.preset.preamp<=-1 && c.preset.autoPre===0)""")

    def blank():
        assert js("!Object.keys(fixture.storage).some(key=>key.startsWith('blind-'))")

    try:
        begin()
        snap('open')
        js("document.querySelector('#blindPlayB').click()")
        check()
        play('B')
        expect(el('#blindPickB')).to_be_disabled()
        play('A')
        expect(el('#blindTie')).to_be_enabled()
        check('audition','audition')
        assert js('fixture.calls.map(c=>c.preset.filters[0].fc)')==[800,500]
        snap('listen')
        js('fixture.hold=true')
        tap('#blindPickB')
        expect(el('#blindReveal')).to_be_hidden()
        blank()
        js('fixture.hold=false;fixture.delayed()')
        expect(el('#blindReveal')).to_be_visible()
        expect(el('#blindReveal h3')).to_contain_text('Düzenlenen' if tr else 'Edited')
        assert js("!Monitor.view().previewActive && JSON.parse(fixture.storage['blind-lyd5'])[0].choice===1")
        check('audition','audition','restore')
        snap('revealed')
        if (w,h)!=(390,844):
            return
        tap('#blindAgain')
        expect(el('#blindReveal')).to_be_hidden()
        play('A')
        play('B')
        assert js('fixture.calls.slice(-2).map(c=>c.preset.filters[0].fc)')==[800,500]
        tap('#blindPickB')
        expect(el('#blindReveal h3')).to_contain_text('Orijinal' if tr else 'Original')
        assert js("JSON.parse(fixture.storage['blind-lyd5']).map(r=>r.choice)") == [0,1]
        tap('#blindClose')
        expect(el('#blindTest')).to_be_hidden()
        previous=js("fixture.storage['blind-lyd5']")
        begin('fixture.state.output=2',storage={'blind-lyd5':previous})
        expect(el('#blindHistory summary')).to_contain_text('T5 · 0')
        play('A')
        play('B')
        tap('#blindTie')
        expect(el('#blindReveal')).to_be_visible()
        assert js("fixture.storage['blind-lyd5']")==previous
        assert js("JSON.parse(fixture.storage['blind-t5'])[0].choice")==2
        tap('#blindHistory summary')
        tap('.blindRecord button')
        tap('.blindRecord button')
        assert js("fixture.storage['blind-t5']")=='[]'
        check('audition','audition','restore')
        # A volume change after A invalidates the trial before a further send.
        # Closing the interrupted dialog must preserve recovery mode in Studio.
        begin()
        play('A')
        js('fixture.state.volume++;fixture.state.msgCount++;Monitor.refresh()')
        p.wait_for_function('Monitor.view().state.volume===76')
        tap('#blindPlayB')
        expect(el('#blindStatus')).to_contain_text('kesildi' if tr else 'interrupted')
        if tr:
            assert js('x8Back()')
        else:
            tap('#blindClose')
        expect(el('#blindTest')).to_be_hidden()
        expect(el('#wbOriginal')).to_be_enabled()
        expect(el('#wbStatus')).to_contain_text('Orijinal' if tr else 'Original')
        expect(el('#wbStatus')).to_have_class('wbWarn')
        for control in ('wbLive','wbEdited','wbBlind','wbBand','wbApply'):
            expect(el('#'+control)).to_be_disabled()
        assert js('Monitor.view().previewActive && fixture.calls.length===1')
        blank()
        tap('#wbOriginal')
        expect(el('#wbEdited')).to_be_enabled()
        expect(el('#wbLive')).to_be_enabled()
        expect(el('#wbLive')).to_have_attribute('aria-pressed','false')
        assert js('fixture.calls.map(c=>c.op)') == ['audition','restore']
        assert js("""!Monitor.view().previewActive && !fixture.bad && !fixture.enables.length &&
            fixture.state.volume===76 && fixture.bank===JSON.stringify(fixture.presets)""")
        blank()
        if tr:
            return
        # If B has since become the saved selection, A is a different curve.
        # Recovery must still restore the selected row, without auditioning A.
        begin()
        tap('#blindClose')
        tap('#wbApply')
        expect(el('#eqSetup')).to_have_attribute('data-result','select')
        tap('#setupOpen')
        expect(el('#eqSetup')).to_have_attribute('data-result','match')
        tap('#setupClose')
        expect(el('#wbReturn')).to_be_enabled()
        tap('#wbBlind')
        play('A')
        js('fixture.state.msgCount++;Monitor.refresh()')
        p.wait_for_function('Monitor.view().state.msgCount===fixture.state.msgCount')
        tap('#blindClose')
        expect(el('#blindStatus')).to_contain_text('interrupted')
        tap('#blindClose')
        expect(el('#wbStatus')).to_contain_text('Tap Restore')
        expect(el('#wbReturn')).to_be_disabled()
        expect(el('#wbOriginal')).to_have_accessible_name('Restore')
        assert js('fixture.calls.map(c=>c.op)') == ['select','audition']
        tap('#wbOriginal')
        expect(el('#wbReturn')).to_be_enabled()
        assert js('fixture.calls.map(c=>c.op)') == ['select','audition','restore']
        assert js("""!fixture.bad && !Monitor.view().previewActive && fixture.state.peqSelect===1 &&
            fixture.state.volume===75 && fixture.bank===JSON.stringify(fixture.presets)""")
        blank()
        # A control trial still conceals the mapping, and contributes no evidence.
        begin(edited=False)
        play('B')
        play('A')
        tap('#blindPickA')
        expect(el('#blindStatus')).to_contain_text('Identical')
        blank()
        tap('#blindAgain')
        play('B')
        tap('#blindClose')
        expect(el('#blindTest')).to_be_hidden()
        blank()
        check('audition','audition','restore','audition','restore')
        # Loss of audio context between sides must not write to another device.
        begin()
        play('A')
        js('fixture.state.output=2;fixture.state.msgCount++;Monitor.refresh()')
        expect(el('#blindStatus')).to_contain_text('interrupted')
        tap('#blindClose')
        check('audition')
        blank()
        # A lost restore reply never commits a vote or replays a command.
        begin()
        play('A')
        play('B')
        js("fixture.failOp='restore';fixture.failure='timeout'")
        tap('#blindTie')
        expect(el('#blindStatus')).to_contain_text('interrupted')
        tap('#blindClose')
        check('audition','audition','restore')
        blank()
        # A late Android reply after a pause cannot reveal or record a vote.
        begin()
        play('A')
        play('B')
        js('fixture.hold=true')
        tap('#blindPickB')
        js('x8Lifecycle(false);fixture.delayed();x8Lifecycle(true)')
        expect(el('#blindStatus')).to_contain_text('interrupted')
        expect(el('#blindReveal')).to_be_hidden()
        check('audition','audition','restore')
        blank()
        # Saturated storage must not look like a confirmed save.
        begin('fixture.full=true')
        play('A')
        play('B')
        tap('#blindPickA')
        expect(el('#blindStatus')).to_contain_text('Could not save')
        check('audition','audition','restore')
        blank()
        # Demo is silent even when both fake previews and restore succeed.
        p.goto((assets/'index.html').as_uri())
        tap('#demo')
        tap('#quickEdit')
        el('#wbSource').press('End')
        expect(el('#wbSource')).to_have_value('flat')
        tap('#wbBlind')
        play('A')
        play('B')
        tap('#blindPickB')
        expect(el('#blindReveal')).to_be_visible()
        expect(el('#blindStatus')).to_contain_text('Silent demo')
        expect(el('#blindHistory')).to_be_hidden()
        assert js('!fixture.calls.length && !Monitor.view().previewActive')
        blank()
    finally:
        p.close()
        assert not failures,failures


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--chromium',type=Path)
    parser.add_argument('--assets',type=Path,default=ASSETS)
    parser.add_argument('--shots',type=Path)
    args=parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        try:
            for width,height,lang in [(390,844,'en'),(390,844,'tr'),(320,568,'tr'),(844,390,'en')]:
                exercise(b,args.assets,width,height,lang,args.shots)
                print('PASS',width,height,lang,'blind A/B, concealed mapping, restore and vote',flush=True)
        finally:
            b.close()
