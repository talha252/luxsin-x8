"""Offline X8 dashboard and phone meter integration, including permission and lifecycle."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

from ui_dial import BRIDGE
from ui_monitor import FAKE, START
from ui_visualizer import AUDIO


def run(browser, width, height, lang, shots, wide=None):
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=True,
                            has_touch=True, offline=True)
    page.set_default_timeout(3800)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    # A stored wide meter (Winamp, LED or hybrid) swaps both needle faces for one screen.
    stored = "window.savedStyle='{\"theme\":\"custom\",\"meter\":\"%s\"}';" % wide if wide else ''
    page.add_init_script(FAKE + AUDIO + BRIDGE + stored)
    page.goto(START)
    page.evaluate('lang=>X8Locale.set(lang)', lang)
    el = page.locator

    def check(label, modal=False):
        result = page.evaluate("""modal=>{
          const root=modal?document.querySelector('#visualizer'):document.documentElement;
          const limit=modal?innerHeight:document.querySelector('#tabs').getBoundingClientRect().top;
          const selector=modal?'#visualizer button,#visualizer canvas,#visualizer .visTop':
            'main button,.ports,.formatLine,#volumeDial,#overviewSource,#overviewMeters canvas,#overviewMeters output';
          const bad=[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length)
            .filter(el=>{
              const box=el.getBoundingClientRect();
              return box.top<0||box.bottom>limit+1||box.x<0||box.right>innerWidth+1||
                !box.width||!box.height||el.scrollWidth>el.clientWidth+1;
            }).map(el=>[el.id||el.className,el.clientWidth,el.scrollWidth]);
          return [root.scrollWidth-innerWidth,root.scrollHeight-innerHeight,scrollY,bad];
        }""", modal)
        if shots:
            page.screenshot(path=shots/f'meters-{width}-{height}-{lang}{"-" + wide if wide else ""}-{label}.png')
        assert result[0] <= 1 and result[1] <= 1 and result[2:] == [0, []], (width, height, lang, label, result)

    def start():
        page.tap('#openVis')
        page.tap('#visStart')
        expect(el('#visPin')).to_be_disabled()
        page.tap('#visStart')
        expect(el('#visPin')).to_be_disabled()
        page.evaluate("player.status='running'")
        expect(el('#visPin')).to_be_enabled()
        page.tap('#visPin')
        expect(el('#overviewSource')).to_have_text('Phone audio' if lang == 'en' else 'Telefon sesi')
        expect(el('#visDbL')).to_have_text('−20.2')
        expect(el('#visDbR')).to_have_text('−26.7')
        expect(el('#volumeDial')).to_have_attribute('aria-disabled', 'false')
        assert page.evaluate("!document.querySelector('main').inert && !tabs.inert")

    try:
        page.tap('#openVis')
        expect(el('#visPin')).to_be_hidden()
        page.tap('#visClose')
        page.tap('#connect')
        page.tap('#loadCurve')
        expect(el('#openCurve')).to_be_visible()
        expect(el('#volLock')).to_have_count(0)
        page.tap('#openVis')
        expect(el('#visPin')).to_be_enabled()
        check('picker', True)
        page.tap('#visPin')
        expect(el('#overviewSource')).to_have_text('Demo')
        expect(el('#volumeDial')).to_have_attribute('aria-disabled', 'false')
        expect(el('#openCurve')).to_be_hidden()
        assert page.evaluate('!player.starts && !fixture.steps.length')
        if wide:
            expect(el('#overviewMeters #visW')).to_be_visible()
            expect(el('#overviewMeters #visL')).to_be_hidden()
        check('demo')
        page.keyboard.press('Escape')
        expect(el('#openCurve')).to_be_visible()
        start()
        check('phone')
        page.evaluate("window.knob=volumeDial;window.face=visL;fixture.state.msgCount++;Monitor.refresh()")
        expect(el('#visDbR')).to_have_text('−26.7')
        # The meter can repaint while the X8 status read is still in flight.
        # Wait for that exact state before making a new manual adjustment.
        page.wait_for_function('() => Monitor.view().state.msgCount === fixture.state.msgCount && Monitor.canStepVolume(-1)')
        expect(el('#volumeDial')).to_have_attribute('aria-disabled', 'false')
        el('#volumeDial').press('ArrowDown')
        expect(el('#volumeDial')).to_have_attribute('aria-valuenow', '74')
        assert page.evaluate('knob===volumeDial && face===visL && fixture.steps.length===1')
        check('adjusted')
        page.tap('#overviewExpand')
        expect(el('#visualizer #visW' if wide else '#visualizer #visL')).to_be_visible()
        page.tap('#visPin')
        assert page.evaluate('face===visL && player.starts===1 && !player.stops')
        page.evaluate("fixture.fail='offline';Monitor.refresh()")
        expect(el('#dashboard')).to_have_class('old')
        expect(el('#volumeDial')).to_have_attribute('aria-disabled', 'true')
        expect(el('#visDbL')).to_have_text('−20.2')
        check('stale')
        page.evaluate("fixture.fail='';Monitor.refresh()")
        expect(el('#volumeDial')).to_have_attribute('aria-disabled', 'false')
        if (width, height) == (390, 844):
            page.evaluate('player.freeze=true')
            expect(el('#overviewSource')).to_have_text('No signal' if lang == 'en' else 'Sinyal yok')
            expect(el('#visDbL')).to_have_text('−∞')
            page.evaluate('player.freeze=false')
            expect(el('#visDbL')).to_have_text('−20.2')
            page.evaluate('player.silent=true')
            expect(el('#overviewSource')).to_have_text('No signal' if lang == 'en' else 'Sinyal yok')
            page.evaluate('player.silent=false')
            expect(el('#visDbL')).to_have_text('−20.2')
        page.tap('#overviewStop')
        expect(el('#overviewMeters')).to_have_count(0)
        expect(el('#peqLink')).to_be_visible()
        assert page.evaluate('player.starts===1 && player.stops===1')
        if (width, height) == (390, 844):
            start()
            page.evaluate("player.status='stopped'")
            expect(el('#overviewSource')).to_have_text('Audio off' if lang == 'en' else 'Ses kapalı')
            expect(el('#visDbL')).to_have_text('−∞')
            page.tap('#overviewStop')
            assert page.evaluate('player.starts===2 && player.stops===1')
            for trigger in ['#openLevel', '#more', '#status', '[data-tab=events]', 'pause', 'disconnect']:
                start()
                if trigger == 'pause':
                    page.evaluate('x8Lifecycle(false)')
                elif trigger == 'disconnect':
                    page.evaluate('Monitor.stop()')
                else:
                    page.tap(trigger)
                expect(el('#overviewMeters')).to_have_count(0)
                # The native stop above did not need a JS stop request.
                assert page.evaluate('player.starts===player.stops+1'), trigger
                if trigger == 'pause':
                    page.evaluate('x8Lifecycle(true)')
                    expect(el('#volumeDial')).to_have_attribute('aria-disabled', 'false')
                elif trigger != 'disconnect':
                    if trigger in ('#more', '#openLevel'):
                        assert page.evaluate("document.querySelector('main').inert")
                    assert page.evaluate('x8Back()')
                    expect(el('#peqLink')).to_be_visible()
        assert page.evaluate('fixture.steps.length===1')
        assert not errors, errors
        print('PASS', width, height, lang, wide + ' meter,' if wide else 'stereo,', 'route, dial, fit, expand, stop', flush=True)
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            sizes = [(390, 844), (320, 680), (430, 932), (412, 732), (360, 740), (844, 390), (640, 360)]
            wides = ['winamp', 'hybrid', 'led', 'hybrid', 'winamp', 'led', 'hybrid']
            for size, wide in zip(sizes, wides):
                for locale in ('en', 'tr'):
                    run(browser, *size, locale, args.shots)
                run(browser, *size, 'en', args.shots, wide=wide)
        finally:
            browser.close()
