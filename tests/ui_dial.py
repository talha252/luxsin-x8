"""Exercise actual pointer gestures with an offline X8 bridge. No hardware calls."""
import argparse
import math
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from ui_monitor import START, FAKE

BRIDGE = """
fixture.steps=[];
fixture.hold=false;
fixture.tick=0;
const oldClock=performance.now.bind(performance);
Object.defineProperty(performance, 'now', {value:()=>oldClock()+fixture.tick});
X8.stepVolume=(host,id,json)=>{
    const step=JSON.parse(json);
    fixture.steps.push(step);
    if(!fixture.hold)setTimeout(()=>{
        if(fixture.reject)return x8Reply(id,false,'changed');
        fixture.state.volume+=step.direction;
        fixture.state.msgCount++;
        x8Reply(id,true,{...fixture.state});
    },40);
    else fixture.id=id;
};
"""

def run(browser):
    p=browser.new_page(viewport={'width':390,'height':844},offline=True,is_mobile=True,has_touch=True)
    p.set_default_timeout(3500)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script(FAKE+BRIDGE)
    p.goto(START)
    q=p.locator
    knob=q('#volumeDial')
    def index(val):
        expect(knob).to_have_attribute('aria-valuenow',str(val))
    def count(n):
        assert p.evaluate('fixture.steps.length')==n,p.evaluate('fixture.steps')
    def next_gesture():
        p.evaluate('fixture.tick+=450')
    def xy():
        b=knob.bounding_box()
        return b['x']+b['width']/2,b['y']+b['height']/2,b['width']/2
    def stroke(delta):
        x,y,r=xy()
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x,y+delta,steps=4)
        p.mouse.up()
    def point(degrees):
        x,y,r=xy()
        angle=math.radians(degrees)
        return x+.8*r*math.sin(angle),y-.8*r*math.cos(angle)
    def begin(degrees=0):
        p.mouse.move(*point(degrees))
        p.mouse.down()
    def move(degrees):
        p.mouse.move(*point(degrees))
    def rotate():
        begin()
        move(20)
        p.mouse.up()
    def update(fields):
        p.evaluate("""fields=>{
          Object.assign(fixture.state, fields); fixture.state.msgCount++; Monitor.refresh();
        }""",fields)
        for _ in range(30):
            if p.evaluate("Monitor.view().state.msgCount===fixture.state.msgCount"):
                return
            p.wait_for_timeout(20)
        raise AssertionError("No updated state")
    p.click('#demo')
    index(82)
    rotate()
    index(83)
    stroke(32)
    index(82)
    begin(-112)
    move(-49)  # Cross the angular wrap without lifting.
    index(82)
    move(1)
    index(82)
    p.mouse.up()
    index(83)
    count(0)
    assert not p.evaluate('fixture.reads.length')
    p.click('#status')
    p.click('#stop')
    p.click('#connect')
    index(75)
    expect(q('#volPlus')).to_be_disabled()
    stroke(-60)
    p.evaluate("document.getElementById('volLock').click()")
    expect(q('#volPlus')).to_be_disabled()
    count(0)
    p.tap('#volLock')
    p.evaluate("document.getElementById('volPlus').click()")
    count(0)
    knob.click()
    stroke(-4)
    count(0)
    # Hold an acknowledgement. No optimistic movement and no second write.
    p.evaluate("fixture.hold=true")
    p.tap('#volPlus')
    expect(q('#volPlus')).to_be_disabled()
    expect(q('#volMinus')).to_be_disabled()
    index(75)
    next_gesture()
    stroke(-65)
    count(1)
    p.evaluate("""fixture.hold=false;fixture.state.volume++;
                  x8Reply(fixture.id,true,{...fixture.state})""")
    index(76)
    expect(q('#volPlus')).to_be_enabled()
    p.tap('#volMinus')
    index(75)
    p.tap('#volPlus')
    count(2)
    next_gesture()
    rotate()
    index(76)
    count(3)
    next_gesture()
    stroke(70)
    index(75)
    count(4)
    next_gesture()
    knob.press('ArrowUp')
    index(76)
    count(5)
    next_gesture()
    x,y,_=xy()
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x,y-30)
    update(dict(output=1))
    p.mouse.up()
    expect(q('#volPlus')).to_be_disabled()
    count(5)
    p.click('#volLock')
    update(dict(volume=70))
    expect(q('#volPlus')).to_be_disabled()
    p.click('#volLock')
    p.evaluate("fixture.tick+=21000")
    expect(q('#volPlus')).to_be_disabled()
    count(5)
    p.click('#volLock')
    p.click('#openLevel')
    p.click('#levelClose')
    expect(q('#volPlus')).to_be_disabled()
    p.click('#volLock')
    p.click('[data-tab=events]')
    p.click('[data-tab=dashboard]')
    expect(q('#volPlus')).to_be_disabled()
    p.click('#volLock')
    p.evaluate('fixture.reject=true')
    p.click('#volMinus')
    expect(q('#volState')).to_have_text('X8 changed')
    expect(q('#volPlus')).to_be_disabled()
    index(70)
    count(6)
    p.evaluate('fixture.reject=false')
    p.click('#volLock')
    p.evaluate('x8Lifecycle(false)')
    expect(q('#volPlus')).to_be_disabled()
    p.evaluate('x8Lifecycle(true)')
    expect(q('#volLock')).to_be_enabled()
    expect(q('#volPlus')).to_be_disabled()
    update(dict(volume=200))
    p.click('#volLock')
    expect(q('#volPlus')).to_be_disabled()
    expect(q('#volMinus')).to_be_enabled()
    update(dict(volume=0))
    p.click('#volLock')
    expect(q('#volMinus')).to_be_disabled()
    expect(q('#volPlus')).to_be_enabled()
    count(6)
    assert p.evaluate("fixture.steps.map(x=>x.direction)")==[1,-1,1,-1,1,-1]
    # Long sweeps only preview direction. The gold notch stays on the verified
    # index while a separate mint marker tracks movement, even below threshold.
    update(dict(volume=70))
    p.click('#loadCurve')
    expect(q('.miniCurve')).to_be_visible()
    p.click('#volLock')
    p.evaluate("fixture.hold=true; fixture.before=document.querySelector('#volumeDial')")
    before=xy()
    begin()
    expect(knob).to_have_attribute('data-rim','')
    angle=knob.evaluate("el=>el.querySelector('.dialMotion').style.transform")
    grip=knob.evaluate("el=>el.querySelector('.dialCap').style.getPropertyValue('--grip')")
    move(8)
    assert knob.evaluate("el=>el.querySelector('.dialCap').style.getPropertyValue('--grip')")!=grip
    assert knob.evaluate("el=>el.querySelector('.dialMotion').style.transform")!=angle
    expect(knob).to_have_attribute('data-turn','')
    move(31)
    expect(knob).to_have_attribute('data-turn','up')
    # An unrelated status refresh cannot discard capture or move the control.
    update(dict(audioFormat='PCM 48 kHz'))
    assert knob.evaluate('el=>fixture.before===el') and xy()==before
    for degrees in range(60,460,45):
        move(degrees)
    next_gesture()
    count(6)
    index(70)
    p.mouse.up()
    count(7)
    index(70)
    assert not knob.evaluate("el=>el.hasAttribute('data-rim')")
    p.evaluate("""fixture.hold=false;fixture.state.volume++;fixture.state.msgCount++;
                  x8Reply(fixture.id,true,{...fixture.state})""")
    index(71)
    count(7)
    next_gesture()
    # Reverse to the start to cancel the change.
    begin()
    move(55)
    move(7)
    p.mouse.up()
    count(7)
    begin()
    move(24)
    update(dict(volume=60))
    move(49)
    p.mouse.up()
    count(7)
    expect(q('#volPlus')).to_be_disabled()
    p.click('#volLock')
    # Browser touch input exercises true multitouch interruption and cancel.
    channel=p.context.new_cdp_session(p)
    def touch(kind,*angles):
        pts=[dict(id=i+1,x=px,y=py) for i,(px,py) in enumerate(map(point,angles))]
        channel.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=pts))
    touch('Start',0)
    touch('Move',-20)
    next_gesture()
    touch('Move',-47)
    count(7)
    touch('End')
    index(59)
    count(8)
    next_gesture()
    touch('Start',0)
    touch('Move',47)
    touch('Start',47,-80)
    touch('Move',94,-80)
    touch('End')
    count(8)
    expect(q('#volPlus')).to_be_disabled()
    p.click('#volLock')
    touch('Start',0)
    touch('Move',31)
    assert knob.evaluate("el=>el.hasAttribute('data-rim')")
    touch('Cancel')
    count(8)
    assert not knob.evaluate("el=>el.hasAttribute('data-rim')")
    channel.detach()
    assert not errors,errors
    print('PASS  Rotary and vertical gestures, keyboard, explicit unlock, demo, readback, one step per release, throttle, long turns, multitouch, interruption, route, external changes, bounds, errors, auto-lock and lifecycle')
    p.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium',type=Path)
    args=parser.parse_args()
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        try:
            run(b)
        finally:
            b.close()
