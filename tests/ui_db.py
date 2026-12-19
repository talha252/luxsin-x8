"""Check the dB dial against persisted phone settings and synthetic X8 changes."""
import argparse
from playwright.sync_api import expect, sync_playwright
from ui_monitor import PhoneFixture
from ui_level import FAKE, BRIDGES, START

SETUP = """
Object.assign(fixture.state,{volume:136,dacVolumeDirect:0,output:0,dacGain:0,peqEnable:0});
for (const name of ['ListeningProfile','SeatReference']) {
  X8['get'+name]=()=>sessionStorage.getItem(name)||'';
  X8['set'+name]=s=>{sessionStorage.setItem(name,s);return true;};
}
"""


def run(browser):
    p = browser.new_page(offline=True, is_mobile=True, has_touch=True,
                         viewport=dict(width=390, height=844))
    p.set_default_timeout(4200)
    phone = PhoneFixture(p, FAKE + BRIDGES + SETUP)
    errors = []
    p.on('pageerror', lambda err: errors.append(str(err)))
    face = p.locator('#volumeDial .dialFace')

    def connect():
        phone.open(START)
        p.tap('#connect')
        p.wait_for_function("()=>Monitor.view().live && !Monitor.view().busy")
        expect(face.locator('strong')).to_have_text('−32')
        expect(face.locator('small')).to_have_text('LYD 5')

    def change(**patch):
        p.evaluate("""patch=>{
            Object.assign(fixture.state,patch);fixture.state.msgCount++;Monitor.refresh();
        }""", patch)
        p.wait_for_function('()=>Monitor.view().state.msgCount===fixture.state.msgCount&&!Monitor.view().busy')

    def caption(s):
        expect(face.locator('span')).to_have_text(s)

    def close():
        p.tap('#levelClose')
        if p.locator('#toolsDone').is_visible():
            p.tap('#toolsDone')

    connect()
    caption('≈54 dB SPL')
    p.tap('#openLevel')
    expect(p.locator('#gain0')).to_have_attribute('aria-pressed', 'true')
    p.fill('#seatDist', '4')
    close()
    caption('≈52 dB SPL')
    connect()
    caption('≈52 dB SPL')
    p.tap('#openLevel')
    expect(p.locator('#seatDist')).to_have_value('4')
    change(output=2, dacGain=2)
    expect(face.locator('small')).to_have_text('T5')
    caption('High gain')
    expect(p.locator('#levelPhones')).to_be_visible()
    change(dacGain=0, volume=135)
    caption('Low gain')
    expect(face.locator('strong')).to_have_text('−32.5')
    change(output=0, volume=136)
    expect(p.locator('#levelSpeakers')).to_be_visible()
    close()
    caption('≈52 dB SPL')
    change(dacVolumeDirect=1)
    expect(face).not_to_contain_text('SPL')
    change(dacVolumeDirect=0)
    p.tap('#quickUnits')
    p.tap('#unitSetup')
    p.tap('#linkScale')
    p.tap('#lv2')
    p.fill('#seatDb', '67')
    p.check('#seatSave')
    p.tap('#seatUse')
    expect(p.locator('#seatClear')).to_be_visible()
    close()
    caption('≈67 dB SPL')
    assert p.evaluate('X8.getSeatReference().length>0 && !fixture.writes.length')
    connect()
    caption('≈67 dB SPL')
    change(volume=138)
    caption('≈68 dB SPL')
    change(input=2)
    expect(face).not_to_contain_text('68 dB SPL')
    change(input=1, volume=136)
    caption('≈67 dB SPL')
    p.tap('#openLevel')
    p.tap('#lv2')
    p.tap('#seatForget')
    close()
    caption('≈52 dB SPL')
    assert p.evaluate('!X8.getSeatReference() && !fixture.writes.length')
    connect()
    caption('≈52 dB SPL')
    assert not errors, errors
    p.close()
    print('PASS dB, route changes, saved settings, seat reference, invalidation and removal')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--chromium')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--no-sandbox'])
        run(browser)
        browser.close()
