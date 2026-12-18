"""Exercise actual pointer gestures with an offline X8 bridge. No hardware calls."""
import argparse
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
    def rotate():
        x,y,r=xy()
        p.mouse.move(x,y-r*.8)
        p.mouse.down()
        p.mouse.move(x+.64*r,y-.53*r,steps=4)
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
    assert not errors,errors
    print('PASS  Rotary and vertical gestures, keyboard, explicit unlock, demo, readback, throttling, interruption, route, external changes, bounds, errors, auto-lock and lifecycle')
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
