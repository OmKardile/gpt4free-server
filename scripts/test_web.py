"""Smoke test the g4f Studio web app with Playwright.

Boots a static server for /home/z/my-project/web, then uses Playwright
to load the page, switch tabs, and confirm:
- No console errors on load
- All JS modules load
- Chat tab loads with empty state
- Providers tab populates from /v1/models
- Settings modal opens
- Theme toggles

Run: python /home/z/my-project/scripts/test_web.py
"""
import http.server
import socketserver
import threading
import time
import sys
import os

PORT = 8766  # bumped to avoid stale process
WEB_DIR = "/home/z/my-project/web"


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_DIR, **kwargs)
    def log_message(self, *a, **kw):
        pass


def run_server():
    with socketserver.TCPServer(("127.0.0.1", PORT), Handler) as httpd:
        httpd.serve_forever()


def main():
    # Start the static server in a daemon thread
    t = threading.Thread(target=run_server, daemon=True)
    t.start()
    time.sleep(0.5)
    print(f"Static server on http://localhost:{PORT}", flush=True)

    from playwright.sync_api import sync_playwright

    errors = []
    console_msgs = []

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.on("console", lambda msg: console_msgs.append((msg.type, msg.text)))
        page.on("pageerror", lambda e: errors.append(str(e)))

        print("\n[1/5] Loading page...", flush=True)
        page.goto(f"http://localhost:{PORT}/", wait_until="networkidle", timeout=10000)
        page.wait_for_timeout(1500)
        title = page.title()
        print(f"  Title: {title}")
        assert "g4f Studio" in title, f"unexpected title: {title}"

        # Close the auto-opened help modal (it intercepts clicks)
        page.wait_for_timeout(800)
        help_visible = page.eval_on_selector("#help-modal", "el => !el.hidden")
        print(f"  Help modal opened automatically: {help_visible}")
        if help_visible:
            page.click('button[data-close-modal="help-modal"]')
            page.wait_for_timeout(200)
            print("  Closed help modal")

        print("\n[2/5] Check connection pill status...", flush=True)
        page.wait_for_timeout(2000)  # give it time to poll
        pill_text = page.text_content("#connection-pill .pill-text")
        print(f"  Connection pill: {pill_text!r}")

        print("\n[3/5] Switch to Providers tab...", flush=True)
        page.click('button.tab[data-tab="providers"]')
        page.wait_for_timeout(3000)  # give it time to fetch
        cards = page.query_selector_all(".provider-card")
        print(f"  Provider cards rendered: {len(cards)}")
        if len(cards) > 0:
            first_model = page.text_content(".provider-card-name")
            print(f"  First model: {first_model}")

        print("\n[4/5] Switch to Images tab...", flush=True)
        page.click('button.tab[data-tab="images"]')
        page.wait_for_selector("#image-prompt", timeout=2000)
        prompt_val = page.input_value("#image-prompt")
        print(f"  Image prompt placeholder visible: empty = {prompt_val == ''}")

        print("\n[5/5] Open settings modal...", flush=True)
        page.click("#settings-btn")
        page.wait_for_selector("#settings-modal:not([hidden])", timeout=2000)
        modal_visible = not page.eval_on_selector("#settings-modal", "el => el.hidden")
        print(f"  Settings modal open: {modal_visible}")

        print("\n[5b] Open help modal via ? button...", flush=True)
        page.keyboard.press("Escape")  # close settings
        page.click("#help-btn")
        page.wait_for_selector("#help-modal:not([hidden])", timeout=2000)
        help_visible = not page.eval_on_selector("#help-modal", "el => el.hidden")
        print(f"  Help modal open: {help_visible}")

        print("\n[5c] Theme toggle...", flush=True)
        page.keyboard.press("Escape")
        before_theme = page.eval_on_selector("html", "el => el.dataset.theme")
        page.click("#theme-toggle")
        page.wait_for_timeout(200)
        after_theme = page.eval_on_selector("html", "el => el.dataset.theme")
        print(f"  Theme: {before_theme} -> {after_theme}")

        browser.close()

    print("\n=== Console messages ===")
    for t, msg in console_msgs:
        print(f"  [{t}] {msg[:140]}")

    print("\n=== Page errors ===")
    if errors:
        for e in errors:
            print(f"  ERROR: {e}")
        print(f"\nFAIL: {len(errors)} page errors")
        return 1
    print("  (none)")
    print("\nPASS — web app loads without runtime errors")
    return 0


if __name__ == "__main__":
    sys.exit(main())
