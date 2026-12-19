"""Exercise startup, pairing and discovery in the packaged UI with no X8 or network."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from ui_monitor import PhoneFixture, ASSETS, FAKE


HOME = "192.168.1.100"
MOVED = "192.168.1.42"
OTHER = "192.168.1.77"
WRONG = "192.168.1.19"

# Simulate persistent native preferences separately from the dashboard's in-memory
# state. A delayed discovery callback may still arrive after stop or navigation.
LINK = """
(() => {
  const f=fixture;
  window.addEventListener('load',()=>window.x8StartLink?.(),{once:true});
  f.link=JSON.parse(sessionStorage.getItem('link')||'null')||
      {ip:f.host,paired:false,verified:false,auto:true};
  f.options=JSON.parse(sessionStorage.getItem('options')||'{}');
  if(f.options.hiddenStart)Object.defineProperty(document,'hidden',{value:true,configurable:true});
  f.calls=[];f.discovery=[];f.writes=[];f.stops=0;
  X8Files.load=()=>sessionStorage.getItem('library')||'';
  X8Files.save=raw=>{sessionStorage.setItem('library',raw);return true;};
  const persist=()=>sessionStorage.setItem('link',JSON.stringify(f.link));
  X8.getAddress=()=>f.link.ip;
  X8.savedLink=()=>JSON.stringify(f.link);
  f.setupReads=[];
  X8.getSpeakerSetup=()=>{ f.setupReads.push(f.link.ip);return ''; };
  X8.setAutoConnect=on=>{
    if(!f.link.paired)return false;
    f.link.auto=on;persist();return true;
  };
  X8.stop=()=>{f.stops++;f.review=null;};
  X8.connectAddress=(ip,id,mode)=>{
    f.calls.push([ip,mode]);
    const stop=f.stops;
    const reply=()=>{
      const error=(f.options.errors||{})[ip];
      if(mode==='saved'&&(!f.link.paired||!f.link.auto))
        return x8Reply(id,false,'wrong_device');
      if(mode==='replace'&&f.review!==ip)return x8Reply(id,false,'changed');
      if(error && !(error==='different' && mode==='replace')){
        f.review=error==='different'&&mode==='manual' ? ip : null;
        return x8Reply(id,false,error);
      }
      f.review=null;
      if(f.stops===stop){
        f.link={...f.link,ip,verified:true,paired:!f.options.noIdentity};
        persist();
      }
      x8Reply(id,true,JSON.parse(JSON.stringify(f.state)));
    };
    if(f.options.holdConnect)f.lateConnect=reply;
    else setTimeout(reply,25);
  };
  X8.findX8=id=>{
    f.review=null;
    f.discovery.push(id);
    const result=()=>x8Found(id,f.options.found||[],f.options.error||'');
    if(f.options.holdFind)f.lateFind=result;
    else setTimeout(result,30);
  };
  for(const key of ['changeControl','enablePeq','selectPeq','stepVolume','liveEq'])
    X8[key]=()=>f.writes.push(key);
})();
"""


def exercise(browser, assets, size, lang, shots):
    page = browser.new_page(viewport=dict(width=size[0], height=size[1]),
                            offline=True, is_mobile=True, has_touch=True)
    page.set_default_timeout(4500)
    phone = PhoneFixture(page, FAKE + LINK)
    errors, network = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: network.append(req.url) if req.url.startswith("http") else None)
    tap, js, q = page.tap, page.evaluate, page.locator

    def check_calls(*expected, searches=0):
        assert js("fixture.calls") == [list(item) for item in expected], js("fixture.calls")
        assert js("fixture.discovery.length") == searches
        assert js("!fixture.saved.length && !fixture.writes.length")
        assert not errors and not network, (errors, network)

    def reload(link=None, **options):
        js("""([link,opts])=>{
          if(link)sessionStorage.setItem('link',JSON.stringify(link));
          sessionStorage.setItem('options',JSON.stringify(opts));
        }""", [link, options])
        phone.open()
        assert js("X8Locale.get()") == lang

    def fit(stage):
        assert js("document.documentElement.scrollWidth <= innerWidth+1"), (size, lang, stage)
        clipped = js("""() => [...document.querySelectorAll(
            'dialog[open], [data-x8-ip], #remembered, #findX8, #connect, #switchX8, #cancelSwitch'
          )].filter(el=>el.getClientRects().length && el.scrollWidth>el.clientWidth+1)
            .map(el=>[el.id,el.clientWidth,el.scrollWidth])""")
        assert not clipped, (size, lang, stage, clipped)
        if shots:
            page.screenshot(path=shots / f"reconnect-{stage}-{size[0]}-{lang}.png",
                            animations="disabled")

    def live(ip):
        expect(q("#dashboard")).to_be_visible()
        assert js("Monitor.view().live && Monitor.view().ip") == ip
        assert js("fixture.link.ip") == ip

    def disconnect():
        tap("#status")
        tap("#stop")
        expect(q("#welcome")).to_be_visible()
        assert js("!Monitor.view().connected")

    saved = dict(ip=HOME, paired=True, verified=True, auto=True)
    moved = dict(ip=MOVED, same=True)
    other = dict(ip=OTHER, same=False)
    old_auto = (HOME, "saved")
    try:
        # v0.21 had an address, but no native identity. Explicitly verify it once.
        phone.open((assets / "index.html").as_uri())
        if lang == "tr":
            tap("#quickLanguage")
        assert js("X8Locale.get()") == lang
        expect(q("#host")).to_have_value(HOME)
        expect(q("#findX8")).to_be_visible()
        check_calls()
        tap("#connect")
        live(HOME)
        check_calls((HOME, "manual"))
        reload()
        live(HOME)
        check_calls(old_auto)
        disconnect()
        expect(q("#host")).to_have_value(HOME)
        expect(q("#autoConnect")).to_be_visible()
        expect(q("#autoConnect")).to_be_checked()
        fit("saved")
        js("x8Lifecycle(false);x8Lifecycle(true);x8StartLink()")
        expect(q("#welcome")).to_be_visible()
        check_calls(old_auto)

        # A deliberate opt-out persists across app launches. Mistyped addresses
        # cannot replace the verified IP, even after a failed connection.
        tap("#autoConnect")
        expect(q("#autoConnect")).not_to_be_checked()
        assert not js("fixture.link.auto")
        reload(errors={WRONG: "wrong_device"})
        expect(q("#autoConnect")).not_to_be_checked()
        check_calls()
        q("#host").fill(WRONG)
        expect(q("#remembered")).to_be_visible()
        tap("#connect")
        expect(q("#connect")).to_be_enabled()
        check_calls((WRONG, "manual"))
        assert js("fixture.link.ip") == HOME
        q("#host").fill(WRONG)
        tap("#remembered")
        live(HOME)
        check_calls((WRONG, "manual"), (HOME, "manual"))
        assert not js("fixture.link.auto")

        # DHCP moved our X8. The other result arrives first. Only the exact
        # match can trigger an automatic connection and it gets verified again.
        reload(saved, errors={HOME: "offline"}, found=[other, moved])
        live(MOVED)
        assert js("fixture.setupReads.at(-1)") == MOVED
        check_calls(old_auto, (MOVED, "saved"), searches=1)
        reload()
        live(MOVED)
        check_calls((MOVED, "saved"))

        # No match. User must choose the new device and approve the replacement.
        reload(saved, errors={HOME: "offline", OTHER: "different"}, found=[other])
        candidate = f'[data-x8-ip="{OTHER}"]'
        expect(q(candidate)).to_be_visible()
        check_calls(old_auto, searches=1)
        fit("found")
        tap(candidate)
        expect(q("#switchX8")).to_be_visible()
        expect(q("#linkDialog")).to_contain_text(HOME)
        expect(q("#linkDialog")).to_contain_text(OTHER)
        fit("replace")
        js("document.getElementById('switchX8').click()")
        check_calls(old_auto, (OTHER, "manual"), searches=1)
        assert js("fixture.link.ip") == HOME
        tap("#cancelSwitch")
        expect(q("#switchX8")).to_be_hidden()
        assert js("fixture.link.ip") == HOME
        q("#host").fill(f"http://{OTHER}/")
        tap("#connect")
        expect(q("#switchX8")).to_be_visible()
        tap("#switchX8")
        live(OTHER)
        assert js("fixture.setupReads.at(-1)") == OTHER
        check_calls(old_auto, (OTHER, "manual"), (OTHER, "manual"), (OTHER, "replace"),
                    searches=1)

        # Cancel a pending search before exploring the demo. A late callback
        # cannot switch from demo to live or remember the new address.
        reload({**saved, "auto": False}, holdFind=True, found=[moved])
        js("document.getElementById('findX8').click()")
        check_calls()
        tap("#findX8")
        expect(q("#cancelFind")).to_be_visible()
        fit("search")
        tap("#cancelFind")
        expect(q("#cancelFind")).to_be_hidden()
        assert js("fixture.stops>0")
        tap("#demo")
        expect(q("#dashboard")).to_be_visible()
        js("fixture.lateFind()")
        check_calls(searches=1)
        assert js("Monitor.view().demo && !fixture.reads.length && fixture.link.ip") == HOME

        if size == (390, 844):
            # A WebView may finish loading before its first visible frame.
            reload(saved, hiddenStart=True)
            check_calls()
            js("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));x8StartLink()")
            live(HOME)
            check_calls(old_auto)

            # Reassignment of the old IP and two claimed matches must not
            # silently choose either. Ignore duplicate and non-local results.
            reload(saved, errors={HOME: "wrong_device"},
                   found=[moved, moved, dict(ip=OTHER, same=True), dict(ip="203.0.113.9", same=True)])
            expect(q("#linkDialog [data-x8-ip]")).to_have_count(2)
            check_calls(old_auto, searches=1)
            tap("#cancelFind")
            assert js("fixture.link.ip") == HOME

            # Firmware missing a usable identity can save an address but it
            # must still require an explicit tap on subsequent launches.
            reload(dict(ip="", paired=False, verified=False, auto=True), noIdentity=True)
            expect(q("#host")).to_have_value("")
            for invalid in ("203.0.113.9", f"http://{HOME}/settings"):
                q("#host").fill(invalid)
                tap("#connect")
                check_calls()
            q("#host").fill(f"http://{HOME}/")
            tap("#connect")
            live(HOME)
            check_calls((HOME, "manual"))
            reload(noIdentity=True)
            expect(q("#host")).to_have_value(HOME)
            js("x8Lifecycle(false);x8Lifecycle(true);x8StartLink()")
            expect(q("#welcome")).to_be_visible()
            check_calls()

            # A pause invalidates a running lookup even if the saved device
            # would have qualified for automatic connection.
            reload(saved, errors={HOME: "offline"}, holdFind=True, found=[moved])
            page.wait_for_function("() => !!fixture.lateFind")
            js("x8Lifecycle(false);fixture.lateFind();x8Lifecycle(true);x8StartLink()")
            expect(q("#welcome")).to_be_visible()
            assert js("fixture.link.ip") == HOME
            check_calls(old_auto, searches=1)

            # Nor can a late response from a paused initial status check open
            # a dashboard or accidentally start a second reconnect.
            reload(saved, holdConnect=True)
            page.wait_for_function("() => !!fixture.lateConnect")
            js("x8Lifecycle(false);fixture.lateConnect();x8Lifecycle(true);x8StartLink()")
            expect(q("#welcome")).to_be_visible()
            assert js("!Monitor.view().connected && !fixture.reads.length")
            check_calls(old_auto)
        print("PASS", size, lang, "reconnect, DHCP move, approved replacement and demo isolation",
              flush=True)
    finally:
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--assets", type=Path, default=ASSETS)
    parser.add_argument("--shots", type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=["--disable-dev-shm-usage"])
        try:
            for viewport in [(390, 844), (320, 680), (844, 390)]:
                for language in ("en", "tr"):
                    exercise(browser, args.assets.resolve(), viewport, language, args.shots)
        finally:
            browser.close()
