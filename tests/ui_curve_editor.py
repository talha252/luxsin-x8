"""Offline curve editor checks in a mobile-sized comparison dialog."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ASSETS = Path(__file__).resolve().parents[1] / 'android' / 'assets'
PAGE = """<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>dialog{width:min(94vw,500px);max-height:94vh;background:var(--base);
border:1px solid var(--line);border-radius:18px;padding:16px;overflow:auto}</style>
<dialog><div id="host"></div></dialog>"""
MOUNT = """lang=>{
  X8Locale.set(lang);
  document.querySelector('dialog').showModal();
  window.results=[];
  window.openEditor=preset=>{
    window.cleanup?.();
    window.cleanup=X8CurveEditor(document.getElementById('host'), {
      preset, onDone:p=>results.push(p), onCancel:()=>results.push('cancel')
    });
  };
  openEditor(X8Profiles[0]);
}"""


def run(browser, width, height, lang, shots):
    context = browser.new_context(offline=True, is_mobile=True, has_touch=True,
                                  viewport=dict(width=width, height=height))
    page = context.new_page()
    page.set_default_timeout(3000)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url))
    el = page.locator
    action = lambda key: el(f'[data-ce={key}]')
    field = lambda key: el(f'input[name={key}]')

    def check(label):
        assert page.evaluate("""()=>{
            const dialog=document.querySelector("dialog");
            return dialog.scrollWidth<=dialog.clientWidth && document.body.scrollWidth<=innerWidth &&
                [...dialog.querySelectorAll('input,select,button')].every(el=>!el.getClientRects().length || el.offsetHeight>=44);
        }"""), (width, height, lang, label)
        if shots:
            page.screenshot(path=shots / f'curve-{width}-{lang}-{label}.png', animations='disabled')

    try:
        page.set_content(PAGE)
        for f in ['app.css', 'curve-editor.css', 'touch-eq.css']:
            page.add_style_tag(path=ASSETS / f)
        for f in ['locale.js', 'eq.js', 'profiles.js', 'meters.js', 'graph-studio.js',
                  'touch-eq.js', 'curve-editor.js']:
            page.add_script_tag(path=ASSETS / f)
        page.evaluate(MOUNT, lang)
        expect(action('done')).to_have_text('B olarak kullan' if lang == 'tr' else 'Use as B')
        expect(el('.cePoints circle')).to_have_count(3)
        check('initial')
        baseline = page.evaluate('X8Profiles[0]')
        before = el('.ceLine').get_attribute('d')
        el('.ceSelected').scroll_into_view_if_needed()
        scale = el('.ceChart svg').bounding_box()['width'] / 360
        point = el('.ceSelected').bounding_box()
        x, y = point['x'] + point['width']/2, point['y'] + point['height']/2
        # One decade right. Ignore the smaller vertical movement. Chromium may quantize moves to CSS pixels.
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 1, y - 1)
        expect(field('fc')).to_have_value('150')
        expect(field('gain')).to_have_value('-4')
        page.mouse.move(x + 102 * scale, y - 30 * scale, steps=6)
        page.mouse.up()
        assert 1450 <= int(field('fc').input_value()) <= 1550, field('fc').input_value()
        expect(field('gain')).to_have_value('-4')
        assert before != el('.ceLine').get_attribute('d')
        assert page.evaluate('!results.length')
        assert page.evaluate('X8Profiles[0]') == baseline
        field('fc').fill('1600')
        field('gain').fill('2.1')
        field('q').fill('1,25')
        expect(action('done')).to_be_disabled()
        expect(action('fit')).to_be_enabled()
        check('trim')
        action('fit').tap()
        expect(field('preamp')).to_have_value('-5,6' if lang == 'tr' else '-5.6')
        expect(action('done')).to_be_enabled()
        action('done').tap()
        result = page.evaluate('results[0]')
        assert result['name'] == baseline['name'] and result['autoPre'] == 0 and result['canDel'] == 1
        assert result['preamp'] == -5.6
        assert result['filters'][0] == dict(type=4, fc=1600, gain=2.1, q=1.25)
        assert page.evaluate('X8Profiles[0]') == baseline

        page.evaluate('openEditor({name:"Flat",filters:[],preamp:0})')
        expect(el('.cePoints circle')).to_have_count(1)
        expect(action('remove')).to_be_disabled()
        for key, bad, good in [('fc', '19', '20'), ('fc', '20001', '20000'),
                               ('gain', '15.1', '-15'), ('gain', '-0.01', '0.1'),
                               ('q', '0.09', '0.1'), ('q', '1.234', '10'),
                               ('preamp', '-15.1', '-15'), ('preamp', '0.1', '-0.1')]:
            field(key).fill(bad)
            expect(field(key)).to_have_attribute('aria-invalid', 'true')
            expect(action('done')).to_be_disabled()
            expect(action('add')).to_be_disabled()
            field(key).fill(good)
        expect(action('done')).to_be_enabled()
        action('add').tap()
        field('gain').fill('15')
        expect(action('done')).to_be_disabled()
        expect(action('fit')).to_be_disabled()
        check('limit')
        action('remove').tap()
        for _ in range(9):
            action('add').tap()
        expect(action('add')).to_be_disabled()
        expect(el('.cePoints circle')).to_have_count(10)
        check('ten')
        el('.curveEditor select').select_option('0')
        expect(field('fc')).to_have_value('20000')
        action('cancel').tap()
        assert page.evaluate('results.length===2 && results[1]==="cancel"')
        page.evaluate('openEditor({name:"Flat",filters:[],preamp:0})')
        # Real touch must retain capture when a drag reaches the plot boundaries.
        el('.ceChart svg').scroll_into_view_if_needed()
        chart = el('.ceChart svg').bounding_box()
        point = el('.ceSelected').bounding_box()
        channel = context.new_cdp_session(page)
        touch = lambda kind, pts: channel.send('Input.dispatchTouchEvent',
                                               dict(type='touch' + kind, touchPoints=pts))
        touch('Start', [dict(id=1, x=point['x'] + point['width']/2, y=point['y'] + point['height']/2)])
        touch('Move', [dict(id=1, x=chart['x'] + chart['width'] - 1, y=chart['y'] + 1)])
        touch('End', [])
        expect(field('fc')).to_have_value('20000')
        expect(field('gain')).to_have_value('0')
        point = el('.ceSelected').bounding_box()
        x = point['x'] + point['width']/2
        touch('Start', [dict(id=2, x=x, y=point['y'] + point['height']/2)])
        touch('Move', [dict(id=2, x=x, y=chart['y'] + 1)])
        touch('End', [])
        channel.detach()
        expect(field('fc')).to_have_value('20000')
        expect(field('gain')).to_have_value('15')
        expect(action('done')).to_be_disabled()
        assert page.evaluate("""()=>{
            const unsupported={preamp:0, filters:[{type:5,fc:1000,gain:1,q:1}]};
            openEditor(unsupported);
            return !X8CurveEditor.canEdit(unsupported) && !X8CurveEditor.canEdit({filters:"broken"}) &&
                X8CurveEditor.canEdit({filters:[]}) && X8CurveEditor.canEdit(X8Profiles[0]);
        }""")
        expect(action('done')).to_have_count(0)
        expect(action('cancel')).to_be_visible()
        page.evaluate('cleanup()')
        expect(el('.curveEditor')).to_have_count(0)
        # The unified editor owns only a working copy. A temporary listening
        # request is a separate callback fired once per completed gesture.
        page.evaluate("""()=>{
            const original = window.original = {name:'Studio', preamp:-3, autoPre:0, canDel:0, filters:[
                {type:'LOW_SHELF',fc:96,gain:2.4,q:.71},{type:4,fc:310,gain:-2,q:1},
                {type:'4',fc:2650,gain:2.6,q:1.2},{type:'6',fc:7500,gain:-1,q:.7}]};
            window.commits=[];
            window.cleanup=X8CurveEditor(document.getElementById('host'), {
              preset:original,original,rate:96000,
              onChange:(p,dirty,moving)=>{window.current=p; window.dirty=dirty; window.moving=moving},
              onCommit:p=>commits.push(p)
            });
        }""")
        assert page.evaluate("""()=>X8CurveEditor.canEditUnified(original) &&
            !X8CurveEditor.canEdit(original) &&
            !X8CurveEditor.canEditUnified({...original,autoPre:1}) &&
            !X8CurveEditor.canEditUnified({...original,filters:[{type:6,fc:7000,gain:2,q:.72}]}) &&
            !X8CurveEditor.canEditUnified({...original,filters:[{type:'NOTCH',fc:1000,gain:-4,q:.7}]}) &&
            !current && !dirty && !commits.length""")
        expect(el('.ceRate')).to_contain_text('96 kHz')
        ref = el('.ceOriginal').get_attribute('d')
        assert ref and el('.ceLine').get_attribute('d') == ref
        expect(action('type')).to_have_value('5')
        check('unified')

        def more():
            el('[data-touch=more]').click()

        def done():
            el('.eqOptions [data-ce=done]:visible').click()

        action('fit').click()
        assert page.evaluate("""current.preamp===-5.1 && original.preamp===-3 && dirty &&
            current.filters.map(f=>f.type).join()==='5,4,4,6' && commits.length===1""")
        more()
        action('bypass').click()
        done()
        assert page.evaluate("""current.filters[0].gain===0 && !('off' in current.filters[0]) &&
            commits.length===1 && commits[0].filters[0].gain===2.4""")
        expect(field('gain')).to_be_disabled()
        action('undo').click()
        assert page.evaluate('current.filters[0].gain===2.4')
        more()
        action('redo').click()
        expect(field('gain')).to_be_disabled()
        more()
        action('bypass').click()
        done()
        expect(field('gain')).to_be_enabled()
        count = page.evaluate('commits.length')
        more()
        field('q').fill('0.72')
        assert page.evaluate('current===null')
        field('q').fill('0.71')
        field('q').blur()
        done()
        el('[data-band="1"]').click()
        expect(el('[data-band="1"]')).to_have_attribute('aria-pressed', 'true')
        assert page.evaluate('commits.length') == count
        more()
        action('type').select_option('6')
        done()
        assert page.evaluate('current.filters[1].q===.7 && current.filters[1].type===6')
        action('undo').click()
        assert page.evaluate('current.filters[1].q===1 && current.filters[1].type===4')
        page.evaluate('cleanup.setRate(44100)')
        expect(el('.ceRate')).to_contain_text('44,1' if lang=='tr' else '44.1')
        assert ref != el('.ceOriginal').get_attribute('d')
        assert el('.ceOriginal').get_attribute('d') == el('.ceLine').get_attribute('d')
        page.evaluate('cleanup.setRate(8000)')
        assert page.evaluate('current===null')
        page.evaluate('cleanup.setRate(null)')
        expect(el('.ceRate')).to_contain_text('48 kHz')
        assert page.evaluate('current!==null')
        el('.ceSelected').scroll_into_view_if_needed()
        pt = el('.ceSelected').bounding_box()
        x, y = pt['x'] + pt['width']/2, pt['y'] + pt['height']/2
        count = page.evaluate('commits.length')
        page.mouse.click(x, y)
        page.mouse.down()
        page.mouse.move(x + 18, y + 6, steps=4)
        assert page.evaluate("""moving && Number(document.querySelector('#touchGraph').dataset.frequency)>310""")
        page.evaluate('cleanup.cancelGesture()')
        page.mouse.up()
        assert page.evaluate('!moving && current.filters[1].fc===310 && current.filters[1].gain===-2')
        assert page.evaluate('commits.length') == count
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 18, y + 6, steps=4)
        assert page.evaluate('commits.length') == count
        page.mouse.up()
        assert page.evaluate('commits.length') == count+1
        assert page.evaluate('current.filters[1].fc>310 && current.filters[1].gain===-2')
        check('unified-drag')
        action('undo').click()
        assert page.evaluate('current.filters[1].fc===310 && current.filters[1].gain===-2')
        more()
        action('reset').click()
        assert page.evaluate('!dirty && current===null && original.filters[1].fc===310')
        expect(action('fit')).to_be_enabled()
        assert not errors, errors
        assert not requests, requests
        print(f'PASS  {width}×{height} {lang} local drag, trim guard, shelves, history, bypass and preview events')
    finally:
        context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            for size in [(320, 568, 'en'), (320, 568, 'tr'), (568, 320, 'tr'), (390, 844, 'en'), (800, 1024, 'tr')]:
                run(b, *size, args.shots)
        finally:
            b.close()
