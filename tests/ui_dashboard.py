"""Exercise the bundled Overview offline with simulated Android bridge data."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ui_monitor import FAKE, START, check_width
from ui_live_eq import BRIDGE


def check_saved_editor(browser):
    """An unsaved note should survive opening and closing a phone curve."""
    page = browser.new_page(offline=True, is_mobile=True, has_touch=True,
                            viewport=dict(width=320, height=680))
    page.set_default_timeout(4500)
    page.add_init_script(FAKE + BRIDGE + """
        fixture.t5='X8EQ1 t5 2 warmth_up';
        fixture.lyd5='X8EQ1 lyd5 2 warmth_up';
    """)
    ui = page.locator
    try:
        page.goto(START)
        page.tap('#connect')
        page.tap('#dashTools [data-library]')
        page.tap('[data-lib=versions]')
        page.tap('#libDevices [data-model=t5]')
        page.tap('.versionItem summary')
        ui('.savedNote').fill('Keep this note')
        before = page.evaluate('fixture.library')
        ui('.editCurveVersion').evaluate('el=>el.click()')
        expect(ui('#eqWorkbench')).to_be_hidden()
        page.tap('.editCurveVersion')
        expect(ui('#eqWorkbench')).to_be_visible()
        expect(ui('.ceUnified [name=fc]')).to_have_value('310')
        assert page.evaluate('x8Back()')
        expect(ui('#eqWorkbench')).to_be_hidden()
        expect(ui('.savedNote')).to_have_value('Keep this note')
        assert page.evaluate('fixture.library') == before
        # A saved LYD 5 curve can be inspected while the T5 is connected.
        # Never substitute the X8 selection or send this curve to the headphones.
        page.tap('#libDevices [data-model=lyd5]')
        page.tap('.versionItem summary')
        page.tap('.editCurveVersion')
        expect(ui('.ceUnified [name=fc]')).to_have_value('280')
        for item in ('#wbLive', '#wbEdited', '#wbApply'):
            expect(ui(item)).to_be_disabled()
        assert page.evaluate('x8Back()')
        assert page.evaluate('!fixture.calls.length && !fixture.unrelated')
        assert page.evaluate('x8Back()')
        expect(ui('#dashboard')).to_be_visible()
        print('PASS  saved phone curve, Back to uncommitted metadata, no writes')
    finally:
        page.close()


def check_dashboard(browser, width, height, shots):
    context = browser.new_context(offline=True, is_mobile=True, has_touch=True,
                                  viewport={"width": width, "height": height})
    page = context.new_page()
    page.add_init_script(script=FAKE)
    page.set_default_timeout(4500)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    ui = page.locator

    def back():
        assert page.evaluate('window.x8Back()')

    def inspect(label):
        check_width(page, label)
        if height > width:
            bottom = ui('#tabs').bounding_box()['y']
            for item in ('.meter', '.ports', '.formatLine', '#peqLink', '#quickEdit', '#quickStudio'):
                box = ui(item).bounding_box()
                assert 0 <= box['y'] and box['y'] + box['height'] <= bottom, (label, item, box)
        if shots:
            page.screenshot(path=shots / f'dashboard-{width}-{label}.png', animations='disabled')

    def sweep(index, number, lit, angle):
        # The dial emphasizes indices 120–170, but keeps raw X8 steps for input.
        knob = ui('#volumeDial')
        expect(knob).to_have_attribute('aria-valuenow', str(index))
        expect(knob.locator('.dialFace')).to_have_attribute('data-unit', 'db')
        expect(knob.locator('.dialFace strong')).to_have_text(number)
        assert number + ' dB' in knob.get_attribute('aria-valuetext')
        expect(knob.locator('.lit')).to_have_count(lit)
        actual = knob.locator('.notch').evaluate('e=>parseFloat(e.style.transform.slice(7))')
        assert abs(actual-angle) < .01, (index, angle, actual)

    try:
        page.goto(START)
        ui('#connect').click()
        expect(ui('#loadCurve')).to_be_visible()
        assert not page.evaluate("fixture.reads.some(r=>r.kind==='peq')")
        sweep(75, '−62.5', 10, -101.25)
        expect(ui('#peqLink')).to_contain_text('Preset index 0')
        inspect('status')

        # A curve refresh should never relocate the knob under the user's hand.
        resting_box = ui('#volumeDial').bounding_box()
        ui('#loadCurve').click()
        expect(ui('.miniCurve')).to_be_visible()
        loaded_box = ui('#volumeDial').bounding_box()
        assert all(abs(loaded_box[k]-v) <= 1 for k,v in resting_box.items()), (resting_box, loaded_box)
        expect(ui('#peqLink')).to_contain_text('<b data-probe=')
        expect(ui('[data-probe]')).to_have_count(0)
        expect(ui('.meta')).to_contain_text('Preamp -1 dB')
        assert page.evaluate("""() => {
            const plot=document.querySelector('.miniCurve');
            const line=plot.querySelector('path[stroke="var(--gold)"]').getBoundingClientRect();
            const tick=plot.querySelector('text:last-child').getBoundingClientRect();
            return line.right < tick.left;
        }""")
        inspect('curve')
        page.evaluate("document.querySelector('#quickEdit').click()")
        expect(ui('#eqWorkbench')).to_be_hidden()
        ui('#openCurve').click()
        expect(ui('#eqWorkbench')).to_be_visible()
        back()
        expect(ui('#eqWorkbench')).to_be_hidden()
        ui('#peqLink').click()
        expect(ui('#pick')).to_have_attribute('data-slot','0')
        expect(ui('#editPicked')).to_be_visible()
        ui('#compareTab').click()
        expect(ui('#reference')).to_be_visible()
        back()
        ui('#status').click()
        expect(ui('#sheet')).to_be_visible()
        back()
        expect(ui('#sheet')).to_be_hidden()
        assert not page.evaluate('window.x8Back()')

        ui('#quickStudio').click()
        expect(ui('#studio')).to_be_visible()
        assert ui('#studio').bounding_box()['y'] < 140
        expect(ui('#aiLyd')).to_have_attribute('aria-pressed','true')
        expect(ui('#localMode')).to_have_attribute('aria-pressed','true')
        ui('#chatMode').click()
        ui('#aiT5').click()
        reply = 'X8EQ1 lyd5 2 vocal_up'
        ui('#aiReply').fill(reply)
        ui('#previewReply').click()
        expect(ui('#aiError')).to_contain_text('different device')
        ui('#aiLyd').click()
        expect(ui('#aiReply')).to_have_value(reply)
        ui('#previewReply').click()
        expect(ui('#draftTitle')).to_contain_text('LYD 5')
        back()
        expect(ui('#chatMode')).to_be_focused()
        back()
        expect(ui('#dashboard')).to_be_visible()
        expect(ui('.miniCurve')).to_be_visible()

        # A changed slot invalidates an old curve even with a reused message counter.
        page.evaluate('fixture.state.peqSelect=1; Monitor.refresh()')
        expect(ui('#loadCurve')).to_be_visible()
        expect(ui('.miniCurve')).to_have_count(0)
        ui('#loadCurve').click()
        expect(ui('.meta')).to_contain_text('Curve unavailable')
        expect(ui('.miniCurve')).to_have_count(0)
        page.evaluate('fixture.state.peqSelect=0; Monitor.refresh()')
        expect(ui('.miniCurve')).to_be_visible()
        page.evaluate("fixture.fail='offline'; Monitor.refresh()")
        expect(ui('.meter')).to_contain_text('LAST KNOWN')
        expect(ui('.miniCurve')).to_have_count(0)
        expect(ui('#loadCurve')).to_have_count(0)
        expect(ui('.meta')).not_to_contain_text('Preamp')
        page.evaluate("fixture.fail=''; fixture.state.volume=0; Monitor.refresh()")
        expect(ui('#volumeDial')).to_have_attribute('aria-valuenow', '0')
        expect(ui('.meter .lit')).to_have_count(0)
        expect(ui('.meter .notch')).to_be_hidden()
        expect(ui('.dialFace strong')).to_have_text('—')
        expect(ui('.dialFace span')).to_have_text('Minimum')
        expect(ui('.dialFace')).not_to_contain_text('SPL')
        for index, number, lit, angle in [(120, '−40', 16, -81), (136, '−32', 33, -24.84),
                                          (170, '−15', 68, 94.5)]:
            page.evaluate('n=>{fixture.state.volume=n; Monitor.refresh()}', index)
            sweep(index, number, lit, angle)
        page.evaluate("fixture.state.volume=200; fixture.state.audioFormat='DSD128'; Monitor.refresh()")
        sweep(200, '0', 80, 135)
        expect(ui('#peqLink')).to_contain_text('Check bypass')
        expect(ui('.meta')).to_contain_text('48 kHz ref.')
        page.evaluate("fixture.state.audioFormat='PCM 8 kHz'; Monitor.refresh()")
        expect(ui('.meta')).to_contain_text('8 kHz')
        page.evaluate("fixture.state.audioFormat='PCM 44.1 kHz 96 kHz'; Monitor.refresh()")
        expect(ui('.meta')).to_contain_text('48 kHz ref.')
        assert not errors, errors
        assert page.evaluate("fixture.reads.every(r=>['state','counter','peq'].includes(r.kind))")
        print(f'PASS  {width}×{height} dashboard, opt-in curve, label spacing, selection change, '
              'bad row, stale + recovery, volume limits, bypass, shortcuts, AI model correction, Back')
    finally:
        context.close()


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
            check_saved_editor(browser)
            for size in [(320, 680), (390, 844), (430, 932), (844, 390)]:
                check_dashboard(browser, *size, args.shots)
        finally:
            browser.close()
