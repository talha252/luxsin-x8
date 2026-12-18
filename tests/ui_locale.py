"""Offline English/Turkish regression checks with the synthetic Android bridges."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from ui_monitor import START, FAKE, check_width
from ui_soundware import BRIDGE


def run(browser, width, height, shots):
    context = browser.new_context(offline=True, is_mobile=True, has_touch=True,
                                  viewport={"width": width, "height": height})
    page = context.new_page()
    page.set_default_timeout(3500)
    page.add_init_script(FAKE + BRIDGE)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    el = page.locator

    def language(code):
        assert page.evaluate("code => X8Locale.set(code)", code) == code
        assert page.evaluate("X8Locale.get()") == code
        expect(el('html')).to_have_attribute('lang', code)

    def capture(name):
        check_width(page, name)
        if shots:
            page.screenshot(path=shots / f'locale-{width}-{name}.png')

    try:
        page.goto(START)
        expect(el('#connect')).to_have_text('Connect')
        el('#quickLanguage').click()
        expect(el('#connect')).to_have_text('Bağlan')
        expect(el('#quickLanguage')).to_have_attribute('aria-label', 'English')
        assert page.evaluate("JSON.parse(fixture.library).lang") == 'tr'
        el('#quickLanguage').click()
        expect(el('#connect')).to_have_text('Connect')
        assert page.evaluate("JSON.parse(fixture.library).lang") == 'en'
        # The library renders its own bilingual strings.
        original = el('#listeningHub').inner_html()
        language('tr')
        assert el('#listeningHub').inner_html() == original
        expect(el('#connect')).to_have_text('Bağlan')
        expect(el('#status')).to_have_attribute('aria-label', 'Bağlantı ayarları')
        expect(el('#host')).to_have_value('192.168.1.100')
        capture('welcome')
        # Repeated language changes must leave input values and protocol text intact.
        el('#openStudio').click()
        expect(el('#localMode')).to_have_text('Yerel model')
        expect(el('#wish')).to_have_value('Daha net vokaller ve daha az bas')
        expect(el('#localMode')).to_have_attribute('aria-pressed','true')
        expect(el('#copyWish')).to_be_hidden()
        expect(el('#chatMode')).to_have_text('Asistan (isteğe bağlı)')
        expect(el('#wish')).to_have_attribute('placeholder', 'Nasıl bir ses istediğinizi yazın')
        el('#examples button').first.click()
        expect(el('#wish')).to_have_value('Clearer vocals')
        el('#wish').fill('More warmth')
        el('#chatMode').click()
        el('#copyWish').click()
        prompt = page.evaluate('fixture.design')
        assert 'My request: More warmth' in prompt
        el('#aiReply').fill('X8EQ1 t5 2 vocal_up bass_down')
        el('#previewReply').click()
        expect(el('#aiGoals')).to_contain_text('Net vokaller')
        expect(el('#aiGraph svg')).to_have_attribute('aria-label', 'Tahmini frekans yanıtı. İncelemek için sürükleyin veya aşağıya bir frekans girin.')
        expect(el('#copyBatch')).to_be_hidden()
        el('#exportDetails summary').click()
        el('#copyBatch').click()
        batch = page.evaluate('fixture.design')
        assert batch.startswith('Preamp:-5dB') and len(batch.splitlines()) == 11
        el('#versionName').fill('Overview')
        el('#versionNote').fill('More warmth')
        for code in ['en','tr','tr','en','tr']:
            language(code)
            expect(el('#versionName')).to_have_value('Overview')
            expect(el('#versionNote')).to_have_value('More warmth')
            expect(el('#aiReply')).to_have_value('X8EQ1 t5 2 vocal_up bass_down')
            assert el('#aiBatch').text_content() == batch
            assert el('#requestBody').text_content() == prompt
        el('#studioBack').click()
        el('#more').click()
        expect(el('#specBody')).to_contain_text('Üretici verileri')
        capture('lyd5')
        el('#gearT5').click()
        expect(el('#specBody')).to_contain_text('Empedans')
        capture('t5')
        el('#updatesTab').click()
        expect(el('#feedSetup')).to_contain_text('anahtar')
        expect(el('#updates .history strong').first).to_have_text('0.23.2 · Ana ekran düğmesi')
        expect(el('#updates .history p').first).to_contain_text('widget')
        expect(el('#updates .history strong').nth(1)).to_have_text('0.23.1 · Doğrudan EQ')
        expect(el('#updates .history p').nth(1)).to_contain_text('tek ekrana')
        expect(el('#updates .history strong').nth(2)).to_have_text('0.23.0 · Ses işleme ve ayarlar')
        expect(el('#updates .history p').nth(2)).to_contain_text('Ses işleme')
        expect(el('#updates .history strong').nth(3)).to_have_text('0.22.0 · X8’imi hatırla')
        expect(el('#updates .history p').nth(3)).to_contain_text('adresi kaydeder')
        expect(el('#updates .history strong').nth(4)).to_have_text('0.21.0 · Canlı EQ')
        expect(el('#updates .history p').nth(4)).to_contain_text('Canlı A/B')
        expect(el('#updates .history strong').nth(5)).to_have_text('0.20.0 · X8 ayarları')
        expect(el('#updates .history p').nth(5)).to_contain_text('Ayarlar')
        expect(el('#updates .history strong').nth(6)).to_have_text('0.19.0 · Dinleme modları')
        expect(el('#updates .history p').nth(6)).to_contain_text('Modlar')
        expect(el('#updates .history strong').nth(7)).to_have_text('0.18.1 · Ses düğmesi')
        expect(el('#updates .history p').nth(7)).to_contain_text('kilit açmadan')
        expect(el('#updates .history strong').nth(8)).to_have_text('0.18.0 · Dinleme kontrolleri')
        expect(el('#updates .history p').nth(8)).to_contain_text('kilit ekranı')
        expect(el('#updates .history strong').nth(9)).to_have_text('0.17.3 · Ses ve EQ')
        expect(el('#updates .history p').nth(9)).to_contain_text('başlangıç ayarını')
        expect(el('#updates .history strong').nth(10)).to_have_text('0.17.2 · Dinleme profilleri')
        expect(el('#updates .history p').nth(10)).to_contain_text('Konuşma, Stadyum veya Müzik')
        expect(el('#updates .history p').nth(11)).to_contain_text('tek bildirim')
        capture('updates')
        page.evaluate("""() => {
          Object.assign(feed,{configured:1,auto:1,scheduled:1,result:'current',published:'0.17.0',success:1797541200000,checked:1797541200000});
          dispatchEvent(new Event('focus'));
        }""")
        expect(el('#autoHint')).to_contain_text('Her açılışta')
        expect(el('#autoHint')).to_contain_text('15 dakikada bir')
        expect(el('#feedSuccess span')).to_have_text('Son başarılı kontrol')
        expect(el('#publishedLabel')).to_have_text('GitHub’da')
        expect(el('[data-feed=notifications]')).to_have_text('Sessiz bildirimlere izin ver')
        expect(el('#feedTag')).to_have_text('Kurulumu tamamla')
        expect(el('#jobHint')).to_contain_text('kotasız')
        expect(el('[data-feed=permission]')).to_have_text('Android’de yüklemeye izin ver')
        capture('permission')
        page.evaluate("""() => {
          Object.assign(feed,{ready:'0.17.1',published:'0.17.1',allowed:1,busy:1,installing:1,sha:'a'.repeat(64),size:1024,
            notes:'Overview',result:'ready'});
          dispatchEvent(new Event('focus'));
        }""")
        expect(el('#feedTag')).to_have_text('Yükleniyor…')
        expect(el('#feedStatus')).to_contain_text('Onay isteyebilir')
        page.evaluate("""() => {
          Object.assign(feed,{busy:0,installing:0});
          dispatchEvent(new Event('focus'));
        }""")
        expect(el('#releaseNotes')).to_have_text('Overview')
        expect(el('#feedStatus')).to_contain_text('doğrulanmış', ignore_case=True)
        expect(el('[data-feed=install]')).to_have_text('Güncellemeyi yükle')
        language('en')
        expect(el('[data-feed=install]')).to_have_text('Install update')
        expect(el('#readyCard')).to_contain_text('Overview')
        language('tr')
        el('#toolsDone').click()
        el('#host').fill('bad')
        el('#connect').click()
        expect(el('#error')).to_contain_text('Yerel bir IPv4')
        el('#host').fill('192.168.1.100')
        page.evaluate("""() => {
          fixture.state.audioFormat='Overview';
          fixture.presets[0].name='Activity';
          fixture.presets[1].name='Overview';
        }""")
        el('#connect').click()
        expect(el('#status')).to_contain_text('Canlı')
        el('#loadCurve').click()
        expect(el('.presetId strong')).to_have_text('Activity')
        expect(el('.formatLine strong')).to_have_text('Overview')
        expect(el('#quickCompare')).to_have_text('EQ karşılaştır')
        capture('dashboard')
        el('#peqLink').click()
        expect(el('#pick option').first).to_have_text('Activity · X8’de seçili')
        expect(el('#pick option').last).to_have_text('Overview')
        el('#compareTab').click()
        expect(el('#referencePreset option').first).to_have_text('İzle · 1 · Activity')
        expect(el('.key')).to_contain_text('Activity')
        el('#referencePreset').select_option('1')
        expect(el('#refError')).to_contain_text('Referans kullanılamıyor')
        el('#referencePreset').select_option('auto')
        capture('compare')
        el('[data-tab=events]').click()
        el('#runCheck').click()
        expect(el('#checkTag')).to_have_text('İncele')
        expect(el('#checkRows')).to_contain_text('1 okunamadı')
        el('#copyReport').click()
        assert 'syncPeq ok' in page.evaluate('fixture.copy')
        capture('events')
        language('en')
        expect(el('#checkTag')).to_have_text('Review')
        expect(el('#runCheck')).to_have_text('Run again')
        expect(el('#checkRows')).to_contain_text('1 unreadable')
        language('tr')
        el('#status').click()
        expect(el('#detail')).to_contain_text('Son durum')
        el('#stop').click()
        expect(el('#welcome')).to_be_visible()
        el('#demo').click()
        expect(el('#banner')).to_contain_text('Örnek veriler')
        expect(el('.presetId strong')).to_have_text('Studio contour')
        language('en')
        expect(el('#banner')).to_contain_text('Sample data')
        assert not page.evaluate('calls')
        assert not errors, errors
        print(f'PASS  {width}×{height} TR/EN switch, data integrity, AI, notes, diagnostics, updates, gear, EQ and demo')
    finally:
        context.close()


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
            for w,h in [(320,680),(390,844),(430,932)]:
                run(browser,w,h,args.shots)
        finally:
            browser.close()
