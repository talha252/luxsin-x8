"""Exercise the injected lab translation against the actual offline simulator."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright


def run(browser):
    assets = Path(__file__).resolve().parents[1] / 'android' / 'assets'
    inject = (assets / 'lab-tr.js').read_text(encoding='utf-8')
    page = browser.new_page(offline=True, viewport={'width': 360, 'height': 760})
    page.set_default_timeout(3000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    ui = page.locator
    page.goto((assets / 'simulator.html').as_uri())
    expect(ui('#phase')).to_have_text('Running · A')
    state = """() => [JSON.stringify(localStorage), document.querySelector('#trace').textContent,
        ...Array.from(document.querySelectorAll('select'), s=>[s.value, s.selectedIndex]),
        document.querySelector('#route').textContent]"""
    initial = page.evaluate(state)
    page.evaluate(inject)
    page.evaluate(inject)
    expect(ui('#phase')).to_have_text('Çalışıyor · A')
    expect(ui('#gate')).to_have_text('SESSİZ')
    expect(ui('#minus')).to_have_attribute('aria-label', 'Seviyeyi düşür')
    assert page.evaluate(state) == initial
    ui('[data-page=boot]').click()
    ui('#runStartup').click()
    expect(ui('#result')).to_have_text('6 test de geçti · Yalnızca simülasyon')
    expect(ui('#checkList b')).to_have_text(['GEÇTİ'] * 6)
    ui('[data-page=scenes]').click()
    ui('#presets').get_by_text('Çifte arıza').click()
    expect(ui('#caseName')).to_contain_text('İki sürüm de açılamadı.')
    expect(ui('#trace')).to_contain_text('Excluded build A')
    expect(ui('#next')).to_have_text('RAM testi yap')
    ui('#next').click()
    expect(ui('#display')).to_be_visible()
    expect(ui('#ramStatus')).to_contain_text('Ekran sınanıyor')
    assert page.evaluate('JSON.stringify(localStorage)') == initial[0]
    page.reload()
    expect(ui('#phase')).to_have_text('Running · A')
    expect(ui('html')).to_have_attribute('lang','en')
    assert not errors, errors
    print('PASS  Offline lab TR controls, rehearsal, double failure, RAM display, raw trace, journal, EN reload')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            run(browser)
        finally:
            browser.close()
