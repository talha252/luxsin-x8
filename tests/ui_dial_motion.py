"""Deterministic pointer traces on the real UI. No hardware, no queued acknowledgements."""
import argparse
import math
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from ui_monitor import START, FAKE
from ui_dial import BRIDGE


def settled(p):
    # Poll without the string eval used by wait_for_function. The signed
    # dashboard rejects unsafe-eval in its Content Security Policy.
    for _ in range(100):
        if p.evaluate("Monitor.view().volumeAction!=='sending'"):
            return
        p.wait_for_timeout(10)
    raise AssertionError("Volume readback timed out")


def measure(browser, url=START):
    p=browser.new_page(viewport={'width':390, 'height':844}, is_mobile=True, has_touch=True,offline=True)
    # Simulate successful readback between input samples. ui_dial.py separately holds responses.
    p.add_init_script(FAKE+BRIDGE.replace('},40);','},0);'))
    p.goto(url)
    p.click('#connect')
    # The first deliberate movement works as soon as fresh status arrives.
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
            settled(p)
        before=p.evaluate('fixture.steps.length')
        p.mouse.up()
        p.evaluate('fixture.tick+=600')
        settled(p)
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


def delayed(browser, url=START, old=False):
    """Drive a 1 s half turn independently of the previous request's completion."""
    p=browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True,offline=True)
    p.add_init_script(FAKE+BRIDGE)
    p.goto(url)
    p.click('#connect')
    if old:
        p.click('#volLock')
    knob=p.locator('#volumeDial')
    expect(knob).to_have_attribute('aria-disabled','false')
    r=knob.bounding_box()
    def point(deg):
        a=math.radians(deg)
        return r['x']+r['width']*(.5+.42*math.sin(a)),r['y']+r['height']*(.5-.42*math.cos(a))
    p.evaluate("""() => {
        fixture.sent=[];
        fixture.hold=true;
        const send=X8.stepVolume;
        X8.stepVolume=(host,id,step)=>{
            if(fixture.replyAt)throw Error('Overlapping write');
            fixture.replyAt=fixture.tick+150;
            fixture.sent.push(fixture.tick);
            send(host,id,step);
        };
        fixture.advance=ms=>{
            fixture.tick+=ms;
            if(fixture.replyAt&&fixture.tick>=fixture.replyAt){
                fixture.replyAt=0;
                fixture.state.msgCount++;
                fixture.state.volume+=fixture.steps.at(-1).direction;
                x8Reply(fixture.id,true,{...fixture.state});
            }
        };
    }""")
    try:
        p.mouse.move(*point(0))
        p.mouse.down()
        for i in range(1,41):
            p.evaluate('fixture.advance(25)')
            p.mouse.move(*point(i*4.5))
        result=p.evaluate('fixture.sent')
        p.mouse.up()
        p.evaluate('fixture.advance(500)')
        p.wait_for_timeout(200)
        assert p.evaluate('fixture.sent')==result
        assert all(b-a>=150 for a,b in zip(result,result[1:]))
        assert p.evaluate('fixture.steps.map(s=>s.direction)')==[1]*len(result)
        expect(knob).to_have_attribute('aria-valuenow',str(75+len(result)))
        return result
    finally:
        p.close()


def curve_during_turn(browser, url=START):
    """Repeat the two-step audit trace with a slow preset read waiting to run."""
    p=browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True,offline=True)
    p.add_init_script(FAKE+BRIDGE+"""
        const read=X8.read;
        fixture.wall=Date.now();
        Date.now=()=>fixture.wall;
        fixture.bankRequests=[];
        X8.read=(host,kind,id)=>{
          if(kind==='peq'&&fixture.delayBank){
            fixture.bankRequests.push(id);
            return;
          }
          read(host,kind,id);
        };
    """)
    try:
        p.goto(url)
        p.click('#connect')
        p.tap('#loadCurve')
        curve=p.locator('.miniCurve')
        expect(curve).to_be_visible()
        knob=p.locator('#volumeDial')
        r=knob.bounding_box()
        def move(deg):
            a=math.radians(deg)
            p.mouse.move(r['x']+r['width']*(.5+.42*math.sin(a)),
                         r['y']+r['height']*(.5-.42*math.cos(a)))
        # Simulate expiration of the four-second bank interval while the
        # latest change-counter response remains fresh.
        p.evaluate('fixture.delayBank=true; fixture.wall+=4100')
        move(0)
        p.mouse.down()
        for angle,n in [(-34,74),(-62,73)]:
            p.evaluate("fixture.tick+=175")
            move(angle)
            expect(knob).to_have_attribute('aria-valuenow',str(n))
            expect(curve).to_have_count(0)
            p.wait_for_timeout(80)
            assert p.evaluate("fixture.bankRequests.length")==0, 'Bank poll during turn'
        p.mouse.up()
        for _ in range(100):
            if p.evaluate("fixture.bankRequests.length"):
                break
            p.wait_for_timeout(10)
        assert p.evaluate("fixture.bankRequests.length")==1
        p.evaluate("""x8Reply(fixture.bankRequests[0],true,{
            peq:fixture.presets,msgCount:fixture.state.msgCount,
            peqSelect:fixture.state.peqSelect,peqEnable:fixture.state.peqEnable})""")
        expect(curve).to_be_visible()
        assert p.evaluate("fixture.steps.map(s=>s.direction)")==[-1,-1]
        assert p.evaluate("fixture.bankRequests.length")==1
        print('PASS  Two confirmed steps, no bank read during turn, one refresh on release')
    finally:
        p.close()


def check(result):
    assert not result['short'] and not result['short_center'], result
    for key,d in [('up',1),('down',-1),('slide_up',1),('slide_down',-1)]:
        values=result[key]
        assert len(values)==8 and set(values)=={d}, (key,values)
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
            times=delayed(browser)
            assert times==[125,300,475,650,825,1000], times
            curve_during_turn(browser)
            print('PASS',result,'dispatch times with 150 ms reply',times)
        finally:
            browser.close()
