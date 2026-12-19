"""Touch input and preview boundaries on the real workbench with a synthetic X8."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_monitor import ASSETS, FAKE
from ui_eq_setup import DIRECT
from ui_workbench import PREVIEW


def exercise(browser, assets, width, height, language):
    page = browser.new_page(offline=True, has_touch=True, is_mobile=True,
                            viewport={'width': width, 'height': height})
    page.set_default_timeout(5000)
    page.add_init_script(FAKE + DIRECT + PREVIEW)
    failures = []
    page.on('pageerror', lambda error: failures.append(str(error)))
    page.on('request', lambda r: failures.append(r.url) if r.url.startswith('http') else None)
    q, js, tap = page.locator, page.evaluate, page.tap
    cdp = page.context.new_cdp_session(page)
    graph = q('#touchGraph')
    undo = q('[data-touch="undo"]')

    def settle():
        js('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(0))))')

    def touch(event, *contacts):
        # CDP exercises pointer capture, scrolling and trusted release behavior.
        points = [dict(id=i+1, x=x, y=y, radiusX=6, radiusY=6, force=.7)
                  for i, (x, y) in enumerate(contacts)]
        cdp.send('Input.dispatchTouchEvent', {'type': 'touch' + event, 'touchPoints': points})
        settle()

    def position(node=None, fraction=.40):
        graph.scroll_into_view_if_needed()
        settle()
        if node is not None:
            b = graph.locator(f'[data-node="{node}"]').bounding_box()
            return b['x']+b['width']/2, b['y']+b['height']/2
        # Both points are near the center. Start well away from their hit targets.
        b = graph.bounding_box()
        return b['x'] + b['width'] * .22, b['y'] + b['height'] * fraction

    def values():
        return graph.evaluate('el => [Number(el.dataset.frequency), Number(el.dataset.gain)]')

    def calls(*ops):
        actual = js('fixture.calls.map(x=>x.op)')
        assert actual == list(ops), (actual, ops)
        assert js('''!fixture.bad && !fixture.enables.length && fixture.state.volume===75 &&
            fixture.state.input===1 && fixture.state.peqSelect===0 &&
            JSON.stringify(fixture.presets)===fixture.before''')
        assert not failures, failures

    def completed(count):
        page.wait_for_function('''count => {
            const v = Monitor.view();
            return fixture.calls.length >= count && !v.busy && v.live &&
                v.liveEqAction!=='sending' && v.peq?.msgCount===fixture.state.msgCount;
        }''', arg=count)

    try:
        page.goto((assets / 'index.html').as_uri())
        js('''lang => {
            X8Locale.set(lang);
            fixture.presets[0].filters.push({type:4,fc:760,gain:-1.5,q:1});
            fixture.before=JSON.stringify(fixture.presets);
        }''', language)
        tap('#connect')
        tap('#quickEdit')
        expect(graph).to_be_visible()
        completed(0)
        expect(q('#wbLive')).to_have_attribute('aria-pressed', 'false')
        assert values() == [500, -2]
        expect(undo).to_be_disabled()

        # Tap a nearby handle, choose its neighbor by number, then drag
        # vertically. A larger sideways slip must leave frequency alone.
        touch('Start', position(0))
        touch('End')
        expect(undo).to_be_disabled()
        tap('[data-band="1"]')
        assert values() == [760, -1.5]
        x, y = position(1)
        touch('Start', (x, y))
        touch('Move', (x+1, y+17))
        held = values()
        assert held[0] == 760 and held[1] < -1.5, held
        touch('Move', (x+54, y+17))
        touch('End')
        assert values() == held
        undo.tap()
        assert values() == [760, -1.5]
        expect(undo).to_be_disabled()

        # Different contacts on empty space, same relative displacement.
        outputs = []
        for fraction in (.30, .68):
            x, y = position(fraction=fraction)
            touch('Start', (x, y))
            assert values() == [760, -1.5]
            touch('Move', (x+21, y+1))
            held = values()
            assert held[0] > 760 and held[1] == -1.5, held
            touch('Move', (x+21, y+45))
            touch('End')
            assert values() == held
            outputs.append(held)
            undo.tap()
            assert values() == [760, -1.5]
        assert outputs[0] == outputs[1], outputs

        # Each ruler tap is a separate, reversible edit of just one value.
        for axis, expected in [('gain', [760, -1.6]), ('fc', [759, -1.5])]:
            tap(f'[data-axis="{axis}"]')
            q('#ruler').tap(position={'x': 18, 'y': 20})
            assert values() == expected, (axis, values())
            undo.tap()
            assert values() == [760, -1.5]
        tap('[data-band="0"]')
        assert values() == [500, -2]
        tap('[data-band="1"]')
        calls()

        tap('#wbLive')
        expect(q('#wbLive')).to_have_attribute('aria-pressed', 'true')
        x, y = position()
        touch('Start', (x, y))
        touch('Move', (x, y+22))
        assert values()[1] < -1.5
        calls()
        touch('Cancel')
        assert values() == [760, -1.5]
        expect(undo).to_be_disabled()
        calls()

        # An extra contact must never steer the original gesture.
        x, y = position()
        touch('Start', (x, y))
        touch('Start', (x, y), (x+66, y))
        touch('Move', (x, y), (x+66, y+27))
        touch('End')
        assert values() == [760, -1.5]
        expect(undo).to_be_disabled()
        calls()

        # Only a successful release auditions the changed band, exactly once.
        expect(q('#wbLive')).to_have_attribute('aria-pressed', 'true')
        x, y = position()
        touch('Start', (x, y))
        touch('Move', (x, y+17))
        touch('Move', (x+54, y+24))
        edited = values()
        assert edited[0] == 760 and edited[1] < -1.5
        calls()
        touch('End')
        completed(1)
        calls('audition')
        assert js('fixture.calls[0].preset.filters') == [
            {'type': 4, 'fc': 500, 'gain': -2, 'q': 1},
            {'type': 4, 'fc': 760, 'gain': edited[1], 'q': 1}]
        tap('#wbOriginal')
        completed(2)
        calls('audition', 'restore')
        assert not js('Monitor.view().previewActive')
        print('PASS', width, height, language, 'touch lock, undo, ruler, cancellation, live release and restore')
    finally:
        page.close()


def exercise_limits(browser, assets, width, height, language):
    page = browser.new_page(viewport={'width': width, 'height': height},
                            offline=True, has_touch=True, is_mobile=True)
    page.set_default_timeout(5500)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script(FAKE + DIRECT + PREVIEW)
    tap, q, js = page.tap, page.locator, page.evaluate
    try:
        page.goto((assets / 'index.html').as_uri())
        js("""lang => {
            X8Locale.set(lang);
            fixture.presets[0].filters = [
                {type:4, fc:160, gain:10, q:1}, {type:4, fc:320, gain:11, q:1},
                {type:4, fc:2200, gain:1, q:1}
            ];
            fixture.before = JSON.stringify(fixture.presets);
        }""", language)
        tap('#connect')
        tap('#quickEdit')
        graph = q('#touchGraph')
        expect(graph).to_be_visible()

        # Above the preamp limit, changing band gains needs explicit review.
        expect(q('#wbApply')).to_be_disabled()
        tap('#fit')
        expect(q('dialog.eqOptions[open]')).to_be_visible()
        assert js('x8Back()')
        expect(q('#wbApply')).to_be_disabled()
        expect(graph).to_have_attribute('data-gain', '10')
        tap('#fit')
        tap('dialog.eqOptions[open] [data-ce=done]')
        expect(q('#wbApply')).to_be_enabled()
        assert float(graph.get_attribute('data-gain')) < 10
        tap('[data-touch=undo]')
        expect(q('#wbApply')).to_be_disabled()
        expect(graph).to_have_attribute('data-gain', '10')

        # Reach and reveal band ten even on a narrow screen.
        for _ in range(7):
            tap('[data-touch=more]')
            tap('[data-ce=add]')
        assert q('[data-band]').count() == 10
        assert q('[data-band="9"]').evaluate("""b =>
            b.getBoundingClientRect().right <= b.parentElement.getBoundingClientRect().right + 1""")
        tap('[data-touch=more]')
        expect(q('[data-ce=add]')).to_be_disabled()
        tap('[data-ce=remove]')
        assert q('[data-band]').count() == 9
        tap('[data-touch=more]')
        tap('[data-ce=reset]')
        assert q('[data-band]').count() == 3

        # Opening practice over this draft must keep both editors independent.
        tap('#wbLearn')
        tap('#tutNext')
        assert js("""() => {
            const ids = [...document.querySelectorAll('[id]')].map(x => x.id);
            return ids.length === new Set(ids).size;
        }""")
        tap('#tutEditor [data-band="2"]')
        q('#practiceruler').tap(position={'x': 20, 'y': 21})
        tap('#tutDone')
        expect(graph).to_have_attribute('data-gain', '10')
        assert js("""!fixture.calls.length && !fixture.enables.length && !fixture.bad &&
                     fixture.before === JSON.stringify(fixture.presets)""")
        assert not errors, errors
        print('PASS', width, height, language, 'boost review, undo, ten bands, practice, zero writes')
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets', type=Path, default=ASSETS)
    parser.add_argument('--chromium', type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            exercise(browser, args.assets.resolve(), 390, 844, 'en')
            exercise(browser, args.assets.resolve(), 320, 640, 'tr')
            for viewport in [(390, 844, 'en'), (320, 640, 'tr'), (844, 390, 'en')]:
                exercise_limits(browser, args.assets.resolve(), *viewport)
        finally:
            browser.close()
