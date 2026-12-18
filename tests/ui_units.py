"""Exercise the real dial and level UI with synthetic device and phone preferences."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_monitor import FAKE, START
from ui_dial import BRIDGE


PREFS = """
window.saved=JSON.parse(sessionStorage.getItem('prefs')||'{}');
X8.getDialUnit=()=>saved.unit;
X8.setDialUnit=u=>{saved.unit=u;sessionStorage.setItem('prefs',JSON.stringify(saved));return true;};
X8.getUsual=k=>saved[k]??-1;
X8.setUsual=(k,n)=>{
  if(fixture.refuse)return false;
  if(n<0)delete saved[k];else saved[k]=n;
  sessionStorage.setItem('prefs',JSON.stringify(saved));return true;
};
X8.getSpeakerSetup=()=>saved.setup;
X8.setSpeakerSetup=s=>{saved.setup=s;sessionStorage.setItem('prefs',JSON.stringify(saved));return true;};
"""


def run(browser, width, height, lang):
    p = browser.new_page(viewport=dict(width=width, height=height),
                         is_mobile=True, has_touch=True, offline=True)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(4200)
    p.add_init_script(FAKE + BRIDGE + PREFS)
    q = p.locator
    dial = q('#volumeDial')
    face = q('.dialFace')
    tr = lang == 'tr'

    def setting(n):
        return '%' + str(n).replace('.', ',') if tr else str(n) + '%'

    def reading(mode, value=None):
        expect(face).to_have_attribute('data-unit', mode)
        if value is not None:
            expect(q('.dialFace strong')).to_have_text(value)
            expect(dial).to_have_attribute('aria-valuetext',
                ('Bilinmiyor' if tr else 'Unknown') if value=='—' else
                ' · '.join(face.locator('small,strong,span').all_text_contents()))
        assert dial.evaluate("""e=>{
            const v=e.querySelector('strong').getBoundingClientRect();
            return v.width <= e.getBoundingClientRect().width*.55;
        }"""), (width, lang, face.inner_text())

    def connect():
        p.goto(START)
        p.evaluate('lang=>X8Locale.set(lang)', lang)
        p.click('#connect')
        expect(dial).to_have_attribute('aria-valuenow','75')

    def change(**fields):
        p.evaluate("""patch=>{
          Object.assign(fixture.state,patch);fixture.state.msgCount++;Monitor.refresh()
        }""",fields)
        for _ in range(60):
            if p.evaluate('Monitor.view().state.msgCount===fixture.state.msgCount'):
                return
            p.wait_for_timeout(25)
        raise AssertionError("state failed to update")

    def panel_fits():
        assert p.evaluate("""()=>{
            const t=document.getElementById('tools'),r=document.getElementById('unitsPanel');
            return t.scrollWidth<=t.clientWidth+1 && [...r.querySelectorAll('button')].every(b=>{
                const box=b.getBoundingClientRect();
                return !box.width||box.bottom<=t.clientHeight+1;
            });
        }"""), (width, lang, p.evaluate('[tools.scrollHeight,tools.clientHeight]'))

    start='Başlangıç' if tr else 'Start'
    usual='Normal' if tr else 'Usual'
    louder='Yüksek' if tr else 'Louder'
    softer='Düşük' if tr else 'Softer'
    try:
        connect()
        reading('relative',start)
        change(volume=78)
        reading('relative',louder)
        p.click('#quickUnits')
        panel_fits()
        p.evaluate("document.getElementById('markUsual').click()")
        reading('relative',louder)
        p.evaluate('fixture.refuse=true')
        p.click('#markUsual')
        expect(q('#unitNotice')).not_to_be_empty()
        reading('relative',louder)
        p.evaluate('fixture.refuse=false')
        p.click('#markUsual')
        expect(q('#unitNotice')).to_be_empty()
        assert p.evaluate('saved["31/1/0/-/-"]')==78
        reading('relative',usual)
        expect(dial).to_have_attribute('data-usual','')
        panel_fits()
        p.click('#toolsDone')
        change(volume=79)
        reading('relative',louder)
        change(volume=74)
        reading('relative',softer)
        connect()
        reading('relative',softer)
        p.click('#quickUnits')
        panel_fits()
        for variant in [dict(output=2),dict(input=3),dict(version=33),
                        dict(dacGain=2),dict(dacVolumeDirect=1),dict(dacVolumeDirect=2)]:
            change(**variant)
            if 'dacVolumeDirect' in variant:
                reading('relative','Sabit' if tr else 'Fixed')
                expect(q('#markUsual')).to_be_disabled()
            else:
                reading('relative',start)
            expect(q('#clearUsual')).to_be_hidden()
            expect(dial).not_to_have_attribute('data-usual','')
            p.evaluate("delete fixture.state.dacGain; delete fixture.state.dacVolumeDirect")
            change(output=0,input=1,version=31)
            reading('relative',softer)
        p.evaluate('x8Lifecycle(false)')
        expect(q('#markUsual')).to_be_disabled()
        p.evaluate('x8Lifecycle(true)')
        reading('relative',softer)
        p.click('#clearUsual')
        reading('relative',start)
        expect(dial).not_to_have_attribute('data-usual','')
        assert not p.evaluate('fixture.steps.length')
        p.click('#toolsDone')
        p.click('#quickUnits')
        panel_fits()
        expect(q('button[data-unit=auto]')).to_have_attribute('aria-pressed','true')
        p.click('button[data-unit=index]')
        p.click('#toolsDone')
        reading('index','75')
        expect(dial).to_have_attribute('aria-disabled','false')
        connect()
        reading('index','75')
        p.click('#more')
        p.click('#unitsTab')
        p.click('button[data-unit=auto]')
        p.click('#unitSetup')
        expect(q('#linkSave')).to_be_visible()
        p.fill('#splDb','40')
        p.click('#linkSave')
        reading('relative',start)
        change(volume=95)
        p.fill('#splDb','30')
        p.click('#linkSave')
        change(volume=85)
        reading('spl','51–63')
        p.click('#gain1')
        reading('spl','56,6' if tr else '56.6')
        p.click('#levelClose')
        p.click('#unitRemember')
        profile = p.evaluate('saved.setup')
        assert profile and '192.168' not in profile
        panel_fits()
        p.click('button[data-unit=percent]')
        reading('percent',setting(42.5))
        p.click('button[data-unit=auto]')
        p.click('#toolsDone')
        reading('spl')
        for patch in [dict(volume=96),dict(volume=0),dict(output=2),dict(input=3),
                      dict(peqEnable=0),dict(dacGain=2),dict(dacVolumeDirect=1),dict(loudness_enable=1)]:
            change(**patch)
            reading('relative')
            p.evaluate("""() => {
                for(const k of ['dacGain','dacVolumeDirect','loudness_enable'])delete fixture.state[k];
            }""")
            change(volume=85,output=0,input=1,peqEnable=1)
            reading('spl')
        p.evaluate('x8Lifecycle(false)')
        reading('relative','—')
        expect(face).to_contain_text('SON DEĞER' if tr else 'LAST KNOWN')
        p.evaluate('x8Lifecycle(true)')
        reading('spl')
        connect()
        reading('relative',start)
        change(output=1)
        p.click('#quickUnits')
        expect(q('#unitReuse')).to_be_hidden()
        change(output=0)
        expect(q('#unitReuse')).to_be_visible()
        panel_fits()
        p.click('#unitReuse')
        reading('spl')
        p.click('#unitForget')
        assert p.evaluate('saved.setup')==''
        p.click('#toolsDone')
        assert p.evaluate('fixture.steps.length')==0
        # A delayed readback leaves both the index and estimated output unchanged.
        p.evaluate('fixture.hold=true')
        dial.press('ArrowUp')
        expect(dial).to_have_attribute('aria-valuenow','75')
        reading('spl','51,6' if tr else '51.6')
        p.evaluate("""fixture.state.volume++;fixture.state.msgCount++;
                      x8Reply(fixture.id,true,{...fixture.state})""")
        expect(dial).to_have_attribute('aria-valuenow','76')
        reading('spl','52,1' if tr else '52.1')
        assert p.evaluate('fixture.steps.length')==1
        connect()
        p.click('#quickUnits')
        expect(q('#unitReuse')).to_be_hidden()
        assert not errors, errors
        print('PASS',width,height,lang,'units, calibration, fallback, reuse, confirmed volume')
    finally:
        p.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium',type=Path)
    options=parser.parse_args()
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=options.chromium,args=['--disable-dev-shm-usage'])
        try:
            for w,h in ((390,844),(320,680),(844,390)):
                for lang in ('en','tr'):
                    run(b,w,h,lang)
        finally:
            b.close()
