"""Read-only guided setup against simulated Android and Luxsin state."""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright, expect
from ui_monitor import ASSETS, FAKE

BRIDGE = """
fixture.writes = [];
fixture.editor = [];
X8.openEqEditor = out => fixture.editor.push(out);
X8.enablePeq = () => fixture.writes.push('peq');
X8.stepVolume = () => fixture.writes.push('volume');
"""


def exercise(b, assets, lang, w, h, shots):
    p=b.new_page(viewport=dict(width=w,height=h),offline=True,is_mobile=True,has_touch=True)
    p.set_default_timeout(4000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script(FAKE+BRIDGE)
    p.goto((assets/'index.html').as_uri())
    p.evaluate('lang=>X8Locale.set(lang)',lang)
    el=p.locator

    def result(code):
        expect(el('#eqSetup')).to_have_attribute('data-result',code,timeout=4000)

    def check(name):
        if shots:
            p.screenshot(path=shots/f'setup-{w}-{h}-{lang}-{name}.png')
        dims=p.evaluate("""()=>{const root=document.getElementById('eqSetup');
          return [root.scrollHeight-root.clientHeight,root.scrollWidth-root.clientWidth,
            [...root.querySelectorAll('button')].filter(b=>b.getClientRects().length)
            .every(b=>{const r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&
              r.left>=0&&r.right<=innerWidth&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})]}""")
        assert dims[0]<=1 and dims[1]<=1 and dims[2], (w,h,lang,name,dims)

    try:
        p.tap('#connect')
        p.tap('#quickStudio')
        expect(el('#aiLyd')).to_have_attribute('aria-pressed','true')
        p.tap('[data-preset=music]')
        expect(el('#setupEQ')).to_be_visible()
        if shots:
            p.screenshot(path=shots/f'setup-{w}-{h}-{lang}-start.png')
        assert p.evaluate("""()=>{const r=document.getElementById('setupEQ').getBoundingClientRect();
            return r.top>=0&&r.bottom<=document.getElementById('tabs').getBoundingClientRect().top}""")
        p.tap('#setupEQ')
        result('filters')
        check('transfer')
        expect(el('#eqSetup')).to_contain_text('-2 dB')
        expect(el('#eqSetup')).to_contain_text('Gentle' if lang=='en' else 'Hafif')
        p.evaluate('document.getElementById("setupOpen").click()')
        assert not p.evaluate('fixture.editor.length')
        p.evaluate('fixture.blocked=true')
        p.tap('#setupOpen')
        assert not p.evaluate('fixture.editor.length')
        expect(el('#setupHint')).to_be_visible()
        p.evaluate('fixture.blocked=false')
        p.tap('#setupOpen')
        assert p.evaluate('fixture.editor')==[0]
        assert p.evaluate("fixture.design===X8Designer.parse(X8Designer.listening.music.lyd5).batch")
        check('copied')
        # The browser is separate from the app. A resume must read fresh settings.
        p.evaluate("""()=>{x8Lifecycle(false);
            const draft=X8Designer.parse(X8Designer.listening.music.lyd5);
            fixture.presets[0]={...draft.preset,autoPre:0};
            fixture.state.msgCount++;
            x8Lifecycle(true);
        }""")
        result('match')
        expect(el('#setupOpen')).to_be_hidden()
        expect(el('#setupHint')).to_be_hidden()
        check('match')
        p.evaluate('fixture.state.peqEnable=0;fixture.state.msgCount++')
        p.tap('#setupCheck')
        result('off')
        p.evaluate('fixture.state.peqEnable=1;fixture.state.dsp_enable=0;fixture.state.msgCount++')
        p.tap('#setupCheck')
        result('bypass')
        p.evaluate('fixture.state.dsp_enable=1;fixture.presets[0].autoPre=1;fixture.state.msgCount++')
        p.tap('#setupCheck')
        result('auto')
        p.evaluate('fixture.presets[0].autoPre=0;fixture.presets[0].preamp=-7;fixture.state.msgCount++')
        p.tap('#setupCheck')
        result('preamp')
        p.evaluate('fixture.state.output=2;fixture.state.msgCount++')
        p.tap('#setupCheck')
        result('route')
        expect(el('#setupOpen')).to_be_disabled()
        assert p.evaluate('x8Back()')
        expect(el('#eqSetup')).to_be_hidden()
        expect(el('#aiResult')).to_be_visible()
        p.tap('#aiT5')
        p.tap('[data-preset=stadium]')
        p.tap('#setupEQ')
        result('filters')
        p.tap('#setupOpen')
        assert p.evaluate('fixture.editor')==[0,2]
        assert p.evaluate("fixture.design===X8Designer.parse(X8Designer.listening.stadium.t5).batch")
        p.evaluate('x8Lifecycle(false)')
        result('offline')
        expect(el('#setupOpen')).to_be_disabled()
        p.evaluate('x8Lifecycle(true)')
        result('filters')
        p.tap('#setupClose')
        p.tap('#status')
        p.tap('#stop')
        p.tap('#demo')
        p.tap('[data-tab=studio]')
        p.tap('[data-preset=speech]')
        expect(el('#setupEQ')).to_be_hidden()
        assert not p.evaluate('fixture.writes.length')
        assert not errors,errors
        print('PASS',w,h,lang,'guide, route, exact copy, resume, check, bypass and demo, no X8 writes',flush=True)
    finally:
        p.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--chromium',type=Path)
    parser.add_argument('--assets',type=Path,default=ASSETS)
    parser.add_argument('--shots',type=Path)
    args=parser.parse_args()
    if args.shots: args.shots.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        try:
            for size in [(390,844),(320,640),(412,732),(844,390),(640,360)]:
                for lang in ('en','tr'):
                    exercise(browser,args.assets.resolve(),lang,*size,args.shots)
        finally:
            browser.close()
