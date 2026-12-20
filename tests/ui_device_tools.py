"""Offline dashboard checks for the optional, separately requested X8 API tools."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from ui_monitor import START, FAKE


BRIDGE = """
Object.assign(fixture.state,{hpMaxVolume:3,hpStartupVolume:1,vu_count:16,hearing_enable:0,scene_enable:0});
fixture.tools=[];fixture.web=[];
X8.openEqEditor=out=>fixture.web.push(out);
X8.deviceTool=(host,id,raw)=>{
  const a=JSON.parse(raw);fixture.tools.push(a);
  const respond=()=>{
    if(fixture.deny){x8Reply(id,false,fixture.deny);return;}
    if(a.task==='increment'){
      const before=fixture.state.msgCount++;
      x8Reply(id,true,{before,after:fixture.state.msgCount});
    }else x8Reply(id,true,a.task==='identity'?true:432);
  };
  if(fixture.hold)fixture.reply=respond;
  else setTimeout(respond,10);
};
"""


def run(browser, size, lang, shots):
    page = browser.new_page(viewport=dict(width=size[0],height=size[1]),is_mobile=True,has_touch=True,offline=True)
    page.set_default_timeout(6000)
    page.add_init_script(FAKE+BRIDGE)
    errs=[]
    page.on('pageerror',lambda err:errs.append(str(err)))
    page.on('request',lambda req:errs.append(req.url) if req.url.startswith('http') else None)
    q, tap, js = page.locator, page.tap, page.evaluate
    try:
        page.goto(START)
        js("code=>X8Locale.set(code)",lang)
        tap('#connect')
        tap('[data-tab=events]')
        tap('[data-event-view=values]')
        tap('#openDeviceTools')
        expect(q('#deviceOptional')).to_contain_text('170 / 200')
        expect(q('#closeDeviceTools')).to_have_accessible_name('Bitti' if lang=='tr' else 'Done')
        assert js("""[...document.querySelectorAll('#deviceTools button,#deviceOptional .readout')].every(el=>
          el.querySelector('.si[aria-hidden=true]')&&(el.textContent.trim()||el.getAttribute('aria-label'))&&
          el.scrollWidth<=el.clientWidth+1)""")
        assert js("!fixture.tools.length && !fixture.web.length")
        js("document.querySelector('#verifyIdentity').click()")
        assert js("!fixture.tools.length")
        tap('#verifyIdentity')
        expect(q('#identityResult')).to_contain_text('match' if lang=='en' else 'eşleşiyor')
        assert js('fixture.tools')==[dict(task='identity',version=31)]
        if shots:
            page.screenshot(path=shots/f'device-tools-{size[0]}-{lang}.png')
        assert js('deviceTools.scrollWidth<=deviceTools.clientWidth+1')
        tap('#accessX8Web')
        assert js('fixture.web')==[0]
        for bad in ['../config','http://x8','app?x','file%20name','file/1','a\\b']:
            q('#deviceFilename').fill(bad)
            expect(q('#getDeviceFile')).to_be_disabled()
        q('#deviceFilename').fill('Sample 3.txt')
        tap('#getDeviceFile')
        expect(q('#publicResult')).to_contain_text('Choose' if lang=='en' else 'seç')
        assert js("fixture.tools.at(-1)")==dict(task='public',filename='Sample 3.txt',version=31)
        js("x8Lifecycle(false);x8Lifecycle(true);x8DownloadResult(true,'')")
        expect(q('#publicResult')).to_contain_text('saved' if lang=='en' else 'kaydedildi')
        tap('#tryCounter')
        expect(q('#counterBefore')).to_contain_text('199')
        tap('#cancelCounter')
        assert js('fixture.tools.length')==2
        tap('#tryCounter')
        js("fixture.state.msgCount++;Monitor.refresh()")
        expect(q('#counterReview')).to_be_hidden()
        expect(q('#deviceCounter')).to_have_text('200')
        assert js('fixture.tools.length')==2
        tap('#tryCounter')
        js("document.querySelector('#confirmCounter').click()")
        assert js('fixture.tools.length')==2
        tap('#confirmCounter')
        expect(q('#counterResult')).to_contain_text('200 → 201')
        expect(q('#deviceCounter')).to_have_text('201')
        assert js("fixture.tools.at(-1)")==dict(task='increment',confirmed=True,counter=200,version=31)
        js('fixture.hold=true')
        tap('#verifyIdentity')
        js("x8Back();fixture.reply()")
        expect(q('#deviceTools')).to_be_hidden()
        tap('#openDeviceTools')
        expect(q('#identityResult')).to_be_empty()
        js("fixture.hold=false;fixture.deny='wrong_device'")
        tap('#verifyIdentity')
        expect(q('#welcome')).to_be_visible()
        expect(q('#deviceTools')).to_be_hidden()
        assert js('fixture.tools.length')==5
        assert not errs, errs
        print('PASS',size,lang,'identity, file, web, counter review, stale replies, disconnect',flush=True)
    finally:
        page.close()


if __name__ == '__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--chromium',type=Path)
    ap.add_argument('--shots',type=Path)
    args=ap.parse_args()
    if args.shots: args.shots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        try:
            for view in [(390,844),(320,680),(844,390)]:
                for lang in ('en','tr'):
                    run(b,view,lang,args.shots)
        finally:
            b.close()
