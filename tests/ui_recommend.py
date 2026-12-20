"""Preview-only recommendations in the packaged UI, with a simulated X8."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_monitor import ASSETS, FAKE, check_width


def run(browser, assets, lang, width, height, shots):
    page = browser.new_page(offline=True, is_mobile=True, has_touch=True,
                            viewport={"width": width, "height": height})
    page.set_default_timeout(4000)
    page.add_init_script(FAKE + """
        fixture.writes=[];
        for(const key of ['enablePeq','stepVolume','selectPeq','changeControl'])
          X8[key]=()=>fixture.writes.push(key);
    """)
    failures = []
    page.on('pageerror', lambda e: failures.append(str(e)))
    page.on('request', lambda r: failures.append(r.url) if not r.url.startswith(assets.as_uri()+'/') else None)
    el=page.locator
    try:
        page.goto((assets/'index.html').as_uri())
        page.evaluate('lang=>X8Locale.set(lang)', lang)
        page.tap('#openStudio')
        page.tap('#aiLyd')
        page.tap('#chatMode')
        page.fill('#aiReply', 'X8EQ1 lyd5 1 vocal_up')
        page.tap('#previewReply')
        expect(el('#aiCompared')).to_be_hidden()
        expect(el('#aiSuggestion')).to_contain_text('Gentle' if lang=='en' else 'Hafif')
        page.fill('#versionName', 'Private A')
        page.tap('#saveDraft')
        page.tap('#adjust [data-scale="3"]')
        page.fill('#versionName', 'Private B')
        page.tap('#saveDraft')
        page.tap('#aiListen')
        expect(el('#listenA option:checked')).to_contain_text('v2 · Private B')
        expect(el('#listenB option:checked')).to_contain_text('v1 · Private A')
        for button in ['listenStart','listenHeardA','listenHeardB','listenVoteA']:
            page.tap('#'+button)
        page.fill('#listenNote','Secret annotation')
        page.tap('#listenSave')
        page.tap('#libDone')
        expect(el('#aiSuggestion')).to_contain_text('Strong' if lang=='en' else 'Güçlü')
        page.tap('#adjust [data-scale="2"]')
        before=page.evaluate('fixture.library')
        expect(el('#aiTry')).to_be_visible()
        expect(el('#adjust [aria-pressed=true]')).to_have_attribute('data-scale','2')
        page.tap('#aiTry')
        expect(el('#adjust [aria-pressed=true]')).to_have_attribute('data-scale','3')
        assert page.evaluate('fixture.library')==before
        assert not page.evaluate('fixture.reads.length')
        page.tap('#studioBack')
        page.tap('#connect')
        page.tap('[data-tab=equalizer]')
        page.tap('[data-tab=studio]')
        expect(el('#setupEQ')).to_be_visible()
        expect(el('#copyBatch')).to_be_hidden()
        expect(el('#aiDeltas b')).to_have_count(3)
        expect(el('#aiReference')).to_contain_text('<b data-probe=')
        assert not el('[data-probe]').count()
        check_width(page,'live draft')
        if shots:
            page.evaluate("fixture.presets[0].name='LYD 5 · Music';fixture.state.msgCount++;Monitor.refresh()")
            expect(el('#aiReference')).to_contain_text('LYD 5 · Music')
            el('#aiAdvice').evaluate("node=>node.scrollIntoView({block:'center'})")
            page.screenshot(path=shots/f'recommend-{lang}-{width}.png')
        page.tap('#copyWish')
        request=page.evaluate('fixture.design')
        assert all(x not in request for x in ['Private B','Secret annotation','192.168','data-probe'])
        page.evaluate('x8Lifecycle(false)')
        expect(el('#setupEQ')).to_be_disabled()
        expect(el('#aiDeltas')).to_be_hidden()
        expect(el('#aiReference')).not_to_contain_text('data-probe')
        page.evaluate("""()=>{fixture.presets[0]=X8Designer.parse('X8EQ1 lyd5 3 vocal_up').preset;
            fixture.state.msgCount++;fixture.state.peqEnable=0;x8Lifecycle(true)}""")
        expect(el('#aiDeltas b')).to_have_text(['0.0 dB' if lang=='en' else '0,0 dB']*3)
        expect(el('#aiScope')).to_contain_text('PEQ off' if lang=='en' else 'PEQ kapalı')
        expect(el('#setupEQ')).to_be_enabled()
        page.evaluate("fixture.state.output=2;fixture.state.msgCount++;Monitor.refresh()")
        expect(el('#aiReference')).to_contain_text('different output' if lang=='en' else 'başka bir çıkış')
        expect(el('#aiDeltas')).to_be_hidden()
        assert not page.evaluate('fixture.writes.length')
        assert not failures, failures
        print('PASS',width,height,lang,'offline A/B, explicit preview, no writes, live, pause, route, private copy')
    finally:
        page.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium',type=Path)
    parser.add_argument('--assets',type=Path,default=ASSETS)
    parser.add_argument('--shots',type=Path)
    args=parser.parse_args()
    if args.shots:
        args.shots.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        try:
            for w,h in [(320,640),(390,844),(844,390)]:
                for language in ('en','tr'):
                    run(browser,args.assets.resolve(),language,w,h,args.shots)
        finally:
            browser.close()
