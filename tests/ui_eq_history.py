"""Exercise EQ Studio history offline against synthetic Android device and storage bridges."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from ui_eq_setup import DIRECT
from ui_monitor import ASSETS, FAKE, PhoneFixture
from ui_workbench import PREVIEW

STORAGE = """
X8.getStudio = key => sessionStorage.getItem(key) || '';
X8.setStudio = (key, body) => {
  if (fixture.full) return false;
  if (body) sessionStorage.setItem(key,body);
  else sessionStorage.removeItem(key);
  return true;
};
"""


def exercise(browser, width, height, lang, shots):
    page = browser.new_page(viewport=dict(width=width, height=height), offline=True,
                            is_mobile=True, has_touch=True)
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") else None)
    phone = PhoneFixture(page, FAKE + DIRECT + PREVIEW + STORAGE)
    js, tap, find = page.evaluate, page.tap, page.locator

    def start(before="", *, convert=False):
        phone.open((ASSETS / "index.html").as_uri())
        js("language => X8Locale.set(language)", lang)
        if before:
            js(before)
        tap("#connect")
        tap("#quickEdit")
        if convert:
            tap("#wbManual")
        expect(find("#wbHistory")).to_be_enabled()
        expect(find("#touchGraph")).to_be_visible()

    def untouched():
        assert js("!fixture.bad && !fixture.calls.length && !fixture.enables.length")
        assert not errors, errors

    def history():
        tap("#wbHistory")
        expect(find("#eqHistory")).to_be_visible()
        assert js("eqHistory.scrollWidth <= eqHistory.clientWidth + 1")
        assert js("wbLive.getAttribute('aria-pressed') === 'false'")

    def save(name):
        find("#histName").fill(name)
        tap("#histSave")
        expect(find("#histName")).to_have_value("")

    try:
        start()
        history()
        expect(find("#histUndo")).to_be_disabled()
        expect(find(".histRow")).to_have_count(0)
        tap("#histSave")
        expect(find("#histStatus")).to_have_class("histError")
        save("Studio I")
        tap("#histClose")
        tap("[data-axis=q]")
        page.keyboard.press("ArrowRight")
        # More than the previous 64-step cap. Keyboard events exercise the same
        # increments as tapping a fine ruler, without introducing call delays.
        js("""() => {for(let i=0;i<69;i++)ruler.dispatchEvent(
          new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));}""")
        expect(find("#ruler")).to_have_attribute("aria-valuenow", "1.7")
        history()
        expect(find("#histUndo")).to_contain_text("70")
        save("Studio II")
        expect(find(".histRow")).to_have_count(3)
        expect(find("[data-hist=resume]")).to_be_disabled()
        if shots:
            page.screenshot(path=shots/f"history-{width}-{height}-{lang}.png", animations="disabled")
        tap("#histUndo")
        expect(find("#ruler")).to_have_attribute("aria-valuenow", "1.69")
        history()
        tap("#histRedo")
        expect(find("#ruler")).to_have_attribute("aria-valuenow", "1.7")
        tap("[data-touch=more]")
        tap(".eqOptions [data-ce=bypass]:visible")
        tap(".eqOptions [data-ce=done]:visible")
        history()
        expect(find(".histDraft")).to_be_visible()
        save("<b>literal</b>")
        assert js("!histRows.querySelector('b')")
        assert js("""() => {
          const key=Object.keys(sessionStorage).find(k=>k.startsWith('history-'));
          const raw=sessionStorage.getItem(key), snap=JSON.parse(raw).draft.snapshot;
          const filter=snap.doc.filters[0];
          return snap.axis==='q' && filter.off && filter.q===1.7 && filter.gain===-2 &&
            !raw.includes(fixture.host) && !raw.includes('liveEq') && !raw.includes('msgCount');
        }""")
        untouched()

        # A draft for the other output stays local even if the hardware switches
        # to that output mid-edit. The history is still bound to the opening
        # bank. Neither editing nor discarding may change its saved draft.
        records = """() => Object.fromEntries(Object.entries(sessionStorage)
            .filter(([k]) => k.startsWith('history-')))"""
        saved = js(records)
        for opening, target, model in ((0, 2, '#aiT5'), (2, 0, '#aiLyd')):
            phone.open((ASSETS / "index.html").as_uri())
            js("language => X8Locale.set(language)", lang)
            js("output => fixture.state.output = output", opening)
            tap("#connect")
            tap("#quickStudio")
            tap(model)
            tap("[data-preset=music]")
            tap("#editDraft")
            expect(find("#wbSource")).to_have_value("draft")
            expect(find("#wbHistory")).to_be_disabled()
            js("""out => {
                fixture.state.output = out; fixture.state.msgCount++; Monitor.refresh();
            }""", target)
            page.wait_for_function("out => Monitor.view().state.output === out", arg=target)
            tap("[data-axis=gain]")
            before = find("#ruler").get_attribute("aria-valuenow")
            for _ in range(3):
                page.keyboard.press("ArrowLeft")
            expect(find("#ruler")).not_to_have_attribute("aria-valuenow", before)
            assert js(records) == saved, "A draft reached the other output's history"
            for control in ("wbHistory", "wbEdited", "wbLive", "wbApply"):
                expect(find("#" + control)).to_be_disabled()
            tap("#wbClose")
            tap("#wbDiscard")
            expect(find("#eqWorkbench")).to_be_hidden()
            assert js(records) == saved
            untouched()

        # A fresh renderer opens Live off with the unchanged X8 selection.
        # Merely inspecting other contexts cannot discard the pending edit.
        for change in ("fixture.state.output=2", "fixture.presets[0].filters[0].fc=501"):
            start(change)
            history()
            expect(find(".histRow")).to_have_count(0)
            untouched()
        start()
        expect(find("#touchGraph")).to_have_attribute("data-gain", "-2")
        tap("#wbLive")
        expect(find("#wbLive")).to_have_attribute("aria-pressed", "true")
        history()
        expect(find(".histRow")).to_have_count(4)
        tap("[data-hist=resume]")
        expect(find("#eqHistory")).to_be_hidden()
        expect(find("#ruler")).to_have_attribute("aria-valuenow", "1.7")
        expect(find("#ruler")).to_have_attribute("aria-disabled", "true")
        expect(find("#wbLive")).to_have_attribute("aria-pressed", "false")
        history()
        expect(find("#histUndo")).to_contain_text("1")
        find("[data-hist=load]").nth(1).tap()
        expect(find("#ruler")).to_have_attribute("aria-disabled", "false")
        tap("[data-touch=undo]")
        expect(find("#ruler")).to_have_attribute("aria-disabled", "true")
        history()
        find("[data-hist=remove]").last.tap()
        page.keyboard.press("Escape")
        expect(find("[data-hist=confirm]")).to_have_count(0)
        expect(find(".histRow")).to_have_count(4)
        find("[data-hist=remove]").last.tap()
        tap("[data-hist=confirm]")
        expect(find(".histRow")).to_have_count(3)
        js("fixture.full=true")
        find("#histName").fill("Unavailable")
        tap("#histSave")
        expect(find("#histStatus")).to_have_class("histError")
        expect(find(".histRow")).to_have_count(3)
        js("fixture.full=false")
        tap("#histClose")
        tap("#wbClose")
        tap("#wbDiscard")
        expect(find("#eqWorkbench")).to_be_hidden()
        assert js("""() => {
           const key=Object.keys(sessionStorage).find(k=>k.startsWith('history-'));
           const data=JSON.parse(sessionStorage.getItem(key));
           return !data.draft && data.saved.length===2;
        }""")
        untouched()
        # Reject lost precision, invalid shelf Q and spoofed selection state.
        assert js("""() => {
          const s={doc:fixture.presets[0],axis:'q',selected:0}, valid=X8CurveEditor.snapshot;
          const invalid=f=>{const a=structuredClone(s);f(a);return !valid(a)};
          return !!valid(s) && invalid(a=>a.doc.filters[0].q=1.002) &&
            invalid(a=>a.doc.filters[0].type=6) && invalid(a=>a.doc.filters[0].off=1) &&
            invalid(a=>a.axis='not-an-axis') && invalid(a=>a.selected=1) &&
            invalid(a=>a.doc.filters=[]) && invalid(a=>a.doc.autoPre=1);
        }""")
        if lang == "en":
            # Inspecting another conversion without resuming it must not
            # delete the previous session's autosave.
            automatic = "fixture.presets[0].autoPre=1"
            start(automatic, convert=True)
            tap("[data-axis=q]")
            page.keyboard.press("ArrowRight")
            expect(find("#ruler")).to_have_attribute("aria-valuenow", "1.01")
            start(automatic, convert=True)
            expect(find("#wbHistory")).to_have_class("wbRecover")
            tap("#wbClose")
            tap("#wbDiscard")
            start(automatic, convert=True)
            history()
            tap("[data-hist=resume]")
            expect(find("#ruler")).to_have_attribute("aria-valuenow", "1.01")
            untouched()
            # An applied preset becomes the new recovery scope. Loading a draft
            # after restart must not replay the create or selection operation.
            start()
            tap("[data-axis=gain]")
            page.keyboard.press("ArrowLeft")
            tap("#wbApply")
            expect(find("#eqSetup")).to_have_attribute("data-result", "create")
            tap("#setupOpen")
            expect(find("#eqSetup")).to_have_attribute("data-result", "match")
            tap("#setupClose")
            expect(find("#wbReturn")).to_be_enabled()
            assert js("fixture.calls.map(x=>x.op)") == ["create", "select"]
            applied = js("fixture.presets[fixture.state.peqSelect]")
            assert applied["filters"][0]["gain"] == -2.1
            history()
            expect(find(".histRow")).to_have_count(0)
            tap("#histClose")
            tap("[data-axis=gain]")
            page.keyboard.press("ArrowLeft")
            history()
            expect(find(".histDraft")).to_have_count(1)
            tap("#histClose")
            tap("#wbReturn")
            expect(find("#wbReturn")).to_be_hidden()
            assert js("fixture.calls.map(x=>x.op)") == ["create", "select", "select"]
            history()
            expect(find(".histRow")).to_have_count(2)
            start("fixture.presets.push(" + json.dumps(applied) + ");fixture.state.peqSelect=2")
            history()
            expect(find(".histRow")).to_have_count(1)
            tap("[data-hist=resume]")
            expect(find("#touchGraph")).to_have_attribute("data-gain", "-2.2")
            untouched()
            start("""() => {
               const k=Object.keys(sessionStorage).find(x=>x.startsWith('history-0/["Studio",0,'));
               if(!k)throw new Error('Expected the manual Studio history');
               sessionStorage.setItem(k,'{broken');
            }""")
            history()
            expect(find("#histSave")).to_be_disabled()
            expect(find("#histStatus")).to_have_class("histError")
            assert js("Object.values(sessionStorage).includes('{broken')")
            untouched()
        print("PASS", width, height, lang, "undo, redo, snapshots, draft recovery, isolation", flush=True)
    finally:
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--shots", type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=["--disable-dev-shm-usage"])
        try:
            exercise(browser, 390, 844, "en", args.shots)
            exercise(browser, 320, 640, "tr", args.shots)
        finally:
            browser.close()
