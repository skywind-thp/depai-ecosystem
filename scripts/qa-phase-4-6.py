#!/usr/bin/env python3
"""
Phase 4.6 – Automated Responsive, Accessibility & Regression QA (Playwright).
Runs against a local Vite preview server (http://127.0.0.1:4173) using mocked
/api/* responses where needed. Never writes to production data.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("QA_BASE_URL", "http://127.0.0.1:4173")
EVIDENCE_DIR = Path("docs/ui/evidence")
EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)

VIEWPORTS = [
    (375, 812),
    (430, 932),
    (768, 1024),
    (1366, 768),
    (1920, 1080),
]

ROUTES = [
    "/corporate",
    "/tech",
    "/roadmap",
    "/about",
    "/academy",
    "/partner",
    "/admin",
    "/builder",
]

A11Y_AUDIT_JS = """
() => {
  const issues = [];

  // 1. aria-label on generic elements without semantic role
  for (const el of document.querySelectorAll('[aria-label], [aria-labelledby]')) {
    const tag = el.tagName.toLowerCase();
    const role = el.getAttribute('role');
    if (['div', 'span', 'p'].includes(tag) && !role) {
      issues.push({
        rule: 'aria-prohibited-attr',
        severity: 'P2',
        detail: `<${tag}> has aria-label="${el.getAttribute('aria-label')}" without role`,
        selector: el.className ? `${tag}.${String(el.className).trim().split(/\\s+/)[0]}` : tag,
      });
    }
  }

  // 2. Buttons and links without accessible name
  for (const el of document.querySelectorAll('button, a[href]')) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const text = (el.textContent || '').trim();
    const aria = (el.getAttribute('aria-label') || '').trim();
    const title = (el.getAttribute('title') || '').trim();
    const imgAlt = el.querySelector('img[alt]')?.getAttribute('alt')?.trim() || '';
    if (!text && !aria && !title && !imgAlt) {
      issues.push({
        rule: 'accessible-name',
        severity: 'P1',
        detail: `<${el.tagName.toLowerCase()}> has no accessible name`,
        selector: String(el.className || '').slice(0, 60),
      });
    }
  }

  // 3. Form controls without label/aria-label
  for (const el of document.querySelectorAll('input, select, textarea')) {
    if (el.type === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const id = el.getAttribute('id');
    const hasForLabel = id && document.querySelector(`label[for="${CSS.escape(id)}"]`);
    const wrappedLabel = el.closest('label');
    const aria = (el.getAttribute('aria-label') || '').trim();
    const ariaBy = el.getAttribute('aria-labelledby');
    if (!hasForLabel && !wrappedLabel && !aria && !ariaBy) {
      issues.push({
        rule: 'label',
        severity: 'P1',
        detail: `<${el.tagName.toLowerCase()} name="${el.getAttribute('name') || ''}"> lacks associated label`,
        selector: el.getAttribute('placeholder') || el.tagName.toLowerCase(),
      });
    }
  }

  // 4. Touch target check (WCAG 2.5.8 minimum 24x24px)
  const smallTargets = [];
  for (const el of document.querySelectorAll('button, a[href]')) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none') continue;
    if (rect.width < 24 || rect.height < 24) {
      smallTargets.push({
        text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
      });
    }
  }

  // 5. Tablist / tab / tabpanel association check
  const tabIssues = [];
  for (const tab of document.querySelectorAll('[role="tab"]')) {
    const controls = tab.getAttribute('aria-controls');
    if (controls && !document.getElementById(controls)) {
      tabIssues.push(`tab "${tab.textContent.trim()}" aria-controls="${controls}" target missing`);
    }
  }

  // 6. Accordion aria-controls target check
  for (const btn of document.querySelectorAll('button[aria-expanded][aria-controls]')) {
    const targetId = btn.getAttribute('aria-controls');
    if (targetId && !document.getElementById(targetId)) {
      issues.push({
        rule: 'aria-controls-target',
        severity: 'P2',
        detail: `button "${(btn.textContent || '').trim().slice(0, 40)}" aria-controls="${targetId}" missing`,
        selector: targetId,
      });
    }
  }

  // 7. Duplicate IDs
  const seenIds = new Set();
  const dupIds = [];
  for (const el of document.querySelectorAll('[id]')) {
    const id = el.id;
    if (seenIds.has(id)) dupIds.push(id);
    seenIds.add(id);
  }

  // 8. Focus indicator check on .ds-field__control if present
  const fieldControl = document.querySelector('.ds-field__control');
  let fieldFocusOutline = null;
  if (fieldControl) {
    fieldControl.focus();
    const s = getComputedStyle(fieldControl);
    fieldFocusOutline = { outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineColor: s.outlineColor };
  }

  // 9. Simple luminance contrast check for visible text leaves
  function parseRgb(str) {
    const m = str.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
  }
  function lum([r, g, b]) {
    const a = [r, g, b].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function ratio(fg, bg) {
    const l1 = lum(fg);
    const l2 = lum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function effectiveBg(el) {
    let cur = el;
    while (cur && cur !== document.documentElement) {
      const bg = parseRgb(getComputedStyle(cur).backgroundColor);
      if (bg && bg[3] > 0.6) return bg;
      cur = cur.parentElement;
    }
    return [7, 17, 29, 1];
  }

  const lowContrast = [];
  for (const el of document.querySelectorAll('p, span, a, button, label, h1, h2, h3, li')) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    if (el.children.length > 0 && el.tagName.toLowerCase() !== 'button') continue;
    const text = (el.textContent || '').trim();
    if (!text) continue;
    const s = getComputedStyle(el);
    if (parseFloat(s.opacity) < 0.8) continue;
    const fg = parseRgb(s.color);
    const bg = effectiveBg(el);
    if (!fg || fg[3] < 0.8) continue;
    const r = ratio(fg, bg);
    const fontSize = parseFloat(s.fontSize);
    const minRatio = fontSize >= 24 || (fontSize >= 18.66 && Number(s.fontWeight) >= 700) ? 3.0 : 4.5;
    if (r < minRatio) {
      lowContrast.push({
        tag: el.tagName.toLowerCase(),
        text: text.slice(0, 40),
        color: s.color,
        bg: `rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`,
        ratio: Number(r.toFixed(2)),
        required: minRatio,
        fontSize: s.fontSize,
      });
    }
  }

  return {
    issues,
    smallTargets,
    tabIssues,
    dupIds,
    fieldFocusOutline,
    lowContrast: lowContrast.slice(0, 15),
    lowContrastTotal: lowContrast.length,
  };
}
"""


def main() -> int:
    report: dict = {
        "baseUrl": BASE_URL,
        "viewports": {},
        "accessibility": {},
        "regression": {},
        "consoleErrors": [],
        "unexpectedConsoleErrors": [],
        "expectedNegativeTestErrors": [],
        "failedResponses": [],
        "pageErrors": [],
        "screenshots": [],
    }

    expect_negative_404 = {"active": False}

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        context = browser.new_context(viewport={"width": 1366, "height": 768})
        page = context.new_page()

        # Intercept backend API calls so QA never hits production
        def handle_api(route):
            url = route.request.url
            if "/api/contact" in url and route.request.method == "POST":
                route.fulfill(
                    status=200,
                    content_type="application/json",
                    body=json.dumps({"ok": True, "ticketId": "DEPAI-QA-001", "persisted": False}),
                )
            elif "/api/public/pages/demo-published" in url:
                route.fulfill(
                    status=200,
                    content_type="application/json",
                    body=json.dumps({
                        "page": {
                            "slug": "demo-published",
                            "title": "QA Published Page",
                            "engine": "puck",
                            "content": {
                                "data": {
                                    "root": {"props": {"title": "QA Published Page"}},
                                    "content": [
                                        {
                                            "type": "PageHeading",
                                            "props": {
                                                "id": "qa-heading-1",
                                                "eyebrow": "PUBLISHED ONLY",
                                                "title": "QA Published Content Verified",
                                                "description": "Rendered independently from draft state.",
                                            },
                                        }
                                    ],
                                }
                            },
                            "publishedAt": "2026-12-31T00:00:00.000Z",
                            "version": 1,
                        }
                    }),
                )
            elif "/api/public/pages/draft-only" in url:
                route.fulfill(
                    status=404,
                    content_type="application/json",
                    body=json.dumps({"error": "Trang chưa được xuất bản."}),
                )
            else:
                route.continue_()

        def on_console(msg):
            if msg.type != "error":
                return
            report["consoleErrors"].append(msg.text)
            if expect_negative_404["active"] and "404" in msg.text:
                report["expectedNegativeTestErrors"].append(msg.text)
            else:
                report["unexpectedConsoleErrors"].append(msg.text)

        def on_response(resp):
            if resp.status >= 400:
                report["failedResponses"].append({
                    "url": resp.url,
                    "status": resp.status,
                    "expected": bool(expect_negative_404["active"] and "draft-only" in resp.url and resp.status == 404),
                })

        page.route("**/api/**", handle_api)
        page.on("console", on_console)
        page.on("response", on_response)
        page.on("pageerror", lambda err: report["pageErrors"].append(str(err)))

        # 1. Visual QA across 5 required viewports
        for w, h in VIEWPORTS:
            page.set_viewport_size({"width": w, "height": h})
            vp_key = f"{w}x{h}"
            vp_results = {}
            for r in ROUTES:
                page.goto(f"{BASE_URL}/#{r}", wait_until="networkidle")
                page.wait_for_timeout(250)
                metrics = page.evaluate(
                    "() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, bodyScrollWidth: document.body.scrollWidth })"
                )
                overflow = metrics["scrollWidth"] > metrics["innerWidth"]
                vp_results[r] = {
                    "overflow": overflow,
                    "scrollWidth": metrics["scrollWidth"],
                    "innerWidth": metrics["innerWidth"],
                }
                if r == "/corporate":
                    shot = EVIDENCE_DIR / f"corporate-{vp_key}.png"
                    page.screenshot(path=str(shot), full_page=False)
                    report["screenshots"].append(str(shot))
                if vp_key == "1366x768" and r in ("/about", "/admin", "/builder"):
                    slug = r.strip("/")
                    shot = EVIDENCE_DIR / f"{slug}-{vp_key}.png"
                    page.screenshot(path=str(shot), full_page=False)
                    report["screenshots"].append(str(shot))
            report["viewports"][vp_key] = vp_results

        # Mobile menu screenshot on 375x812
        page.set_viewport_size({"width": 375, "height": 812})
        page.goto(f"{BASE_URL}/#/corporate", wait_until="networkidle")
        page.wait_for_timeout(200)
        menu_btn = page.get_by_role("button", name="Mở menu")
        menu_btn.click()
        page.wait_for_timeout(200)
        mobile_shot = EVIDENCE_DIR / "mobile-menu-375x812.png"
        page.screenshot(path=str(mobile_shot))
        report["screenshots"].append(str(mobile_shot))
        menu_close = page.get_by_role("button", name="Đóng menu")
        report["regression"]["mobileMenuToggle"] = menu_close.is_visible()
        menu_close.click()

        # 2. Accessibility Audits on key routes (1366x768)
        page.set_viewport_size({"width": 1366, "height": 768})
        for r in ["/corporate", "/about", "/admin", "/builder"]:
            page.goto(f"{BASE_URL}/#{r}", wait_until="networkidle")
            page.wait_for_timeout(250)
            report["accessibility"][r] = page.evaluate(A11Y_AUDIT_JS)

        # Command Palette focus trap + Escape focus restoration
        page.goto(f"{BASE_URL}/#/corporate", wait_until="networkidle")
        cmd_trigger = page.get_by_role("button", name="Mở bảng lệnh")
        cmd_trigger.focus()
        cmd_trigger.click()
        page.wait_for_timeout(150)
        cmd_shot = EVIDENCE_DIR / "command-palette-1366x768.png"
        page.screenshot(path=str(cmd_shot))
        report["screenshots"].append(str(cmd_shot))
        search_focused = page.evaluate("() => document.activeElement?.id === 'command-search'")
        # Shift+Tab from first element should wrap inside dialog
        page.keyboard.press("Shift+Tab")
        shift_tab_in_dialog = page.evaluate("() => Boolean(document.activeElement?.closest('[role=\"dialog\"]'))")
        page.keyboard.press("Escape")
        page.wait_for_timeout(150)
        dialog_closed = page.locator('[role="dialog"]').count() == 0
        focus_restored = page.evaluate("() => document.activeElement?.getAttribute('aria-label') === 'Mở bảng lệnh'")
        report["regression"]["commandPalette"] = {
            "searchFocusedOnOpen": search_focused,
            "shiftTabTrapped": shift_tab_in_dialog,
            "escapeCloses": dialog_closed,
            "focusRestored": focus_restored,
        }

        # Reduced motion check
        page.emulate_media(reduced_motion="reduce")
        page.goto(f"{BASE_URL}/#/corporate", wait_until="networkidle")
        reduced_ok = page.evaluate("() => window.matchMedia('(prefers-reduced-motion: reduce)').matches")
        report["accessibility"]["reducedMotionMatches"] = reduced_ok
        page.emulate_media(reduced_motion="no-preference")

        # 3. Functional Regression Flows
        # 3a. FAQ search, category filter & accordion toggle
        page.goto(f"{BASE_URL}/#/corporate", wait_until="networkidle")
        faq_search = page.locator('#corporate-faq-search').first
        if faq_search.count() > 0:
            faq_search.fill("ZKP")
            page.wait_for_timeout(150)
            faq_count_filtered = page.locator('button[aria-expanded][aria-controls^="corporate-faq-panel-"]').count()
            faq_search.fill("")
            page.wait_for_timeout(100)
            first_faq = page.locator('button[aria-expanded][aria-controls^="corporate-faq-panel-"]').first
            before_exp = first_faq.get_attribute("aria-expanded")
            first_faq.click()
            after_exp = first_faq.get_attribute("aria-expanded")
            report["regression"]["faq"] = {
                "searchInputPresent": True,
                "filteredCount": faq_count_filtered,
                "accordionToggled": before_exp != after_exp,
            }
        else:
            report["regression"]["faq"] = {"searchInputPresent": False}

        # 3b. About page tabs keyboard navigation + Contact form submission (mocked)
        page.goto(f"{BASE_URL}/#/about", wait_until="networkidle")
        tabs = page.locator('[role="tab"]')
        tab_count = tabs.count()
        tab_kb_ok = False
        if tab_count >= 2:
            tabs.first.focus()
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(100)
            second_selected = tabs.nth(1).get_attribute("aria-selected") == "true"
            page.keyboard.press("End")
            page.wait_for_timeout(100)
            last_selected = tabs.nth(tab_count - 1).get_attribute("aria-selected") == "true"
            page.keyboard.press("Home")
            page.wait_for_timeout(100)
            first_selected = tabs.first.get_attribute("aria-selected") == "true"
            tab_kb_ok = second_selected and last_selected and first_selected
        report["regression"]["aboutTabs"] = {"tabCount": tab_count, "keyboardArrowHomeEnd": tab_kb_ok}

        # Contact form (mocked POST /api/contact)
        name_input = page.locator('input[id="contact-name"], input[name="name"]').first
        email_input = page.locator('input[id="contact-email"], input[name="email"]').first
        msg_input = page.locator('textarea[id="contact-message"], textarea[name="message"]').first
        if name_input.count() > 0 and email_input.count() > 0 and msg_input.count() > 0:
            name_input.fill("QA Tester")
            email_input.fill("qa@example.com")
            msg_input.fill("Testing contact form submission flow in Phase 4.6.")
            page.locator('form button[type="submit"]').first.click()
            page.wait_for_timeout(300)
            ticket_visible = page.get_by_text("DEPAI-QA-001").count() > 0
            report["regression"]["contactForm"] = {"submittedMockTicketVisible": ticket_visible}
        else:
            report["regression"]["contactForm"] = {"submittedMockTicketVisible": False, "reason": "inputs not found"}

        # 3c. Unauthenticated Admin & Builder access denied
        page.goto(f"{BASE_URL}/#/admin", wait_until="networkidle")
        page.wait_for_timeout(200)
        admin_text = page.inner_text("main")
        page.goto(f"{BASE_URL}/#/builder", wait_until="networkidle")
        page.wait_for_timeout(200)
        builder_text = page.inner_text("main")
        report["regression"]["unauthGuards"] = {
            "adminShowsSignIn": ("GOOGLE SIGN-IN" in admin_text or "Đăng nhập" in admin_text),
            "builderDeniesAccess": ("quyền admin" in builder_text.lower() or "cổng quản trị" in builder_text.lower()),
        }

        # 3d. Published page vs draft-only isolation (mocked API)
        page.goto(f"{BASE_URL}/#/page?slug=demo-published", wait_until="networkidle")
        page.wait_for_timeout(300)
        pub_ok = page.get_by_text("QA Published Content Verified").count() > 0
        expect_negative_404["active"] = True
        try:
            page.goto(f"{BASE_URL}/#/page?slug=draft-only", wait_until="networkidle")
            page.wait_for_timeout(300)
        finally:
            expect_negative_404["active"] = False
        draft_blocked = page.get_by_text("Trang chưa được xuất bản").count() > 0
        report["regression"]["publicPageIsolation"] = {
            "publishedRendered": pub_ok,
            "draftNotExposed": draft_blocked,
        }

        # 3e. Explicit runtime verification for DEF-001 core routes (/about, /os, /academy)
        core_route_checks = {}
        for route_path, expected_marker, save_shot in [
            ("/about", "ABOUT US", False),
            ("/os", "DePAI_OS", True),
            ("/academy", "Học Viện Kỹ Sư", True),
        ]:
            errors_before = len(report["pageErrors"])
            page.goto(f"{BASE_URL}/#{route_path}", wait_until="networkidle")
            page.wait_for_timeout(300)
            main_text = page.inner_text("main").strip()
            has_h1 = page.locator("main h1").count() > 0
            h1_text = page.locator("main h1").first.inner_text().strip() if has_h1 else ""
            marker_found = expected_marker.lower() in main_text.lower()
            no_new_errors = len(report["pageErrors"]) == errors_before
            core_route_checks[route_path] = {
                "rendered": len(main_text) > 100 and marker_found,
                "hasH1": has_h1,
                "h1": h1_text,
                "marker": expected_marker,
                "markerFound": marker_found,
                "textLength": len(main_text),
                "noUncaughtPageErrors": no_new_errors,
            }
            if save_shot:
                shot_name = EVIDENCE_DIR / f"{route_path.strip('/')}-1366x768.png"
                page.screenshot(path=str(shot_name), full_page=False)
                report["screenshots"].append(str(shot_name))
        report["regression"]["coreRoutes"] = core_route_checks

        # 3f. NotFoundView for unknown route
        page.goto(f"{BASE_URL}/#/nonexistent-qa-route", wait_until="networkidle")
        page.wait_for_timeout(150)
        not_found_ok = page.get_by_text("Không tìm thấy trang").count() > 0
        report["regression"]["notFoundRoute"] = not_found_ok

        # 3g. A11Y-QA-001: Browser-level Command Palette focus trap/recovery & Contact Form live-region transition
        page.set_viewport_size({"width": 1366, "height": 768})
        page.goto(f"{BASE_URL}/#/corporate", wait_until="networkidle")
        trigger = page.get_by_role("button", name="Mở bảng lệnh")
        trigger.focus()
        trigger.click()
        page.wait_for_timeout(150)

        get_bounds_js = """() => {
          const dlg = document.querySelector('[role="dialog"]');
          if (!dlg) return null;
          const items = Array.from(dlg.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )).filter((el) =>
            el.getAttribute('aria-hidden') !== 'true' &&
            el.getClientRects().length > 0 &&
            window.getComputedStyle(el).visibility !== 'hidden'
          );
          const desc = (el) => ({
            tag: el.tagName,
            id: el.id || '',
            ariaLabel: el.getAttribute('aria-label') || '',
            text: (el.textContent || '').trim().slice(0, 40),
          });
          return {
            count: items.length,
            first: items.length ? desc(items[0]) : null,
            last: items.length ? desc(items[items.length - 1]) : null,
          };
        }"""

        describe_active_js = """() => {
          const el = document.activeElement;
          const dlg = document.querySelector('[role="dialog"]');
          return {
            tag: el?.tagName || '',
            id: el?.id || '',
            ariaLabel: el?.getAttribute('aria-label') || '',
            text: (el?.textContent || '').trim().slice(0, 40),
            inDialog: Boolean(el && dlg && dlg.contains(el)),
          };
        }"""

        bounds = page.evaluate(get_bounds_js)

        # (1) Focus last visible focusable -> Tab wraps to first
        page.evaluate("""() => {
          const dlg = document.querySelector('[role="dialog"]');
          const items = Array.from(dlg.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )).filter((el) =>
            el.getAttribute('aria-hidden') !== 'true' &&
            el.getClientRects().length > 0 &&
            window.getComputedStyle(el).visibility !== 'hidden'
          );
          items[items.length - 1].focus();
        }""")
        page.keyboard.press("Tab")
        active_after_tab_from_last = page.evaluate(describe_active_js)
        tab_from_last_wraps_to_first = (
            active_after_tab_from_last["inDialog"]
            and active_after_tab_from_last["tag"] == bounds["first"]["tag"]
            and active_after_tab_from_last["ariaLabel"] == bounds["first"]["ariaLabel"]
            and active_after_tab_from_last["id"] == bounds["first"]["id"]
        )

        # (2) Focus first visible focusable -> Shift+Tab wraps to last
        page.evaluate("""() => {
          const dlg = document.querySelector('[role="dialog"]');
          const items = Array.from(dlg.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )).filter((el) =>
            el.getAttribute('aria-hidden') !== 'true' &&
            el.getClientRects().length > 0 &&
            window.getComputedStyle(el).visibility !== 'hidden'
          );
          items[0].focus();
        }""")
        page.keyboard.press("Shift+Tab")
        active_after_shift_tab_from_first = page.evaluate(describe_active_js)
        shift_tab_from_first_wraps_to_last = (
            active_after_shift_tab_from_first["inDialog"]
            and active_after_shift_tab_from_first["tag"] == bounds["last"]["tag"]
            and active_after_shift_tab_from_first["text"] == bounds["last"]["text"]
        )

        # (3) Focus background header button -> Tab recovers to first focusable in dialog
        page.evaluate("() => document.querySelector('header button')?.focus()")
        bg_before_tab = page.evaluate(describe_active_js)
        page.keyboard.press("Tab")
        recovered_on_tab = page.evaluate(describe_active_js)
        tab_from_bg_recovers_to_first = (
            not bg_before_tab["inDialog"]
            and recovered_on_tab["inDialog"]
            and recovered_on_tab["tag"] == bounds["first"]["tag"]
            and recovered_on_tab["ariaLabel"] == bounds["first"]["ariaLabel"]
        )

        # (4) Focus background header button -> Shift+Tab recovers to last focusable in dialog
        page.evaluate("() => document.querySelector('header button')?.focus()")
        bg_before_shift_tab = page.evaluate(describe_active_js)
        page.keyboard.press("Shift+Tab")
        recovered_on_shift_tab = page.evaluate(describe_active_js)
        shift_tab_from_bg_recovers_to_last = (
            not bg_before_shift_tab["inDialog"]
            and recovered_on_shift_tab["inDialog"]
            and recovered_on_shift_tab["tag"] == bounds["last"]["tag"]
            and recovered_on_shift_tab["text"] == bounds["last"]["text"]
        )

        page.keyboard.press("Escape")
        page.wait_for_timeout(150)

        # (5) Contact form: confirm polite/atomic live region appears only after submit transition
        page.goto(f"{BASE_URL}/#/about", wait_until="networkidle")
        live_region_locator = page.locator('[role="status"][aria-live="polite"][aria-atomic="true"]')
        count_before_submit = live_region_locator.count()
        page.fill("#contact-name", "A11Y-QA-001 Tester")
        page.fill("#contact-email", "a11y-qa-001@example.com")
        page.fill("#contact-message", "Browser regression check for live-region transition.")
        page.locator('form button[type="submit"]').first.click()
        page.wait_for_timeout(300)
        count_after_submit = live_region_locator.count()
        live_text = live_region_locator.first.inner_text().strip() if count_after_submit > 0 else ""
        contact_live_region_pass = (
            count_before_submit == 0
            and count_after_submit == 1
            and live_region_locator.first.is_visible()
            and "Đã tiếp nhận yêu cầu thành công" in live_text
            and "DEPAI-QA-001" in live_text
        )

        report["regression"]["a11yQa001"] = {
            "scope": "Automated browser-level DOM/focus/live-region checks (does NOT replace manual NVDA/VoiceOver DEF-009).",
            "commandDialogBounds": bounds,
            "tabFromLastWrapsToFirst": {
                "pass": tab_from_last_wraps_to_first,
                "active": active_after_tab_from_last,
            },
            "shiftTabFromFirstWrapsToLast": {
                "pass": shift_tab_from_first_wraps_to_last,
                "active": active_after_shift_tab_from_first,
            },
            "tabFromBackgroundRecoversToFirst": {
                "pass": tab_from_bg_recovers_to_first,
                "before": bg_before_tab,
                "after": recovered_on_tab,
            },
            "shiftTabFromBackgroundRecoversToLast": {
                "pass": shift_tab_from_bg_recovers_to_last,
                "before": bg_before_shift_tab,
                "after": recovered_on_shift_tab,
            },
            "contactFormLiveRegionTransition": {
                "pass": contact_live_region_pass,
                "countBeforeSubmit": count_before_submit,
                "countAfterSubmit": count_after_submit,
                "text": live_text,
            },
            "allPass": all([
                tab_from_last_wraps_to_first,
                shift_tab_from_first_wraps_to_last,
                tab_from_bg_recovers_to_first,
                shift_tab_from_bg_recovers_to_last,
                contact_live_region_pass,
            ]),
        }

        browser.close()

    out_path = EVIDENCE_DIR / "qa-phase-4-6-report.json"
    out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0 if report["regression"]["a11yQa001"]["allPass"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
