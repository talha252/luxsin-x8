"""Offline Playwright regression suite for the Android monitor's packaged web UI.

Run with Python 3.10+, playwright and Chromium. An optional --chromium selects a
local browser executable. All data is synthetic. No emulator or X8 is contacted.
"""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ASSETS = Path(__file__).resolve().parents[1] / "android" / "assets"
START = (ASSETS / "index.html").as_uri()
FAKE = """
(() => {
    const s = window.fixture = {
      host: '192.168.1.100', reads: [], saved: [], lab: 0, fail: '',
      state: {version: 31, device:'Luxsin-X8', input:1, output:0, screenLight:1,
          peqSelect:0, peqEnable:1, dsp_enable:1, audio_enable:1,
          audioFormat:'PCM 96 kHz', volume:75, uac_ver:0, msgCount:199},
      presets:[{name:'A <b data-probe="label">literal</b> & other text', preamp:-1,
        filters: [{type:4,fc:500,gain:-3,q:0.71}]},{name:'Preset 1 · unreadable',invalid:1}]
    };
    window.X8Files = {
      load(){return s.library||'';},
      save(raw){if(s.full)return false;s.library=raw;return true;},
      exportBackup(raw){s.backup=raw;},
      pick(kind){s.fileKind=kind;}
    };
    window.X8 = {
      getAddress() {return s.host;},
      saveAddress(host) {s.saved.push(host);return host===s.host;},
      stop(){},
      copyReport(text) {s.copy=text;return !s.blocked;},
      copyDesign(text) {s.design=text;return !s.blocked;},
      saveRecipe(k,v) {s[k]=v;return true;},
      getRecipe(k) {return s[k]||'';},
      openSimulator(){s.lab++;},
      read(host, kind, id) {
        s.reads.push({host,kind,id});
        const value = kind === 'state' ? s.state : kind === 'counter' ? s.state.msgCount :
          {peq:s.presets, msgCount:s.state.msgCount, peqSelect:s.state.peqSelect, peqEnable:s.state.peqEnable};
        const copy=JSON.parse(JSON.stringify(value)), fail=s.fail;
        setTimeout(()=>window.x8Reply(id,!fail,fail||copy),10);
      }
    };
})();
"""


class PhoneFixture:
    """Carry only mock native storage across fresh, offline WebView documents.

    Chromium can give a file URL a different sessionStorage bucket on reload.
    Capture the values actually saved by the simulated bridge before navigation.
    Recreate all other state, including the bridge, from scratch on each visit.
    """

    def __init__(self, page, bridge):
        self.page = page
        self.bridge = bridge
        self.session = page.context.new_cdp_session(page)
        self.session.send("Page.enable")
        self.script_id = None

    def open(self, url=None):
        saved = {}
        if self.script_id is not None:
            saved = self.page.evaluate("() => ({...sessionStorage})")
            self.session.send("Page.removeScriptToEvaluateOnNewDocument",
                              {"identifier": self.script_id})
        # Use one script so the snapshot is available before the bridge reads it.
        source = "sessionStorage.clear(); Object.assign(sessionStorage, " + json.dumps(saved) + ");\n"
        self.script_id = self.session.send("Page.addScriptToEvaluateOnNewDocument",
                                           {"source": source + self.bridge})["identifier"]
        if url is None:
            self.page.reload()
        else:
            self.page.goto(url)


def check_width(page, label):
    dims = page.evaluate("""() => [innerWidth,document.documentElement.scrollWidth]""")
    assert dims[1] <= dims[0] + 1, (label, dims)


def run_width(browser, width, height, shots):
    context = browser.new_context(offline=True, is_mobile=True, has_touch=True,
                                  viewport={"width": width, "height": height})
    page = context.new_page()
    page.set_default_timeout(4500)
    page.add_init_script(script=FAKE)
    errors, traversals, requests = [], [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.on("framenavigated", lambda frame: traversals.append(frame.url))
    page.on("request", lambda req: requests.append(req.url))
    ui = page.locator

    def capture(label):
        check_width(page, label)
        if shots:
            page.screenshot(path=shots / f"monitor-{width}-{label}.png", animations="disabled")

    def chart_path(flat=False):
        stroke = ui('svg.chart > path[fill="none"]')
        # A flat curve has a zero-height bounding box even with a nonzero stroke.
        expect(ui('svg.chart')).to_be_visible()
        expect(stroke).to_have_count(1)
        curve = stroke.get_attribute('d')
        assert curve.startswith('M') and 'NaN' not in curve and 'Infinity' not in curve
        coords = [tuple(map(float, pair.split())) for pair in curve[1:].split('L')]
        assert len(coords) > 100
        assert all(a[0] <= b[0] for a, b in zip(coords, coords[1:]))
        assert (len({point[1] for point in coords}) == 1) == flat
        return curve

    def disconnect():
        ui('#status').click()
        expect(ui('#sheet')).to_be_visible()
        ui('#stop').click()
        expect(ui('#welcome')).to_be_visible()
        expect(ui('#tabs')).to_be_hidden()
        assert page.evaluate("""() => {
            const v=Monitor.view();
            return !v.connected && !v.state && !v.peq && v.events.length===0;
        }""")

    try:
        page.goto(START)
        expect(ui('#host')).to_have_value('192.168.1.100')
        expect(ui('#connect')).to_be_enabled()
        assert not page.evaluate('fixture.reads.length')
        capture('welcome')
        ui('#openStudio').click()
        expect(ui('#localMode')).to_have_attribute('aria-pressed','true')
        expect(ui('#chatMode')).to_have_attribute('aria-pressed','false')
        expect(ui('#copyWish')).to_be_hidden()
        expect(ui('#aiReply')).to_be_hidden()
        capture('ai')
        ui('#predict').click()
        expect(ui('#aiResult')).to_be_visible()
        expect(ui('#setupEQ')).to_be_hidden()
        expect(ui('#copyBatch')).to_be_hidden()
        assert not page.evaluate('fixture.design')
        ui('#chatMode').click()
        ui('#copyWish').click()
        prompt=page.evaluate("fixture.design")
        assert 'x8_design_eq' in prompt and 'X8EQ1 t5 2' in prompt and '192.168.' not in prompt
        ui('#aiReply').fill('X8EQ1 lyd5 2 vocal_up')
        ui('#previewReply').click()
        expect(ui('#aiError')).to_contain_text('different device')
        ui('#aiReply').fill('X8EQ1 t5 2 vocal_up <b data-probe="label">')
        ui('#previewReply').click()
        expect(ui('#aiResult')).to_be_hidden()
        assert not ui('[data-probe]').count()
        ui('#tryReply').click()
        ui('#previewReply').click()
        expect(ui('#aiStats')).to_contain_text('-5 dB')
        expect(ui('#aiGoals')).to_contain_text('Less bass masking')
        expect(ui('#compareAI')).to_be_hidden()
        capture('ai-preview')
        ui('#exportDetails summary').click()
        ui('#copyBatch').click()
        assert len(page.evaluate("fixture.design").splitlines())==11
        ui('#saveDraft').click()
        assert page.evaluate("JSON.parse(fixture.library).data.t5.versions[0].recipe")=='X8EQ1 t5 2 vocal_up bass_down'
        ui('#adjust [data-scale="1"]').click()
        expect(ui('#aiSource')).to_contain_text('Adjusted')
        ui('#localMode').click()
        ui('#aiLyd').click()
        expect(ui('#restoreDraft')).to_be_hidden()
        ui('#wish').fill('Daha net vokal, daha az bas')
        ui('#predict').click()
        expect(ui('#aiGoals')).to_contain_text('Clearer vocals')
        expect(ui('#draftTitle')).to_contain_text('LYD 5')
        ui('#wish').fill('turn the sound up to maximum')
        expect(ui('#aiResult')).to_be_hidden()
        ui('#predict').click()
        expect(ui('#aiResult')).to_be_hidden()
        ui('#aiT5').click()
        ui('#restoreDraft').click()
        expect(ui('#aiStats')).to_contain_text('-5 dB')
        ui('#studioBack').click()
        assert not page.evaluate('fixture.reads.length')
        ui('#openLab').click()
        assert page.evaluate('fixture.lab') == 1
        ui('#demo').click()
        expect(ui('#status')).to_contain_text('Demo')
        expect(ui('#dashboard')).to_contain_text('Headphones')
        expect(ui('#banner')).to_contain_text('Sample data')
        capture('demo')
        ui('#peqLink').click()
        studio = chart_path()
        expect(ui('tbody tr')).to_have_count(4)
        expect(ui('#reference')).to_have_count(0)
        expect(ui('#probe')).to_have_value('1000')
        ui('#eqMore').tap()
        ui('#probe').fill('2650')
        expect(ui('#sample')).to_have_text('-0.44 dB')
        original = ui('#sample').inner_text()
        ui('#eqMore').tap()
        capture('eq')
        ui('#pick').tap()
        ui('[data-eq-slot="1"]').tap()
        expect(ui('#probe')).to_have_value('2650')
        expect(ui('#refSample')).to_have_text(original)
        expect(ui('#reference')).to_be_visible()
        expect(ui('.comparison')).to_contain_text('Studio contour')
        ui('#eqMore').tap()
        ui('#probe').fill('1117')
        expect(ui('#sample')).to_have_text('+3.00 dB')  # 2.99708686 dB at the demo's 96 kHz rate
        expect(ui('.clipFlag')).to_contain_text('Clipping risk')
        ui('#eqMore').tap()
        expect(ui('tbody tr')).to_have_count(2)
        assert chart_path() != studio
        capture('overlap')
        ui('svg.chart').click(position={'x':1,'y':12})
        expect(ui('#probe')).to_have_value('20')
        ui('#pick').tap()
        ui('[data-eq-slot="2"]').tap()
        expect(ui('#sample')).to_have_text('0.00 dB')
        expect(ui('tbody tr')).to_have_count(0)
        chart_path(flat=True)
        ui('#compareTab').click()
        expect(ui('#localPreset option')).to_have_count(6)
        expect(ui('#referencePreset')).to_have_value('auto')
        expect(ui('.key')).to_contain_text('Studio contour')
        for i in range(6):
            ui('#localPreset').select_option(str(i))
            chart_path()
            expect(ui('#reference')).to_have_count(1)
        ui('#localPreset').select_option('0')
        ui('[data-hz="2400"]').click()
        expect(ui('#probe')).to_have_value('2400')
        expect(ui('#sample')).to_have_text('+3.36 dB')
        page.evaluate("scrollTo(0,0)")
        capture('vs-demo')
        ui('#probe').fill('13')
        expect(ui('#delta')).to_have_text('—')
        ui('#probe').fill('2400')
        ui('#referencePreset').select_option('2')
        expect(ui('#delta')).to_have_text('+3.36 dB')
        ui('#withTrim').click()
        expect(ui('#delta')).to_have_text('-1.64 dB')
        ui('#filtersOnly').click()
        ui('#localPreset').select_option('3')
        ui('[data-hz="160"]').click()
        expect(ui('#delta')).to_have_text('-1.49 dB')
        ui('#referencePreset').select_option('auto')
        expect(ui('.key')).to_contain_text('Studio contour')
        capture('vs-lyd5')
        ui('[data-tab=events]').click()
        expect(ui('#events')).to_contain_text('Demo fixture')
        expect(ui('#check')).to_be_hidden()
        ui('#navLab').click()
        assert page.evaluate('fixture.lab') == 2
        disconnect()
        assert page.evaluate('!fixture.reads.length && !fixture.saved.length')
        ui('#host').fill('bad')
        ui('#connect').click()
        expect(ui('#error')).to_contain_text('IPv4')
        assert not page.evaluate('fixture.reads.length')
        ui('#host').fill('192.168.1.100')
        page.evaluate("fixture.fail='invalid_data'")
        ui('#connect').click()
        expect(ui('#failedCheck #copyReport')).to_be_visible()
        ui('#copyReport').click()
        assert 'syncData invalid_data' in page.evaluate('fixture.copy')
        assert '192.168' not in page.evaluate('fixture.copy')
        page.evaluate("fixture.fail='';fixture.copy=''")
        ui('#connect').click()
        expect(ui('#status')).to_contain_text('Live')
        expect(ui('#dashboard')).to_contain_text('XLR')
        expect(ui('#dashboard')).to_contain_text('USB-C')
        assert page.evaluate('fixture.reads[0].kind') == 'state'
        assert not page.evaluate("fixture.reads.some(r=>r.kind==='peq')")
        capture('fixture')
        ui('[data-tab=equalizer]').click()
        ui('[data-tab=studio]').click()
        ui('#restoreDraft').click()
        expect(ui('#setupEQ')).to_have_text('Apply on X8')
        expect(ui('#setupEQ')).to_be_in_viewport(ratio=1)
        expect(ui('#copyBatch')).to_be_hidden()
        ui('#compareAI').click()
        expect(ui('#localPreset')).to_have_value('6')
        expect(ui('#reference')).to_have_count(1)
        expect(ui('#equalizer')).to_contain_text('T5 · AI EQ')
        expect(ui('svg.chart')).to_have_count(1)
        ui('#localPreset').select_option('0')
        ui('#bankTab').click()
        ui('[data-tab=events]').click()
        expect(ui('#events')).to_contain_text('199')
        page.evaluate('fixture.state.msgCount++; fixture.state.screenLight=2;')
        expect(ui('#events')).to_contain_text('Brightness')
        capture('activity')
        ui('#runCheck').click()
        expect(ui('#checkTag')).to_have_text('Review')
        expect(ui('#checkRows')).to_contain_text('1 unreadable')
        assert page.evaluate("fixture.copy===''")
        capture('diagnostics')
        ui('#copyReport').click()
        expect(ui('#copyMessage')).to_contain_text('Copied')
        report=page.evaluate('fixture.copy')
        assert all(x in report for x in ['syncData ok','msgCount ok','syncPeq ok','Presets 2 | Unreadable 1'])
        assert not any(x in report for x in ['192.168','data-probe','literal','96 kHz','Volume'])
        page.evaluate("fixture.blocked=true")
        ui('#copyReport').click()
        expect(ui('#manualCopy')).to_have_text(report)
        page.evaluate("fixture.blocked=false;fixture.presets.pop()")
        ui('#runCheck').click()
        expect(ui('#checkTag')).to_have_text('Passed')
        expect(ui('#manualCopy')).to_be_hidden()
        capture('pass')
        page.evaluate("fixture.presets.push({name:'Preset 1 · unreadable',invalid:1})")
        ui('[data-tab=equalizer]').click()
        expect(ui('#check')).to_be_hidden()
        expect(ui('#pick')).to_be_visible()
        expect(ui('#eqPresetName')).to_contain_text('<b data-probe=')
        chart_path()
        assert not ui('[data-probe]').count()
        check_width(page,'literal preset')
        # A stale list must close before the row under a finger can be reused.
        ui('#pick').tap()
        expect(ui('#eqChooser svg.bankThumb')).to_have_count(1)
        assert not ui('[data-probe]').count()
        page.evaluate("fixture.state.peqSelect=1; fixture.state.msgCount++; Monitor.refresh()")
        expect(ui('#eqChooser')).to_be_hidden()
        expect(ui('#editPicked')).to_be_disabled()
        ui('#pick').tap()
        ui('[data-eq-slot="0"]').tap()
        # The target has a valid curve even though the selected row does not.
        chart_path()
        expect(ui('#reference')).to_have_count(0)
        expect(ui('#peekSelection')).to_contain_text('unreadable')
        expect(ui('.bankStatus')).to_have_text('Preview only')
        expect(ui('#selectOnX8')).to_be_visible()
        expect(ui('#equalizer')).not_to_contain_text('cannot be modeled')
        ui('#cancelChoice').tap()
        expect(ui('#editPicked')).to_be_disabled()
        page.evaluate("fixture.state.peqSelect=0; fixture.state.msgCount++; Monitor.refresh()")
        expect(ui('#editPicked')).to_be_enabled()
        ui('#pick').tap()
        ui('[data-eq-slot="1"]').tap()
        expect(ui('#equalizer')).to_contain_text('could not be decoded')
        expect(ui('svg.chart')).to_have_count(0)
        ui('#pick').tap()
        ui('[data-eq-slot="0"]').tap()
        chart_path()
        ui('#compareTab').click()
        expect(ui('#localPreset')).to_have_value('0')
        expect(ui('#referencePreset')).to_have_value('auto')
        expect(ui('.key')).to_contain_text('<b data-probe=')
        assert not ui('[data-probe]').count()
        ui('#referencePreset').select_option('1')
        expect(ui('#reference')).to_have_count(0)
        expect(ui('#delta')).to_have_count(0)
        expect(ui('#refError')).to_contain_text('unavailable')
        ui('#referencePreset').select_option('0')
        expect(ui('#reference')).to_have_count(1)
        page.evaluate("fixture.presets[0].preamp=-3")
        ui('#readEq').click()
        expect(ui('#refError')).to_contain_text('pinned preset changed')
        expect(ui('#reference')).to_have_count(0)
        ui('#referencePreset').select_option('auto')
        expect(ui('#reference')).to_have_count(1)
        page.evaluate('window.x8Lifecycle(false)')
        expect(ui('#reference')).to_have_count(0)
        expect(ui('#delta')).to_have_count(0)
        expect(ui('#refError')).to_contain_text('Offline')
        page.evaluate('window.x8Lifecycle(true)')
        expect(ui('#reference')).to_have_count(1)
        ui('#bankTab').click()
        ui('[data-tab=dashboard]').click()
        expect(ui('#dashboard')).to_contain_text('<b data-probe=')
        assert not ui('[data-probe]').count()
        page.evaluate("fixture.state.audioFormat='PCM 384 kHz'; fixture.state.msgCount++")
        expect(ui('#dashboard')).to_contain_text('Check bypass')
        page.evaluate("fixture.fail='offline'")
        expect(ui('#status')).to_contain_text('Stale')
        expect(ui('#banner')).to_contain_text('Last known state')
        expect(ui('#banner')).to_contain_text('Retrying automatically')
        capture('stale')
        # The banner's own Retry recovers without opening the connection sheet.
        page.evaluate("fixture.fail=''")
        ui('#bannerRetry').click()
        expect(ui('#status')).to_contain_text('Live')
        expect(ui('#bannerRetry')).to_have_count(0)
        page.evaluate("fixture.fail='offline'")
        expect(ui('#status')).to_contain_text('Stale')
        page.evaluate("fixture.fail='';fixture.state.output=2;fixture.state.msgCount++")
        ui('#status').click()
        ui('#retry').click()
        expect(ui('#status')).to_contain_text('Live')
        expect(ui('#dashboard')).to_contain_text('Headphones')
        page.evaluate("window.x8Lifecycle(false)")
        expect(ui('#status')).to_contain_text('Stale')
        page.evaluate("window.x8Lifecycle(true)")
        expect(ui('#status')).to_contain_text('Live')
        disconnect()
        reads = page.evaluate("fixture.reads")
        assert {r['kind'] for r in reads} == {'counter','state','peq'}
        assert {r['host'] for r in reads} == {'192.168.1.100'}
        assert len({r['id'] for r in reads}) == len(reads)
        assert traversals == [START] and page.url == START and len(context.pages)==1
        assert all(u.startswith(ASSETS.as_uri() + '/') for u in requests), requests
        assert not errors, errors
        print(f'PASS  {width}×{height} setup, demo, EQ cursor, six profiles, A/B, revised pins, unreadable preset, activity, stale, resume, '
              'escape, disconnect, lab handoff, read-only check, first failure, redacted copy, AI reply, invalid targets, '
              'draft save and recall, Turkish offline request, AI comparison, only local files')
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium,
                                    args=['--disable-dev-shm-usage'])
        print('Chromium', browser.version)
        try:
            for size in [(390,844), (320,680), (430,932)]:
                run_width(browser, *size, args.shots)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
