"""Exercise Overview geometry and the central volume dial in a touch browser."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ui_compact import check_dashboard
from ui_monitor import FAKE, START
from ui_processing import TIMING


# CSS pixels available to the WebView, including shorter windows with system bars.
SIZES = [(320, 568), (360, 640), (360, 740), (390, 844), (412, 732),
         (412, 846), (412, 892), (432, 936)]


def check_controls(page, label, minimum=44):
    # A non-scrolling wrapper could still cut off its contents. Check clipping
    # ancestors and the actual target of a tap, without asking Playwright to
    # scroll anything into view.
    bad = page.evaluate("""([state,minimum])=>{
        const problems=[];
        if (document.querySelector('#volMinus,#volPlus,#volLock'))
            problems.push(['unexpected volume step or lock buttons']);
        const required=['#quickInput','#quickControls','#quickUnits','#volumeDial',
            '#peqLink','#quickEdit','#quickStudio','#openLevel',
            '#dashTools [data-tools=gear]','#dashTools [data-library]','#overviewProcessing',
            '#processingDetails'];
        const keys=['peqEnable','color_enable','loudness_enable','width_enable',
                    'crossfeed_enable','effect_enable'];
        for (const key of keys) required.push('#overviewProcessing [data-quick-key="'+key+'"]');
        if (state!=='demo') required.push('#quickModes');
        if (state==='pending') required.push('#loadCurve');
        if (state==='loaded'||state==='demo') required.push('#openCurve','.miniCurve');
        if (state==='stale'||state==='demo') required.push('#banner');
        const top=document.querySelector('main header').getBoundingClientRect().bottom;
        const bottom=document.querySelector('#tabs').getBoundingClientRect().top;
        for (const selector of required) {
            const el=document.querySelector('#connected '+selector);
            if (!el||!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))
                problems.push([selector,'missing or hidden']);
        }
        const knob=document.querySelector('#volumeDial');
        const dial=knob.getBoundingClientRect();
        const ring=knob.querySelector('svg').getBoundingClientRect();
        const [cx,cy]=[dial.left+dial.width/2,dial.top+dial.height/2];
        if (Math.abs(dial.width-dial.height)>1 || ring.width<dial.width*.95 ||
            ring.height<dial.height*.95)
            problems.push(['undersized or distorted dial', dial.toJSON(),ring.toJSON()]);
        // Guard the rendered ring in both orientations. Allow space for a
        // connection warning or demo banner and full-size tap targets when
        // the phone is short. At 390 × 844 the live dial must span ≥273px.
        if (minimum===44) {
            const banner=state==='stale'?48:state==='demo'?24:0;
            const minSize=innerHeight>innerWidth ?
                Math.min(innerWidth*.70,innerHeight*.37,innerHeight-435)-banner : innerHeight*.50;
            if (dial.width+1<minSize)
                problems.push(['small dial',dial.width,'minimum',minSize]);
            if (Math.abs(cx-innerWidth/2)>3 || Math.abs(cy-innerHeight/2)>innerHeight*.10)
                problems.push(['off-center dial',cx,cy]);
        }
        // All points around the rim must accept rotary gestures.
        if (knob.getAttribute('aria-disabled')==='false') {
            const radius=dial.width*.425;
            for (let i=0;i<12;i++) {
                const angle=i*Math.PI/6;
                const finger=document.elementFromPoint(cx+radius*Math.cos(angle),cy+radius*Math.sin(angle));
                if (!knob.contains(finger)) problems.push(['covered rim',i,finger?.id||finger?.className]);
            }
        }
        const toggles=document.querySelectorAll('#overviewProcessing [data-quick-key]');
        if (toggles.length!==6) problems.push(['expected six toggles',toggles.length]);
        for (const button of toggles) {
            const icon=button.querySelector('svg');
            if (!icon?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||
                Math.min(icon.getBoundingClientRect().width,icon.getBoundingClientRect().height)<12)
                problems.push([button.dataset.quickKey,'missing icon']);
            if (!(button.getAttribute('aria-label')||button.innerText).trim())
                problems.push([button.dataset.quickKey,'missing accessible name']);
            if (state==='stale'&&!button.disabled)
                problems.push([button.dataset.quickKey,'stale action enabled']);
        }
        const elements=document.querySelectorAll('#dashboard button,#volumeDial,.miniCurve,'+
            '#dashTools button,#overviewProcessing');
        for (const el of elements) {
            const box=el.getBoundingClientRect();
            const name=el.id||el.dataset.quickKey||el.textContent.trim().slice(0,22);
            if (!el.getClientRects().length) {
                if (el.closest('#overviewProcessing')) problems.push([name,'hidden control']);
                continue;
            }
            if (box.top<top-1||box.bottom>bottom+1||box.left<-1||box.right>innerWidth+1||
                !box.width||!box.height) problems.push([name,'bounds',box.toJSON()]);
            if (el.matches('button')&&Math.min(box.height,box.width)<minimum)
                problems.push([name,'small tap area',box.width,box.height]);
            if (el.matches('button,#overviewProcessing,#overviewProcessing *')&&el.clientWidth&&
                (el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1))
                problems.push([name,'content overflow']);
            for (let parent=el.parentElement;parent;parent=parent.parentElement) {
                const style=getComputedStyle(parent);
                if (style.display==='contents') continue;
                const r=parent.getBoundingClientRect();
                if ((style.overflowX!=='visible'&&(box.left<r.left-1||box.right>r.right+1))||
                    (style.overflowY!=='visible'&&(box.top<r.top-1||box.bottom>r.bottom+1))) {
                    problems.push([name,'clipped by',parent.id||parent.className]);
                    break;
                }
            }
            if (el.matches('button:enabled,#volumeDial:not([aria-disabled=true])')) {
                const target=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
                if (!el.contains(target)) problems.push([name,'covered by',target?.id||target?.className]);
            }
        }
        return problems;
    }""", [label,minimum])
    assert not bad, (label, page.viewport_size, page.locator('html').get_attribute('lang'), bad)


def swipe(page, session):
    # A vertical swipe across a quick switch must never toggle it. The
    # separate volume dial deliberately handles vertical drags itself.
    box = page.locator('#overviewProcessing [data-quick-key=color_enable]').bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    direction = 1 if y<100 else -1
    page.evaluate('fixture.moved=false;fixture.scrolled=false')
    for dy in (0, 20, 40, 60, 80):
        session.send('Input.dispatchTouchEvent', {
            'type': 'touchMove' if dy else 'touchStart',
            'touchPoints': [{'x': x, 'y': y + direction * dy}],
        })
    session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    page.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')
    result = page.evaluate('[fixture.moved, fixture.scrolled, fixture.commands]')
    assert result == [True, False, []], (page.viewport_size, result)
    check_dashboard(page, 'after swipe')


def run(browser, lang, shots):
    page = browser.new_page(offline=True, is_mobile=True, has_touch=True,
                            viewport=dict(width=390, height=844))
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.set_default_timeout(4000)
    page.add_init_script(FAKE + TIMING + """
        fixture.presets[0].name='Studio reference · Wide soundstage';
        document.addEventListener('touchmove',e=>{if(e.isTrusted)fixture.moved=true;},{passive:true});
        document.addEventListener('scroll',()=>fixture.scrolled=true,true);
    """)
    session = page.context.new_cdp_session(page)

    def sweep(label):
        for short, long in SIZES:
            for width, height in ((short, long), (long, short)):
                page.set_viewport_size(dict(width=width, height=height))
                check_dashboard(page, (lang, label))
                check_controls(page, label)
                if label == 'loaded':
                    swipe(page, session)
                    if shots:
                        page.screenshot(path=shots / f'overview-loaded-{width}-{height}-{lang}.png')
        # Split windows scale only the instrument area so it still fits
        # between the full-size app bar and the dock.
        for width, height in [(480,320),(568,300),(320,480),(480,500)]:
            page.set_viewport_size(dict(width=width, height=height))
            check_dashboard(page, (lang, label))
            check_controls(page, label, minimum=34)
            if label == 'loaded':
                swipe(page, session)
        print('PASS', lang, label, len(SIZES) * 2, 'phone and 4 split viewports', flush=True)

    try:
        page.goto(START)
        page.evaluate('lang=>X8Locale.set(lang)', lang)
        page.tap('#connect')
        expect(page.locator('#loadCurve')).to_be_visible()
        sweep('pending')
        page.tap('#loadCurve')
        expect(page.locator('#openCurve')).to_be_visible()
        sweep('loaded')
        page.evaluate("fixture.fail='offline';Monitor.refresh()")
        expect(page.locator('#dashboard.old #overviewProcessing')).to_be_visible()
        sweep('stale')
        page.tap('#status')
        page.tap('#stop')
        page.tap('#demo')
        expect(page.locator('#openCurve')).to_be_visible()
        sweep('demo')
        assert page.evaluate('fixture.commands') == []
        assert not errors, errors
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
        try:
            for language in ('en', 'tr'):
                run(browser, language, args.shots)
        finally:
            browser.close()
