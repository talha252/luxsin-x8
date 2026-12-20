"""Switch between phone playback and the microphone with simulated Android bridges."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_monitor import FAKE, START
from ui_visualizer import AUDIO


def run(browser, lang, width, height):
    page = browser.new_page(offline=True, is_mobile=True, has_touch=True,
                            viewport=dict(width=width, height=height))
    page.set_default_timeout(6500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script(FAKE + AUDIO + """
    window.micStarts=0;
    window.X8Mic={
      start(){micStarts++;return false;},
      stop(){},
      state(){throw new Error('Mic polled without starting');}
    };
    """)
    try:
        page.goto(START)
        page.evaluate("lang=>X8Locale.set(lang)", lang)
        page.tap('#demo')
        expect(page.locator('#volumeDial')).to_be_visible()
        for selector in ('#openVis', '#openRack', '#more'):
            assert page.locator(selector).evaluate("""el => {
              const r=el.getBoundingClientRect();
              return r.width>=44 && r.height>=44 && r.right<=innerWidth &&
                el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
            }"""), (selector, width, lang)
        page.tap('#openVis')
        page.tap('#visStart')
        page.tap('#visStart')
        page.evaluate("player.status='running'")
        expect(page.locator('#visDbL')).to_have_text('−20.2')
        page.tap('#visRack')
        expect(page.locator('#visualizer')).to_be_hidden()
        expect(page.locator('#rkState')).to_have_text('Demo')
        assert page.evaluate("player.status==='stopped' && !micStarts && document.querySelector('main').inert")
        page.tap('#rkInfo')
        assert page.evaluate('x8Back() && X8Rack.isOpen()')
        assert page.evaluate('x8Back() && !X8Rack.isOpen()')
        assert page.evaluate("!document.querySelector('main').inert && !micStarts")
        page.tap('#more')
        for selector in ('#specTab', '#unitsTab', '#updatesTab', '#toolsDone'):
            expect(page.locator(selector+' svg')).to_be_visible()
        page.tap('#toolsDone')
        page.tap('#openRack')
        expect(page.locator('#rkTitle')).to_have_text('Ses paneli' if lang=='tr' else 'Audio rack')
        page.tap('#rkBack')
        assert page.evaluate("!micStarts && player.starts===1")
        assert not errors, errors
        print('PASS', lang, width, height, 'exclusive audio sources, icons, Back and no automatic recording')
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            for size in [(320, 640), (390, 844), (568, 320)]:
                for lang in ('en', 'tr'):
                    run(browser, lang, *size)
        finally:
            browser.close()
