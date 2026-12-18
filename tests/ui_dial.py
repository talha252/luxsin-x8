"""Exercise actual pointer gestures with an offline X8 bridge. No hardware calls."""
import argparse
import math
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from ui_monitor import START, FAKE

BRIDGE = """
fixture.steps=[];
X8.isVolumeLocked=()=>localStorage.getItem('manualLock')==='true';
X8.setVolumeLocked=value=>localStorage.setItem('manualLock',String(value));
fixture.hold=false;
fixture.tick=0;
Object.defineProperty(performance, 'now', {value:()=>fixture.tick});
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
        number=f'{val/2-100:g}'.replace('-', '−') if val else '—'
        expect(knob.locator('.dialFace strong')).to_have_text(number)
    def ready(enabled=True):
        expect(knob).to_have_attribute('aria-disabled','false' if enabled else 'true')
        expect(knob).to_have_attribute('tabindex','0' if enabled else '-1')
    def count(n):
        assert p.evaluate('fixture.steps.length')==n,p.evaluate('fixture.steps')
    def advance(ms=450):
        p.evaluate('ms=>fixture.tick+=ms',ms)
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
        move(26)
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
    expect(knob.locator('.dialFace span')).to_have_text('Demo')
    expect(q('#volMinus,#volPlus')).to_have_count(0)
    rotate()
    index(83)
    advance()
    stroke(32)
    index(82)
    advance()
    begin(-112)
    move(-49)  # Cross the angular wrap without lifting.
    index(83)
    advance()
    move(1)
    index(84)
    for i in range(6):
        advance()
        move(21+20*i)
        index(85+i)
    expect(q('#volState')).to_have_text('Lift to raise more')
    advance()
    move(141)
    index(90)
    p.mouse.up()
    index(90)
    count(0)
    assert not p.evaluate('fixture.reads.length')
    p.click('#status')
    p.click('#stop')
    p.click('#connect')
    index(75)
    expect(q('#volMinus,#volPlus')).to_have_count(0)
    ready()
    p.tap('#volLock')
    ready(False)
    stroke(-60)
    p.evaluate("document.getElementById('volLock').click()")
    ready(False)
    count(0)
    p.tap('#volLock')
    ready()
    knob.dispatch_event('keydown', {'key':'ArrowUp'})  # Untrusted input.
    count(0)
    knob.click()
    stroke(-4)
    count(0)
    # Hold an acknowledgement. No optimistic movement and no second write.
    p.evaluate("fixture.hold=true")
    knob.press('ArrowRight')
    ready(False)
    index(75)
    advance()
    stroke(-65)
    count(1)
    p.evaluate("""fixture.hold=false;fixture.state.volume++;
                  x8Reply(fixture.id,true,{...fixture.state})""")
    index(76)
    ready()
    knob.press('ArrowLeft')
    index(75)
    knob.press('ArrowRight')
    count(2)
    advance()
    rotate()
    index(76)
    count(3)
    advance()
    stroke(70)
    index(75)
    count(4)
    advance()
    knob.press('ArrowUp')
    index(76)
    count(5)
    advance()
    x,y,_=xy()
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x,y-24)
    count(5)
    update(dict(output=1))
    p.mouse.move(x,y-85)
    p.mouse.up()
    ready()
    count(5)
    update(dict(volume=70))
    ready()
    p.evaluate("fixture.tick+=21000")
    p.wait_for_timeout(530)
    ready()
    count(5)
    p.click('#openLevel')
    p.click('#levelClose')
    ready()
    p.click('[data-tab=events]')
    p.click('[data-tab=dashboard]')
    ready()
    p.evaluate('fixture.reject=true')
    knob.press('ArrowLeft')
    expect(q('#volState')).to_have_text('X8 changed')
    ready(False)
    index(70)
    count(6)
    p.evaluate('fixture.reject=false')
    p.click('#volLock')
    p.evaluate('x8Lifecycle(false)')
    ready(False)
    p.evaluate('x8Lifecycle(true)')
    expect(q('#volLock')).to_be_enabled()
    ready()
    # At either end of the scale the knob remains available for the
    # opposite direction. No out-of-range keypress may reach the X8.
    update(dict(volume=200))
    ready()
    advance()
    knob.press('ArrowUp')
    index(200)
    count(6)
    update(dict(volume=0))
    ready()
    advance()
    knob.press('ArrowDown')
    index(0)
    count(6)
    assert p.evaluate("fixture.steps.map(x=>x.direction)")==[1,-1,1,-1,1,-1]
    # A fresh rim movement issues one request before lift. The gold mark stays
    # on the last verified index while the mint arc follows the gesture.
    update(dict(volume=70))
    p.click('#loadCurve')
    expect(q('.miniCurve')).to_be_visible()
    p.evaluate("fixture.hold=true; fixture.before=document.querySelector('#volumeDial')")
    before=xy()
    advance()
    begin()
    expect(knob).to_have_attribute('data-rim','')
    angle=knob.evaluate("el=>el.querySelector('.dialMotion').style.transform")
    grip=knob.evaluate("el=>el.querySelector('.dialCap').style.getPropertyValue('--grip')")
    move(8)
    assert knob.evaluate("el=>el.querySelector('.dialCap').style.getPropertyValue('--grip')")!=grip
    assert knob.evaluate("el=>el.querySelector('.dialMotion').style.transform")!=angle
    expect(knob).to_have_attribute('data-turn','')
    # An unrelated status refresh cannot discard capture or move the control.
    update(dict(audioFormat='PCM 48 kHz'))
    ready()
    assert knob.evaluate('el=>fixture.before===el') and xy()==before
    move(18)
    count(6)  # An initial movement of 18 degrees no longer sends a step.
    move(26)
    expect(knob).to_have_attribute('data-turn','up')
    count(7)
    advance()
    for degrees in range(60,460,45):
        move(degrees)
    count(7)
    index(70)
    p.evaluate("""fixture.hold=false;fixture.state.volume++;fixture.state.msgCount++;
                  x8Reply(fixture.id,true,{...fixture.state})""")
    index(71)
    # Readback removes the obsolete EQ curve without repositioning the dial.
    expect(q('.miniCurve')).to_have_count(0)
    assert knob.evaluate('el=>fixture.before===el') and xy()==before
    advance()
    p.wait_for_timeout(400)
    move(423)  # A tiny fresh nudge never cashes in a backlog.
    count(7)
    move(439)
    index(72)
    count(8)
    advance(84)
    move(460)
    count(8)
    advance(1)
    move(461)
    count(8)
    move(477)
    index(73)
    count(9)
    # Eight raises total per touch. Lowering works through the same gesture
    # and does not replenish the upward budget.
    for i in range(5):
        advance()
        move(497+i*20)
        index(74+i)
    expect(q('#volState')).to_have_text('Lift to raise more')
    advance()
    move(609)
    count(14)
    index(78)
    for i in range(9):
        advance()
        move(583-i*20)
        index(77-i)
    advance()
    move(455)
    count(23)
    index(69)
    p.mouse.up()
    count(23)
    assert not knob.evaluate("el=>el.hasAttribute('data-rim')")
    expect(q('#volState')).to_have_text('Turn or slide')
    begin()
    move(12)
    move(1)
    count(23)
    move(23)
    index(70)
    count(24)
    advance()
    update(dict(volume=60))
    move(49)
    p.mouse.up()
    count(24)
    ready()
    # Browser touch input exercises true multitouch interruption and cancel.
    channel=p.context.new_cdp_session(p)
    def touch(kind,*angles):
        pts=[dict(id=i+1,x=px,y=py) for i,(px,py) in enumerate(map(point,angles))]
        channel.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=pts))
    touch('Start',0)
    touch('Move',-30)
    index(59)
    advance()
    touch('Move',-57)
    index(58)
    advance()
    touch('End')
    count(26)
    touch('Start',0)
    touch('Move',47)
    index(59)
    advance()
    touch('Start',47,-80)
    touch('Move',94,-80)
    touch('End')
    count(27)
    ready()
    touch('Start',0)
    touch('Move',31)
    index(60)
    assert knob.evaluate("el=>el.hasAttribute('data-rim')")
    advance()
    touch('Cancel')
    count(28)
    assert not knob.evaluate("el=>el.hasAttribute('data-rim')")
    channel.detach()
    # Lifting during verification never schedules another write.
    p.evaluate('fixture.hold=true')
    begin()
    move(-30)
    p.mouse.up()
    advance()
    count(29)
    p.evaluate("""fixture.hold=false;fixture.state.volume--;fixture.state.msgCount++;
                  x8Reply(fixture.id,true,{...fixture.state})""")
    index(59)
    advance()
    count(29)
    # Stop on signal loss even mid-turn. Reject implausible angle jumps.
    begin()
    move(115)
    move(140)
    p.mouse.up()
    count(29)
    begin()
    move(25)
    index(60)
    advance()
    p.evaluate('x8Lifecycle(false)')
    move(57)
    p.mouse.up()
    p.evaluate('x8Lifecycle(true)')
    ready()
    count(30)
    # A remote step-mode change invalidates a gesture but doesn't re-arm it.
    advance()
    begin()
    move(14)
    update(dict(soundStep=2))
    move(49)
    p.mouse.up()
    count(30)
    # No manual unlock after a route change or idle. Manual locks persist.
    advance(120000)
    ready()
    rotate()
    index(61)
    count(31)
    assert p.evaluate('fixture.steps.at(-1).soundStep')==2
    update(dict(dacVolumeDirect=1))
    expect(q('#volState')).to_have_text('Pre-out passthrough')
    expect(knob.locator('.dialFace strong')).to_have_text('Fixed')
    expect(knob.locator('.notch')).to_be_hidden()
    expect(knob.locator('.lit')).to_have_count(0)
    ready(False)
    advance()
    rotate()
    count(31)
    update(dict(dacVolumeDirect=0))
    p.click('#volLock')
    p.click('[data-tab=events]')
    p.click('[data-event-view=values]')
    expect(q('.eventReport')).to_contain_text('X8 knob step')
    expect(q('.eventReport')).to_contain_text('2 dB')
    p.click('[data-tab=dashboard]')
    ready(False)
    advance()
    rotate()
    count(31)
    assert p.evaluate("X8.isVolumeLocked()")
    p.reload()
    p.click('#connect')
    expect(q('#volLock')).to_be_enabled()
    ready(False)
    p.click('#volLock')
    assert not p.evaluate("X8.isVolumeLocked()")
    ready()
    count(0)
    # Stretching the arc around −32 dB does not multiply a gesture's steps.
    update(dict(volume=136, dacVolumeDirect=0))
    index(136)
    ready()
    advance()
    rotate()
    index(137)
    count(1)
    assert p.evaluate('fixture.steps[0].direction')==1
    assert not errors,errors
    print('PASS  Continuous turns, eight-raise limit, unlimited reversal, no backlog, center drag, keyboard, unlock, demo, readback, throttle, multitouch, route, external changes, bounds, errors, manual lock, idle, route change and lifecycle')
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
