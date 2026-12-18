"""Exercise the packaged preset pane with synthetic X8 data and no bridge."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

ASSETS = Path(__file__).resolve().parents[1] / "android" / "assets"

FIXTURE = """
window.lang='en';
window.X8Locale={get:()=>lang};
window.preset=(name,canDel=1)=>({name,canDel,preamp:-1.5,autoPre:1,brand:'Studio',
  model:'Model A',form:'Over-ear',target:'Studio',filters:[{type:4,fc:500,gain:-3,q:0.71}]});
window.make=(extra={})=>{
  window.calls=[];
  window.bank={peqSelect:1,peqEnable:1,peq:[preset('Studio',0),preset('Bass'),preset('Low'),
    preset('<img id=probe src=x>'),preset('Long'.repeat(20)),preset('Stereo'),preset('Desk')]};
  window.opts={bank,state:{version:31},draft:preset('Bass'),
    backup:{at:1740000000000,bank:{peq:[preset('Desk')]}},
    safety:{at:1740000000000,bank:{peq:[preset('First')]}},
    choose:(p,i)=>calls.push(['choose',p,i]),edit:p=>calls.push(['edit',p]),
    submit:op=>calls.push(op),snapshot:()=>calls.push('snapshot'),...extra};
  window.manager=X8PresetManager(document.getElementById('host'),opts);
};
document.querySelector('dialog').showModal();
make();
"""


def exercise(page, assets, shots):
    page.set_default_timeout(3000)
    page.set_content('<meta name="viewport" content="width=device-width,initial-scale=1">'
                     '<dialog translate="no"><div id="host"></div></dialog>')
    for css in ("app.css", "preset-manager.css"):
        page.add_style_tag(path=assets / css)
    page.add_style_tag(content="""
        dialog{width:min(94vw,500px);max-height:94vh;overflow:auto;
          border:1px solid var(--line);border-radius:18px;background:var(--card);
          color:var(--text);padding:16px}""")
    page.add_script_tag(path=assets / "preset-manager.js")
    page.evaluate(FIXTURE)
    js, tap, fill = page.evaluate, page.tap, page.fill

    def slot(i):
        tap(f'[data-pm-slot="{i}"]')

    def layout(label):
        assert js("""() => {
          const d=document.querySelector('dialog');
          return d.scrollWidth<=d.clientWidth+1 &&
            [...document.querySelectorAll('#host button:not([hidden])')].every(b=>
              b.getBoundingClientRect().height>=44);
        }"""), label
        if shots:
            page.screenshot(path=shots / (label + ".png"))

    def commit(expected):
        assert js("calls.length") == 0
        js("document.getElementById('pmConfirm').click()")
        assert js("calls.length") == 0
        tap("#pmConfirm")
        assert js("calls") == [expected]
        assert page.is_disabled("#pmConfirm")

    layout("bank")
    assert not js("calls.length") and not page.locator("#probe").count()
    assert page.inner_text('[aria-current] .pmName') == "Bass"
    fill("#pmSearch", "  ＤＥＳＫ  ")
    assert page.locator(".pmRow:visible").count() == 1
    slot(6)
    tap("#pmChoose")
    assert js("calls") == [["choose", js("bank.peq[6]"), 6]]

    js("make()")
    slot(0)
    assert not page.locator("#pmRename,#pmPrev,#pmNext,#pmDelete").count()
    tap("#pmDuplicate")
    assert page.input_value("#pmName") == "Studio Copy"
    for invalid in ["", "     ", " Bass ", "ＳＴＵＤＩＯ", "studio", "X\u202eY", "X\u061cY"]:
        fill("#pmName", invalid)
        assert page.is_disabled("#pmReview"), invalid
    fill("#pmName", "  New Studio  ")
    tap("#pmReview")
    tap("#pmCancel")
    assert page.input_value("#pmName") == "New Studio"
    tap("#pmReview")
    layout("create")
    commit({"op": "create", "preset": js("preset('New Studio')")})
    assert js("bank.peq[0]") == js("preset('Studio',0)")

    js("make({openSave:true})")
    assert page.input_value("#pmName") == "Bass Copy"
    tap("#pmReview")
    commit({"op": "create", "preset": js("preset('Bass Copy')")})

    js("make()")
    slot(1)
    assert not page.locator("#pmDelete,#pmSelect").count()
    tap("#pmRename")
    assert page.is_disabled("#pmReview")
    fill("#pmName", "Low")
    assert page.is_disabled("#pmReview")
    fill("#pmName", "Late night")
    tap("#pmReview")
    commit({"op": "rename", "slot": 1, "name": "Late night"})

    for action, operation in [
        ("#pmPrev", {"op": "move", "slot": 1, "to": 0}),
        ("#pmNext", {"op": "move", "slot": 1, "to": 2}),
        ("#pmSelect", {"op": "select", "slot": 2}),
        ("#pmDelete", {"op": "delete", "slot": 2}),
    ]:
        js("make()")
        slot(operation["slot"])
        tap(action)
        tap("#pmCancel")
        tap(action)
        commit(operation)

    js("make({state:{version:28},draft:null})")
    assert not page.locator("#pmSave").count()
    slot(2)
    assert not page.locator("#pmRename,#pmPrev,#pmNext").count()
    tap("#pmEdit")
    assert js("calls") == [["edit", js("bank.peq[2]")]]
    js("calls[0][1].filters[0].gain=10")
    assert js("bank.peq[2].filters[0].gain") == -3

    js("make()")
    slot(2)
    tap("#pmDelete")
    js("bank.peqSelect=2")
    tap("#pmConfirm")
    assert not js("calls.length") and page.is_disabled("#pmConfirm")

    js("make()")
    tap("#pmBackup")
    tap("#pmCancel")
    tap("#pmBackup")
    commit("snapshot")
    js("make({backup:null,safety:null})")
    assert page.is_disabled("#pmBrowse")
    assert not page.locator("#pmSafety").count()
    tap("#pmBackup")
    assert js("calls") == ["snapshot"]

    for source, name in [("#pmBrowse", "Desk Copy"), ("#pmSafety", "First")]:
        js("make()")
        tap(source)
        slot(0)
        assert not page.locator("#pmSelect,#pmDelete,#pmRename,#pmPrev,#pmNext").count()
        tap("#pmDuplicate")
        assert page.input_value("#pmName") == name
        tap("#pmReview")
        commit({"op": "create", "preset": js(f"preset('{name}')")})
    js("make()")
    tap("#pmSafety")
    slot(0)
    tap("#pmChoose")
    assert js("calls") == [["choose", js("preset('First')"), -1]]

    js("make({bank:{peqSelect:0,peq:Array.from({length:50},(_,i)=>preset('P'+i))},openSave:true})")
    assert page.is_disabled("#pmSave")
    slot(49)
    assert page.is_disabled("#pmDuplicate") and page.is_disabled("#pmNext")
    js("make({bank:{peqSelect:0,peq:[preset('A'),preset('ａ')]}})")
    assert page.is_disabled("#pmSave")
    js("make({bank:{peqSelect:0,peq:[preset('A'),{name:'B',invalid:1}]}})")
    assert page.is_disabled("#pmSave") and page.is_disabled('[data-pm-slot="1"]')
    js("make({state:{version:31,peqSelect:2}})")
    assert page.is_disabled("#pmSave")
    slot(2)
    assert not page.locator("#pmDelete,#pmRename,#pmPrev,#pmNext").count()

    page.set_viewport_size({"width": 320, "height": 560})
    js("lang='tr';make({selectedName:'Low'})")
    assert page.inner_text(".pmSaved .pmName") == "Low"
    layout("narrow-tr")
    slot(4)
    layout("long-tr")
    tap("#pmDuplicate")
    assert js("document.getElementById('pmName').value.length") == 80
    layout("name-tr")
    tap("#pmReview")
    layout("review-tr")
    assert js("manager.back()") and js("manager.back()")
    tap("#pmDelete")
    layout("delete-tr")
    assert not js("calls.length")
    page.set_viewport_size({"width": 740, "height": 340})
    tap("#pmCancel")
    tap("#pmDelete")
    commit({"op": "delete", "slot": 4})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--assets", type=Path, default=ASSETS)
    parser.add_argument("--shots", type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium)
        page = browser.new_page(viewport={"width": 390, "height": 800}, has_touch=True, offline=True)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        exercise(page, args.assets, args.shots)
        assert not errors, errors
        browser.close()
    print("Preset manager passed offline checks for creation, review, A/B, backups, slot safeguards and EN/TR layouts.")


if __name__ == "__main__":
    main()
