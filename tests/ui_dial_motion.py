"""Deterministic pointer traces on the real UI. No hardware, no queued acknowledgements."""
import argparse
import math
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from ui_monitor import START, FAKE
from ui_dial import BRIDGE


def measure(browser, url=START):
    p=browser.new_page(viewport={'width':390, 'height':844}, is_mobile=True, has_touch=True,offline=True)
    # Simulate successful readback between input samples. ui_dial.py separately holds responses.
    p.add_init_script(FAKE+BRIDGE.replace('},40);','},0);'))
    p.goto(url)
    p.click('#connect')
    p.click('#volLock')
    dial=p.locator('#volumeDial')
    expect(dial).to_have_attribute('aria-disabled','false')
    box=dial.bounding_box()
    r=box['width']/2
    cx,cy=box['x']+r,box['y']+r

    def trace(samples,vertical=False,origin=0):
        def point(x):
            angle=math.radians(x+origin)
            return (cx,cy-x) if vertical else (cx+.85*r*math.sin(angle),cy-.85*r*math.cos(angle))
        p.evaluate('fixture.tick+=750')
        start=len(p.evaluate('fixture.steps'))
        p.mouse.move(*point(0))
        p.mouse.down()
        for dt,travel in samples:
            p.evaluate('dt=>fixture.tick+=dt',dt)
            p.mouse.move(*point(travel))
            p.wait_for_function("Monitor.view().volumeAction!=='sending'")
        before=p.evaluate('fixture.steps.length')
        p.mouse.up()
        p.evaluate('fixture.tick+=600')
        p.wait_for_function("Monitor.view().volumeAction!=='sending'")
        moves=p.evaluate('fixture.steps.map(x=>x.direction)')[start:]
        if not vertical:
            assert before==start+len(moves), 'Step arrived on lift'
        return moves

    try:
        half=[(25,4.5*i) for i in range(1,41)]
        wobble=[(50,d) for i in range(10) for d in (i*8+10,i*8+8)]
        short=trace([(70,d) for d in (6,12,17,19,15,11,2,-7,-16,-19,-11,0)])
        center=trace([(160,21)],True)
        clockwise=trace(half)
        down=trace([(dt,-angle) for dt,angle in half])
        uneven=trace(wobble)
        vertical=trace([(50,6*i) for i in range(1,27)],True)
        lower=trace([(50,-6*i) for i in range(1,27)],True)
        bottom=trace([(100,28)],origin=180)
        rest=trace([(100,26),(610,40),(50,44)])
        return dict(short=short,short_center=center,up=clockwise,down=down,wobble=uneven,
                    slide_up=vertical,slide_down=lower,bottom=bottom,rest=rest)
    finally:
        p.close()


def check(result):
    assert not result['short'] and not result['short_center'], result
    for key,d in [('up',1),('down',-1),('slide_up',1),('slide_down',-1)]:
        values=result[key]
        assert 4<=len(values)<=8 and set(values)=={d}, (key,values)
    assert len(result['wobble'])>=2 and set(result['wobble'])=={1}, result
    assert result['bottom']==[1] and result['rest']==[1], result


if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--chromium',type=Path)
    options=args.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=options.chromium,args=['--disable-dev-shm-usage'])
        try:
            result=measure(browser)
            check(result)
            print('PASS',result)
        finally:
            browser.close()
