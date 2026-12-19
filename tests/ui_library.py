"""Offline Android UI with persistent simulated storage, local picker and no X8 access."""
import argparse
import math
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from ui_monitor import PhoneFixture, FAKE, START, check_width

# sessionStorage is used only by this test fixture, never by the APK.
PERSIST = """
fixture.t5 = 'X8EQ1 t5 2 warmth_up';
fixture.lyd5 = 'X8EQ1 lyd5 2 vocal_up';
X8Files.load = () => sessionStorage.saved || '';
X8Files.save = data => {
    if (fixture.full) return false;
    sessionStorage.saved = data;
    return true;
};
"""


def run(browser, width, height, shots):
    ctx=browser.new_context(offline=True,is_mobile=True,has_touch=True,
                            viewport={'width':width,'height':height})
    page=ctx.new_page()
    phone = PhoneFixture(page, FAKE+PERSIST)
    page.set_default_timeout(5100)
    errors,requests=[],[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda req:requests.append(req.url))
    ui=page.locator

    def btn(key):
        return ui('#'+key)

    def goto(name):
        ui(f'[data-lib="{name}"]').click()

    def capture(name):
        check_width(page,name)
        assert page.evaluate('listeningHub.scrollWidth <= listeningHub.clientWidth+1'),name
        if shots:
            page.screenshot(path=shots/f'monitor-{width}-{name}.png',animations='disabled')

    def saved():
        return page.evaluate('JSON.parse(X8Files.load()).data')

    def file(kind,value):
        assert page.evaluate('fixture.fileKind')==kind
        page.evaluate('([kind,value])=>x8FileResult(kind,true,value)',[kind,value])

    try:
        phone.open(START)
        btn('openLibrary').click()
        assert saved()['t5']['versions'][0]['recipe']=='X8EQ1 t5 2 warmth_up'
        assert saved()['lyd5']['versions'][0]['recipe']=='X8EQ1 lyd5 2 vocal_up'
        btn('newVersion').click()
        btn('chatMode').click()
        btn('tryReply').click()
        btn('previewReply').click()
        btn('versionName').fill('Vocal focus')
        btn('versionNote').fill('Verse 2 · words easier to follow')
        btn('saveDraft').click()
        btn('afterSave').click()
        expect(ui('.versionItem')).to_have_count(2)
        expect(btn('libA')).to_have_value('v2')
        expect(btn('libB')).to_have_value('v1')
        capture('library')
        ui('.versionItem summary').first.click()
        ui('.savedNote').first.fill('<b id="injected">literal</b>')
        ui('.editVersion').first.click()
        expect(btn('injected')).to_have_count(0)
        assert saved()['t5']['versions'][0]['note'].startswith('<b')
        btn('libUndo').click()
        assert saved()['t5']['versions'][0]['note'].startswith('Verse')
        btn('libB').select_option('p1')
        btn('startListening').click()
        expect(btn('listenA')).to_have_value('v2')
        expect(btn('listenB')).to_have_value('p1')
        btn('listenStart').click()
        btn('listenHeardA').click()
        expect(btn('listenVoteB')).to_have_count(0)
        phone.open()
        btn('openLibrary').click()
        expect(btn('listenHeardA')).to_have_attribute('aria-pressed','true')
        btn('listenHeardB').click()
        btn('listenVoteA').click()
        btn('listenNote').fill('Cleaner vocal on the chorus')
        page.evaluate('listeningHub.scrollTop=0')
        capture('listen')
        btn('listenSave').click()
        assert saved()['t5']['results'][0]['choice']=='a'
        assert not saved()['lyd5']['results']
        goto('room')
        for side,phase in [('left',0),('right',1)]:
            ui(f'[data-room-pick="{side}"]').click()
            points=['Freq(Hz),SPL(dB)']
            for i in range(160):
                hz=20*10**(i*3/159)
                db=72+4*math.sin(i*.16+phase)+math.cos(i*.72+phase)
                points.append(f'{hz:.3f},{db:.2f}')
            file(side,'\n'.join(points))
            expect(ui('svg.roomPlot')).to_be_visible()
        capture('room')
        before=saved()
        ui('[data-room-pick=left]').click()
        file('left','This is not a measurement')
        expect(btn('libMessage')).not_to_be_empty()
        assert saved()==before
        goto('backup')
        btn('backupExport').click()
        page.evaluate("x8FileResult('export',true,'')")
        data=page.evaluate('fixture.backup')
        assert '192.168.' not in data and 'github_pat_' not in data and 'My request' not in data
        assert 'Verse 2' in data
        btn('backupPick').click()
        file('backup','{"malformed":1}')
        expect(btn('backupRestore')).to_have_count(0)
        assert saved()==before
        goto('versions')
        ui('.versionItem summary').first.click()
        ui('.removeVersion').first.click()
        ui('.removeVersion').first.click()
        assert len(saved()['t5']['versions'])==1
        goto('backup')
        btn('backupPick').click()
        file('backup','\ufeff'+data)
        assert len(saved()['t5']['versions'])==1
        capture('restore')
        btn('backupRestore').click()
        assert saved()==before
        btn('libUndo').click()
        assert len(saved()['t5']['versions'])==1
        btn('backupPick').click()
        file('backup',data)
        btn('backupRestore').click()
        goto('versions')
        btn('libLang').click()
        expect(ui('html')).to_have_attribute('lang','tr')
        capture('library-tr')
        assert page.evaluate('window.x8Back()')
        phone.open()
        expect(ui('html')).to_have_attribute('lang','tr')
        btn('openLibrary').click()
        expect(btn('libA')).to_have_value('v2')
        expect(btn('libB')).to_have_value('p1')
        ui('.versionItem summary').first.click()
        ui('.previewVersion').first.click()
        expect(btn('versionName')).to_have_value('Vocal focus')
        expect(btn('aiReply')).to_have_value('X8EQ1 t5 2 vocal_up bass_down')
        page.evaluate('fixture.full=true')
        btn('saveDraft').click()
        expect(btn('afterSave')).to_be_hidden()
        assert len(saved()['t5']['versions'])==2
        assert not errors,errors
        assert not page.evaluate('fixture.reads.length')
        assert all(url.startswith('file:') for url in requests)
        print(f'PASS  {width}×{height} legacy import, versions, notes, Undo, retained A/B pair and vote, '
              'two synthetic room files, rejected files, restore preview + undo, TR resume, failed save')
    finally:
        ctx.close()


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
