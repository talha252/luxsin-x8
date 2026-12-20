"""Offline checks on EQ Studio's graph, independent of the X8 and all audio routes."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_monitor import ASSETS, FAKE
from ui_eq_setup import DIRECT
from ui_workbench import PREVIEW

PROFILE = """
(() => {
    window.studioStyle = '{"palette":"__proto__","layers":"false"}';
    X8.getStudioStyle = () => studioStyle;
    X8.setStudioStyle = value => { window.studioStyle = value; return true; };
    fixture.presets[0] = {name:'LYD 5 · Music',canDel:1,autoPre:0,preamp:-4,
      filters:[[47,1.7,.7],[130,-3.1,1.4],[540,-2.2,.85],[2350,1.5,1],
          [7860,-3,1],[14060,.6,.55]].map(([fc,gain,q],i)=>({type:i===0?5:4,fc,gain,q}))};
    fixture.before = JSON.stringify(fixture.presets);
})();
"""


def run(browser, assets, width, height, lang, shots):
    page = browser.new_page(viewport={'width': width, 'height': height}, offline=True,
                            has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(6500)
    page.add_init_script(FAKE + DIRECT + PREVIEW + PROFILE)
    js, tap, q = page.evaluate, page.tap, page.locator
    graph = q('#touchGraph')
    look = '[data-touch=look]'
    full = '[data-touch=full]'
    undo = q('[data-touch=undo]')
    cdp = page.context.new_cdp_session(page)

    def touch(event, *points):
        cdp.send('Input.dispatchTouchEvent',
                 {'type': 'touch' + event, 'touchPoints': [
                     dict(x=x, y=y, id=i + 1) for i, (x, y) in enumerate(points)]})
        js('() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(0))))')

    def capture(label):
        if shots:
            page.screenshot(path=shots / f'graph-{width}-{height}-{lang}-{label}.png',
                            animations='disabled')

    def check():
        assert not errors, errors
        assert js("""!fixture.bad&&!fixture.calls.length&&!fixture.enables.length&&
            JSON.stringify(fixture.presets)===fixture.before""")
        assert js("""() => [...eqWorkbench.querySelectorAll('button')].every(b =>
            !b.getClientRects().length || b.scrollWidth <= b.clientWidth+1)""")

    try:
        page.goto((assets / 'index.html').as_uri())
        js("lang=>X8Locale.set(lang)", lang)
        tap('#connect')
        tap('#quickEdit')
        expect(graph).to_be_visible()
        tap('[data-band="2"]')
        expect(graph).to_have_attribute('data-palette', 'gold')
        expect(q('.txLayer')).to_have_count(6)
        assert js("""new Set([...document.querySelectorAll('.txLayer')].map(el=>
            el.getAttribute('stroke'))).size===6""")
        assert js("""() => {
          const nodes = [...document.querySelectorAll('.cePoints [data-node]')];
          return nodes.every(node => {
            const dot = getComputedStyle(node.querySelector('circle:last-of-type'));
            const index = node.dataset.node;
            const chip = getComputedStyle(document.querySelector('[data-band="'+index+'"]'));
            return node.classList.contains('ceSelected') ? dot.fill===chip.backgroundColor : dot.stroke===chip.color;
          });
        }""")
        room = q('[data-touch=margin] output')
        expected = js("(-X8EQ.response(fixture.presets[0],96000).peakDb).toFixed(1)")
        expect(room).to_have_text((expected.replace('.', ',') if lang == 'tr' else expected) + ' dB')
        capture('studio')
        check()
        tap('[data-touch=margin]')
        expect(q('.txLook .txRead')).to_have_count(4)
        assert js('x8Back()')
        tap(look)
        expect(q('.txPalettes button')).to_have_count(10)
        tap('[data-palette=prism]')
        tap('[data-layers]')
        expect(q('.txLayer')).to_have_count(0)
        tap('[data-layers]')
        capture('look')
        tap('[data-look-done]')
        expect(graph).to_have_attribute('data-palette', 'prism')
        assert js('JSON.parse(studioStyle)') == {'palette': 'prism', 'layers': True}
        expect(undo).to_be_disabled()

        tap('[data-axis=q]')
        expect(q('#ruler')).to_have_attribute('aria-valuenow', '0.85')
        q('#ruler').tap(position={'x': 15, 'y': 20})
        expect(graph).to_have_attribute('data-q', '0.84')
        expect(graph).to_have_attribute('data-gain', '-2.2')
        expect(graph).to_have_attribute('data-frequency', '540')
        undo.tap()
        expect(graph).to_have_attribute('data-q', '0.85')
        tap('[data-band="0"]')
        expect(q('#ruler')).to_have_attribute('aria-valuemax', '0.71')
        q('#ruler').press('PageUp')
        expect(graph).to_have_attribute('data-q', '0.71')
        undo.tap()
        tap('[data-band="2"]')
        expect(undo).to_be_disabled()
        check()

        # Convert an in-progress one-finger edit into a pinch without sending it on Live.
        tap('#wbLive')
        expect(q('#wbLive')).to_have_attribute('aria-pressed', 'true')
        old = graph.bounding_box()
        tap(full)
        expect(q('#wbClose')).to_be_hidden()
        box = graph.bounding_box()
        assert box['height'] * box['width'] > old['height'] * old['width']
        capture('expanded')
        check()
        point = q('.ceSelected').bounding_box()
        x, y = point['x'] + point['width'] / 2, point['y'] + point['height'] / 2
        touch('Start', (x, y))
        touch('Move', (x, y+14))
        assert graph.get_attribute('data-gain') != '-2.2'
        touch('Start', (x, y+14), (x+44, y+14))
        touch('Move', (x-48, y+14), (x+90, y+14))
        touch('End')
        expect(graph).to_have_attribute('data-gain', '-2.2')
        expect(graph).to_have_attribute('data-frequency', '540')
        assert float(graph.get_attribute('data-zoom')) > 2
        start = int(graph.get_attribute('data-start-hz'))
        touch('Start', (x-38, y), (x+38, y))
        touch('Move', (x-65, y), (x+11, y))
        touch('End')
        assert int(graph.get_attribute('data-start-hz')) > start
        expect(undo).to_be_disabled()
        check()
        tap('[data-touch=fitView]')
        expect(graph).to_have_attribute('data-zoom', '1')
        graph.press('=')
        expect(graph).to_have_attribute('data-zoom', '1.5')
        graph.press('Home')
        expect(graph).to_have_attribute('data-zoom', '1')
        assert js('x8Back()')
        expect(q('#wbClose')).to_be_visible()
        expect(q('#wbLive')).to_have_attribute('aria-pressed', 'true')
        check()
        tap('#wbClose')
        tap('#quickEdit')
        expect(graph).to_have_attribute('data-palette', 'prism')
        expect(q('#wbLive')).to_have_attribute('aria-pressed', 'false')
        check()
        print('PASS', width, height, lang, 'layers, headroom, themes, Q, pinch, pan, fullscreen, zero writes')
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets', type=Path, default=ASSETS)
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            for dimensions in [(390, 844, 'en'), (320, 640, 'tr'), (844, 390, 'en')]:
                run(chromium, args.assets.resolve(), *dimensions, args.shots)
        finally:
            chromium.close()
