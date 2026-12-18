"""Check that primary listening controls fit without hidden or obscured actions."""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright
from ui_monitor import START


def run(browser, width, height, lang):
    page = browser.new_page(viewport={"width": width, "height": height},
                            offline=True, has_touch=True, is_mobile=True)
    page.set_default_timeout(3000)
    page.add_init_script("window.TrackLevel = {pick: () => true}")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def fits(mode):
        result = page.evaluate("""() => {
          const root = document.getElementById("levelTool");
          if(root.scrollWidth > root.clientWidth || root.scrollHeight > root.clientHeight)
            return [root.scrollWidth, root.scrollHeight, root.clientWidth, root.clientHeight];
          for(const el of root.querySelectorAll("button,input,summary")){
            if(el.tagName !== "SUMMARY" && el.closest("details:not([open])"))continue;
            const box = el.getBoundingClientRect();
            if(!box.width || !box.height)continue;
            const top = document.elementFromPoint(box.x+box.width/2, box.y+box.height/2);
            if(!el.contains(top) || box.height < 44 || box.bottom > root.clientHeight || box.top < 0)
              return [el.id || el.textContent, box.toJSON(), top?.id];
          }
          return null;
        }""")
        assert result is None, (width, height, lang, mode, result)
        assert not errors, errors

    try:
        page.goto(START)
        if lang == "tr":
            page.click("#quickLanguage")
        page.click("#welcome [data-tools=gear]")
        page.click("#gearLevel")
        fits("initial")
        page.fill("#splDb", "30")
        fits("settings")
        page.click("#trackPick")
        page.evaluate("x8TrackLevel(true, -18, 30, '')")
        fits("file")
        page.fill("#splDb", "0")
        fits("warning")
        page.fill("#splDb", "30")
        page.click("#lv1")
        fits("voltage")
        page.click("#lv2")
        fits("seat")
        page.click("#levelT5")
        fits("headphones")
        page.click("#voltMode")
        fits("headphone voltage")
        print(f"PASS  {width}×{height} {lang} · all primary level actions on screen")
    finally:
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, args=["--disable-dev-shm-usage"])
        try:
            for viewport in [(320, 680), (390, 844), (430, 932), (844, 390)]:
                for language in ("en", "tr"):
                    run(browser, *viewport, language)
        finally:
            browser.close()
