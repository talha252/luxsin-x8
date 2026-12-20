"""Offline assistant in EQ Studio. Exercise the packaged UI and actual local designer."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ui_eq_setup import DIRECT
from ui_monitor import ASSETS, FAKE


def exercise(browser, assets, lang, width, height, shots):
    page = browser.new_page(viewport=dict(width=width, height=height), offline=True,
                            is_mobile=True, has_touch=True)
    page.set_default_timeout(5000)
    page.add_init_script(FAKE + DIRECT)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    q, tap, js = page.locator, page.tap, page.evaluate
    row = lambda n: f'[data-assist-band="{n}"]'
    tr = lang == 'tr'

    def start(extra=''):
        page.goto((assets / 'index.html').as_uri())
        js('x=>X8Locale.set(x)', lang)
        js(extra + ';fixture.original=JSON.stringify(fixture.presets);void 0')
        tap('#connect')
        tap('#quickEdit')
        expect(q('#wbAssist')).to_be_enabled()

    def check_fit(label):
        if shots:
            page.screenshot(path=shots / f'assist-{width}-{height}-{lang}-{label}.png',
                            animations='disabled')
        assert js("""() => {
          const root = document.querySelector('#eqAssist');
          const visible = [...root.querySelectorAll('button')].filter(b => b.getClientRects().length);
          const controls = visible.filter(b => ['assistUse','assistClose','assistReview'].includes(b.id));
          return root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1 &&
            visible.every(b => b.scrollWidth <= b.clientWidth + 1) &&
            controls.length === 2 && controls.every(b => {
              const r=b.getBoundingClientRect();
              return r.top>=0 && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
                b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
            });
        }"""), (width, height, label)

    def local():
        assert not errors, errors
        assert js("""!fixture.bad && !fixture.calls.length && !fixture.enables.length &&
                    fixture.original===JSON.stringify(fixture.presets) && !fixture.design""")

    def suggest(*keys):
        tap('#wbAssist')
        for key in keys:
            tap(f'[data-assist-goal="{key}"]')
        tap('#assistReview')

    def gain():
        return q('#wbCanvas input[name=gain]').input_value().replace(',', '.')

    try:
        start()
        tap('#wbLive')
        tap('#wbAssist')
        expect(q('#wbLive')).to_have_attribute('aria-pressed', 'false')
        expect(q('#assistReview')).to_be_disabled()
        expect(q('[data-assist-goal]')).to_have_count(10)
        page.fill('#assistWish', 'set volume 90')
        tap('#assistReview')
        expect(q('#assistError')).to_be_visible()
        expect(q('#assistUse')).to_be_hidden()
        page.fill('#assistWish', 'Daha net vokal, daha az bas' if tr else
                  'Clearer vocals and less bass masking')
        tap('#assistReview')
        expect(q('[data-assist-band]')).to_have_count(2)
        expect(q(row(0))).to_contain_text('160 Hz')
        expect(q(row(1))).to_contain_text('2200 Hz')
        tap('#assistEdit')
        expect(q('#assistStats')).to_be_hidden()
        for k in ['bass_down', 'vocal_up', 'sibilance_down']:
            tap(f'[data-assist-goal="{k}"]')
        check_fit('goals')
        tap('#assistReview')
        expect(q('[data-assist-band]')).to_have_count(3)
        expect(q('#assistUse')).to_be_enabled()
        check_fit('review')
        # Partial acceptance keeps existing bands, recalculates preamp and makes one undo step.
        tap(row(0))
        tap('[data-assist-strength="3"]')
        expect(q(row(0))).to_have_attribute('aria-pressed', 'false')
        expect(q('#assistTrim')).to_contain_text('−1,3' if tr else '−1.3')
        tap(row(2))
        tap(row(1))
        expect(q('#assistUse')).to_be_disabled()
        tap(row(1))
        tap('#assistUse')
        expect(q('#eqAssist')).to_be_hidden()
        expect(q('#wbCanvas [data-band]')).to_have_count(2)
        assert gain() == '1.3'
        expect(q('#wbCanvas input[name=fc]')).to_have_value('2200')
        tap('#wbCanvas [data-touch=undo]')
        expect(q('#wbCanvas [data-band]')).to_have_count(1)
        assert gain() == '-2'
        expect(q('#wbCanvas input[name=fc]')).to_have_value('500')
        local()

        suggest('bass_down', 'bass_up')
        expect(q('#assistError')).to_be_visible()
        tap('#assistClose')
        local()

        # Copy is a separate gesture. Never pass the preset title, device address,
        # or history into either the assistant request or an X8 command.
        start("fixture.presets[0].name='Personal-1907'; X8.copyDesign=text=>{fixture.design=text;return true}")
        tap('#wbAssist')
        expect(q('#assistCurve strong')).to_have_count(3)
        expect(q('#assistPeak')).to_contain_text('dB')
        tap('#assistChat')
        expect(q('#assistOutgoing')).to_be_hidden()
        page.fill('#assistWish', 'Vokali öne al ama bası koru' if tr else
                  'Bring the singer forward and preserve the kick drum')
        expect(q('#assistReview')).to_be_disabled()
        tap('#assistPreview summary')
        request = q('#assistRequest').input_value()
        assert 'x8_design_eq' in request and '500 Hz' in request and 'X8EQ1 lyd5' in request
        assert js('fixture.host') not in request and js('fixture.presets[0].name') not in request
        local()
        tap('#assistPreview summary')
        tap('#assistCopy')
        assert js('fixture.design') == request
        check_fit('chat')
        # Android pauses the WebView during an app switch. Allow direct paste
        # after it resumes without retaining the original typed wish.
        js('x8Lifecycle(false); x8Lifecycle(true)')
        expect(q('#eqAssist')).to_be_hidden()
        tap('#wbAssist')
        tap('#assistChat')
        expect(q('#assistWish')).to_have_value('')
        for invalid in ('X8EQ1 t5 2 vocal_up', 'X8EQ1 lyd5 2 vocal_up\nset volume 99',
                        'X8EQ1 lyd5 2 bass_down bass_up', '<b>malformed</b>'):
            page.fill('#assistReply', invalid)
            tap('#assistReview')
            expect(q('#assistError')).to_be_visible()
            expect(q('#assistUse')).to_be_hidden()
        page.fill('#assistReply', 'X8EQ1 lyd5 2 vocal_up bass_down')
        tap('#assistReview')
        expect(q('[data-assist-band]')).to_have_count(2)
        expect(q('.eaWhy').first).to_contain_text('dB')
        tap(row(0))
        tap('#assistUse')
        expect(q('#wbCanvas [data-band]')).to_have_count(2)
        tap('#wbCanvas [data-touch=undo]')
        assert gain() == '-2'
        assert js('fixture.design') == request
        js('fixture.design=null')
        local()

        start('fixture.presets[0].filters=[{type:4,fc:2200,q:1,gain:1}]')
        suggest('vocal_up')
        expect(q(row(0))).to_be_disabled()
        expect(q('#assistUse')).to_be_disabled()
        expect(q('#assistAlert')).to_contain_text('hedefleri' if tr else 'already')
        tap('#assistClose')
        local()

        if width == 390:
            # At 10 bands the exact vocal peak is adjusted in place. The rest
            # are outside the requested range and must never be removed.
            start("""fixture.presets[0].filters = Array.from({length:10}, (_,i) =>
                ({type:4,fc:i===1?2200:400+i*20,gain:-2,q:1.2}))""")
            suggest('bass_down', 'vocal_up')
            expect(q('#assistUse')).to_be_disabled()
            expect(q('#assistAlert')).to_contain_text('10')
            tap(row(0))
            tap('#assistUse')
            expect(q('#wbCanvas [data-band]')).to_have_count(10)
            assert gain() == '-1'
            expect(q('#wbCanvas input[name=fc]')).to_have_value('2200')
            assert q('#wbCanvas input[name=q]').input_value().replace(',', '.') == '1.2'
            local()

            # A peak already at the headroom bound and an inactive shelf.
            start("""fixture.presets[0].filters = [{type:4,fc:500,gain:15,q:1},
                {type:6,fc:6000,gain:0,q:.7}];fixture.presets[0].preamp=-15""")
            suggest('vocal_up')
            expect(q('#assistUse')).to_be_disabled()
            expect(q('#assistAlert')).to_contain_text('15')
            tap('#assistClose')
            local()

            start('fixture.state.output=2')
            suggest('vocal_up')
            expect(q('[data-assist-band]')).to_have_count(2)
            expect(q(row(0))).to_contain_text('850 Hz')
            expect(q(row(1))).to_contain_text('2400 Hz')
            js('x8Lifecycle(false)')
            expect(q('#eqAssist')).to_be_hidden()
            expect(q('#wbCanvas [data-band]')).to_have_count(1)
            local()
        print('PASS', lang, width, height, 'local AI EQ, review, strength, one undo, no X8 changes')
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--assets', type=Path, default=ASSETS)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            for profile in [('en', 390, 844), ('tr', 320, 640), ('tr', 640, 320)]:
                exercise(browser, args.assets.resolve(), *profile, args.shots)
        finally:
            browser.close()
