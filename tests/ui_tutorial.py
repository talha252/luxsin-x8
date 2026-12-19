"""Check the app tutorial offline, including isolation from a real editor session."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_monitor import START, FAKE
from ui_eq_setup import DIRECT


def exercise(browser, size, language, shots):
    width, height = size
    p = browser.new_page(viewport={'width': width, 'height': height}, offline=True,
                         is_mobile=True, has_touch=True)
    p.set_default_timeout(4000)
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.on('request', lambda request: errors.append(request.url) if request.url.startswith('http') else None)
    p.add_init_script(FAKE + DIRECT)
    q, tap, js = p.locator, p.tap, p.evaluate
    next_button = q('#tutNext')
    gain = q('#tutEditor input[name=gain]')

    def capture(name):
        assert js("""() => {
          const root=document.querySelector('#eqTutorial');
          const rc=root.getBoundingClientRect();
          const body=root.querySelector('.tutBody');
          return root.scrollWidth<=root.clientWidth+1 && root.scrollHeight<=root.clientHeight+1 &&
            body.scrollWidth<=body.clientWidth+1 && rc.left>=-1 && rc.top>=-1 &&
            rc.right<=innerWidth+1 && rc.bottom<=innerHeight+1 &&
            [...root.querySelectorAll('button:not([hidden])')].every(b=>{
              const r=b.getBoundingClientRect();
              return !r.width || (r.left>=-1 && r.right<=innerWidth+1 && r.height>=40);
            });
        }"""), (size, language, name)
        if shots and size == (390, 844):
            suffix = '' if language == 'en' else '-tr'
            p.screenshot(path=shots / f'{name}{suffix}-25.png')

    def isolated():
        assert js("""!fixture.bad && !fixture.calls.length && !fixture.enables.length &&
          fixture.state.volume===75 && fixture.state.peqSelect===0 && fixture.state.peqEnable===1 &&
          fixture.presets.length===2 && fixture.presets[0].filters[0].gain===-2 &&
          fixture.before===fixture.library && !fixture.copy && !fixture.design""")
        assert not errors, errors

    try:
        p.goto(START)
        assert not errors, errors
        js('lang=>{X8Locale.set(lang); fixture.before=fixture.library}', language)
        title = 'EQ tutorial' if language == 'en' else 'EQ rehberi'
        expect(q('#welcomeTutorial')).to_contain_text(title)
        if shots and size == (390, 844):
            suffix = '' if language == 'en' else '-tr'
            p.screenshot(path=shots / f'welcome{suffix}-25.png')
        tap('#welcomeTutorial')
        expect(q('#eqTutorial')).to_have_attribute('lang', language)
        expect(q('#eqTutorial header')).to_contain_text(title)
        assert not js('x8OpenUpdates()')
        capture('tutorial')
        tap('#tutNext')
        expect(next_button).to_be_disabled()
        tap('#tutEditor [data-touch=more]')
        gain.fill('16')
        expect(next_button).to_be_disabled()
        gain.fill('-4')
        tap('#tutEditor [data-ce=done]:visible')
        expect(next_button).to_be_enabled()
        capture('practice')
        tap('#tutEditor [data-ce=undo]')
        expect(next_button).to_be_disabled()
        tap('#tutEditor [data-touch=more]')
        tap('#tutEditor [data-ce=redo]')
        expect(next_button).to_be_enabled()
        tap('#tutNext')
        expect(next_button).to_be_disabled()
        expect(q('#tutEditor input[name=preamp]')).to_have_value('0')
        capture('headroom')
        tap('#tutEditor [data-ce=fit]')
        expect(q('#tutEditor input[name=preamp]')).to_have_value('-4.3' if language=='en' else '-4,3')
        tap('#tutNext')
        expect(next_button).to_be_disabled()
        before = q('#tutGraph svg path').last.get_attribute('d')
        tap('#tutB')
        assert before != q('#tutGraph svg path').last.get_attribute('d')
        expect(q('#tutB')).to_have_attribute('aria-pressed', 'true')
        capture('compare')
        tap('#tutA')
        assert before == q('#tutGraph svg path').last.get_attribute('d')
        tap('#tutNext')
        expect(next_button).to_be_disabled()
        capture('review')
        for _ in range(3):
            tap('#tutApply')
            expect(q('#tutResult')).to_contain_text('2 ')
        tap('#tutNext')
        expect(q('#eqTutorial')).to_be_hidden()
        assert js('fixture.reads.length===0 && fixture.saved.length===0')
        isolated()
        tap('#welcomeTutorial')
        tap('#tutNext')
        tap('#tutExample')
        expect(gain).to_have_value('-4')
        tap('#tutPrev')
        p.keyboard.press('Escape')
        expect(q('#eqTutorial')).to_be_hidden()
        tap('#connect')
        tap('#more')
        tap('#toolsTutorial')
        assert js('x8Back()')
        expect(q('#toolsTutorial')).to_be_visible()
        tap('#toolsDone')
        tap('#quickEdit')
        expect(q('#wbLive')).to_be_enabled()
        tap('#wbCanvas [data-touch=more]')
        q('#wbCanvas input[name=gain]').fill('-5')
        tap('#wbCanvas [data-ce=done]:visible')
        tap('#wbLive')
        expect(q('#wbLive')).to_have_attribute('aria-pressed', 'true')
        tap('#wbLearn')
        assert not js('x8OpenUpdates()')
        tap('#tutNext')
        tap('#tutEditor [data-touch=more]')
        gain.fill('-3')
        tap('#tutEditor [data-ce=done]:visible')
        tap('#tutDone')
        expect(q('#eqWorkbench')).to_be_visible()
        expect(q('#wbCanvas input[name=gain]')).to_have_value('-5')
        expect(q('#wbLive')).to_have_attribute('aria-pressed', 'false')
        expect(q('#wbLearn')).to_be_focused()
        isolated()
        print(f'PASS {size} {language} five steps, offline, no writes, navigation and editor isolation')
    finally:
        p.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium')
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--no-sandbox'])
        try:
            for dimensions in [(390, 844), (320, 640), (844, 390)]:
                for lang in ['en', 'tr']:
                    exercise(browser, dimensions, lang, args.shots)
        finally:
            browser.close()
