"""Quick processing icons, detailed readouts and timings using simulated X8 status."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from ui_compact import check_dashboard
from ui_monitor import START, FAKE


TIMING = """
const f=fixture;
f.timing=JSON.stringify({count:24,median:136,p95:188,preflight:40,write:49,confirm:46});
f.timings=0;X8.getVolumeTiming=()=>{f.timings++;return f.timing;};
f.commands=[];X8.stepVolume=X8.selectPeq=X8.enablePeq=X8.changeControl=()=>f.commands.push(1);
Object.assign(f.state,{dacGain:0,dacVolumeDirect:0,
 color_enable:1,color_bass_gain:22,color_mid_gain:1,color_treble_gain:22,
 loudness_enable:1,loudness_bass_gain:13,loudness_threshold_gain:-15,loudness_treble_gain:51,
 width_enable:1,width_value:70,crossfeed_enable:0,crossfeed_value:0,effect_enable:0,effect_value:6,
 scene_enable:0,scene_value:2,balance:0});
"""


def run(browser, width, height, lang, shots=None):
    p = browser.new_page(offline=True, is_mobile=True, has_touch=True,
                         viewport=dict(width=width, height=height))
    p.set_default_timeout(4000)
    p.add_init_script(FAKE + TIMING)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    q = p.locator
    timing, summary = q('#dialTiming'), q('#dspSummary')
    controls = q('#dashboard #overviewProcessing')
    details, sheet = q('#processingDetails'), q('#processingSheet')
    overview = sheet.locator('.audioCard')
    tr = lang == 'tr'

    def confirm_switches():
        expect(controls.locator('[data-quick-key]')).to_have_count(6)
        for key in ('peqEnable', 'color_enable', 'loudness_enable', 'width_enable',
                    'crossfeed_enable', 'effect_enable'):
            toggle = controls.locator(f'[data-quick-key="{key}"]')
            expect(toggle.locator('svg')).to_be_visible()
            value = p.evaluate('key=>fixture.state[key]',key)
            expect(toggle).to_have_attribute('aria-pressed', 'true' if value else 'false')

    def open_details():
        p.tap('#processingDetails')
        expect(sheet).to_be_visible()
        expect(overview).to_be_visible()
        expect(q('#processingClose')).to_be_in_viewport(ratio=.99)
        bad = sheet.evaluate("""sheet=>[sheet,...sheet.querySelectorAll('.audioCard,.audioCard *')]
            .filter(el=>el.getClientRects().length&&el.clientWidth&&el.scrollWidth>el.clientWidth+1)
            .map(el=>[el.id||el.className,el.clientWidth,el.scrollWidth])""")
        assert not bad,(width,height,lang,bad)

    def close_details():
        p.tap('#processingClose')
        expect(sheet).to_be_hidden()
        expect(details).to_be_in_viewport(ratio=.99)

    def fit(label):
        result = p.evaluate("""()=>{
          const doc=document.documentElement, bottom=tabs.getBoundingClientRect().top;
          const bad=[...document.querySelectorAll('.audioCard,.audioCard *,#eventChooser button')]
            .filter(el=>el.getClientRects().length&&el.clientWidth)
            .filter(el=>{
              const r=el.getBoundingClientRect();
              return el.scrollWidth>el.clientWidth+1||r.bottom>bottom+1||r.top<0||
                (el.tagName==='BUTTON'&&r.height<44);
            }).map(el=>[el.className,el.textContent.slice(0,25)]);
          return [doc.scrollHeight-innerHeight,doc.scrollWidth-innerWidth,scrollY,bad];
        }""")
        assert max(result[:2]) <= 1 and result[2:] == [0, []], (label, width, height, lang, result)

    def audio():
        p.click('[data-tab=events]')
        p.click('[data-event-view=audio]')
        expect(q('[data-event-view=audio]')).to_have_text('Ses' if tr else 'Audio')

    try:
        p.goto(START)
        p.evaluate('lang=>X8Locale.set(lang)', lang)
        p.click('#connect')
        expect(q('#volumeDial')).to_be_visible()
        # Opening details is read-only and leaves the entire dial in place.
        expect(controls).to_be_visible()
        expect(details).to_be_in_viewport(ratio=.99)
        check_dashboard(p, (lang, 'overview'))
        confirm_switches()
        fit('overview')
        if shots:
            p.screenshot(path=shots / f'overview-processing-{width}-{height}-{lang}.png')
        open_details()
        # Same readings as the reference image, with device-specific formatting.
        expect(overview.locator('h3')).to_have_text('Ses işleme' if tr else 'Processing')
        expect(overview.locator('.chip')).to_have_text('PEQ Açık' if tr else 'PEQ On')
        expect(overview.locator('.audioBand .bandOn')).to_have_text(['Açık' if tr else 'On'] * 2)
        gains = ['+2.2 dB', '+0.1 dB', '+2.2 dB', '+1.3 dB', '−15', '+5.1 dB']
        expect(overview.locator('.audioBand .row:not(:first-child) b')).to_have_text(
            [g.replace('.', ',') if tr else g for g in gains])
        expect(overview.locator('.audioUnits span')).to_have_text(
            ['Eşik · ham değer', 'Denge 0 dB'] if tr else ['Threshold · raw', 'Balance 0 dB'])
        expect(overview.locator('.audioFX b')).to_have_text(['70'] + ['Kapalı' if tr else 'Off'] * 3)
        expect(q('#dialTiming')).to_have_count(0)
        if shots:
            p.screenshot(path=shots / f'processing-details-{width}-{height}-{lang}.png')
        # DSP-only updates must repaint the readings, preserve the dial and
        # leave preset controls in place even with an unchanged counter.
        p.evaluate("""()=>{
          fixture.dial=document.getElementById('volumeDial');
          fixture.preset=document.getElementById('peqLink');
          Object.assign(fixture.state,{color_bass_gain:25,color_mid_gain:-5,color_treble_gain:10,
            loudness_enable:0,loudness_bass_gain:40,loudness_treble_gain:25,
            width_value:100,effect_enable:1,scene_enable:1});
          Monitor.refresh();
        }""")
        expect(overview).to_contain_text('+2,5 dB' if tr else '+2.5 dB')
        expect(overview.locator('.audioFX b')).to_have_text(['100', 'Kapalı' if tr else 'Off', '6', '2'])
        overview_html = overview.inner_html()
        close_details()
        confirm_switches()
        assert p.evaluate('fixture.dial===volumeDial && fixture.preset===peqLink')
        assert p.evaluate("fixture.reads.every(r=>r.kind==='state'||r.kind==='counter')")
        check_dashboard(p, (lang, 'DSP update'))
        p.evaluate('x8Lifecycle(false)')
        expect(controls.locator('[data-quick-key]:disabled')).to_have_count(6)
        check_dashboard(p, (lang, 'paused'))
        p.evaluate('x8Lifecycle(true)')
        expect(q('#dashboard.old')).to_have_count(0)
        confirm_switches()
        check_dashboard(p, (lang, 'resumed'))
        open_details()
        assert overview.inner_html() == overview_html
        assert p.evaluate('window.x8Back()')
        expect(sheet).to_be_hidden()
        assert p.evaluate('fixture.timings') == 0
        audio()
        assert summary.inner_html() == overview_html
        expect(timing).to_contain_text('24 adım' if tr else '24 steps')
        expect(timing.locator('.audioTotals b')).to_have_text(['136 ms', '188 ms'])
        expect(timing.locator('.audioStages b')).to_have_text(['40 ms', '49 ms', '46 ms'])
        expect(summary).to_contain_text('PEQ Açık' if tr else 'PEQ On')
        expect(summary).to_contain_text('+2,5 dB' if tr else '+2.5 dB')
        expect(summary.locator('.audioBand').last.locator('.row b').nth(2)).to_have_text('−15')
        expect(summary.locator('.audioFX b')).to_have_text(['100', 'Kapalı' if tr else 'Off', '6', '2'])
        fit('timings')
        if shots:
            p.screenshot(path=shots / f'processing-{width}-{height}-{lang}.png')

        p.evaluate("""()=>{
          Object.assign(fixture.state,{dsp_enable:0,color_enable:0,loudness_enable:1,
            color_bass_gain:-100,loudness_threshold_gain:-40,balance:-150,scene_value:4294967295});
          fixture.timing=JSON.stringify({count:0});
          fixture.state.msgCount++;
          Monitor.refresh();
        }""")
        expect(summary.locator('.chip')).to_contain_text('Bypass' if tr else 'bypass')
        expect(summary).to_contain_text('−15 dB')
        expect(summary).to_contain_text('−40')
        expect(timing.locator('.audioEmpty')).to_be_visible()
        fit('bypass')
        p.evaluate("""()=>{
          const a=fixture.state;
          for(const key of Object.keys(a))if(/^(color_|loudness_|width_|crossfeed_|scene_|effect_|peqEnable|balance)/.test(key))delete a[key];
          a.dsp_enable=1;
          a.msgCount++;
          fixture.timing='{"count":2,"median":"<i>unexpected</i>"}';
          Monitor.refresh();
        }""")
        expect(summary.locator('.chip')).to_have_text('PEQ —')
        expect(summary.locator('.audioFX b')).to_have_text(['—'] * 4)
        assert 'unexpected' not in timing.inner_text()
        fit('unknown')
        p.evaluate("""()=>{
          fixture.timing=JSON.stringify({count:64,median:145,p95:320,preflight:41,write:50,confirm:52});
          x8Lifecycle(false);
        }""")
        expect(summary.locator('.audioEmpty')).to_be_visible()
        expect(summary.locator('.audioBands')).to_have_count(0)
        fit('paused')
        p.evaluate('x8Lifecycle(true)')
        expect(summary.locator('.audioBands')).to_be_visible()

        p.click('#status')
        p.click('#stop')
        p.click('#demo')
        expect(controls).to_be_visible()
        check_dashboard(p, (lang, 'demo'))
        open_details()
        expect(overview.locator('.audioBands')).to_be_visible()
        close_details()
        before = p.evaluate('fixture.timings')
        audio()
        expect(timing.locator('.audioEmpty')).to_be_visible()
        assert p.evaluate('fixture.timings') == before
        assert p.evaluate('fixture.commands') == []
        fit('demo')
        assert not errors, errors
        print('PASS', width, height, lang, 'Overview switches, details, timings, stale status and demo isolation', flush=True)
    finally:
        p.close()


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
            for size in [(390, 844), (320, 568), (568, 320), (844, 390), (640, 360), (412, 732)]:
                for language in ('en', 'tr'):
                    run(browser, *size, language, args.shots)
        finally:
            browser.close()
