"""Check primary screens fit the window and remain reachable above the bottom tabs."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from ui_monitor import START,FAKE

def check_dashboard(page,label):
    # The document can fit while an inner grid scrolls. In landscape one of the
    # wrappers may use display:contents, so check every box that actually exists.
    overflow=page.evaluate("""()=>{
        const result=[];
        for (const selector of ['html','body','main','#connected','#dashboard','.overviewStack']) {
            const el=document.querySelector(selector);
            if (!el) {result.push([selector,'missing']);continue;}
            if (getComputedStyle(el).display==='contents') continue;
            const dx=el.scrollWidth-el.clientWidth,dy=el.scrollHeight-el.clientHeight;
            if (!el.clientHeight||!el.clientWidth||dx>1||dy>1||el.scrollTop||el.scrollLeft)
                result.push([selector,dx,dy,el.scrollLeft,el.scrollTop]);
        }
        return result;
    }""")
    assert not overflow,(label,page.viewport_size,overflow)

def run(browser,w,h,lang):
    p=browser.new_page(viewport=dict(width=w,height=h),offline=True,is_mobile=True,has_touch=True)
    p.set_default_timeout(4300)
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.add_init_script(FAKE+"X8.stepVolume=()=>{throw new Error('unexpected step')};")
    p.goto(START)
    p.evaluate("lang=>X8Locale.set(lang)",lang)
    q=p.locator

    def check(label):
        result=p.evaluate("""() => {
            const nav=document.getElementById('tabs');
            const doc=document.documentElement;
            const max=nav.hidden?innerHeight:nav.getBoundingClientRect().top;
            const bad=Array.from(document.querySelectorAll('main button:enabled,main select,main input,main textarea'))
              .filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden')
              .filter(el=>{const r=el.getBoundingClientRect();return r.y<0||r.bottom>max+1;})
              .map(el=>el.id||el.textContent.slice(0,12));
            return [doc.scrollHeight-innerHeight,doc.scrollWidth-innerWidth,scrollY,bad];
        }""")
        assert result[0]<=1 and result[1]<=1 and result[2:]==[0,[]],(w,h,lang,label,result)
        if label in ('status','loaded','demo'):
            check_dashboard(p,(lang,label))
    try:
        check('setup')
        p.click('#connect')
        expect(q('#volumeDial')).to_have_attribute('aria-disabled','false')
        check('status')
        p.click('#loadCurve')
        expect(q('.miniCurve')).to_be_visible()
        check('loaded')
        p.click('#peqLink')
        p.click('#compareTab')
        expect(q('#reference')).to_have_count(1)
        check('compare')
        p.click('#eqMore')
        check('details')
        assert p.evaluate("x8Back()")
        expect(q('#eqFine')).to_be_hidden()
        p.click('#bankTab')
        check('bank')
        p.click('[data-tab=studio]')
        check('studio')
        p.click('#localMode')
        check('local')
        p.click('[data-tab=events]')
        check('activity')
        p.click('#runCheck')
        expect(q('#copyReport')).to_be_visible()
        check('report')
        for view in ['values','history']:
            p.click('[data-event-view='+view+']')
            check(view)
        p.click('[data-tab=dashboard]')
        p.click('#status')
        p.click('#stop')
        p.click('#demo')
        check('demo')
        q('#volumeDial').press('ArrowUp')
        expect(q('#volumeDial')).to_have_attribute('aria-valuenow','83')
        p.tap('#peqLink')
        check('demo bank')
        p.tap('#pick')
        p.tap('[data-eq-slot="1"]')
        expect(q('.clipFlag')).to_be_visible()
        expect(q('#selectOnX8')).to_have_count(0)
        check('demo preview')
        p.tap('#eqMore')
        check('demo readout')
        p.tap('#eqMore')
        p.tap('#cancelChoice')
        expect(q('#reference')).to_have_count(0)
        assert not errors,errors
        print('PASS ',w,h,lang,'setup, overview, EQ, AI, checks, device, history and demo',flush=True)
    finally:
        p.close()

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--chromium',type=Path)
    args=ap.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        try:
            for w,h in [(390,844),(320,680),(430,932),(844,390),(412,732),(360,740)]:
                for lang in ('en','tr'):
                    run(browser,w,h,lang)
        finally:
            browser.close()
