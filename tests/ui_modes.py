"""Exercise saved modes on the packaged dashboard using only simulated X8 data."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from ui_monitor import FAKE, ASSETS
from ui_eq_setup import DIRECT

BRIDGE = """
fixture.picks=[];
fixture.base={name:'Studio',autoPre:0,canDel:1,preamp:-1,filters:[]};
fixture.curve=(key,model)=>{
  const d=X8Designer.parse(X8Designer.listening[key][model]);
  return {...d.preset,name:'Saved '+key,autoPre:0,canDel:1,
    filters:[...d.preset.filters.map(f=>({...f,type:4})).reverse(),
      {type:4,fc:41,q:1,gain:0},{type:10}]};
};
fixture.seed=(model='lyd5')=>{
  Object.assign(fixture.state,{output:model==='t5'?2:0,dacGain:0,dacVolumeDirect:0});
  fixture.presets=[fixture.base,fixture.curve('music',model),fixture.curve('speech',model)];
};
X8.selectPeq=(host,id,s)=>{
  const x=JSON.parse(s);
  fixture.picks.push(x);
  setTimeout(()=>{
    if(fixture.writeFail)return x8Reply(id,false,'changed');
    if(!fixture.ignored){
      fixture.state.peqSelect=x.slot;
      fixture.state.msgCount++;
    }
    if(fixture.change)fixture.change();
    if(!fixture.noReply)x8Reply(id,!fixture.lost,fixture.lost?'timeout':true);
  },20);
};
X8.stepVolume=()=>{fixture.bad=true};
X8.enablePeq=()=>{fixture.bad=true};
X8.openEqEditor=output=>{fixture.editor=output};
"""

def check(browser, assets, size, tr=False, detailed=False, shots=None):
    page=browser.new_page(viewport=dict(width=size[0],height=size[1]),offline=True,is_mobile=True,has_touch=True)
    page.set_default_timeout(4000)
    page.add_init_script(FAKE+DIRECT+BRIDGE)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    q=page.locator
    js=page.evaluate
    def seed(device='lyd5',extra=''):
        page.goto((assets/'index.html').as_uri())
        js("X8Locale.set('"+('tr' if tr else 'en')+"')")
        js("fixture.seed('"+device+"');"+extra+";void 0")
        page.tap('#connect')
        page.tap('#quickPresets')
        page.tap('#presetModes')
    def act(key,action):
        expect(q('#mode-'+key)).to_have_attribute('data-action',action)
    def pick(key,slot):
        page.tap('#mode-'+key)
        act(key,'selected')
        expect(q('#modeUndo')).to_be_visible()
        assert js('fixture.picks.at(-1).slot')==slot
        assert js("fixture.state.volume===75 && !fixture.bad")
    def count(n):
        assert js("fixture.picks.length")==n
    def fit():
        limits=js("""()=>{
          const box=document.querySelector('#modePicker');
          const bad=[...box.querySelectorAll('button')].filter(b=>b.getClientRects().length).filter(b=>{
            const r=b.getBoundingClientRect();
            return r.top<0||r.bottom>innerHeight+1||r.left<0||r.right>innerWidth+1||
              b.scrollWidth>b.clientWidth+1||r.height<44;
          });
          return [box.scrollWidth-box.clientWidth,box.scrollHeight-box.clientHeight,bad.map(x=>x.id)];
        }""")
        assert max(limits[:2])<=1 and not limits[2],(size,tr,limits)
    def capture(name):
        if shots:
            page.screenshot(path=shots / ('modes-'+name+'-'+str(size[0])+('-tr' if tr else '-en')+'.png'))
    try:
        seed()
        act('speech','switch')
        act('stadium','setup')
        expect(q('#mode-stadium')).to_contain_text('X8’e uygula' if tr else 'Apply on X8')
        fit()
        capture('setup')
        js("document.getElementById('mode-speech').click()")
        count(0)
        pick('speech',2)
        count(1)
        fit()
        capture('selected')
        page.tap('#modeUndo')
        expect(q('#modeCurrent')).to_have_text('Studio')
        expect(q('#modeUndo')).to_be_hidden()
        count(2)
        assert js('fixture.picks[1].slot===0 && fixture.picks[1].prior.name==="Saved speech"')
        page.tap('#mode-stadium')
        expect(q('#setupName')).to_contain_text('Stadyum' if tr else 'Stadium')
        expect(q('#setupOpen')).to_be_enabled()
        assert js('!fixture.calls.length')
        page.tap('#setupOpen')
        expect(q('#eqSetup')).to_have_attribute('data-result','match')
        assert js("fixture.calls.map(x=>x.op)") == ['create','select']
        assert js("""fixture.calls[1].slot===3 && fixture.state.peqSelect===3 &&
          fixture.presets[3].preamp===-4 &&
          X8ModeSlots(fixture.curve('stadium','lyd5'),fixture.presets)[0]===3 &&
          fixture.editor===undefined && !fixture.design && !fixture.bad""")
        page.tap('#setupClose')
        act('stadium','selected')
        count(2)
        page.tap('#modeDone')
        expect(q('#modePicker')).to_be_hidden()
        if detailed:
            seed('t5',"fixture.lost=true;fixture.state.peqEnable=0;fixture.presets.reverse();fixture.state.peqSelect=2")
            pick('music',1)
            assert js("!fixture.bad && fixture.state.peqEnable===0 && fixture.picks[0].output===2")
            count(1)
            expect(q('#modeMessage')).to_contain_text('PEQ is off')
            js("fixture.state.volume++;fixture.state.msgCount++;Monitor.refresh()")
            expect(q('#modeUndo')).to_be_hidden()
            seed(extra="""fixture.presets.push({...fixture.curve('speech','lyd5'),name:'Speech copy'});
                fixture.presets[1].autoPre=1""")
            act('speech','duplicate')
            act('music','setup')
            page.tap('#mode-speech')
            expect(q('#eqSetup')).to_have_attribute('data-result','select')
            expect(q('#setupName')).to_have_text('Saved speech')
            assert js('!fixture.calls.length')
            page.tap('#setupOpen')
            expect(q('#eqSetup')).to_have_attribute('data-result','match')
            assert js('fixture.calls.length===1 && fixture.calls[0].op==="select" && fixture.calls[0].slot===2')
            page.tap('#setupClose')
            act('speech','selected')
            js('fixture.state.peqSelect=3;fixture.state.msgCount++;Monitor.refresh()')
            expect(q('#modeCurrent')).to_have_text('Speech copy')
            act('speech','selected')
            expect(q('#mode-speech')).to_contain_text('Slot 4')
            count(0)
            seed(extra="fixture.presets[2].preamp--")
            act('speech','setup')
            seed(extra="fixture.state.output=1")
            expect(q('#modeMessage')).to_contain_text('Select XLR')
            expect(q('#mode-speech')).to_be_disabled()
            seed(extra="fixture.base.autoPre=undefined")
            act('music','blocked')
            count(0)
            for extra in ["fixture.change=()=>fixture.presets[2].preamp--",
                          "fixture.change=()=>fixture.state.output=2",
                          "fixture.change=()=>fixture.state.volume++",
                          "fixture.change=()=>fixture.state.peqEnable=0",
                          "fixture.ignored=true","fixture.writeFail=true"]:
                seed(extra=extra)
                act('speech','switch')
                page.tap('#mode-speech')
                expect(q('#modeMessage')).to_contain_text('Switch not confirmed')
                expect(q('#modeUndo')).to_be_hidden()
                count(1)
            seed(extra="fixture.noReply=true")
            act('music','switch')
            page.tap('#mode-music')
            js('x8Lifecycle(false)')
            assert js("Monitor.view().modeResult==='unconfirmed'")
            count(1)
            seed()
            act('music','switch')
            js("fixture.presets[2].name='<b>Unsafe</b>'")
            page.locator('#mode-music').hover()
            page.mouse.down()
            js("fixture.state.msgCount++;fixture.state.peqSelect=2;Monitor.refresh()")
            expect(q('#modeCurrent')).to_have_text('<b>Unsafe</b>')
            page.mouse.up()
            expect(q('#modeCurrent b')).to_have_count(0)
            count(0)
            js("x8Back()")
            expect(q('#modePicker')).to_be_hidden()
        assert not errors,errors
        print("PASS",size,'tr' if tr else 'en','mode switching, verification, undo, direct create and select',flush=True)
    finally:
        page.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--chromium',type=Path)
    parser.add_argument('--assets',type=Path,default=ASSETS)
    parser.add_argument('--shots',type=Path)
    args=parser.parse_args()
    if args.shots:args.shots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        try:
            for size in [(390,844),(320,568),(568,320),(844,390)]:
                for tr in [False,True]:
                    check(b,args.assets.resolve(),size,tr,not tr and size[0]==390,args.shots)
        finally:
            b.close()
