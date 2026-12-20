"""Measure v0.27 vs v0.28 touch dispatch in an offline browser.

Pass the two asset directories containing index.html. The bridge is simulated.
This measures app work up to the bridge call, excluding Android, Wi-Fi and audio.
"""
import argparse
import json
import math
from pathlib import Path
from statistics import median

from playwright.sync_api import expect, sync_playwright
from ui_workbench import DIRECT, FAKE, PREVIEW


PROBE = """()=>{
    X8Locale.set('en');
    fixture.presets[0].filters=[40,80,160,315,630,1250,2500,5000,10000,15000]
        .map(fc=>({type:4,fc,gain:-2,q:1}));
    const send=X8.liveEq, factory=X8GraphStudio;
    let up, drew;
    fixture.trace=[];
    addEventListener('pointerup',e=>{
        if(e.target.id==='ruler'){ up=performance.now(); drew=false; }
    },true);
    window.X8GraphStudio=options=>{
        const graph=factory(options);
        return {...graph, draw(o){drew=true;return graph.draw(o)}};
    };
    X8.liveEq=(host,id,raw)=>{
        const elapsed=performance.now()-up;
        const x=JSON.parse(raw);
        fixture.trace.push({elapsed,drew,op:x.op,bands:x.preset?.filters.length});
        send(host,id,raw);
    };
}"""


def block(browser, assets, version):
    page = browser.new_page(viewport={"width": 390, "height": 844}, offline=True,
                            has_touch=True, is_mobile=True)
    page.set_default_timeout(10000)
    try:
        page.add_init_script(FAKE + DIRECT + PREVIEW)
        page.goto((assets.resolve() / "index.html").as_uri())
        page.evaluate(PROBE)
        page.tap("#connect")
        page.tap("#quickEdit")
        expect(page.locator("#wbLive")).to_be_enabled()
        page.tap("#wbLive")
        page.tap("[data-axis=gain]")
        ruler = page.locator("#ruler")
        right = ruler.bounding_box()["width"] - 18
        # Four warm-up cuts, then alternate without reaching the saved curve.
        for n in range(16):
            x = right if n >= 4 and n % 2 == 0 else 18
            ruler.tap(position={"x": x, "y": 20})
            page.wait_for_function("""n=>{
                const v=Monitor.view();
                return fixture.trace.length===n && v.live && !v.busy && v.liveEqAction!=='sending' &&
                    v.state.msgCount===fixture.state.msgCount && v.peq?.msgCount===fixture.state.msgCount;
            }""", arg=n + 1)
        trace = page.evaluate("fixture.trace")
        assert page.evaluate("!fixture.bad && !fixture.enables.length")
        assert all(t["op"] == "audition" and t["bands"] == 10 and t["drew"] == (version == 27)
                   and math.isfinite(t["elapsed"]) and t["elapsed"] >= 0 for t in trace), trace
        return [t["elapsed"] for t in trace[4:]]
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("v27", type=Path)
    parser.add_argument("v28", type=Path)
    parser.add_argument("--chromium", type=Path)
    args = parser.parse_args()
    assets = {27: args.v27, 28: args.v28}
    values = {27: [], 28: []}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=["--disable-dev-shm-usage"])
        try:
            print("Chromium", browser.version, flush=True)
            for version in [27, 28, 28, 27, 28, 27, 27, 28]:
                times = block(browser, assets[version], version)
                print(version, "block median", round(median(times), 3), "ms", flush=True)
                values[version].extend(times)
        finally:
            browser.close()
    for version, times in values.items():
        p95 = sorted(times)[math.ceil(.95 * len(times)) - 1]
        print(version, "n", len(times), "median", round(median(times), 3), "ms",
              "p95", round(p95, 3), "ms")
    print(json.dumps(values))


if __name__ == "__main__":
    main()
