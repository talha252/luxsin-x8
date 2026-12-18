"""Offline Playwright checks for the Display Lab template and real WebAssembly."""
import argparse
from base64 import b64encode
from hashlib import sha256
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]


def run(browser, html, width, height, shots):
    page = browser.new_page(offline=True, is_mobile=width < 700, has_touch=width < 700,
                            viewport={'width': width, 'height': height})
    page.set_default_timeout(7500)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: errors.append(request.url))
    ui = page.locator

    def capture(name):
        assert page.evaluate('document.body.scrollWidth <= innerWidth'), (width, name)
        if shots:
            page.screenshot(path=shots / f'display-{width}-{name}.png', full_page=True)

    def withheld():
        expect(ui('#panel')).to_be_hidden()
        assert ui('#panel').evaluate("""p => !p.getContext('2d')
            .getImageData(0, 0, p.width, p.height).data.some(pixel => pixel)""")

    def pixels():
        expect(ui('#panel')).to_be_visible()
        return sha256(ui('#panel').evaluate("p => p.toDataURL()").encode()).digest()

    def stage_all():
        # Advance synchronously to the last band, deliberately omitting commit.
        ui('#step').evaluate("""b => {
            const progress = document.querySelector('#progress');
            const count = (progress.max - progress.value) / 8;
            for (let i = 0; i < count; i++) b.click();
        }""")
        expect(ui('#state')).to_have_text('Awaiting commit')
        withheld()

    def power_cycle(caption, state, audio, excluded, settings):
        ui('#power').click()
        expect(ui('#state')).to_have_text('Power off')
        expect(ui('#powerAction')).to_have_text('Restore power')
        expect(ui('#caption')).to_have_text(caption)
        expect(ui('#rows')).to_have_text('0 / 960 rows')
        assert ui('#progress').evaluate('el => el.value === 0')
        for selector in ('#start', '#step', '#reset', '#seconds', '#scenario',
                         '[data-rotation="0"]', '[data-view=raw]', '[data-fault="3"]'):
            expect(ui(selector)).to_be_disabled()
        # Wait for two animation frames to rule out a queued draw after a cut.
        page.evaluate('() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
        expect(ui('#state')).to_have_text('Power off')
        withheld()
        capture('off-' + ui('#scenario').input_value())
        ui('#power').click()
        expect(ui('#results')).to_be_visible()
        expect(ui('#state')).to_have_text(state)
        expect(ui('#audioResult')).to_have_text(audio)
        expect(ui('#excluded')).to_have_text(excluded)
        expect(ui('#settingsResult')).to_have_text(settings)
        expect(ui('#powerAction')).to_have_text('New test')
        expect(ui('#step')).to_be_disabled()
        withheld()
        capture('reboot-' + ui('#scenario').input_value())
        ui('#power').click()
        expect(ui('#results')).to_be_hidden()
        expect(ui('#state')).to_have_text('Ready to start')
        expect(ui('#powerAction')).to_have_text('Cut power')
        expect(ui('#scenario')).to_be_enabled()
        expect(ui('#step')).to_be_enabled()
        withheld()

    try:
        page.set_content(html)
        expect(ui('#state')).to_have_text('Ready to start')
        assert ui('#start').evaluate('b => b.getBoundingClientRect().bottom <= innerHeight')
        capture('start')
        ui('#step').click()
        expect(ui('#rows')).to_have_text('8 / 480 rows')
        withheld()
        ui('#start').click()
        expect(ui('#rows')).not_to_have_text('8 / 480 rows')
        ui('#start').click()
        expect(ui('#state')).to_have_text('Paused')
        withheld()
        ui('#start').click()
        expect(ui('#state')).to_have_text('Frame ready')
        capture('ready')
        baseline = pixels()
        for angle, packing, padding in [(90, 1, 16), (180, 2, 0), (270, 3, 64)]:
            ui(f'[data-rotation="{angle}"]').click()
            withheld()
            ui(f'[data-format="{packing}"]').click()
            ui(f'[data-padding="{padding}"]').click()
            stride = (1920 if angle == 180 else 960) + padding
            expect(ui('#pitch')).to_have_text(f'{stride:,} B / row')
            stage_all()
            ui('#step').click()
            assert pixels() != baseline
            if angle == 90:
                capture('portrait')
            ui('[data-view=upright]').click()
            assert pixels() == baseline, (angle, packing, padding)
            ui('[data-view=raw]').click()
        for fault, label in enumerate(('Inhibit lost', 'Heartbeat missed', 'Stale boot', 'Short buffer'), 1):
            ui('#reset').click()
            ui('#step').click()
            if fault == 4:
                stage_all()
            ui(f'[data-fault="{fault}"]').click()
            expect(ui('#state')).to_have_text(label)
            withheld()
        capture('fault')
        ui('#seconds').fill('3601')
        expect(ui('#start')).to_be_disabled()
        ui('#seconds').fill('3600')
        stage_all()
        ui('#step').click()
        ui('[data-view=upright]').click()
        assert pixels() != baseline
        ui('[data-fault="1"]').click()
        withheld()
        expect(ui('#power')).to_be_disabled()
        ui('#reset').click()
        ui('#step').click()
        power_cycle('8 staged rows discarded', 'A restored', 'Muted', 'None', 'Matched')
        ui('#scenario').select_option('1')
        stage_all()
        ui('#step').click()
        expect(ui('#panel')).to_be_visible()
        power_cycle('Published frame cleared', 'A restored', 'Muted', 'B', 'Matched')
        ui('#scenario').select_option('2')
        stage_all()
        power_cycle('960 staged rows discarded', 'Rescue mode', 'Blocked', 'A + B', 'Matched')
        ui('#scenario').select_option('3')
        power_cycle('Display session discarded', 'Boot locked', 'Blocked', 'Unknown', 'Unknown')
        ui('#scenario').select_option('0')
        ui('#start').click()
        expect(ui('#rows')).not_to_have_text('0 / 960 rows')
        ui('#power').click()
        expect(ui('#state')).to_have_text('Power off')
        expect(ui('#caption')).to_contain_text('staged rows discarded')
        withheld()
        ui('#power').click()
        expect(ui('#state')).to_have_text('A restored')
        withheld()
        assert not errors, errors
        print(f'PASS  {width}×{height} animation, commit, orientation, 565 packing, stride, clock, four faults and five power cuts')
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    source = (ROOT / 'tools/display_lab.html').read_text(encoding='utf-8')
    assert source.count('__MODULE__') == 1
    compiled = b64encode((ROOT / 'build/display.wasm').read_bytes()).decode()
    packed = (ROOT / 'X8-Display-Lab-v0.9.0.html').read_text(encoding='utf-8')
    assert packed == source.replace('__MODULE__', compiled), 'Rebuild with make display'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            for w, h in [(320, 640), (390, 844), (1140, 790)]:
                run(browser, packed, w, h, args.shots)
        finally:
            browser.close()
