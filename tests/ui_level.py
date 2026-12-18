"""Exercise the bundled SPL estimator offline with synthetic file and X8 bridges."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_monitor import FAKE, START, check_width


BRIDGES = """
fixture.writes = [];
fixture.picks = 0;
X8.enablePeq = (...args) => fixture.writes.push(args);
X8.stepVolume = X8.setSpeakerSetup = X8.enablePeq;
window.TrackLevel = {pick(){ fixture.picks++; return true; }};
"""


def run(browser, width, height, lang, shots=None):
    ctx = browser.new_context(offline=True, is_mobile=True, has_touch=True,
                              viewport=dict(width=width, height=height))
    page = ctx.new_page()
    page.set_default_timeout(4200)
    page.add_init_script(FAKE + BRIDGES)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url))
    ui = page.locator
    result = ui('#levelValue')

    def capture(label):
        check_width(page, label)
        assert page.evaluate('levelTool.scrollWidth <= levelTool.clientWidth + 1'), (label, lang, width)
        if shots:
            page.evaluate('levelTool.scrollTop = 0')
            page.screenshot(path=shots / f'level-{width}-{lang}-{label}.png', animations='disabled')

    def change(**fields):
        expected = page.evaluate("""patch => {
            Object.assign(fixture.state, patch);
            fixture.state.msgCount++;
            Monitor.refresh();
            return fixture.state.msgCount;
        }""", fields)
        page.wait_for_function('n => Monitor.view().state.msgCount === n', arg=expected)

    def picked(ok, db, seconds, reason=''):
        ui('#trackPick').click()
        expect(ui('#trackPick')).to_be_disabled()
        page.evaluate('args => window.x8TrackLevel(...args)', [ok, db, seconds, reason])
        expect(ui('#trackPick')).to_be_enabled()

    try:
        page.goto(START)
        if lang == 'tr':
            ui('#quickLanguage').click()
        ui('#welcome [data-tools=gear]').click()
        ui('#gearLevel').click()
        expect(ui('#levelTool')).to_have_attribute('lang', lang)
        expect(ui('#levelTool h2')).to_have_text('Dinleme seviyesi' if lang == 'tr' else 'Listening level')
        expect(ui('#linkBox')).to_be_hidden()
        expect(result).to_have_text('—')
        # 4.2 V reference, −30 dB volume, −18 dB music RMS, 3.5 m.
        ui('#splDb').fill('30')
        expect(ui('#gain0')).to_have_attribute('aria-pressed', 'true')
        expect(result).to_have_text('56')
        ui('#gainUnknown').click()
        expect(result).to_have_text('56–68')
        capture('settings')
        ui('#gain1').click()
        expect(result).to_have_text('62')
        ui('#levelRca').click()
        expect(ui('#lineRef')).to_have_value('2.1')
        expect(result).to_have_text('—')
        ui('#splDb').fill('30')
        expect(result).to_have_text('56')
        ui('#levelXlr').click()
        ui('#splDb').fill('30')
        ui('#levelSong details summary').click()
        ui('#sourceTrim').fill('6')
        expect(result).to_have_text('56')
        ui('#sourceTrim').fill('0')
        ui('#levelSong details summary').click()

        picked(True, -12, 30)
        expect(result).to_have_text('68')
        expect(ui('#songReadout')).to_contain_text('−12')
        expect(ui('#songSource')).to_contain_text('30 s')
        capture('file')
        # Ignore unsolicited callbacks and keep the previous measurement on cancel.
        page.evaluate('x8TrackLevel(true, -5, 1, "")')
        picked(False, 0, 0, 'cancelled')
        expect(result).to_have_text('68')
        ui('#songRms').fill('-18')
        expect(result).to_have_text('62')
        expect(ui('#songSource')).not_to_contain_text('30 s')
        picked(False, 0, 0, 'silence')
        expect(ui('#songNote')).not_to_be_empty()
        expect(result).to_have_text('62')
        assert page.evaluate('fixture.picks') == 3
        ui('#splDb').fill('0')
        expect(ui('#levelWarning')).not_to_be_empty()
        ui('#splDb').fill('30')

        ui('#lv1').click()
        ui('#lineMv').fill('100')
        ui('#seatDist').fill('1')
        expect(result).to_have_text('88')
        ui('#seatDist').fill('2')
        expect(result).to_have_text('82')
        ui('#gain0').click()
        expect(result).to_have_text('76')
        ui('#gain2').click()
        expect(result).to_have_text('88')
        ui('#gainUnknown').click()
        expect(result).to_have_text('76–88')
        capture('voltage')
        ui('#lineMv').fill('3200')
        expect(result).to_have_text('—')
        expect(ui('#levelRuler .levelBand')).to_be_hidden()
        ui('#lineMv').fill('100')
        ui('#seatDist').fill('3,5')
        expect(result).to_have_text('71–83')
        ui('#gain1').click()
        ui('#lv2').click()
        ui('#refDb').fill('35')
        ui('#seatDb').fill('65')
        expect(result).to_have_text('70')
        expect(ui('#levelSub')).to_contain_text('5 dB')
        capture('seat')
        ui('#seatDb').fill('130')
        expect(result).to_have_text('—')
        ui('#seatDb').fill('65')

        ui('#levelT5').click()
        ui('#hpMw').fill('0,01')
        expect(result).to_have_text('80')
        expect(ui('#levelSub')).to_contain_text('17.89 mV')
        capture('t5')
        ui('#voltMode').click()
        ui('#hpMv').fill('17.89')
        expect(result).to_have_text('80')
        ui('#hpMv').fill('0')
        expect(result).to_have_text('—')
        ui('#levelLyd').click()
        ui('#lv0').click()
        assert page.evaluate('x8Back()')
        expect(ui('#tools')).to_be_visible()
        expect(ui('#levelTool')).to_be_hidden()
        ui('#toolsDone').click()
        assert not page.evaluate('fixture.reads.length')

        # Only the observer's synthetic volume index changes during matching.
        ui('#connect').click()
        ui('#openLevel').click()
        expect(ui('#linkHint')).to_contain_text('75')
        ui('#linkBox summary').click()
        expect(ui('#linkSave')).to_be_disabled()
        ui('#splDb').fill('40')
        ui('#linkSave').click()
        expect(ui('#linkStatus')).to_contain_text('75 → −40 dB')
        change(volume=95)
        expect(ui('#linkSave')).to_be_disabled()
        ui('#splDb').fill('50')
        ui('#linkSave').click()
        expect(ui('#splDb')).to_be_enabled()
        ui('#splDb').fill('30')
        ui('#linkSave').click()
        expect(ui('#splDb')).to_be_disabled()
        expect(ui('#linkStatus')).to_contain_text('95 → −30 dB')
        change(volume=85)
        expect(ui('#linkHint')).to_contain_text('85 → −35 dB')
        # Offline calculator changes must not override the live XLR profile.
        expect(ui('#gain0')).to_have_attribute('aria-pressed', 'true')
        expect(result).to_have_text('51')
        ui('#gain1').click()
        expect(result).to_have_text('57')
        capture('linked')
        page.evaluate('x8Lifecycle(false)')
        expect(result).to_have_text('—')
        expect(ui('#levelBadge')).to_be_empty()
        page.evaluate('x8Lifecycle(true)')
        expect(result).to_have_text('57')
        change(volume=96)
        expect(result).to_have_text('—')
        expect(ui('#levelBadge')).to_be_empty()
        change(volume=85)
        expect(result).to_have_text('57')
        ui('#levelClose').click()
        expect(ui('#levelBadge')).to_contain_text('57 dB SPL')
        change(output=2)
        expect(ui('#levelBadge')).to_be_empty()
        ui('#openLevel').click()
        expect(ui('#levelPhones')).to_be_visible()
        # A fresh RCA connection must use its own reference and discard old anchors.
        ui('#levelClose').click()
        ui('#status').click()
        ui('#stop').click()
        page.evaluate('fixture.state.output = 1')
        ui('#connect').click()
        ui('#openLevel').click()
        expect(ui('#levelRca')).to_have_attribute('aria-pressed', 'true')
        expect(ui('#lineRef')).to_have_value('2.1')
        expect(ui('#splDb')).to_be_enabled()
        expect(ui('#splDb')).to_have_value('')
        expect(ui('#linkStatus')).to_be_empty()
        expect(result).to_have_text('—')
        # A route change while the sheet is closed must update the next open.
        ui('#levelClose').click()
        change(output=0)
        ui('#openLevel').click()
        expect(ui('#levelXlr')).to_have_attribute('aria-pressed', 'true')
        expect(ui('#lineRef')).to_have_value('4.2')
        change(output=2)
        expect(ui('#levelPhones')).to_be_visible()
        expect(ui('#volumeDial .dialFace small')).to_have_text('T5')
        change(output=1)
        expect(ui('#levelPhones')).to_be_hidden()
        expect(ui('#levelRca')).to_have_attribute('aria-pressed', 'true')
        expect(ui('#lineRef')).to_have_value('2.1')
        assert not errors, errors
        assert all(url.startswith('file:') for url in requests), requests
        assert not page.evaluate('fixture.writes.length')
        assert page.evaluate('fixture.reads.every(x => ["state", "counter"].includes(x.kind))')
        print(f'PASS  {width}×{height} {lang} LYD 5 settings, file, voltage, seat, T5, '
              'two-point link, pause, bounds and output switch, zero writes')
    finally:
        ctx.close()


def run_scale(browser, width, height, lang):
    """A single visual check must stay local, route-specific and reversible."""
    page = browser.new_page(offline=True, is_mobile=True, has_touch=True,
                            viewport=dict(width=width, height=height))
    page.set_default_timeout(3600)
    page.add_init_script(FAKE + BRIDGES + 'Object.assign(fixture.state,{volume:141,dacVolumeDirect:0});')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    ui = page.locator

    def change(**fields):
        page.evaluate("""patch => {
            Object.assign(fixture.state, patch);
            fixture.state.msgCount++;
            Monitor.refresh();
        }""", fields)
        page.wait_for_function('() => Monitor.view().state.msgCount === fixture.state.msgCount && !Monitor.view().busy')

    def fit():
        assert page.evaluate("""levelTool.scrollWidth <= levelTool.clientWidth &&
            levelTool.scrollHeight <= levelTool.clientHeight"""), (width, height, lang)

    try:
        page.goto(START)
        page.evaluate('lang => X8Locale.set(lang)', lang)
        page.tap('#connect')
        page.tap('#quickUnits')
        page.tap('#unitSetup')
        expect(ui('#linkScale')).to_be_visible()
        expect(ui('#scalePrompt')).to_contain_text('−29,5 dB' if lang == 'tr' else '−29.5 dB')
        fit()
        # Programmatic activation and a changed reading mid-press cannot confirm.
        page.evaluate('linkScale.click()')
        expect(ui('#splDb')).to_be_enabled()
        if width == 390:
            ui('#linkScale').hover()
            page.mouse.down()
            change(volume=140)
            page.mouse.up()
            expect(ui('#splDb')).to_be_enabled()
            for patch in [dict(volume=0), dict(volume=141, dacVolumeDirect=1),
                          dict(dacVolumeDirect=2), dict(dacVolumeDirect=0, output=2)]:
                change(**patch)
                expect(ui('#linkScale')).to_be_hidden()
            change(output=0)
            page.fill('#splDb', '26')
            expect(ui('#linkSave')).to_be_enabled()
            expect(ui('#linkScale')).to_be_hidden()
            page.fill('#splDb', '')
        page.tap('#linkScale')
        expect(ui('#splDb')).to_be_disabled()
        expect(ui('#splDb')).to_have_value('29.5')
        expect(ui('#gain0')).to_have_attribute('aria-pressed', 'true')
        expect(ui('#levelValue')).to_have_text('56')
        expect(ui('#volumeDial .dialFace strong')).to_have_text('−29,5' if lang == 'tr' else '−29.5')
        expect(ui('#volumeDial .dialFace span')).to_contain_text('56 dB SPL')
        page.tap('#gainUnknown')
        expect(ui('#levelValue')).to_have_text('56–68')
        expect(ui('#linkStatus')).to_be_empty()
        expect(ui('#unitRemember')).to_be_hidden()
        expect(ui('#volumeDial .dialFace')).to_have_attribute('data-unit', 'db')
        expect(ui('#volumeDial .dialFace span')).to_contain_text('56–68 dB SPL')
        expect(ui('#unitReason')).to_contain_text('Varsayılan' if lang == 'tr' else 'Assumed')
        fit()
        if width == 390:
            change(volume=151)
            expect(ui('#splDb')).to_have_value('24.5')
            expect(ui('#levelValue')).to_have_text('61–73')
            # A changed trim can alter the sound without changing its enable flag.
            for field in ['color_bass_gain', 'color_mid_gain', 'color_treble_gain', 'loudness_bass_gain',
                          'loudness_treble_gain', 'loudness_threshold_gain', 'scene_value']:
                change(**{field: -1 if field=='loudness_threshold_gain' else 1})
                expect(ui('#levelBadge')).to_be_empty()
                expect(ui('#levelValue')).to_have_text('—')
                page.evaluate('field => delete fixture.state[field]', field)
                change()
                expect(ui('#levelValue')).to_have_text('61–73')
            # Watch the selected preset only when a requested bank is read. A
            # volume-only read drops the bank but keeps the last comparison.
            assert page.evaluate("fixture.reads.every(x=>x.kind!=='peq')")
            def read_bank():
                page.evaluate('Monitor.eq(true)')
                page.wait_for_function('() => Monitor.view().peq && !Monitor.view().busy')
                page.evaluate('Monitor.eq(false)')
            read_bank()
            expect(ui('#levelValue')).to_have_text('61–73')
            page.evaluate('fixture.presets[0].filters[0].gain=-4')
            change(volume=149)
            expect(ui('#levelValue')).to_have_text('60–72')
            read_bank()
            expect(ui('#levelValue')).to_have_text('—')
            expect(ui('#levelBadge')).to_be_empty()
            change(volume=151)
            expect(ui('#levelValue')).to_have_text('—')
            page.evaluate('fixture.presets[0].filters[0].gain=-3')
            read_bank()
            expect(ui('#levelValue')).to_have_text('61–73')
            assert page.evaluate("fixture.reads.filter(x=>x.kind==='peq').length===3")
            for patch in [dict(input=0), dict(input=1, peqEnable=0),
                          dict(peqEnable=1, dacVolumeDirect=1), dict(dacVolumeDirect=0, output=1)]:
                change(**patch)
                expect(ui('#levelBadge')).to_be_empty()
                expect(ui('#levelValue')).to_have_text('—')
            page.tap('#levelRca')
            page.tap('#linkBox summary')
            page.tap('#linkScale')
            expect(ui('#levelValue')).to_have_text('55–67')
            page.evaluate('x8Lifecycle(false)')
            expect(ui('#levelBadge')).to_be_empty()
            page.evaluate('x8Lifecycle(true)')
            expect(ui('#levelValue')).to_have_text('55–67')
            page.tap('#linkBox summary')
            page.tap('#linkReset')
            expect(ui('#splDb')).to_be_enabled()
            expect(ui('#levelBadge')).to_be_empty()
        assert not errors, errors
        assert not page.evaluate('fixture.writes.length')
        print(f'PASS  {width}×{height} {lang} · X8 display check, local estimate, zero writes')
    finally:
        page.close()


def run_seat(browser, width, height, lang, shots=None):
    """Bind an external meter reading to this X8 setup without sending it."""
    page = browser.new_page(offline=True, is_mobile=True, has_touch=True,
                            viewport=dict(width=width, height=height))
    page.set_default_timeout(4200)
    page.add_init_script(FAKE + BRIDGES + 'Object.assign(fixture.state,{volume:140,dacVolumeDirect:0});')
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    ui = page.locator

    def change(**fields):
        page.evaluate("""patch => {
            Object.assign(fixture.state, patch);
            fixture.state.msgCount++;
            Monitor.refresh();
        }""", fields)
        page.wait_for_function('() => Monitor.view().state.msgCount === fixture.state.msgCount && !Monitor.view().busy')

    def capture():
        page.fill('#seatDb', '65')
        page.tap('#seatUse')
        expect(ui('#levelBadge')).to_contain_text('65 dB SPL')
        expect(ui('#seatDb')).to_be_disabled()
        expect(ui('#unitRemember')).to_be_hidden()

    try:
        page.goto(START)
        page.evaluate('lang => X8Locale.set(lang)', lang)
        page.tap('#connect')
        page.tap('#quickUnits')
        page.tap('#unitSetup')
        page.tap('#linkScale')
        page.tap('#lv2')
        page.tap('#gainUnknown')
        expect(ui('#refDb')).to_be_disabled()
        expect(ui('#refDb')).to_have_value('30')
        page.tap('#seatCheck')
        expect(ui('#seatUse')).to_be_visible()
        page.fill('#seatDb', '65')
        expect(ui('#seatUse')).to_be_disabled()
        page.tap('#gain1')
        page.fill('#seatDist', '3,5')
        expect(ui('#seatUse')).to_be_enabled()
        page.evaluate('seatUse.click()')
        expect(ui('#levelBadge')).to_be_empty()
        capture()
        check_width(page, 'linked seat')
        assert page.evaluate("levelTool.scrollWidth <= levelTool.clientWidth + 1")
        if shots:
            page.evaluate('levelTool.scrollTop = 0')
            page.screenshot(path=shots / f'seat-linked-{width}-{lang}.png', animations='disabled')

        # Invalidate a missing bank, then compare the same passage at -32 dB.
        page.evaluate('Monitor.eq(false)')
        change(volume=136)
        expect(ui('#levelBadge')).to_be_empty()
        page.tap('#seatCheck')
        expect(ui('#levelValue')).to_have_text('63')
        expect(ui('#volumeDial .dialFace strong')).to_have_text('−32')
        expect(ui('#volumeDial .dialFace span')).to_contain_text('63 dB SPL')
        expect(ui('#refDb')).to_have_value('30')
        page.tap('#levelT5')
        page.fill('#hpMw', '0.01')
        expect(ui('#levelValue')).to_have_text('80')
        expect(ui('#levelBadge')).to_be_empty()
        page.tap('#levelLyd')
        expect(ui('#levelValue')).to_have_text('63')
        page.fill('#seatDist', '3.6')
        expect(ui('#seatDb')).to_have_value('')
        page.fill('#seatDist', '3.5')
        expect(ui('#levelBadge')).to_be_empty()
        capture()
        page.tap('#gain0')
        expect(ui('#seatDb')).to_have_value('')
        capture()
        page.tap('#seatClear')
        expect(ui('#levelBadge')).to_be_empty()
        page.fill('#seatDb', '61')
        change(volume=138)
        expect(ui('#seatDb')).to_have_value('')
        capture()
        page.tap('#levelClose')
        expect(ui('#unitReason')).to_contain_text('Koltuk' if lang == 'tr' else 'Seat')
        change(color_bass_gain=4)
        expect(ui('#levelBadge')).to_be_empty()
        page.evaluate('delete fixture.state.color_bass_gain')
        change()
        page.tap('#unitSetup')
        expect(ui('#seatDb')).to_have_value('')
        capture()
        page.evaluate('fixture.presets[0].filters[0].gain = -4')
        change()
        expect(ui('#seatDb')).to_have_value('')
        expect(ui('#levelBadge')).to_be_empty()
        assert not page.evaluate('fixture.writes.length')
        assert not errors, errors
        print(f'PASS  {width}×{height} {lang} · session seat, position, sensitivity, '
              'attenuation, T5, missing bank, tone and same-slot edits, zero writes')
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            for viewport in [(390, 844), (320, 680), (430, 932), (844, 390)]:
                for language in ('en', 'tr'):
                    run(browser, *viewport, language, args.shots)
            for viewport in [(320, 680), (390, 844), (640, 360), (844, 390)]:
                for language in ('en', 'tr'):
                    run_scale(browser, *viewport, language)
            for viewport in [(320, 680), (390, 844), (844, 390)]:
                for language in ('en', 'tr'):
                    run_seat(browser, *viewport, language, args.shots)
        finally:
            browser.close()
