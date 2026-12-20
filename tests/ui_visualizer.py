"""Exercise the actual visualizer in an offline WebView-like browser."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from ui_monitor import START, FAKE

AUDIO = """
const player=window.player={status:'idle',seq:0,starts:0,stops:0,freeze:false,silent:false};
window.X8Audio={
 start(){player.starts++;player.status='asking';return true;},
 stop(){player.stops++;player.status='stopped';},
 state(){
   if(!player.freeze) player.seq++;
   const frame={channels:2,rate:48000,left:player.silent?-96:-20.2,right:player.silent?-96:-26.7,
       bands:Array.from({length:72},(_,i)=>player.silent?-96:-50+10*Math.cos(i*.18+player.seq/15))};
   return JSON.stringify({status:player.status,seq:player.seq,frame});
 }
};
X8.stepVolume=X8.enablePeq=()=>{throw new Error('visualizer wrote to hardware')};
X8.getVisualStyle=()=>window.savedStyle||'';
X8.setVisualStyle=s=>{window.savedStyle=s;return true;};
"""

def check_source_reset(browser):
    """Stopped meters must draw the same empty frame as a new renderer."""
    page = browser.new_page(viewport={'width': 390, 'height': 844},
                            has_touch=True, offline=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script(FAKE + AUDIO)
    try:
        page.goto(START)
        click, js = page.click, page.evaluate
        for theme in ('winamp', 'x8led'):
            js("theme => {window.savedStyle=JSON.stringify(X8Meters.preset(theme))}", theme)
            click('#openVis')
            click('#visOther')  # Deliberate pause keeps the demo visible.
            expect(page.locator('#visSource')).to_have_text('Paused')
            active = js("visW.toDataURL()")
            assert active == js("visW.toDataURL()")
            click('#visStart')
            expect(page.locator('#visDbL')).to_have_text('−∞')
            assert active != js("visW.toDataURL()"), theme
            empty = """() => {
                const c=document.createElement('canvas');
                c.getBoundingClientRect=()=>visW.getBoundingClientRect();
                if (X8Meters.style.meter==='led') X8Meters.led(c)([-96,-96],false);
                else X8Meters.analyzer(c)(Array(72).fill(-96),false);
                return c.toDataURL()===visW.toDataURL();
            }"""
            assert js(empty), theme
            click('#visStart')
            js("player.status='denied'")
            expect(page.locator('#visMessage')).to_contain_text('declined')
            assert js(empty), theme
            click('#visStart')
            click('#visStart')
            js("player.status='running'")
            expect(page.locator('#visDbL')).to_have_text('−20.2')
            assert not js(empty), theme
            click('#visStart')
            expect(page.locator('#visDbL')).to_have_text('−∞')
            assert js(empty), theme
            click('#visClose')

        # An invalid display preference must never trap the user behind the overlay.
        for key in ('constructor', '__proto__', 'toString'):
            js("""key => {window.savedStyle=JSON.stringify({
                palette:key,theme:key,rows:{toString:null}
            })}""", key)
            click('#openVis')
            expect(page.locator('#visSource')).to_have_text('Demo')
            assert js("X8Meters.style.palette==='gold' && X8Meters.style.theme==='classic' && X8Meters.style.rows===32")
            click('#visClose')
            assert js("!document.querySelector('main').inert")
        click('#connect')
        expect(page.locator('#dashboard')).to_be_visible()
        js("""() => {
            window.savedStyle=JSON.stringify(X8Meters.preset('x8hybrid'));
            window.panelText=[];
            const original=CanvasRenderingContext2D.prototype.fillText;
            CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...args){
                if(this.canvas.id==='visW'){
                    panelText.push([text,x,this.measureText(text).width]);
                }
                return original.call(this,text,x,y,...args);
            };
        }""")
        click('#openVis')
        click('#visOther')
        expect(page.locator('#visSource')).to_have_text('Paused')
        assert js("panelText.some(row=>row[0]==='−62.5 dB')")
        js("panelText.length=0; fixture.state.volume=150; fixture.state.msgCount++; Monitor.refresh()")
        page.wait_for_function("() => panelText.some(row=>row[0]==='−25 dB')")
        expect(page.locator('#visSource')).to_have_text('Paused')

        # In a tall expanded LED canvas, constrain text by the gap between ticks.
        click('#visLook')
        click('[data-theme=x8led]')
        click('#visStyleDone')
        js("panelText.length=0")
        click('#visWide')
        ticks = js("panelText.filter(row=>row[0]!=='L' && row[0]!=='R').slice(-6)")
        assert len(ticks) == 6 and all(a[1]+a[2]/2 < b[1]-b[2]/2 for a,b in zip(ticks,ticks[1:])), ticks
        click('#visClose')
        assert not errors, errors
        print('PASS paused X8 status, LED labels, meter resets, pause, permission denial and invalid saved styles', flush=True)
    finally:
        page.close()


def run(browser,w,h,tr=False):
    p=browser.new_page(viewport={'width':w,'height':h},has_touch=True,offline=True,is_mobile=True)
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.add_init_script(FAKE+AUDIO)
    p.set_default_timeout(3900)
    p.goto(START)
    if tr:p.evaluate("X8Locale.set('tr')")
    q=p.locator

    def check():
        result=p.evaluate("""()=>{
          const a=document.querySelector('#visualizer');
          const bad=[...a.querySelectorAll('button,canvas,output,select')].filter(n=>n.getClientRects().length)
            .filter(n=>{const b=n.getBoundingClientRect();return !b.width||!b.height||b.left<0||b.right>innerWidth+1||b.top<0||b.bottom>innerHeight+1;});
          return [a.scrollWidth-a.clientWidth,a.scrollHeight-a.clientHeight,bad.map(x=>x.id)];
        }""")
        assert result==[0,0,[]],(w,h,tr,result)
    try:
        p.click('#openVis')
        expect(q('#visSource')).to_have_text('Demo')
        assert p.evaluate("document.querySelector('main').inert && !player.starts")
        check()
        p.click('#visOther')
        before=p.evaluate("visPlot.toDataURL()")
        pos=q('#visPlot').bounding_box()
        x=pos['x']+pos['width']/2
        y=pos['y']+pos['height']/2
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x-38,y+24,steps=6)
        p.mouse.up()
        assert before!=p.evaluate("visPlot.toDataURL()")
        p.click('#visReset')
        assert before==p.evaluate("visPlot.toDataURL()")
        # Look sheet: display-only themes, palettes and parameters that persist on the phone.
        assert p.evaluate("""()=>{const s=X8Meters.normalize({rows:999,palette:'nope',glow:'x',render:'cubes',grid:'yes',theme:'evil'});
          return s.rows===64&&s.palette==='gold'&&s.glow===1&&s.render==='mesh'&&s.grid===true&&s.theme==='classic'&&!('evil' in s);}""")
        p.click('#visLook')
        expect(q('#visSheet')).to_be_visible()
        expect(q('[data-theme=classic]')).to_have_attribute('aria-pressed','true')
        p.click('[data-theme=neon]')
        expect(q('[data-theme=neon]')).to_have_attribute('aria-pressed','true')
        assert before!=p.evaluate("visPlot.toDataURL()")
        p.evaluate("const r=visP_rows;r.value='48';r.dispatchEvent(new Event('input',{bubbles:true}))")
        expect(q('#visO_rows')).to_have_text('48')
        p.click('[data-palette=ice]')
        p.click('[data-choice=render][data-value=ridges]')
        p.locator('#visT_lamp').check()
        expect(q('[data-theme=neon]')).to_have_attribute('aria-pressed','false')
        p.evaluate('x8Back()')
        expect(q('#visSheet')).to_be_hidden()
        expect(q('#visPlot')).to_be_visible()
        p.wait_for_timeout(400)
        saved=json.loads(p.evaluate('window.savedStyle'))
        assert (saved['theme'],saved['palette'],saved['rows'],saved['render'],saved['lamp'])==('custom','ice',48,'ridges',True),saved
        p.click('#visLook')
        p.click('#visStyleReset')
        p.click('#visStyleDone')
        expect(q('#visSheet')).to_be_hidden()
        assert before==p.evaluate("visPlot.toDataURL()")
        check()
        # Winamp analyzer replaces both needle faces and keeps the dBFS readouts.
        p.click('#visLook')
        p.click('[data-theme=winamp]')
        expect(q('#visP_bars')).to_be_visible()
        expect(q('#visP_damp')).to_be_hidden()
        p.click('#visStyleDone')
        expect(q('#visW')).to_be_visible()
        expect(q('#visL')).to_be_hidden()
        expect(q('#visDbL')).to_be_visible()
        check()
        bars=p.evaluate("visW.toDataURL()")
        p.click('#visLook')
        p.click('[data-choice=analyzer][data-value=fire]')
        p.click('#visStyleDone')
        assert bars!=p.evaluate("visW.toDataURL()")
        p.click('#visWide')
        check()
        p.click('#visWide')
        # X8-style meters: LED bars, hybrid needle with the X8 panel, sensitivity offset.
        for theme,title in [('x8led','LED'),('x8hybrid','X8 hibrit' if tr else 'X8 hybrid')]:
            p.click('#visLook')
            p.click(f'[data-theme={theme}]')
            p.click('#visStyleDone')
            expect(q('#visMeterTitle')).to_have_text(title)
            expect(q('#visW')).to_be_visible()
            check()
        p.click('#visLook')
        p.click('[data-theme=x8analog]')
        expect(q('#visP_offset')).to_be_visible()
        expect(q('#visP_bars')).to_be_hidden()
        p.click('#visStyleDone')
        expect(q('#visL')).to_be_visible()
        needle=p.evaluate("visL.toDataURL()")
        p.click('#visLook')
        p.evaluate("const r=visP_offset;r.value='12';r.dispatchEvent(new Event('input',{bubbles:true}))")
        expect(q('#visO_offset')).to_have_text('+12.0 dB')
        p.click('#visStyleDone')
        assert needle!=p.evaluate("visL.toDataURL()")
        p.click('#visLook')
        p.click('#visStyleReset')
        p.click('#visStyleDone')
        expect(q('#visL')).to_be_visible()
        p.click('#visEQ')
        check()
        expect(q('#visPreset option')).to_have_count(6)
        expect(q('#visPreset')).to_have_value('3')
        p.select_option('#visPreset','1')
        p.click('#visExpand')
        check()
        p.keyboard.press('Escape')
        expect(q('#visR')).to_be_visible()
        p.click('#visWide')
        check()
        expect(q('#visPlot')).to_be_hidden()
        p.evaluate('x8Back()')
        p.click('#visSpectrum')
        p.click('#visStart')
        check()
        assert p.evaluate('!player.starts')
        p.evaluate("document.querySelector('#visStart').click()")
        assert p.evaluate('!player.starts')
        p.click('#visStart')
        assert p.evaluate('player.starts===1')
        p.evaluate("player.status='denied'")
        expect(q('#visMessage')).to_contain_text('İzin' if tr else 'declined')
        p.click('#visStart')
        p.click('#visStart')
        p.evaluate("player.status='running'")
        expect(q('#visDbL')).to_have_text('−20.2')
        expect(q('#visDbR')).to_have_text('−26.7')
        expect(q('#visSource')).to_have_text('Telefon sesi' if tr else 'Phone audio')
        check()
        if w==390:
            p.evaluate('player.freeze=true')
            expect(q('#visDbL')).to_have_text('−∞')
            p.wait_for_timeout(300)
            expect(q('#visDbL')).to_have_text('−∞')
            p.evaluate('player.freeze=false;player.silent=true')
            expect(q('#visMessage')).to_contain_text('No signal')
            p.evaluate('player.silent=false')
            expect(q('#visDbL')).to_have_text('−20.2')
        p.click('#visStart')
        assert p.evaluate("player.stops===1")
        expect(q('#visDbL')).to_have_text('−∞')
        p.click('#visOther')
        expect(q('#visSource')).to_have_text('Demo')
        p.click('#visStart')
        p.click('#visStart')
        p.evaluate("player.status='running'")
        expect(q('#visDbL')).to_have_text('−20.2')
        p.evaluate('x8Back()')
        assert p.evaluate("player.stops===2 && !document.querySelector('main').inert && !fixture.reads.length")
        p.click('#connect')
        p.click('#loadCurve')
        expect(q('#openCurve')).to_be_visible()
        expect(q('#volLock')).to_have_count(0)
        p.click('#openVis')
        p.click('#visEQ')
        expect(q('#visPreset option')).to_have_count(7)
        expect(q('#visPreset')).to_have_value('6')
        expect(q('#visualizer [data-probe]')).to_have_count(0)
        p.click('#visClose')
        expect(q('#volumeDial')).to_have_attribute('aria-disabled','false')
        assert not errors,errors
        print('PASS',w,h,'tr' if tr else 'en','demo, drag, look sheet, winamp, X8 meters, zoom, EQ, permission, audio levels, Stop, Back, direct dial',flush=True)
    finally:
        p.close()

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--chromium',type=Path)
    args=ap.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        try:
            check_source_reset(browser)
            for w,h in [(390,844),(320,680),(430,932),(844,390),(640,360)]:
                run(browser,w,h,w in (320,640))
        finally:
            browser.close()
