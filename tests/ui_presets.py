"""Exercise six one-tap listening previews offline against the original recipe format."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_monitor import ASSETS, FAKE, START, check_width

RECIPES = {
    'lyd5': {
        'speech': 'X8EQ1 lyd5 2 bass_down warmth_down vocal_up',
        'stadium': 'X8EQ1 lyd5 2 punch_up warmth_up treble_up',
        'music': 'X8EQ1 lyd5 1 bass_down vocal_up',
    },
    't5': {
        'speech': 'X8EQ1 t5 2 bass_down vocal_up sibilance_down',
        'stadium': 'X8EQ1 t5 1 warmth_up treble_up',
        'music': 'X8EQ1 t5 1 bass_down vocal_up',
    },
}
NAMES = {
    'en': dict(speech='Speech', stadium='Stadium', music='Music'),
    'tr': dict(speech='Konuşma', stadium='Stadyum', music='Müzik'),
}
GUARD = """
fixture.writes = [];
fixture.state.peqEnable = 0;
X8.stepVolume = () => fixture.writes.push('volume');
X8.enablePeq = () => fixture.writes.push('peq');
"""


def check_presets(page, lang):
    """Playwright actions can scroll first, so check visibility before tapping."""
    check_width(page, 'preset picker')
    buttons = page.locator('#listeningPresets [data-preset]')
    expect(buttons).to_have_count(3)
    for key, name in NAMES[lang].items():
        button = page.locator(f'#listeningPresets [data-preset="{key}"]')
        expect(button).to_be_visible()
        expect(button).to_have_text(name)
        assert button.evaluate("""el => {
            const r=el.getBoundingClientRect(), tabs=document.querySelector('#tabs');
            const limit=tabs.hidden ? innerHeight : tabs.getBoundingClientRect().top;
            const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
            return r.top>=0 && r.bottom<=limit+1 && r.left>=0 && r.right<=innerWidth+1 &&
                el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1 &&
                el.contains(hit);
        }"""), (page.viewport_size, lang, key)


def run(browser, width, height, lang, shots):
    page = browser.new_page(offline=True, is_mobile=True, has_touch=True,
                            viewport=dict(width=width, height=height))
    page.set_default_timeout(4000)
    page.add_init_script(FAKE + GUARD)
    errors, requests = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda req: requests.append(req.url))
    el = page.locator

    def capture(label):
        check_width(page, label)
        if shots:
            page.screenshot(path=shots / f'presets-{width}-{lang}-{label}.png', animations='disabled')

    def batch(recipe):
        return page.evaluate('line => X8Designer.parse(line).batch', recipe)

    def compare(recipe):
        check_presets(page, lang)
        expect(el('#copyBatch')).to_be_hidden()
        expect(el('#editDraft')).to_have_text('Edit EQ' if lang=='en' else 'EQ düzenle')
        if page.evaluate('Monitor.view().demo'):
            expect(el('#setupEQ')).to_be_hidden()
        else:
            expect(el('#x8Actions button').first).to_have_text('Apply on X8' if lang=='en' else 'X8’e uygula')
            expect(el('#setupEQ')).to_be_enabled()
        assert page.evaluate("""() => {
            const max=document.querySelector('#tabs').getBoundingClientRect().top;
            const ids=['aiT5','aiLyd','adjust','saveDraft','editDraft','auditionAI','compareAI'];
            if(!Monitor.view().demo)ids.push('setupEQ');
            return ids.every(id=>{
                const button=document.getElementById(id),r=button.getBoundingClientRect();
                return r.height>0 && r.top>=0 && r.bottom<=max+1 &&
                       button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
            });
        }"""), (width, height, lang, 'preview controls below dock')
        el('#compareAI').click()
        expect(el('#localPreset')).to_have_value(str(page.evaluate('X8Profiles.length')))
        expect(el('#reference')).to_have_count(1)
        # Both fixtures report 96 kHz. Compare the draft in the default filters-only view.
        hz, expected = page.evaluate("""line => {
            const preset=X8Designer.parse(line).preset;
            const hz=preset.filters[0].fc;
            return [hz,X8EQ.response({...preset,preamp:0},96000).gainAt(hz)];
        }""", recipe)
        el('#probe').fill(str(hz))
        expect(el('#sample')).to_have_text(f'{expected:+.2f} dB')

    try:
        page.goto(START)
        page.evaluate('lang => X8Locale.set(lang)', lang)
        el('#openStudio').click()
        for device, model, mode in [('lyd5', '#aiLyd', '#chatMode'), ('t5', '#aiT5', '#localMode')]:
            el(mode).click()
            el(model).click()
            custom = 'A little less bass' if lang == 'en' else 'Biraz daha az bas'
            el('#wish').fill(custom)
            if mode == '#chatMode':
                el('#aiReply').fill(f'X8EQ1 {device} 1 punch_up')
            check_presets(page, lang)
            capture(device)
            for key, recipe in RECIPES[device].items():
                title = NAMES[lang][key]
                el(f'#listeningPresets [data-preset="{key}"]').tap()
                expect(el('#aiGraph svg.chart')).to_be_visible()
                expect(el('#versionName')).to_have_value(title)
                expect(el('#listeningPresets [aria-pressed="true"]')).to_have_text(title)
                expect(el('#compareAI')).to_be_hidden()
                expect(el('#aiError')).to_be_empty()
                recommended = recipe.split()[2]
                marker = el(f'#adjust [data-scale="{recommended}"] #startHere')
                expect(marker).to_have_text('Start here' if lang=='en' else 'Buradan başla')
                expect(marker).to_be_visible()
                expect(el('#aiNotice')).to_contain_text('Connect your X8' if lang=='en' else 'X8’e bağlanın')
                expect(el('#copyBatch')).to_be_hidden()
                expect(el('#setupEQ')).to_be_hidden()
                expect(el('#presetGuide')).to_be_hidden()
                expected_trim = batch(recipe).splitlines()[0].split(':')[1].replace('dB',' dB')
                expect(el('#guideTrim')).to_have_text(expected_trim)
                expect(el('#guideOutput')).to_have_text('LYD 5 · XLR' if device=='lyd5' else 'T5')
                if key=='music':
                    el('#presetMore').click()
                    expect(el('#presetGuide')).to_be_visible()
                    expect(el('#guideTip')).to_contain_text('Standard' if lang=='en' else 'Standart')
                    expect(el('#presetGuide')).to_contain_text('Manual preamp' if lang=='en' else 'Manuel ön kazanç')
                    expect(el('#presetGuide')).not_to_contain_text('Batch Edit')
                    expect(el('#copyBatch')).to_be_hidden()
                    capture(device+'-guide')
                    el('#presetMore').click()
                    expect(el('#presetGuide')).to_be_hidden()
                # The next preset should be reachable directly from the preview.
                check_presets(page, lang)
                if key == 'stadium':
                    capture(device + '-preview')
                    other = 't5' if device == 'lyd5' else 'lyd5'
                    el('#aiT5' if other == 't5' else '#aiLyd').tap()
                    assert el('#aiBatch').text_content() == batch(RECIPES[other][key])
                    el(model).tap()
                el('#presetMore').click()
                el('#exportDetails summary').click()
                expect(el('#exportDetails')).to_contain_text('Auto off' if lang=='en' else 'Auto seçeneğini kapalı')
                if key == 'speech':
                    page.evaluate('fixture.blocked=true')
                    el('#copyBatch').click()
                    expect(el('#aiBatch')).to_be_visible()
                    assert el('#aiBatch').text_content() == batch(recipe)
                    page.evaluate('fixture.blocked=false')
                el('#copyBatch').click()
                assert page.evaluate('fixture.design') == batch(recipe)
                el('#presetMore').click()
                expect(el('#copyBatch')).to_be_hidden()
                el('#saveDraft').click()
                saved = page.evaluate('d => JSON.parse(fixture.library).data[d].versions[0]', device)
                assert (saved['name'], saved['recipe']) == (title, recipe)
                # Adjusting a preview must not overwrite the saved version.
                el('#adjust [data-scale="3"]').click()
                parts = recipe.split()
                parts[2] = '3'
                assert el('#aiBatch').text_content() == batch(' '.join(parts))
                expect(marker).to_be_visible()
                expect(el('#adjust [aria-pressed=true]')).to_have_attribute('data-scale', '3')
                new_trim = batch(' '.join(parts)).splitlines()[0].split(':')[1].replace('dB', ' dB')
                expect(el('#guideTrim')).to_have_text(new_trim)
                expect(el('#aiStats')).to_contain_text(new_trim)
                el('#presetMore').click()
                expect(el('#copyBatch')).to_be_hidden()
                el('#exportDetails summary').click()
                el('#copyBatch').click()
                assert page.evaluate('fixture.design') == batch(' '.join(parts))
                el('#presetMore').click()
                assert page.evaluate('d => JSON.parse(fixture.library).data[d].versions[0]', device) == saved
            if mode == '#chatMode':
                assert page.evaluate('x8Back()')
            else:
                el('#editWish').click()
            expect(el(mode)).to_have_attribute('aria-pressed', 'true')
            expect(el('#startHere')).to_have_count(0)
            expect(el('#presetGuide')).to_be_hidden()
            expect(el('#wish')).to_have_value(custom)
            if mode == '#chatMode':
                expect(el('#aiReply')).to_have_value(f'X8EQ1 {device} 1 punch_up')
            el('#restoreDraft').click()
            assert el('#aiBatch').text_content() == batch(RECIPES[device]['music'])
            el('#editWish').click()

        # Switching language in custom mode must refresh even detached hints.
        page.evaluate('lang => X8Locale.set(lang)', 'en' if lang == 'tr' else 'tr')
        el('[data-preset="music"]').tap()
        expect(el('#startHere')).to_have_text('Start here' if lang == 'tr' else 'Buradan başla')
        el('#editWish').click()
        page.evaluate('lang => X8Locale.set(lang)', lang)
        el('#studioBack').click()
        el('#demo').click()
        el('[data-tab=equalizer]').click()
        el('[data-tab=studio]').click()
        el('#localMode').click()
        el('#aiLyd').click()
        check_presets(page, lang)
        el('[data-preset="stadium"]').tap()
        compare(RECIPES['lyd5']['stadium'])
        assert not page.evaluate('fixture.reads.length')
        el('#status').click()
        el('#stop').click()
        el('#connect').click()
        el('[data-tab=equalizer]').click()
        el('[data-tab=studio]').click()
        if not el('#chatMode').is_visible():
            el('#editWish').click()
        el('#chatMode').click()
        el('#aiT5').click()
        check_presets(page, lang)
        el('[data-preset="speech"]').tap()
        compare(RECIPES['t5']['speech'])
        expect(el('#enablePeq')).to_be_enabled()
        assert not page.evaluate('fixture.writes.length')
        assert all(url.startswith(ASSETS.as_uri() + '/') for url in requests), requests
        assert not errors, errors
        print(f'PASS  {width}×{height} {lang} six presets, preview, export, save, adjust, recall, demo and mock comparison, zero writes', flush=True)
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
            for w, h in [(320, 680), (360, 740), (390, 844), (412, 732), (430, 932), (844, 390)]:
                for language in ('en', 'tr'):
                    run(browser, w, h, language, args.shots)
        finally:
            browser.close()
