"""Direct EQ on the packaged UI using a simulated Android bridge and preset bank."""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright, expect
from ui_monitor import ASSETS, FAKE

# Model independent device replies. A save can insert anywhere and may select
# the new row, and the second command must always use the verified bank.
DIRECT = """
(() => {
  const f=fixture, clone=x=>JSON.parse(JSON.stringify(x));
  Object.assign(f.state,{dacGain:0,dacVolumeDirect:0});
  f.presets=['Studio','Voice'].map((name,i)=>({name,canDel:1,autoPre:0,preamp:-1,
    filters:[{type:4,fc:i?800:500,gain:-2,q:1}]}));
  f.music=()=>({...X8Designer.parse(X8Designer.listening.music.lyd5).preset,canDel:1,autoPre:0});
  f.calls=[];
  f.enables=[];
  X8.openEqEditor=X8.copyDesign=X8.selectPeq=X8.stepVolume=X8.changeControl=()=>f.bad=true;
  X8.previewPending=output=>f.previewOutput===output;
  X8.enablePeq=(host,id,raw)=>{
    f.enables.push(JSON.parse(raw));
    f.state.peqEnable=1;
    f.state.msgCount++;
    setTimeout(()=>x8Reply(id,true,true),15);
  };
  X8.liveEq=(host,id,raw)=>{
    const x=JSON.parse(raw),s=f.state;
    f.calls.push(x);
    if(host!==f.host||x.bank.msgCount!==s.msgCount||x.state.msgCount!==s.msgCount||
       x.bank.peqSelect!==s.peqSelect||x.state.output!==s.output||
       JSON.stringify(x.bank.peq)!==JSON.stringify(f.presets))f.bad=true;
    const reply=()=>{
      if(f.failOp===x.op)return x8Reply(id,false,f.failure);
      if(x.op==='create'){
        const slot=f.insertAt??f.presets.length;
        f.presets.splice(slot,0,{autoPre:0,canDel:1,...clone(x.preset)});
        if(f.autoSelect)s.peqSelect=slot;
        else if(s.peqSelect>=slot)s.peqSelect++;
        if(f.damage)f.presets[slot].preamp--;
      }else if(x.op==='select'){
        if(!f.ignoreSelection)s.peqSelect=x.slot;
      }else f.bad=true;
      s.msgCount++;
      x8Reply(id,true,clone({state:s,bank:{peq:f.presets,peqSelect:s.peqSelect,
        peqEnable:s.peqEnable,msgCount:s.msgCount}}));
    };
    if(f.hold)f.delayed=reply;
    else setTimeout(reply,20);
  };
})();
"""


def exercise(b, assets, lang, w, h, shots):
    p=b.new_page(viewport=dict(width=w,height=h),offline=True,is_mobile=True,has_touch=True)
    p.set_default_timeout(4500)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda request:errors.append(request.url) if request.url.startswith('http') else None)
    p.add_init_script(FAKE+DIRECT)
    el,tap,js=p.locator,p.tap,p.evaluate

    def result(code):
        expect(el('#eqSetup')).to_have_attribute('data-result',code,timeout=4000)

    def capture(name):
        if shots:
            p.screenshot(path=shots/f'setup-{w}-{h}-{lang}-{name}.png',animations='disabled')

    def check(name):
        capture(name)
        dims=js("""()=>{const root=document.getElementById('eqSetup');
          return [root.scrollHeight-root.clientHeight,root.scrollWidth-root.clientWidth,
            [...root.querySelectorAll('button')].filter(b=>b.getClientRects().length)
            .every(b=>{const r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&
              r.left>=0&&r.right<=innerWidth&&b.scrollWidth<=b.clientWidth+1&&
              b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})]}""")
        assert dims[0]<=1 and dims[1]<=1 and dims[2], (w,h,lang,name,dims)

    def calls(*ops, enables=0):
        assert js('fixture.calls.map(x=>x.op)')==list(ops)
        assert js('fixture.enables.length')==enables
        assert js('!fixture.bad && fixture.state.volume===75 && fixture.state.input===1')

    def start(extra='',editor='music'):
        p.goto((assets/'index.html').as_uri())
        js('lang=>X8Locale.set(lang)',lang)
        js(extra+';fixture.original=JSON.stringify(fixture.presets);void 0')
        tap('#connect')
        if editor=='bank':
            tap('[data-tab=equalizer]')
            el('#pick').tap()
            el('[data-eq-slot="1"]').tap()
            expect(el('#selectOnX8')).to_be_visible()
            calls()
            tap('#selectOnX8')
        else:
            tap('#quickStudio')
            expect(el('#aiLyd')).to_have_attribute('aria-pressed','true')
            expect(el('#localMode')).to_have_attribute('aria-pressed','true')
            expect(el('#handoff')).to_be_hidden()
            tap('#predict' if editor=='local' else '[data-preset=music]')
            expect(el('#setupEQ')).to_be_visible()
            expect(el('#copyBatch')).to_be_hidden()
            if not extra and editor=='music':
                capture('start')
                assert js("""()=>{const r=document.getElementById('setupEQ').getBoundingClientRect();
                    return r.top>=0&&r.bottom<=document.getElementById('tabs').getBoundingClientRect().top}""")
            tap('#setupEQ')
        expect(el('#eqSetup')).to_be_visible()
        expect(el('#eqSetup')).not_to_contain_text('Batch Edit')
        calls()

    def settled():
        p.wait_for_function("""()=>{const v=Monitor.view();return v.live && !v.busy &&
          v.peq?.msgCount===fixture.state.msgCount && v.liveEqAction!=='sending'}""")

    try:
        start()
        result('create')
        check('apply')
        expect(el('#setupCurrent')).to_have_text('Studio')
        assert js("""document.querySelector('#setupCurrent').getBoundingClientRect().bottom <=
            document.querySelector('#setupName').getBoundingClientRect().top""")
        expect(el('#eqSetup')).to_contain_text('-2 dB')
        expect(el('#eqSetup')).to_contain_text('Gentle' if lang=='en' else 'Hafif')
        if lang=='en':
            expect(el('#setupOpen')).to_contain_text('Create & apply')
        js('document.getElementById("setupOpen").click()')
        calls()
        tap('#setupOpen')
        result('match')
        calls('create','select')
        expect(el('#setupCurrent')).to_have_text(el('#setupName').inner_text())
        assert js("""fixture.state.peqSelect===2 && fixture.calls[1].slot===2 &&
          JSON.stringify(fixture.presets.slice(0,2))===fixture.original &&
          fixture.presets[2].canDel===1 && X8ModeSlots(fixture.music(),fixture.presets)[0]===2""")
        expect(el('#setupOpen')).to_be_hidden()
        check('match')
        tap('#setupCheck')
        result('match')
        calls('create','select')
        tap('#setupClose')
        tap('#setupEQ')
        result('match')
        expect(el('#setupOpen')).to_be_hidden()
        calls('create','select')
        js('fixture.state.output=2;fixture.state.msgCount++')
        tap('#setupCheck')
        result('route')
        expect(el('#setupOpen')).to_be_hidden()
        assert js('x8Back()')
        expect(el('#eqSetup')).to_be_hidden()
        expect(el('#aiResult')).to_be_visible()
        tap('#aiT5')
        tap('[data-preset=stadium]')
        tap('#setupEQ')
        result('create')
        js('fixture.autoSelect=true;fixture.insertAt=0')
        tap('#setupOpen')
        result('match')
        calls('create','select','create')
        assert js("""fixture.state.peqSelect===0 && fixture.calls[2].state.output===2 &&
          X8ModeSlots(X8Designer.parse(X8Designer.listening.stadium.t5).preset,fixture.presets)[0]===0""")
        js('x8Lifecycle(false)')
        result('offline')
        expect(el('#setupOpen')).to_be_hidden()
        js('x8Lifecycle(true)')
        result('match')
        calls('create','select','create')
        tap('#setupClose')
        tap('#status')
        tap('#stop')
        tap('#demo')
        tap('[data-tab=equalizer]')
        tap('[data-tab=studio]')
        tap('[data-preset=speech]')
        expect(el('#setupEQ')).to_be_hidden()
        calls('create','select','create')

        if (w,h,lang)==(390,844,'en'):
            # The same curve under a different name and in a different order
            # is a match. Bypassed and zero-gain peak slots have no effect.
            start("""const row=fixture.music();row.name='Saved music';
                row.filters.reverse().push({type:10},{type:4,fc:55,q:1,gain:0});
                fixture.presets[1]=row;fixture.state.peqEnable=0""")
            result('select')
            expect(el('#setupName')).to_have_text('Saved music')
            expect(el('#setupOpen')).to_contain_text('Select on X8')
            check('select')
            tap('#setupOpen')
            result('off')
            calls('select')
            assert js('fixture.state.peqEnable===0 && JSON.stringify(fixture.presets)===fixture.original')
            expect(el('#setupOpen')).to_contain_text('Enable PEQ')
            tap('#setupOpen')
            result('match')
            calls('select',enables=1)
            assert js('fixture.enables[0].peqSelect===1')
            js("fixture.state.audioFormat='PCM 44.1 kHz / 96 kHz';fixture.state.msgCount++")
            tap('#setupCheck')
            result('unknown')
            expect(el('#setupOpen')).to_be_hidden()
            calls('select',enables=1)
            js('fixture.state.dsp_enable=0;fixture.state.msgCount++')
            tap('#setupCheck')
            result('bypass')
            calls('select',enables=1)

            # Same-name but different preamp or Auto status needs a new name,
            # including when the new preset is inserted *before* the original.
            for change in ['autoPre=1','preamp=-7']:
                start(f"""fixture.presets[0]=fixture.music();fixture.presets[0].name='LYD 5 · Music';
                    fixture.presets[0].{change};fixture.insertAt=0""")
                result('create')
                target=el('#setupName').inner_text()
                assert target and target!='LYD 5 · Music'
                tap('#setupOpen')
                result('match')
                calls('create','select')
                assert js('fixture.presets[0].name')==target
                assert js("""fixture.calls[1].slot===0 && fixture.calls[1].bank.peqSelect===1 &&
                    fixture.state.peqSelect===0 && JSON.stringify(fixture.presets.slice(1))===fixture.original""")

            start(editor='local')
            result('create')
            tap('#setupOpen')
            result('match')
            calls('create','select')
            assert js("""X8ModeSlots(X8Designer.parse('X8EQ1 lyd5 2 bass_down vocal_up').preset,
                fixture.presets)[0]===2""")
            start(editor='bank')
            result('select')
            expect(el('#setupName')).to_have_text('Voice')
            tap('#setupOpen')
            result('match')
            calls('select')
            assert js('fixture.state.peqSelect===1 && JSON.stringify(fixture.presets)===fixture.original')

            for state,expected in [
                ('delete fixture.presets[1].canDel','invalid'),
                ('fixture.previewOutput=0','preview'),
                ("fixture.presets=Array.from({length:50},(_,i)=>({...fixture.presets[0],name:'Slot '+i}))",'full')]:
                start(state)
                result(expected)
                expect(el('#setupOpen')).to_be_hidden()
                calls()

            for mode in (1,2):
                start(f'fixture.state.dacVolumeDirect={mode}')
                result('invalid')
                expect(el('#setupResult')).to_contain_text('Fixed XLR output')
                expect(el('#setupOpen')).to_be_hidden()
                calls()

            # An in-flight refresh must not redirect a finger from Create
            # to Select, even when the new target is valid in its own right.
            start()
            result('create')
            el('#setupOpen').hover()
            p.mouse.down()
            js('fixture.presets[1]=fixture.music();fixture.state.msgCount++;Monitor.refresh()')
            result('select')
            p.mouse.up()
            calls()

            # A failed or inconsistent readback must never trigger selection
            # or replay a mutation, including after a manual refresh.
            for state,ops in [
                ("fixture.failOp='create';fixture.failure='backup'",['create']),
                ("fixture.failOp='create';fixture.failure='timeout'",['create']),
                ("fixture.damage=true",['create']),
                ("fixture.ignoreSelection=true",['create','select'])]:
                start(state)
                result('create')
                tap('#setupOpen')
                result('error')
                settled()
                calls(*ops)
                tap('#setupCheck')
                result('select' if len(ops)==2 else 'create')
                calls(*ops)

            for action in ['pause','close']:
                start('fixture.hold=true')
                result('create')
                tap('#setupOpen')
                result('sending')
                if action=='pause':
                    js('x8Lifecycle(false);fixture.delayed();x8Lifecycle(true)')
                else:
                    tap('#setupClose')
                    js('fixture.delayed()')
                settled()
                calls('create')
        assert not errors,errors
        print('PASS',w,h,lang,'direct EQ, create, select, auto-selection, route, resume and demo',flush=True)
    finally:
        p.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--chromium',type=Path)
    parser.add_argument('--assets',type=Path,default=ASSETS)
    parser.add_argument('--shots',type=Path)
    args=parser.parse_args()
    if args.shots: args.shots.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium,args=['--disable-dev-shm-usage'])
        try:
            for size in [(390,844),(320,640),(412,732),(844,390),(640,360)]:
                for lang in ('en','tr'):
                    exercise(browser,args.assets.resolve(),lang,*size,args.shots)
        finally:
            browser.close()
