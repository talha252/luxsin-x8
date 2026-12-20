"""Exercise the packaged lock dial with a local bridge. No Android or X8 calls."""
import argparse
import math
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_dial import BRIDGE
from ui_monitor import ASSETS, FAKE

REMOTE = """
const f=window.fixture={
  state:{device:'Luxsin-X8',version:31,input:1,output:0,volume:75,msgCount:19,dacGain:0,dacVolumeDirect:0},
  requested:[],steps:[],stops:0,closed:0,left:1799,tick:0,waitRead:false,waitStep:false
};
Object.defineProperty(performance,'now',{value:()=>f.tick});
window.LockDial={
  read(kind,id){
    f.requested.push(kind);
    const value=kind==='counter'?f.state.msgCount:{...f.state};
    if(f.waitRead){f.readId=id;return;}
    setTimeout(()=>x8Reply(id,true,value),5);
  },
  stepVolume(id,json){
    const step=JSON.parse(json);
    f.steps.push(step);
    if(f.waitStep){f.stepId=id;return;}
    setTimeout(()=>{
      if(f.reject)return x8Reply(id,false,'changed');
      f.state.volume+=step.direction;
      f.state.msgCount++;
      x8Reply(id,true,{...f.state});
    },10);
  },
  stop(){f.stops++;}, close(){f.closed++;},
  remainingSeconds(){return f.left;}, turkish(){return f.tr;}
};
"""


def launch(browser, assets, lang, shots):
    p = browser.new_page(viewport=dict(width=390, height=844), offline=True, is_mobile=True, has_touch=True)
    p.set_default_timeout(3500)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.add_init_script(FAKE + BRIDGE + """
      Object.assign(fixture.state,{dacGain:0,dacVolumeDirect:0});
      fixture.launches=[];
      X8.openLockDial=expected=>fixture.launches.push(JSON.parse(expected));
    """)
    p.goto((assets / 'index.html').as_uri())
    p.evaluate('lang=>X8Locale.set(lang)', lang)
    button = p.locator('#openLockDial')
    p.tap('#demo')
    expect(p.locator('#status')).to_be_enabled()
    p.tap('#status')
    expect(p.locator('#shade')).to_be_visible()
    expect(button).to_be_hidden()
    p.tap('#stop')
    p.tap('#connect')
    expect(p.locator('#status')).to_be_enabled()
    p.tap('#status')
    expect(button).to_be_enabled()
    expect(button).to_contain_text('Lock screen dial' if lang == 'en' else 'Kilit ekranı düğmesi')
    if shots:
        p.screenshot(path=shots / f'lock-launch-{lang}.png')
    button.evaluate('el=>el.click()')
    assert not p.evaluate('fixture.launches.length')
    # The click itself must still check freshness if the last snapshot aged out.
    p.evaluate('fixture.read=X8.read;X8.read=()=>{};Monitor.view().checked=Date.now()-5100')
    button.tap(force=True)
    assert not p.evaluate('fixture.launches.length')
    p.evaluate('x8Lifecycle(false)')
    expect(button).to_be_disabled()
    p.evaluate('X8.read=fixture.read;x8Lifecycle(true)')
    expect(button).to_be_enabled()
    button.tap()
    assert p.evaluate('fixture.launches') == [
        dict(version=31, input=1, output=0, volume=75, msgCount=199, dacGain=0, dacVolumeDirect=0)]
    assert not p.evaluate('fixture.steps.length')
    assert not errors, errors
    p.close()


def remote(browser, assets, lang, width, height, shots):
    p = browser.new_page(viewport=dict(width=width, height=height), offline=True, is_mobile=True, has_touch=True)
    p.set_default_timeout(3500)
    requests, errors = [], []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('request', lambda req: requests.append(req.url))
    p.add_init_script(REMOTE + ('f.tr=true;' if lang == 'tr' else 'f.tr=false;'))
    p.goto((assets / 'lock.html').as_uri())
    el = p.locator
    knob = el('#volumeDial')

    def check(label):
        dims = p.evaluate("""()=>{
          const root=document.documentElement;
          const controls=[...document.querySelectorAll('button,#volumeDial,.path,#remaining')];
          const bad=controls.filter(el=>el.getClientRects().length).filter(el=>{
            const r=el.getBoundingClientRect();
            return r.y<0||r.bottom>innerHeight+1||r.x<0||r.right>innerWidth+1||
              el.scrollWidth>el.clientWidth+1||
              (el.matches('button')&&(r.width<44||r.height<44||
               !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))));
          }).map(el=>el.id);
          return [root.scrollHeight-innerHeight,root.scrollWidth-innerWidth,scrollY,bad];
        }""")
        if shots:
            p.screenshot(path=shots / f'lock-{width}-{height}-{lang}-{label}.png')
        assert max(dims[:2])<=1 and dims[2:]==[0, []], (width, height, lang, label, dims)

    def blocked():
        expect(el('#volPlus,#volMinus,.nudge')).to_have_count(0)
        expect(knob).to_have_attribute('aria-disabled', 'true')

    def hidden():
        blocked()
        expect(el('#volLock')).to_have_count(0)
        expect(el('#output')).to_have_text('—')
        expect(el('.dialFace strong')).to_have_text('—')
        assert knob.get_attribute('aria-valuenow') is None

    def level(n):
        expect(knob).to_have_attribute('aria-valuenow', str(n))
        number = f'{n / 2 - 100:g}'.replace('-', '−')
        if lang == 'tr':
            number = number.replace('.', ',')
        expect(el('.dialFace')).to_have_attribute('data-unit', 'db')
        expect(el('.dialFace strong')).to_have_text(number)
        expect(el('.dialFace')).not_to_contain_text('SPL')
        assert el('.dialFace strong').evaluate("e=>getComputedStyle(e,'::after').content") == '"dB"'
        assert number + ' dB' in knob.get_attribute('aria-valuetext')

    hidden()
    assert not p.evaluate('fixture.requested.length')
    p.evaluate('x8Lifecycle(true)')
    level(75)
    expect(knob).to_have_attribute('aria-disabled', 'false')
    expect(el('#remoteState')).to_have_text('Live' if lang == 'en' else 'Canlı')
    expect(el('#remaining')).to_have_text('29:59')
    expect(el('#output')).to_have_text('XLR')
    expect(el('#source')).to_have_text('USB-C')
    expect(el('.dialFace small')).to_contain_text('LYD 5')
    expect(el('#end')).to_have_text('End session' if lang == 'en' else 'Oturumu bitir')
    check('ready')
    assert p.evaluate("Object.keys(X8).sort()")==['read','saveAddress','stepVolume','stop']
    assert not p.evaluate('window.X8Files||window.X8Audio||window.AppUpdates||window.TrackLevel')
    assert not el('a,input,textarea,iframe,nav,#aiResult,#peqLink').count()
    expect(el('#volLock')).to_have_count(0)
    expect(knob).to_have_attribute('aria-disabled', 'false')
    knob.evaluate("el=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp'}))")
    assert not p.evaluate('fixture.steps.length')

    if (width,height)==(390,844):
        # Hold the reply and keep moving. Nothing changes until a matching readback.
        p.evaluate('fixture.waitStep=true')
        r = knob.bounding_box()
        def point(degrees):
            radians=math.radians(degrees)
            return (r['x']+r['width']*(.5+.4*math.sin(radians)),
                    r['y']+r['height']*(.5-.4*math.cos(radians)))
        p.mouse.move(*point(0))
        p.mouse.down()
        for angle in [9, 14, 1]:
            p.mouse.move(*point(angle))
        assert not p.evaluate('fixture.steps.length')
        for angle in [32, 65, 115, 175]:
            p.evaluate('fixture.tick+=210')
            p.mouse.move(*point(angle))
        p.mouse.up()
        assert p.evaluate('fixture.steps') == [
            dict(version=31,input=1,output=0,volume=75,msgCount=19,dacGain=0,dacVolumeDirect=0,direction=1)]
        level(75)
        blocked()
        p.evaluate("""fixture.state.volume++;fixture.state.msgCount++;
           x8Reply(fixture.stepId,true,{...fixture.state});fixture.waitStep=false""")
        level(76)
        assert p.evaluate('fixture.steps.length')==1
        p.evaluate('fixture.tick+=400')
        p.mouse.move(r['x']+r['width']/2, r['y']+r['height']/2)
        p.mouse.down()
        p.mouse.move(r['x']+r['width']/2, r['y']+r['height']/2+40)
        p.mouse.up()
        level(75)
        p.evaluate('fixture.waitStep=true;fixture.tick+=400')
        knob.press('ArrowDown')
        assert p.evaluate('fixture.steps.map(s=>s.direction)')==[1, -1, -1]
        p.evaluate('x8Lifecycle(false)')
        hidden()
        assert p.evaluate('fixture.stops>0')
        p.evaluate('fixture.waitRead=true;x8Lifecycle(true)')
        assert p.evaluate('fixture.readId>fixture.stepId')
        p.evaluate('x8Reply(fixture.stepId,true,{...fixture.state,volume:74})')
        hidden()
        p.evaluate("""fixture.waitRead=false;fixture.waitStep=false;fixture.state.volume=65;
            x8Reply(fixture.readId,true,{...fixture.state})""")
        level(65)
        # An interrupted step never replays. A fresh reading allows new movement.
        assert p.evaluate('fixture.steps.length')==3
        expect(knob).to_have_attribute('aria-disabled', 'false')
        p.evaluate('x8Lifecycle(false)')
        hidden()
        p.evaluate("fixture.state.volume=65;x8Lifecycle(true)")
        level(65)
        expect(knob).to_have_attribute('aria-disabled', 'false')
        p.evaluate('fixture.tick+=21000')
        p.wait_for_timeout(530)
        expect(knob).to_have_attribute('aria-disabled', 'false')
        p.evaluate('fixture.reject=true')
        knob.press('ArrowUp')
        expect(el('#volState')).to_have_text('X8 changed' if lang=='en' else 'X8 durumu değişti')
        level(65)
        expect(knob).to_have_attribute('aria-disabled', 'false')
        assert p.evaluate('fixture.steps.length')==4
        # A new contact can cover the device's remaining range and reverse
        # without lifting. The old eight-step cap and lock do not return.
        p.evaluate('fixture.reject=false;fixture.state.volume=190;fixture.state.msgCount++;Monitor.refresh()')
        level(190)
        p.mouse.move(*point(0))
        p.mouse.down()
        for i in range(1,11):
            p.mouse.move(*point(i*28))
            level(190+i)
        p.mouse.move(*point(308))
        level(200)
        assert p.evaluate('fixture.steps.length')==14
        p.mouse.move(*point(280))
        level(199)
        p.mouse.up()
        assert p.evaluate('fixture.steps.length')==15
        p.evaluate('fixture.waitRead=true; Monitor.view().checked=Date.now()-5000')
        hidden()
        p.evaluate('fixture.left=0')
        expect(el('#remoteState')).to_have_text('Session ended' if lang=='en' else 'Oturum bitti')
        assert p.evaluate('fixture.closed')==1
    elif (width,height)==(412,732):
        p.evaluate('x8Lifecycle(false); fixture.waitRead=true; x8Lifecycle(true)')
        p.evaluate("x8Reply(fixture.readId,false,'wrong_device')")
        hidden()
        expect(el('#remoteProblem')).to_be_visible()
        check('failed')
        p.evaluate('x8Lifecycle(false);fixture.waitRead=false;x8Lifecycle(true)')
        level(75)
        expect(knob).to_have_attribute('aria-disabled', 'false')
        p.evaluate('fixture.state.output=2;fixture.state.volume=136;fixture.state.msgCount++;Monitor.refresh()')
        level(136)
        expect(el('.dialFace small')).to_have_text('T5')
        assert not p.evaluate('fixture.steps.length')
    if not p.evaluate('fixture.closed'):
        p.tap('#end')
        assert p.evaluate('fixture.closed')==1
    hidden()
    before=p.evaluate('fixture.requested.length')
    p.evaluate('x8Lifecycle(true)')
    assert p.evaluate('fixture.requested.length')==before
    assert set(p.evaluate('fixture.requested'))<= {'state','counter'}
    assert all(url.startswith(assets.as_uri()+'/') for url in requests),requests
    assert not errors,errors
    print('PASS ', width,height,lang,'lock dial, lifecycle, fit and isolation',flush=True)
    p.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium',type=Path)
    parser.add_argument('--shots',type=Path)
    parser.add_argument('--assets',type=Path,default=ASSETS)
    args=parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        try:
            for lang in ('en','tr'):
                launch(browser,args.assets.resolve(),lang,args.shots)
                for size in [(390,844),(320,568),(412,732),(844,390),(640,360),(568,320)]:
                    remote(browser,args.assets.resolve(),lang,*size,args.shots)
        finally:
            browser.close()
