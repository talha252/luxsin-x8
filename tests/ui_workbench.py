"""Exercise the unified editor inside the packaged app using a synthetic X8."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_monitor import ASSETS, FAKE
from ui_eq_setup import DIRECT

# Keep the same independently simulated save, insert, select and enable behavior
# as the direct-apply suite. A temporary curve never changes the saved bank.
PREVIEW = """
(() => {
  const f=fixture, persist=X8.liveEq;
  X8.liveEq=(host,id,raw)=>{
    const x=JSON.parse(raw);
    if(!['audition','restore'].includes(x.op))return persist(host,id,raw);
    f.calls.push(x);
    const s=f.state;
    if(host!==f.host||x.state.msgCount!==s.msgCount||x.bank.msgCount!==s.msgCount||
       x.state.output!==s.output||x.bank.peqSelect!==s.peqSelect||
       JSON.stringify(x.bank.peq)!==JSON.stringify(f.presets))f.bad=true;
    if(x.op==='audition')f.previewOutput=s.output;
    const reply=()=>{
      if(f.failOp===x.op)return x8Reply(id,false,f.failure);
      if(x.op==='restore')delete f.previewOutput;
      s.msgCount++;
      const bank={peq:f.presets,msgCount:s.msgCount,peqSelect:s.peqSelect,peqEnable:s.peqEnable};
      x8Reply(id,true,JSON.parse(JSON.stringify({state:s,bank})));
    };
    if(f.hold)f.delayed=reply;
    else setTimeout(reply,20);
  };
})();
"""


def exercise(browser, assets, size, lang, shots):
    w, h = size
    p = browser.new_page(viewport=dict(width=w, height=h), offline=True,
                         is_mobile=True, has_touch=True)
    p.set_default_timeout(5000)
    p.add_init_script(FAKE + DIRECT + PREVIEW)
    errors = []
    p.on('pageerror', lambda err: errors.append(str(err)))
    p.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    q, tap, js = p.locator, p.tap, p.evaluate
    gain = q('.ceUnified input[name=gain]')
    freq = q('.ceUnified input[name=fc]')

    def set_gain(n):
        if not gain.is_visible():
            tap('[data-touch=more]')
        gain.fill(n)
        if n != '16':
            tap('.eqOptions [data-ce=done]:visible')

    def calls(*ops):
        actual = js('fixture.calls.map(x=>x.op)')
        assert actual == list(ops), (actual, ops)
        assert js("""!fixture.bad && !fixture.enables.length && fixture.state.input===1 &&
            fixture.state.volume===75 && fixture.original.every(saved=>
              fixture.presets.some(row=>JSON.stringify(row)===JSON.stringify(saved)))""")

    def settled(count):
        p.wait_for_function("""n=>{
          const v=Monitor.view();
          return fixture.calls.length>=n && v.live && !v.busy && v.liveEqAction!=='sending' &&
            v.state.msgCount===fixture.state.msgCount && v.peq?.msgCount===fixture.state.msgCount;
        }""", arg=count)

    def start(extra='', entry='#quickEdit', editable=True):
        p.goto((assets / 'index.html').as_uri())
        js('lang=>X8Locale.set(lang)', lang)
        js(extra + ';fixture.original=JSON.parse(JSON.stringify(fixture.presets));void 0')
        tap('#connect')
        if entry == '#openCurve':
            tap('#loadCurve')
        elif entry == '#editPicked':
            tap('[data-tab=equalizer]')
            tap('#pick')
            tap('[data-eq-slot="1"]')
        elif entry == '#editDraft':
            tap('#quickStudio')
            tap('[data-preset=music]')
        tap(entry)
        expect(q('#eqWorkbench')).to_be_visible()
        settled(0)
        if editable:
            expect(q('#touchGraph')).to_be_visible()
        calls()

    def refresh(patch):
        js(patch + ';fixture.state.msgCount++;Monitor.refresh()')
        settled(js('fixture.calls.length'))

    def check_fit(label):
        if shots:
            p.screenshot(path=shots / f'editor-{w}-{h}-{lang}-{label}.png', animations='disabled')
        clipped = js("""()=>{
          const root=document.querySelector('#eqSetup[open]') ||
            document.querySelector('#eqWorkbench');
          return [root,...root.querySelectorAll('button')].filter(b=>b.getClientRects().length &&
            b.scrollWidth>b.clientWidth+1).map(b=>[b.id||b.textContent,b.scrollWidth,b.clientWidth]);
        }""")
        assert not clipped, (label, w, h, lang, clipped)
        assert js("""() => {
          const ids = document.querySelector('#eqSetup[open]') ?
            ['setupOpen','setupClose'] : ['wbLearn','wbOriginal','wbEdited','wbApply','wbReturn'];
          return ids.every(id => {
            const button=document.getElementById(id);
            if (button.hidden) return true;
            const r=button.getBoundingClientRect();
            return r.top>=0 && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
              button.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
          });
        }"""), (label, w, h, lang)

    def result(state):
        expect(q('#eqSetup')).to_have_attribute('data-result', state)

    def point():
        pt = q('.ceUnified .ceSelected')
        pt.scroll_into_view_if_needed()
        box = pt.bounding_box()
        return box['x'] + box['width']/2, box['y'] + box['height']/2

    try:
        # Exercise both the unloaded and loaded Overview entries. The active
        # row is Studio at 500 Hz. The former B candidate is Voice at 800 Hz.
        start(entry='#quickEdit' if lang == 'en' else '#openCurve')
        expect(freq).to_have_value('500')
        expect(gain).to_have_value('-2')
        expect(q('#wbLearn')).to_have_accessible_name('EQ tutorial' if lang == 'en' else 'EQ rehberi')
        expect(q('#wbLearn')).to_be_visible()
        expect(q('.ceRate')).to_contain_text('96')
        baseline = q('.ceOriginal').get_attribute('d')
        assert baseline and baseline == q('.ceLine').get_attribute('d')
        set_gain('-4')
        assert q('.ceOriginal').get_attribute('d') == baseline != q('.ceLine').get_attribute('d')
        expect(q('#wbEdited')).to_be_enabled()
        check_fit('draft')
        js("document.getElementById('wbEdited').click()")
        calls()
        tap('#wbEdited')
        settled(1)
        calls('audition')
        expect(q('#wbLearn')).to_be_disabled()
        assert js('fixture.calls[0].preset.filters[0].gain===-4 && Monitor.view().previewActive')
        tap('#wbOriginal')
        settled(2)
        calls('audition', 'restore')
        expect(q('#wbLearn')).to_be_enabled()
        assert js('!Monitor.view().previewActive')
        tap('#wbEdited')
        settled(3)
        # Apply while auditioning. Only the preview can be restored before
        # review. No persistent changes are allowed before a trusted tap.
        tap('#wbApply')
        result('create')
        calls('audition', 'restore', 'audition', 'restore')
        expect(q('#setupCurrent')).to_have_text('Studio')
        expect(q('#setupDelta')).to_contain_text('1')
        expect(q('#setupPre')).to_contain_text('→')
        name = q('#setupName').inner_text()
        assert name and name not in ('Studio', 'Voice')
        check_fit('review')
        js('fixture.insertAt=0')
        tap('#setupOpen')
        result('match')
        ops = ['audition', 'restore', 'audition', 'restore', 'create', 'select']
        calls(*ops)
        assert js("""fixture.presets.length===3 && fixture.state.peqSelect===0 &&
          fixture.presets[0].filters[0].gain===-4 && fixture.calls[5].bank.peqSelect===1 &&
          fixture.calls[5].slot===0""")
        tap('#setupClose')
        assert q('#wbSource option').all_text_contents().count('X8 · ' + name) == 1
        expect(q('#wbReturn')).to_be_enabled()
        check_fit('applied')
        tap('#wbReturn')
        settled(7)
        calls(*ops, 'select')
        assert js('fixture.state.peqSelect===1 && fixture.presets[1].name==="Studio"')

        if size == (390, 844) and lang == 'en':
            # The same app edit a second time must reuse the row inserted at
            # zero. An unchanged review can never create another copy.
            set_gain('-4')
            tap('#wbApply')
            result('select')
            expect(q('#setupName')).to_have_text(name)
            tap('#setupOpen')
            result('match')
            tap('#setupCheck')
            result('match')
            expect(q('#setupOpen')).to_be_hidden()
            calls(*ops, 'select', 'select')
            assert js('fixture.presets.length===3')

            start('fixture.autoSelect=true;fixture.hold=true')
            set_gain('-3')
            tap('#wbApply')
            result('create')
            tap('#setupOpen')
            result('sending')
            expect(q('#setupClose')).to_be_disabled()
            assert js('x8Back()')
            result('sending')
            js('fixture.hold=false;fixture.delayed()')
            result('match')
            calls('create')
            tap('#setupClose')
            # After applying B, listening to A is now temporary. Switching
            # back restores the selected B without persisting a different row.
            tap('#wbOriginal')
            settled(2)
            assert js('fixture.calls[1].preset.filters[0].gain===-2')
            tap('#wbEdited')
            settled(3)
            calls('create', 'audition', 'restore')
            assert js('fixture.state.peqSelect===2 && !Monitor.view().previewActive')

            # Recreate the same edit at full capacity. The exact match must
            # be reused even if its name is unrelated to the current preset.
            start("""fixture.presets[1].filters[0]={type:4,fc:500,gain:-4,q:1};
              while(fixture.presets.length<50)
                fixture.presets.push({...fixture.presets[0],name:'Other '+fixture.presets.length})""")
            set_gain('-4')
            tap('#wbApply')
            result('select')
            expect(q('#setupName')).to_have_text('Voice')
            tap('#setupOpen')
            result('match')
            calls('select')
            assert js('fixture.state.peqSelect===1 && fixture.presets.length===50')

            start(entry='#editPicked')
            expect(freq).to_have_value('800')
            calls()
            # Local source selection is independent of what the X8 saved.
            source = q('#wbSource')
            source.press('Home')
            expect(freq).to_have_value('500')
            set_gain('-5')
            source.press('ArrowDown')
            tap('#wbStay')
            expect(gain).to_have_value('-5')
            source.press('ArrowDown')
            tap('#wbDiscard')
            expect(freq).to_have_value('800')
            expect(q('#wbName')).to_have_text('Studio')
            calls()
            start(entry='#editDraft')
            assert js("""document.querySelectorAll('.ceUnified .cePoints [data-node]').length===
                fixture.music().filters.length""")
            calls()

            start()
            set_gain('16')
            expect(q('#wbApply')).to_be_disabled()
            expect(q('#wbEdited')).to_be_disabled()
            set_gain('3')
            expect(q('#wbEdited')).to_be_disabled()
            tap('[data-ce=fit]')
            expect(q('.ceUnified input[name=preamp]')).to_have_value('-3')
            expect(q('#wbEdited')).to_be_enabled()
            tap('[data-ce=undo]')
            expect(q('#wbEdited')).to_be_disabled()
            tap('[data-touch=more]')
            tap('[data-ce=redo]')
            expect(q('#wbEdited')).to_be_enabled()
            tap('[data-touch=more]')
            tap('[data-ce=reset]')
            expect(gain).to_have_value('-2')
            calls()
            tap('[data-touch=more]')
            tap('[data-ce=bypass]')
            tap('.eqOptions [data-ce=done]:visible')
            expect(gain).to_be_disabled()
            tap('#wbEdited')
            settled(1)
            calls('audition')
            assert js('fixture.calls[0].preset.filters[0].gain===0')
            tap('#wbOriginal')
            settled(2)
            tap('[data-touch=more]')
            tap('[data-ce=bypass]')
            tap('.eqOptions [data-ce=done]:visible')
            expect(gain).to_have_value('-2')
            calls('audition', 'restore')

            # A second touch must not commit an unfinished drag. Lifecycle
            # interruption rolls the point back without adding an undo step.
            for interruption in ('pause', 'rate', 'route'):
                start()
                tap('#wbLive')
                x, y = point()
                p.mouse.move(x, y)
                p.mouse.down()
                p.mouse.move(x + 5, y + 18, steps=4)
                expect(gain).not_to_have_value('-2')
                expect(q('#wbStatus')).not_to_contain_text('Refresh')
                for control in ('wbLearn', 'wbApply', 'wbEdited', 'wbOriginal', 'wbLive', 'wbClose', 'wbSource'):
                    expect(q('#' + control)).to_be_disabled()
                if interruption == 'pause':
                    js('x8Lifecycle(false);x8Lifecycle(true)')
                    settled(0)
                elif interruption == 'route':
                    refresh('fixture.state.output=2')
                else:
                    refresh("fixture.state.audioFormat='PCM 48 kHz'")
                p.mouse.up()
                expect(gain).to_have_value('-2')
                expect(freq).to_have_value('500')
                expect(q('.ceUnified [data-ce=undo]')).to_be_disabled()
                expect(q('#wbLive')).to_have_attribute('aria-pressed', 'false')
                expect(q('#wbLearn')).to_be_enabled()
                if interruption == 'route':
                    # The route warning stays, but another poll of that
                    # same route must not discard a new local-only drag.
                    x, y = point()
                    p.mouse.move(x, y)
                    p.mouse.down()
                    p.mouse.move(x + 5, y + 18, steps=4)
                    refresh('fixture.state.output=2')
                    p.mouse.up()
                    expect(gain).not_to_have_value('-2')
                    expect(q('#wbEdited')).to_be_disabled()
                calls()

            # A local lesson cannot inherit live audition from the editor.
            start()
            set_gain('-4')
            tap('#wbLive')
            js("document.getElementById('wbLearn').click()")
            expect(q('#eqTutorial')).to_be_hidden()
            expect(q('#wbLive')).to_have_attribute('aria-pressed', 'true')
            tap('#wbLearn')
            expect(q('#eqTutorial')).to_be_visible()
            expect(q('#wbLive')).to_have_attribute('aria-pressed', 'false')
            assert js('x8Back()')
            expect(q('#eqTutorial')).to_be_hidden()
            expect(gain).to_have_value('-4')
            calls()

            # A live preview may end at the X8. Do not keep highlighting
            # Edited or resume sending when the last preview disappeared.
            start()
            set_gain('-4')
            tap('#wbLive')
            tap('#wbEdited')
            settled(1)
            expect(q('#wbEdited')).to_have_attribute('aria-pressed', 'true')
            refresh('delete fixture.previewOutput')
            expect(q('#wbEdited')).to_have_attribute('aria-pressed', 'false')
            expect(q('#wbLive')).to_have_attribute('aria-pressed', 'false')
            expect(q('#wbLearn')).to_be_enabled()
            calls('audition')

            # If PEQ turns off while previewing, do not direct the user
            # to a disabled Restore control. Reactivation still needs a tap.
            start()
            set_gain('-4')
            tap('#wbEdited')
            settled(1)
            refresh('fixture.state.peqEnable=0')
            expect(q('#wbEdited')).to_have_attribute('aria-pressed', 'false')
            expect(q('#wbOriginal')).to_be_disabled()
            expect(q('#wbStatus')).to_contain_text('Check PEQ')
            refresh('fixture.state.peqEnable=1')
            expect(q('#wbOriginal')).to_be_enabled()
            expect(q('#wbEdited')).to_be_disabled()
            calls('audition')
            tap('#wbOriginal')
            settled(2)
            calls('audition', 'restore')

            # A touch must not send on pointer-down or every move. A full
            # gesture only auditions once, and only on a trusted release.
            start()
            x, y = point()
            p.mouse.move(x, y)
            p.mouse.down()
            p.mouse.move(x + 1, y + 22, steps=5)
            p.mouse.up()
            expect(gain).not_to_have_value('-2')
            calls()
            tap('#wbLive')
            for gesture in range(2):
                expect(q('#wbLive')).to_have_attribute('aria-pressed', 'true')
                x, y = point()
                p.mouse.move(x, y)
                p.mouse.down()
                p.mouse.move(x + 5, y + 18, steps=5)
                calls(*(['audition'] * gesture))
                p.mouse.up()
                settled(gesture + 1)
                calls(*(['audition'] * (gesture+1)))
            expect(q('#wbLive')).to_have_attribute('aria-pressed', 'true')
            assert js('fixture.calls[0].preset.filters[0].gain < -3')
            assert js('fixture.calls[1].preset.filters[0].gain < fixture.calls[0].preset.filters[0].gain')
            tap('#wbClose')
            expect(q('#wbLearn')).to_be_disabled()
            tap('#wbStay')
            calls('audition', 'audition')
            tap('#wbClose')
            tap('#wbDiscard')
            settled(3)
            calls('audition', 'audition', 'restore')
            expect(q('#eqWorkbench')).to_be_hidden()

            start('fixture.state.peqEnable=0')
            set_gain('-3')
            expect(q('#wbEdited')).to_be_disabled()
            tap('#wbApply')
            result('create')
            tap('#setupOpen')
            result('off')
            calls('create', 'select')
            assert js('fixture.state.peqEnable===0')

            # The enable-only review targets the saved original and leaves
            # the edited copy on the phone until a separate Apply.
            start('fixture.state.peqEnable=0')
            set_gain('-3')
            tap('#wbEnable')
            result('off')
            calls()
            tap('#setupOpen')
            result('match')
            tap('#setupClose')
            expect(gain).to_have_value('-3')
            expect(q('#wbEdited')).to_be_enabled()
            assert js('fixture.enables.length===1 && !fixture.calls.length && !fixture.bad')

            # Editing a supported shelf must preserve its type and Q through
            # serialization. A preset outside the editable range is read-only.
            start('Object.assign(fixture.presets[0].filters[0],{type:5,q:.7})')
            set_gain('-3')
            tap('#wbEdited')
            settled(1)
            calls('audition')
            assert js("""fixture.calls[0].preset.filters[0].type===5 &&
                fixture.calls[0].preset.filters[0].q===.7""")
            for change in ['fixture.presets[0].autoPre=1',
                           'Object.assign(fixture.presets[0].filters[0],{type:5,q:1.12})']:
                start(change, editable=False)
                expect(gain).to_have_count(0)
                expect(q('#wbApply:enabled:visible')).to_have_count(0)
                calls()

            # Conversion requires an explicit local action. The automatic
            # starting row and all filters survive without any writes.
            start('fixture.presets[0].autoPre=1;fixture.presets[0].filters[0].gain=4', editable=False)
            tap('#wbManual')
            expect(gain).to_have_value('4')
            expect(q('.ceUnified input[name=preamp]')).to_have_value('-4')
            calls()
            tap('#wbApply')
            result('create')
            tap('#setupOpen')
            result('match')
            calls('create', 'select')
            assert js('fixture.presets[0].autoPre===1 && fixture.presets[2].autoPre===0')

            for change in ['fixture.state.output=2', 'fixture.state.peqSelect=1']:
                start()
                set_gain('-3')
                refresh(change)
                expect(gain).to_have_value('-3')
                expect(q('#wbEdited')).to_be_disabled()
                expect(q('#wbApply')).to_be_disabled()
                calls()

            start()
            set_gain('-4')
            tap('#wbApply')
            result('create')
            refresh('fixture.presets[0].filters[0].gain=-7')
            result('changed')
            expect(q('#setupOpen')).to_be_hidden()
            assert not js('fixture.calls.length || fixture.bad')

            # Simulate pausing while the preview command is in flight.
            # The old callback must not replay the command or open Apply.
            start('fixture.hold=true')
            set_gain('-3')
            tap('#wbEdited')
            expect(q('#wbEdited')).to_be_disabled()
            js('x8Lifecycle(false);fixture.delayed();x8Lifecycle(true)')
            settled(1)
            js('Monitor.refresh()')
            settled(1)
            expect(q('#eqSetup')).to_be_hidden()
            expect(gain).to_have_value('-3')
            calls('audition')
            assert js("Monitor.view().previewActive && Monitor.view().liveEqAction==='unconfirmed'")
        assert not errors, errors
        print('PASS', size, lang, 'EQ editor, A/B, restore, verified Apply and return', flush=True)
    finally:
        p.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--assets', type=Path, default=ASSETS)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            for viewport in [(390, 844), (320, 640), (844, 390)]:
                for language in ('en', 'tr'):
                    exercise(browser, args.assets.resolve(), viewport, language, args.shots)
        finally:
            browser.close()
