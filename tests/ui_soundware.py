"""Offline navigation, model reference and update UI tests with synthetic bridge data."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ui_monitor import FAKE, START, check_width

BRIDGE = """
window.feed = {version:'0.16.0',configured:0,auto:0,busy:0,checked:0,result:'',allowed:0,installing:0};
window.calls = [];
window.AppUpdates = {
    state(){return JSON.stringify(feed);},
    action(key){calls.push(key);}
};
"""


def run(browser, width, height, shots):
    context = browser.new_context(offline=True, is_mobile=True, has_touch=True,
                                  viewport={'width': width, 'height': height})
    page = context.new_page()
    page.set_default_timeout(4200)
    page.add_init_script(script=FAKE + BRIDGE)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url))
    ui = page.locator

    def capture(label):
        check_width(page, label)
        assert page.evaluate("tools.scrollWidth <= tools.clientWidth+1"), label
        if shots:
            page.screenshot(path=shots / f'monitor-{width}-{label}.png', animations='disabled')

    def state(patch):
        page.evaluate("(p)=>{Object.assign(feed,p);window.dispatchEvent(new Event('focus'))}",patch)

    try:
        page.goto(START)
        assert page.evaluate("calls.length===0 && fixture.reads.length===0")
        ui('#welcome [data-tools=gear]').click()
        expect(ui('#specBody h1')).to_have_text('LYD 5')
        expect(ui('#specBody')).to_contain_text('±3 dB at 85 dB')
        expect(ui('#gearCompare')).to_be_hidden()
        page.wait_for_function('document.querySelector(".gearHero img").naturalWidth > 0')
        capture('lyd5')
        ui('.gearNotes summary').click()
        expect(ui('.gearNotes')).to_contain_text('50 cm')
        expect(ui('#specBody')).to_have_class('rearOpen')
        expect(ui('.rearShell .well')).to_have_count(5)
        capture('rear')
        for i, labels in enumerate([['+6 dB','0 dB','−6 dB'],['On','Auto'],
                                    ['+10 Hz','0 Hz','−10 Hz'],['Bright','Neutral','Dark'],['Wall','Free']]):
            ui(f'[data-switch="{i}"]').click()
            expect(ui('[data-detent]')).to_have_text(labels)
            for j in range(len(labels)):
                ui(f'[data-detent="{j}"]').click()
                expect(ui(f'[data-switch="{i}"] .levels>span').nth(j)).to_have_class('set')
                expect(ui('#rearInfo p')).not_to_be_empty()
                check_width(page, 'switch')
        page.evaluate("X8Locale.set('tr')")
        expect(ui('#rearInfo h3')).to_have_text('Konum')
        expect(ui('#rearInfo p')).to_have_text('Tüm duvarlar > 50 cm')
        ui('[data-switch="3"]').click()
        ui('[data-detent="2"]').click()
        expect(ui('#rearInfo p')).to_have_text('Daha çok bas · Daha az tiz')
        expect(ui('.well3 .set')).to_have_text('D')
        page.evaluate("X8Locale.set('en')")
        expect(ui('#rearInfo h3')).to_have_text('Sound balance')
        assert not page.evaluate("fixture.reads.length")
        assert page.evaluate("window.x8Back()")
        expect(ui('.rearShell')).to_be_hidden()
        expect(ui('.gearHero')).to_be_visible()
        ui('.gearNotes summary').click()
        ui('#gearT5').click()
        expect(ui('#specBody')).to_contain_text('32 Ω')
        expect(ui('#specBody')).to_contain_text('100 dB SPL')
        page.wait_for_function('document.querySelector(".gearHero img").naturalWidth > 0')
        capture('t5')
        ui('#updatesTab').click()
        expect(ui('#installed')).to_have_text('v0.16.0')
        expect(ui('#updates .history strong').first).to_have_text('0.17.0 · Volume dial')
        expect(ui('#feedSetup')).to_be_visible()
        expect(ui('#updates input')).to_have_count(0)
        expect(ui('[data-feed=permission]')).to_be_hidden()
        capture('updates')
        ui('#feedSetup [data-feed=github]').click()
        ui('#feedSetup [data-feed=connect]').click()
        assert page.evaluate('calls')==['github','connect']
        state(dict(result='access'))
        expect(ui('#feedStatus')).to_contain_text('GitHub denied')
        state(dict(busy=1))
        expect(ui('#feedSetup [data-feed=connect]')).to_be_disabled()
        state(dict(checked=1797541200000,busy=0,auto=1,scheduled=1,configured=1,result='current'))
        expect(ui('#feedSetup')).to_be_hidden()
        expect(ui('#feedAuto')).to_have_attribute('aria-checked','true')
        expect(ui('#feedStatus')).to_contain_text('latest release')
        expect(ui('#feedTag')).to_have_text('Finish setup')
        expect(ui('#autoHint')).to_contain_text('every launch')
        expect(ui('#autoHint')).to_contain_text('mobile data')
        expect(ui('#jobHint')).to_be_visible()
        expect(ui('[data-feed=permission]')).to_be_visible()
        capture('linked')
        ui('[data-feed=permission]').click()
        assert page.evaluate('calls')==['github','connect','permission']
        state(dict(allowed=1,scheduled=0))
        expect(ui('#feedTag')).to_have_text('Automatic')
        expect(ui('[data-feed=permission]')).to_be_hidden()
        expect(ui('#jobHint')).to_be_hidden()
        expect(ui('#autoHint')).to_contain_text('every launch')
        ui('#feedAuto').click()
        state(dict(auto=0,scheduled=1))
        expect(ui('#feedAuto')).to_have_text('Off')
        expect(ui('#jobHint')).to_be_hidden()
        expect(ui('#autoHint')).to_contain_text('paused')
        ui('#feedAuto').click()
        ui('[data-feed=check]').click()
        assert page.evaluate('calls.slice(-3)')==['pause','resume','check']
        for problem in ['invalid','network','key','storage']:
            state(dict(result=problem))
            expect(ui('#feedStatus.warning')).to_be_visible()
            expect(ui('#newBuild')).to_be_hidden()
        state(dict(result='ready',auto=1,ready='0.17.0',size=123456,sha='0'*64,
                   notes='<img id="injected" src="x">Release notes',allowed=0))
        expect(ui('#releaseName')).to_have_text('X8 Monitor 0.17.0')
        expect(ui('#releaseNotes')).to_contain_text('<img')
        expect(ui('#injected')).to_have_count(0)
        expect(ui('[data-feed=install]')).to_have_text('Open Android settings')
        expect(ui('[data-feed=permission]')).to_be_hidden()
        ui('#toolsDone').click()
        ui('#newBuild').click()
        expect(ui('#updates')).to_be_visible()
        assert 'install' not in page.evaluate("calls")
        state(dict(allowed=1,notes='Test release · simulated package only'))
        expect(ui('[data-feed=install]')).to_have_text('Install update')
        capture('pending')
        state(dict(busy=1,installing=1))
        expect(ui('#feedTag')).to_have_text('Installing…')
        expect(ui('#readyCard')).to_be_hidden()
        expect(ui('#newBuild')).to_be_hidden()
        expect(ui('[data-feed=check]')).to_be_disabled()
        expect(ui('#feedAuto')).to_be_disabled()
        state(dict(busy=0,installing=0,result='cancelled'))
        expect(ui('#feedStatus.warning')).to_contain_text('cancelled')
        expect(ui('[data-feed=install]')).to_be_enabled()
        state(dict(result='installer'))
        expect(ui('#feedStatus.warning')).to_contain_text('try again')
        assert 'install' not in page.evaluate("calls")
        ui('[data-feed=install]').click()
        ui('[data-feed=forget]').click()
        assert page.evaluate('calls.slice(-2)')==['install','forget']
        state(dict(configured=0,auto=0,ready='',checked=0,result=''))
        page.keyboard.press('Escape')
        expect(ui('#tools')).to_be_hidden()
        assert not page.evaluate('fixture.reads.length')
        ui('#openStudio').click()
        ui('#aiLyd').click()
        ui('#studioInfo').click()
        expect(ui('#specBody h1')).to_have_text('LYD 5')
        ui('#gearT5').click()
        assert page.evaluate('window.x8Back()')
        expect(ui('#aiLyd')).to_have_attribute('aria-pressed','true')
        assert page.evaluate('window.x8Back()')
        ui('#demo').click()
        ui('#dashTools [data-tools=gear]').click()
        ui('#gearLyd').click()
        ui('[data-profile="3"]').click()
        expect(ui('#localPreset')).to_have_value('3')
        expect(ui('#reference')).to_be_visible()
        assert page.evaluate('window.x8Back()')
        ui('#more').click()
        ui('#gearT5').click()
        ui('[data-profile="0"]').click()
        expect(ui('#localPreset')).to_have_value('0')
        assert not page.evaluate('fixture.reads.length')
        assert not errors, errors
        assert all(r.startswith('file:') for r in requests),requests
        print(f'PASS  {width}×{height} LYD 5 (five switch groups, 13 positions, EN/TR) and T5, matching EQ, AI selection isolation, '
              'startup updates, setup, permission, pause, failure, installing, retry, escaped notes, local requests only')
    finally:
        context.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium',type=Path)
    parser.add_argument('--shots',type=Path)
    args=parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        try:
            for size in [(390,844),(320,680),(430,932),(844,390)]:
                run(browser,*size,args.shots)
        finally:
            browser.close()
