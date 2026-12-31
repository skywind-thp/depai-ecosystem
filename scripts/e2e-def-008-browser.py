#!/usr/bin/env python3
"""
DEF-008 – Real Browser E2E against Firebase Auth Emulator, Firestore Emulator,
and the real Express backend (server/app.js). Zero mocks, zero production data.
"""
from __future__ import annotations

import json
import os
import sys
import urllib.request
import urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = os.environ["E2E_BASE_URL"]
NON_ADMIN_TOKEN = os.environ["E2E_NON_ADMIN_CUSTOM_TOKEN"]
ADMIN_TOKEN = os.environ["E2E_ADMIN_CUSTOM_TOKEN"]
EVIDENCE_DIR = Path("docs/ui/evidence")
EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)


def api_call(method: str, path: str, token: str | None = None, body: dict | None = None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(f"{BASE_URL}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8")
        try:
            return err.code, json.loads(raw)
        except Exception:
            return err.code, {"raw": raw}


def get_id_token(page) -> str:
    return page.evaluate(
        """async () => {
          const auth = window.__DEPAI_EMULATOR_AUTH__ || null;
          // Use Firebase user idToken stored on active session via indexedDB or helper
          return await window.__DEPAI_EMULATOR_GET_ID_TOKEN__();
        }"""
    )


def main() -> int:
    results: dict = {
        "baseUrl": BASE_URL,
        "environment": "Firebase Auth Emulator (127.0.0.1:9099) + Firestore Emulator (127.0.0.1:8080) + real Express server + Google Chrome",
        "scenarios": {},
        "pageErrors": [],
        "screenshots": [],
    }

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )
        context = browser.new_context(viewport={"width": 1366, "height": 768})
        page = context.new_page()
        page.on("pageerror", lambda err: results["pageErrors"].append(str(err)))

        # ------------------------------------------------------------------
        # Scenario 1: Unauthenticated user denied Builder & Admin APIs
        # ------------------------------------------------------------------
        page.goto(f"{BASE_URL}/#/builder", wait_until="networkidle")
        page.wait_for_timeout(400)
        unauth_builder_text = page.inner_text("main")
        s_unauth_me, _ = api_call("GET", "/api/admin/me")
        s_unauth_pages, _ = api_call("GET", "/api/page-builder/pages")
        results["scenarios"]["1_unauthenticated"] = {
            "builderUiDenied": "quyền admin" in unauth_builder_text.lower(),
            "apiAdminMeStatus": s_unauth_me,
            "apiPagesStatus": s_unauth_pages,
            "pass": (
                "quyền admin" in unauth_builder_text.lower()
                and s_unauth_me == 401
                and s_unauth_pages == 401
            ),
        }

        # ------------------------------------------------------------------
        # Scenario 2: Authenticated non-admin denied Admin & Builder ops
        # ------------------------------------------------------------------
        page.goto(f"{BASE_URL}/#/admin", wait_until="networkidle")
        page.wait_for_timeout(300)
        page.evaluate("(tok) => window.__DEPAI_EMULATOR_SIGN_IN__(tok)", NON_ADMIN_TOKEN)
        page.wait_for_timeout(800)
        nonadmin_admin_text = page.inner_text("main")
        page.screenshot(path=str(EVIDENCE_DIR / "def-008-nonadmin-denied.png"))
        results["screenshots"].append("docs/ui/evidence/def-008-nonadmin-denied.png")

        nonadmin_id_token = page.evaluate("() => window.__DEPAI_EMULATOR_GET_ID_TOKEN__()")
        page.goto(f"{BASE_URL}/#/builder", wait_until="networkidle")
        page.wait_for_timeout(600)
        nonadmin_builder_text = page.inner_text("main")

        s_na_me, _ = api_call("GET", "/api/admin/me", token=nonadmin_id_token)
        s_na_pages, _ = api_call("GET", "/api/page-builder/pages", token=nonadmin_id_token)
        s_na_save, _ = api_call(
            "POST",
            "/api/page-builder/pages/e2e-blocked/save",
            token=nonadmin_id_token,
            body={"slug": "e2e-blocked", "title": "Blocked", "engine": "puck", "data": {"root": {"props": {}}, "content": []}},
        )
        results["scenarios"]["2_authenticated_non_admin"] = {
            "adminUiDenied": "admin=true" in nonadmin_admin_text,
            "builderUiDenied": "quyền admin" in nonadmin_builder_text.lower(),
            "apiAdminMeStatus": s_na_me,
            "apiPagesStatus": s_na_pages,
            "apiSaveStatus": s_na_save,
            "pass": (
                "admin=true" in nonadmin_admin_text
                and "quyền admin" in nonadmin_builder_text.lower()
                and s_na_me == 403
                and s_na_pages == 403
                and s_na_save == 403
            ),
        }

        # ------------------------------------------------------------------
        # Scenario 3: Authenticated admin accesses Admin & Builder
        # ------------------------------------------------------------------
        page.goto(f"{BASE_URL}/#/admin", wait_until="networkidle")
        page.evaluate("(tok) => window.__DEPAI_EMULATOR_SIGN_IN__(tok)", ADMIN_TOKEN)
        page.wait_for_timeout(900)
        admin_text = page.inner_text("main")
        admin_id_token = page.evaluate("() => window.__DEPAI_EMULATOR_GET_ID_TOKEN__()")

        page.get_by_role("link", name="Mở Visual Page Builder").click()
        page.wait_for_timeout(1200)
        builder_loaded = page.get_by_text("Visual Page Builder").count() > 0 and page.get_by_role("button", name="Save Draft").is_visible()
        results["scenarios"]["3_authenticated_admin"] = {
            "adminUiAllowed": "Đã xác minh quyền quản trị phía máy chủ" in admin_text,
            "builderUiLoaded": builder_loaded,
            "pass": ("Đã xác minh quyền quản trị phía máy chủ" in admin_text) and builder_loaded,
        }

        # ------------------------------------------------------------------
        # Scenario 4a: Puck full lifecycle in browser
        # ------------------------------------------------------------------
        title_input = page.get_by_label("Tên trang")
        slug_input = page.get_by_label("Slug (không đổi engine sau khi tạo)")
        title_input.fill("E2E Puck Draft v1")
        slug_input.fill("e2e-puck-page")
        page.get_by_role("button", name="Save Draft").click()
        page.wait_for_timeout(900)
        puck_save_v1 = "Đã lưu bản nháp phiên bản 1" in page.inner_text("main")

        # Preview
        page.get_by_role("button", name="Preview").click()
        page.wait_for_timeout(400)
        puck_preview_ok = page.get_by_text("Quay lại Editor").is_visible()
        page.get_by_role("button", name="Quay lại Editor").click()
        page.wait_for_timeout(300)

        # Publish (v2)
        title_input.fill("E2E Puck Published v2")
        page.get_by_role("button", name="Publish", exact=True).click()
        page.wait_for_timeout(900)
        puck_pub_v2 = "Đã publish phiên bản 2" in page.inner_text("main")

        # Save new draft (v3) — must NOT overwrite published v2!
        title_input.fill("E2E Puck Unpublished Draft v3")
        page.get_by_role("button", name="Save Draft").click()
        page.wait_for_timeout(900)
        puck_save_v3 = "Đã lưu bản nháp phiên bản 3" in page.inner_text("main")

        # Verify engine lock button disabled for GrapesJS while Puck page is active
        grapes_btn_disabled = page.get_by_role("button", name="GrapesJS · Landing/Campaign").is_disabled()

        # Reopen from saved pages sidebar
        page.locator("aside button", has_text="E2E Puck Unpublished Draft v3").first.click()
        page.wait_for_timeout(900)
        puck_reopen_ok = page.get_by_text("Version 1").count() > 0 and page.get_by_text("Version 2").count() > 0

        # Restore v1 as new draft (v4)
        restore_buttons = page.locator("aside button", has_text="Khôi phục thành draft")
        restore_buttons.last.click()
        page.wait_for_timeout(1200)
        puck_restore_ok = page.get_by_text("Khôi phục thành draft").count() >= 4
        page.screenshot(path=str(EVIDENCE_DIR / "def-008-admin-builder-puck.png"))
        results["screenshots"].append("docs/ui/evidence/def-008-admin-builder-puck.png")

        results["scenarios"]["4a_puck_lifecycle"] = {
            "saveDraftV1": puck_save_v1,
            "preview": puck_preview_ok,
            "publishV2": puck_pub_v2,
            "saveDraftV3": puck_save_v3,
            "grapesButtonLocked": grapes_btn_disabled,
            "reopenWithHistory": puck_reopen_ok,
            "restoreAsNewDraft": puck_restore_ok,
            "pass": all([puck_save_v1, puck_preview_ok, puck_pub_v2, puck_save_v3, grapes_btn_disabled, puck_reopen_ok, puck_restore_ok]),
        }

        # ------------------------------------------------------------------
        # Scenario 4b: GrapesJS full lifecycle in browser
        # ------------------------------------------------------------------
        page.get_by_role("button", name="+ Tạo trang mới").click()
        page.wait_for_timeout(400)
        page.get_by_role("button", name="GrapesJS · Landing/Campaign").click()
        page.wait_for_timeout(1500)
        title_input.fill("E2E Grapes Draft v1")
        slug_input.fill("e2e-grapes-page")
        page.get_by_role("button", name="Save Draft").click()
        page.wait_for_timeout(1000)
        grapes_save_v1 = "Đã lưu bản nháp phiên bản 1" in page.inner_text("main")

        # Preview (sanitized iframe)
        page.get_by_role("button", name="Preview").click()
        page.wait_for_timeout(700)
        grapes_preview_ok = page.locator('iframe[title="GrapesJS sanitized preview"]').count() == 1
        page.get_by_role("button", name="Quay lại Editor").click()
        page.wait_for_timeout(400)

        # Publish (v2)
        title_input.fill("E2E Grapes Published v2")
        page.get_by_role("button", name="Publish", exact=True).click()
        page.wait_for_timeout(1000)
        grapes_pub_v2 = "Đã publish phiên bản 2" in page.inner_text("main")

        # Verify engine lock button disabled for Puck while GrapesJS page is active
        puck_btn_disabled = page.get_by_role("button", name="Puck · Core DePAI UI").is_disabled()

        # Reopen GrapesJS page
        page.locator("aside button", has_text="E2E Grapes Published v2").first.click()
        page.wait_for_timeout(900)
        grapes_reopen_ok = page.get_by_text("Version 1").count() > 0 and page.get_by_text("Version 2").count() > 0

        # Restore v1 as new draft (v3)
        page.locator("aside button", has_text="Khôi phục thành draft").last.click()
        page.wait_for_timeout(1200)
        grapes_restore_ok = page.get_by_text("Khôi phục thành draft").count() >= 3
        page.screenshot(path=str(EVIDENCE_DIR / "def-008-admin-builder-grapesjs.png"))
        results["screenshots"].append("docs/ui/evidence/def-008-admin-builder-grapesjs.png")

        results["scenarios"]["4b_grapesjs_lifecycle"] = {
            "saveDraftV1": grapes_save_v1,
            "previewSanitizedIframe": grapes_preview_ok,
            "publishV2": grapes_pub_v2,
            "puckButtonLocked": puck_btn_disabled,
            "reopenWithHistory": grapes_reopen_ok,
            "restoreAsNewDraft": grapes_restore_ok,
            "pass": all([grapes_save_v1, grapes_preview_ok, grapes_pub_v2, puck_btn_disabled, grapes_reopen_ok, grapes_restore_ok]),
        }

        # ------------------------------------------------------------------
        # Scenario 5: Engine/schema/persistence isolation (cross-engine save rejected)
        # ------------------------------------------------------------------
        s_cross_1, _ = api_call(
            "POST",
            "/api/page-builder/pages/e2e-puck-page/save",
            token=admin_id_token,
            body={"slug": "e2e-puck-page", "title": "Hijack", "engine": "grapesjs", "html": "<p>bad</p>", "css": ""},
        )
        s_cross_2, _ = api_call(
            "POST",
            "/api/page-builder/pages/e2e-grapes-page/save",
            token=admin_id_token,
            body={"slug": "e2e-grapes-page", "title": "Hijack", "engine": "puck", "data": {"root": {"props": {}}, "content": []}},
        )
        results["scenarios"]["5_engine_isolation"] = {
            "puckSavedAsGrapesStatus": s_cross_1,
            "grapesSavedAsPuckStatus": s_cross_2,
            "pass": s_cross_1 == 409 and s_cross_2 == 409,
        }

        # ------------------------------------------------------------------
        # Scenario 6: Public page reads expose published content ONLY (no drafts)
        # ------------------------------------------------------------------
        s_pub_draft_only, _ = api_call("POST", "/api/page-builder/pages/e2e-draft-only/save", token=admin_id_token, body={
            "slug": "e2e-draft-only",
            "title": "Secret Draft",
            "engine": "puck",
            "data": {"root": {"props": {"title": "Secret Draft"}}, "content": [{"type": "PageHeading", "props": {"id": "d1", "eyebrow": "DRAFT", "title": "Secret Draft", "description": "Must not leak."}}]},
        })
        s_get_draft_pub, _ = api_call("GET", "/api/public/pages/e2e-draft-only")
        s_get_puck_pub, pub_puck_body = api_call("GET", "/api/public/pages/e2e-puck-page")
        s_get_grapes_pub, pub_grapes_body = api_call("GET", "/api/public/pages/e2e-grapes-page")

        page.goto(f"{BASE_URL}/#/page?slug=e2e-puck-page", wait_until="domcontentloaded")
        page.wait_for_timeout(1000)
        page.screenshot(path=str(EVIDENCE_DIR / "def-008-published-puck.png"))
        results["screenshots"].append("docs/ui/evidence/def-008-published-puck.png")
        pub_puck_rendered = len(page.inner_text("main").strip()) > 30

        page.goto(f"{BASE_URL}/#/page?slug=e2e-grapes-page", wait_until="domcontentloaded")
        page.wait_for_timeout(1000)
        page.screenshot(path=str(EVIDENCE_DIR / "def-008-published-grapesjs.png"))
        results["screenshots"].append("docs/ui/evidence/def-008-published-grapesjs.png")
        pub_grapes_iframe = page.locator('iframe[title="GrapesJS sanitized preview"]').count() == 1

        results["scenarios"]["6_public_published_only"] = {
            "draftCreatedStatus": s_pub_draft_only,
            "draftOnlyPublicStatus": s_get_draft_pub,
            "puckPublicStatus": s_get_puck_pub,
            "puckPublicTitleIsV2Published": pub_puck_body.get("page", {}).get("title") == "E2E Puck Published v2",
            "puckPublicRendered": pub_puck_rendered,
            "grapesPublicStatus": s_get_grapes_pub,
            "grapesPublicTitleIsV2Published": pub_grapes_body.get("page", {}).get("title") == "E2E Grapes Published v2",
            "grapesPublicIframeRendered": pub_grapes_iframe,
            "pass": (
                s_pub_draft_only == 200
                and s_get_draft_pub == 404
                and s_get_puck_pub == 200
                and pub_puck_body.get("page", {}).get("title") == "E2E Puck Published v2"
                and pub_puck_rendered
                and s_get_grapes_pub == 200
                and pub_grapes_body.get("page", {}).get("title") == "E2E Grapes Published v2"
                and pub_grapes_iframe
            ),
        }

        browser.close()

    all_pass = all(s["pass"] for s in results["scenarios"].values()) and len(results["pageErrors"]) == 0
    results["allPass"] = all_pass
    out = EVIDENCE_DIR / "def-008-firebase-auth-e2e.json"
    out.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(results, indent=2, ensure_ascii=False))
    return 0 if all_pass else 1


if __name__ == "__main__":
    raise SystemExit(main())
