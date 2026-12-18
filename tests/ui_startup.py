"""Test the packed X8 Startup Lab offline against the real C module."""
import argparse
from base64 import b64encode
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def run(browser, html, w, h, shots):
    page = browser.new_page(offline=True, is_mobile=w < 700, has_touch=w < 700,
                            viewport={'width': w, 'height': h})
    page.set_default_timeout(9000)
    ui = page.locator
    events = ui('#events li')
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('request', lambda req: errors.append(req.url))

    def shot(name):
        assert page.evaluate('document.body.scrollWidth <= innerWidth'), (w, name)
        assert ui('#run').evaluate('b=>b.getBoundingClientRect().bottom<=innerHeight'), (w, name)
        if shots:
            page.screenshot(path=shots / f'startup-{w}-{name}.png', full_page=True)

    def codes():
        return events.evaluate_all('list => list.map(e=>Number(e.dataset.event)).reverse()')

    try:
        page.set_content(html)
        expect(ui('#state')).to_have_text('Starting build B')
        expect(ui('#scenario')).to_have_value('1')
        expect(ui('#audio')).to_have_text('Audio blocked')
        expect(ui('#breakpoint')).not_to_be_checked()
        assert codes() == [1]
        shot('initial')

        # Play through the first failure, without UI intervention.
        ui('#run').click()
        expect(ui('#state')).to_have_text('Build A ready', timeout=9000)
        expect(ui('#audio')).to_have_text('Audio muted')
        expect(ui('#failures')).to_have_text('1')
        expect(ui('#excluded')).to_have_text('B')
        expect(ui('#ignored')).to_have_text('1')
        expect(ui('#elapsed')).to_have_text('3,476 ms')
        expect(ui('#hint')).to_contain_text('Display timed out')
        expect(ui('#action')).to_have_text('Replay')
        assert codes() == [1, 2, 3, 8, 1, 2, 3, 7, 4, 5, 6, 6, 12]
        assert events.evaluate_all('es=>es.map(e=>e.querySelector(".slot").textContent).reverse()') == (
            ['B'] * 4 + ['A'] * 9
        )
        shot('fallback')

        # Replay, pause, then restart. A canceled timer must not affect a fresh run.
        ui('#run').click()
        expect(ui('#action')).to_have_text('Pause')
        ui('#run').click()
        expect(ui('#action')).to_have_text('Resume')
        ui('#reset').click()
        page.wait_for_timeout(460)
        assert codes() == [1]
        ui('#breakpoint').check()
        ui('#run').click()
        expect(ui('#state')).to_have_text('Build B failed')
        expect(ui('#action')).to_have_text('Resume')
        expect(ui('#audio')).to_have_text('Audio blocked')
        expect(ui('#excluded')).to_have_text('None')
        expect(ui('#stages li').nth(2)).to_have_attribute('data-step', 'error')
        page.wait_for_timeout(1100)
        assert codes() == [1, 2, 3, 8]
        shot('paused')
        ui('#step').click()
        expect(ui('#state')).to_have_text('Starting build A')
        expect(ui('#excluded')).to_have_text('B')
        expect(ui('#audio')).to_have_text('Audio blocked')
        ui('#breakpoint').uncheck()

        # All ten scenario paths, including changed selections during play.
        ui('#run').click()
        ui('#scenario').select_option('0')
        page.wait_for_timeout(440)
        assert codes() == [1]
        for case, title, excluded, failures, stale, marker in [
            (0, 'Build B ready', 'None', 0, 0, 12),
            (1, 'Build A ready', 'B', 1, 1, 8),
            (2, 'Build A ready', 'B', 1, 1, 8),
            (3, 'Build A ready', 'B', 1, 1, 9),
            (4, 'Build A ready', 'B', 1, 1, 10),
            (5, 'Build B ready', 'None', 0, 1, 7),
            (6, 'Build A ready', 'B', 1, 1, 11),
            (7, 'Rescue mode', 'A + B', 2, 1, 13),
            (8, 'Startup locked', 'Unknown', 0, 0, 14),
            (9, 'Rescue mode', 'A + B', 2, 0, 13),
        ]:
            ui('#scenario').select_option(str(case))
            states = ui('#step').evaluate('''button => {
                const states=[];
                for(let i=0;i<24&&!button.disabled;i++){
                    states.push(document.querySelector('#audio').textContent);
                    button.click();
                }
                return states;
            }''')
            assert all(value == 'Audio blocked' for value in states)
            expect(ui('#step')).to_be_disabled()
            expect(ui('#state')).to_have_text(title)
            expect(ui('#audio')).to_have_text('Audio muted' if case < 7 else 'Audio blocked')
            expect(ui('#excluded')).to_have_text(excluded)
            expect(ui('#failures')).to_have_text(str(failures))
            expect(ui('#ignored')).to_have_text(str(stale))
            assert marker in codes()
            if case == 8:
                assert codes() == [14]
                expect(ui('#run')).to_be_disabled()
            shot('case-' + str(case))
        assert not errors, errors
        print(f'PASS  {w}×{h} offline. Automatic fallback, pause, restart, timeline, all 10 scenarios and guard states.')
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    template = (ROOT / 'tools/startup_lab.html').read_bytes()
    wasm = (ROOT / 'build/startup.wasm').read_bytes()
    packed = (ROOT / 'X8-Startup-Lab-v0.10.0.html').read_bytes()
    assert template.count(b'__MODULE__') == 1
    assert template.replace(b'__MODULE__', b64encode(wasm)) == packed, 'Rebuild the startup lab'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            for w, h in [(320, 640), (390, 844), (1140, 790)]:
                run(browser, packed.decode('utf-8'), w, h, args.shots)
        finally:
            browser.close()
