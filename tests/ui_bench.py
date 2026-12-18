"""Exercise the shipped C/Wasm lab in Chromium. Requires Python Playwright."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

START = Path(__file__).resolve().parents[1] / 'android/assets/simulator.html'


def exercise(browser, start, w, h, shots):
    context = browser.new_context(offline=True, viewport={'width': w, 'height': h},
                                  is_mobile=w < 980, has_touch=True)
    page = context.new_page()
    errors, urls = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda req: urls.append(req.url))
    page.set_default_timeout(3500)
    loc = page.locator

    def check(tag):
        size = page.evaluate('() => [innerWidth,document.documentElement.scrollWidth]')
        assert size[1] <= size[0]+1, (tag,size)
        if shots:
            page.evaluate('scrollTo(0,0)')
            page.screenshot(path=shots / f'bench-{w}-{tag}.png',animations='disabled')

    def read(field):
        return loc('#'+field).text_content()

    def button(field):
        loc('#'+field).click()

    def started():
        expect(loc('#phase')).to_contain_text('Running')
        assert read('phase') == 'Running · A' and read('gate') == 'MUTED'

    try:
        page.goto(start)
        started()
        check('start')
        initial = read('level')
        for pos in (290,291):
            button('plus')
            changed = read('level')
            assert initial != changed and read('next') == 'Save profile'
            loc(f'[data-pos="{pos}"]').click()
            button('cut')
            assert read('level') == (initial if pos == 290 else changed)
            assert read('gate') == 'MUTED'
        page.reload()
        started()
        assert read('level') == changed
        for status in ['CHECK MUTE','CHECK ROUTE','READY · MUTED','PERMITTED']:
            button('next')
            assert read('gate') == status
        loc('#input').select_option(index=1)
        assert read('gate') == 'MUTED'
        loc('#route').select_option(index=1)
        button('next')
        assert read('gate') == 'MUTED'
        page.reload()
        started()
        assert loc('#route').evaluate('(el)=>el.selectedIndex')==1
        loc('[data-page="boot"]').click()
        button('minus')
        draft=read('level')
        record=page.evaluate("localStorage.getItem('x8lab.05.pages')")
        for fault,summary,results in [
                (0,'6 of 6 passed',['PASS']*6),
                (1,'Stopped safely at 60 s',['PASS']*3+['STOP','SKIP','SKIP']),
                (2,'Restart refused',['PASS']*5+['STOP'])]:
            loc('#fault').select_option(index=fault)
            expect(loc('#checkList')).to_be_hidden()
            button('runStartup')
            expect(loc('#result')).to_contain_text(summary)
            assert loc('#checkList b').all_text_contents()==results
            assert read('level')==draft and read('next')=='Save profile'
            assert record==page.evaluate("localStorage.getItem('x8lab.05.pages')")
            started()
            check('startup-'+str(fault))
        button('plus')
        loc('#fault').select_option(index=0)
        for name in ['boot','audio','scenes']:
            loc(f'[data-page="{name}"]').click()
            check(name)
        for title,phase,gate in [('B fails once','Running · A','MUTED'),
                                 ('Double failure','Rescue','BLOCKED'),
                                 ('Trial hangs','Running · A','MUTED'),
                                 ('DSP mismatch','Rescue','BLOCKED'),
                                 ('Mute timeout','Running · A','BLOCKED'),
                                 ('Wrong route','Running · A','BLOCKED'),
                                 ('Lost clock','Running · A','BLOCKED'),
                                 ('Verified path','Running · A','READY · MUTED')]:
            loc('#presets').get_by_text(title,exact=True).click()
            assert read('phase')==phase and read('gate')==gate, (title,read('phase'),read('gate'))
            if title=='B fails once':
                assert read('exclude')=='Excluded B'
                check('fallback')
            if title=='Double failure':
                assert read('next')=='Run RAM test'
                before=read('storage')
                loc('[data-action="24"]').click()
                expect(loc('#ramStatus')).to_have_text('Image rejected')
                button('next')
                expect(loc('#display')).to_be_visible()
                for i in range(3):
                    button('next')
                expect(loc('#ramStatus')).to_contain_text('Three checks passed')
                assert read('gate')=='BLOCKED'
                check('ram')
                for event,status in [(21,'Inhibit proof lost'),(22,'Watchdog expired'),(23,'RAM discarded')]:
                    loc(f'[data-action="{event}"]').click()
                    expect(loc('#ramStatus')).to_have_text(status)
                    expect(loc('#display')).to_be_hidden()
                    assert read('storage')==before and read('exclude')=='Excluded A + B'
                    button('next')
            if title=='DSP mismatch':
                expect(loc('#rescue')).to_be_hidden()
            button('back')
            started()
            assert loc('#route').evaluate('(el)=>el.selectedIndex')==1
        loc('[data-page="boot"]').click()
        loc('[data-action="6"]').click()
        record=page.evaluate("localStorage.getItem('x8lab.05.pages')")
        button('next')
        button('next')
        expect(loc('#display')).to_be_visible()
        assert record==page.evaluate("localStorage.getItem('x8lab.05.pages')")
        button('leave')
        button('next')
        started()
        assert loc('#route').evaluate('(el)=>el.selectedIndex')==1
        page.evaluate("localStorage.setItem('x8lab.05.pages','bad data')")
        page.reload()
        expect(loc('#message')).to_contain_text('Invalid journal')
        assert read('gate')=='BLOCKED'
        button('clear')
        button('clear')
        started()
        assert read('level')==initial
        assert all(u==start for u in urls),urls
        assert not errors,errors
        print(f'PASS  {w}×{h} interrupts 290/291, reload, mute sequence, route, '
              '8 scenarios, RAM display rescue, cold start + 2 faults, draft isolation, bad journal, reset, zero remote requests',flush=True)
    except Exception:
        print('At failure',w,errors, page.locator('body').inner_text()[:800],flush=True)
        raise
    finally:
        context.close()


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium',type=Path)
    parser.add_argument('--shots',type=Path)
    parser.add_argument('--file',type=Path,default=START)
    args=parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        print('Chromium',browser.version)
        for size in [(1024,920),(844,390),(390,844),(320,680)]:
            exercise(browser,args.file.resolve().as_uri(),*size,args.shots)
        browser.close()
