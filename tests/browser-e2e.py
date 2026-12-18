#!/usr/bin/env python3
"""
Gate 1 Live Browser E2E Verification (Desktop 1440x900 + Mobile 390x844)
Runs against a fresh isolated Next.js production server (`next start`)
with automatic backup and restoration of `.data/commonground.json`.
"""

import os
import signal
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from contextlib import contextmanager
from datetime import date, timedelta
from pathlib import Path

from playwright.sync_api import sync_playwright

WORKSPACE_ROOT = Path.cwd()
DATA_DIR = WORKSPACE_ROOT / ".data"
DB_FILE = DATA_DIR / "commonground.json"
ADMIN_EMAIL = "admin@commonground.local"


def local_future_date(days_ahead: int) -> str:
    return (date.today() + timedelta(days=days_ahead)).isoformat()


def get_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def wait_for_health(base_url: str, proc: subprocess.Popen, timeout_sec: float = 25.0) -> None:
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        if proc.poll() is not None:
            out, err = proc.communicate()
            raise RuntimeError(f"Next.js server exited prematurely ({proc.returncode}):\n{out}\n{err}")
        try:
            with opener.open(f"{base_url}/api/health", timeout=2.0) as resp:
                if resp.status == 200:
                    return
        except Exception:
            pass
        time.sleep(0.25)
    raise RuntimeError(f"Timed out waiting for {base_url}/api/health")


class ErrorTracker:
    def __init__(self, label: str) -> None:
        self.label = label
        self.page_errors: list[str] = []
        self.console_errors: list[str] = []
        self.http_500s: list[str] = []
        self.broken_images: list[str] = []
        self._allow_auth_gate_console = False

    @contextmanager
    def expecting_auth_gate(self):
        self._allow_auth_gate_console = True
        try:
            yield
        finally:
            self._allow_auth_gate_console = False

    def _on_console(self, msg) -> None:
        if msg.type != "error":
            return
        if self._allow_auth_gate_console and (
            "status of 401 (Unauthorized)" in msg.text
            or "status of 403 (Forbidden)" in msg.text
        ):
            return
        self.console_errors.append(f"{msg.location.get('url', '')}: {msg.text}")

    def attach(self, page) -> None:
        page.on("pageerror", lambda exc: self.page_errors.append(f"{page.url}: {exc}"))
        page.on("console", self._on_console)
        page.on(
            "response",
            lambda res: self.http_500s.append(f"{res.status} {res.url}")
            if res.status >= 500
            else None,
        )

    def check_images(self, page, route_name: str) -> None:
        broken = page.evaluate(
            """() => {
              const imgs = Array.from(document.querySelectorAll('img'));
              return imgs
                .filter(img => !img.complete || img.naturalWidth === 0)
                .map(img => img.getAttribute('src') || img.alt || 'unnamed-img');
            }"""
        )
        for item in broken:
            self.broken_images.append(f"{route_name}: {item}")

    def assert_clean(self) -> None:
        problems = []
        if self.page_errors:
            problems.append(f"pageerrors: {self.page_errors}")
        if self.console_errors:
            problems.append(f"console.errors: {self.console_errors}")
        if self.http_500s:
            problems.append(f"HTTP >=500: {self.http_500s}")
        if self.broken_images:
            problems.append(f"broken images: {self.broken_images}")
        if problems:
            raise AssertionError(f"[{self.label}] Errors detected:\n" + "\n".join(problems))


def goto_ready(page, url: str) -> None:
    page.goto(url, wait_until="load")
    page.locator("h1").first.wait_for(timeout=10000)


def run_desktop_suite(browser, base_url: str) -> None:
    print("[Desktop 1440x900] Starting full E2E verification...")
    tracker = ErrorTracker("desktop")
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    tracker.attach(page)

    run_id = str(int(time.time()))
    visitor_email = f"pw.visitor.{run_id}@example.com"
    operator_email = f"pw.operator.{run_id}@example.com"
    future_date_1 = local_future_date(3)
    future_date_2 = local_future_date(4)
    future_date_3 = local_future_date(6)

    # 1. Discovery (/)
    goto_ready(page, f"{base_url}/")
    page.wait_for_timeout(400)
    assert page.locator("h1").count() >= 1
    body_text = page.locator("body").inner_text()
    assert "COMMONGROUND" in body_text.upper()
    assert "36" in body_text or "VERIFIED" in body_text.upper()
    # Test city switcher on Home with newly added cities
    for city in ["London", "New York", "Tokyo", "New Delhi"]:
        city_btn = page.get_by_role("button", name=city, exact=False)
        if city_btn.count() > 0:
            city_btn.first.click()
            break
    tracker.check_images(page, "/")
    print("  [OK] / Discovery, city switcher & newly added cities")

    # 2. Explore (/explore) — filters, date filter, newly added cities, interactive map & live check-in
    goto_ready(page, f"{base_url}/explore")
    page.wait_for_timeout(400)
    tracker.check_images(page, "/explore")
    assert "EXPLORE SPACES" in page.locator("h1").inner_text()

    # Filter by newly added city London and visitDate
    page.get_by_text("36 Verified Places", exact=False).first.wait_for(timeout=8000)
    date_input = page.locator('input[type="date"]').first
    date_input.fill(future_date_1)
    city_select = page.get_by_label("Filter by city")
    city_select.select_option("London")
    page.get_by_text("Hyde Park", exact=False).first.wait_for(timeout=6000)

    city_select.select_option("New Delhi")
    page.get_by_text("Lodhi Garden", exact=False).first.wait_for(timeout=6000)

    city_select.select_option("Tokyo")
    page.get_by_text("Yoyogi Park", exact=False).first.wait_for(timeout=6000)

    # Reset city filter and switch to Interactive Map
    city_select.select_option("")
    date_input.fill("")
    page.get_by_role("button", name="Interactive Map").click()
    page.get_by_text("GLOBAL CITY CLUSTERS", exact=False).first.wait_for(timeout=6000)

    # Click London cluster via Jump to city
    page.get_by_role("button", name="London (3)").click()
    page.get_by_text("LONDON LIVE MAP", exact=False).first.wait_for(timeout=6000)
    page.get_by_text("Hyde Park", exact=False).first.wait_for(timeout=6000)

    # Read current occupancy of active space before check-in, then click Check In (+1)
    map_drawer = page.locator("aside", has_text="Check In (+1)")
    aside_text_before = map_drawer.inner_text()
    page.get_by_role("button", name="Check In (+1)").click()
    page.wait_for_timeout(400)
    aside_text_after = map_drawer.inner_text()
    assert aside_text_after != aside_text_before, "Expected map occupancy readout to update after Check In"

    # Reload and verify occupancy persisted
    page.reload(wait_until="load")
    page.locator("h1").first.wait_for(timeout=10000)
    page.wait_for_timeout(400)
    page.get_by_role("button", name="Interactive Map").click()
    if page.get_by_role("button", name="London (3)").count() > 0:
        page.get_by_role("button", name="London (3)").click()
    persisted_aside = page.locator("aside", has_text="Check In (+1)").inner_text()
    assert persisted_aside == aside_text_after, "Expected live check-in occupancy to persist across reload"
    print("  [OK] /explore filters, SpaceMapExplorer Global->City Detail, live Check-In persistence")

    # 3. Profile (/profile) — Register visitor, sign out, sign back in
    goto_ready(page, f"{base_url}/profile")
    page.wait_for_timeout(300)
    page.get_by_role("button", name="REGISTER").click()
    page.locator("#auth-name").fill("Playwright Visitor")
    page.locator("#auth-email").fill(visitor_email)
    page.locator("#auth-password").fill("VisitorPass123")
    page.get_by_role("button", name="CREATE ACCOUNT").click()
    page.get_by_text("Playwright Visitor", exact=False).first.wait_for(timeout=8000)

    page.get_by_role("button", name="Sign Out").click()
    page.get_by_role("button", name="SIGN IN", exact=True).click()
    page.get_by_role("button", name="SIGN IN TO COMMONGROUND").wait_for(timeout=8000)
    page.locator("#auth-email").fill(visitor_email)
    page.locator("#auth-password").fill("VisitorPass123")
    page.get_by_role("button", name="SIGN IN TO COMMONGROUND").click()
    page.get_by_text("Playwright Visitor", exact=False).first.wait_for(timeout=8000)
    tracker.check_images(page, "/profile")
    print("  [OK] /profile register, sign out, sign in")

    # 4. Pricing (/pricing) — defaults to Operator / Host Tiers on HEAD; verify Operator Growth then switch to Visitor Passes -> Local Pass
    goto_ready(page, f"{base_url}/pricing")
    page.get_by_text("Operator Growth", exact=False).first.wait_for(timeout=8000)
    page.get_by_role("button", name="Visitor Passes", exact=False).click()
    page.get_by_text("Local Pass", exact=False).first.wait_for(timeout=6000)
    page.get_by_role("button", name="Operator / Host Tiers", exact=False).click()
    page.get_by_text("Operator Growth", exact=False).first.wait_for(timeout=6000)
    page.get_by_role("button", name="Visitor Passes", exact=False).click()

    # Subscribe to Local Pass (visitor-plus)
    plus_card = page.locator("article", has_text="Local Pass").first
    plus_card.get_by_role("button").first.click()
    # CheckoutModal opens
    modal = page.get_by_role("dialog", name="CommonGround SaaS Checkout")
    modal.wait_for(timeout=6000)
    modal.get_by_role("button", name="Use Test Visa").click()
    modal.locator('button[type="submit"]').click()

    page.get_by_text("1 day pass remaining", exact=False).wait_for(timeout=8000)
    tracker.check_images(page, "/pricing")
    print("  [OK] /pricing Visitor/Operator tiers + Local Pass subscription checkout")

    # 5. Space Detail (/spaces/vetal-tekdi-pune & /spaces/empress-garden-pune)
    goto_ready(page, f"{base_url}/spaces/vetal-tekdi-pune")
    page.wait_for_timeout(300)
    page.get_by_role("button", name="CHECK IN (+1)").click()
    page.get_by_text("Checked in", exact=False).wait_for(timeout=6000)
    page.get_by_role("button", name="CHECK OUT (-1)").click()
    page.get_by_text("Checked out", exact=False).wait_for(timeout=6000)

    # Open access booking
    page.locator('input[type="date"]').first.fill(future_date_1)
    page.get_by_role("button", name="REVIEW VISIT").click()
    page.get_by_role("button", name="CONFIRM").click()
    page.get_by_text("Visit Plan Saved (Open Access)", exact=False).wait_for(timeout=6000)
    tracker.check_images(page, "/spaces/vetal-tekdi-pune")

    # Paid booking via CheckoutModal on Empress Botanical Garden + today vs tomorrow slot availability + repeated CheckoutModal receipt reset
    today_str = local_future_date(0)
    tomorrow_str = local_future_date(1)

    # Book today's two available slots on empress-garden-pune via API
    page.evaluate(
        """async ({ visitDate }) => {
          for (const [startTime, endTime] of [['09:30', '11:30'], ['15:30', '18:00']]) {
            await fetch('/api/bookings', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                spaceId: 'empress-garden-pune',
                resourceId: 'res-empress-lawn',
                visitDate,
                startTime,
                endTime,
                visitorCount: 2,
                activity: 'Walking',
                visitorDetails: { name: 'Today Slot Filler', contact: '+91-9000000088' }
              })
            });
          }
        }""",
        {"visitDate": today_str},
    )

    # Verify /explore visitDate filtering: hidden today (0 slots left), visible tomorrow (2 slots open)
    goto_ready(page, f"{base_url}/explore")
    page.get_by_text("Verified Places", exact=False).first.wait_for(timeout=8000)
    page.get_by_label("Filter by city").select_option("")
    page.get_by_label("Search spaces").fill("Empress Botanical Garden")
    page.locator('input[type="date"]').first.fill(today_str)
    page.wait_for_timeout(200)
    assert page.get_by_role("heading", name="Empress Botanical Garden").count() == 0, "Expected Empress Botanical Garden filtered out when today is fully booked"
    page.locator('input[type="date"]').first.fill(tomorrow_str)
    page.get_by_role("heading", name="Empress Botanical Garden").first.wait_for(timeout=6000)
    page.get_by_text("2 slots open", exact=False).first.wait_for(timeout=6000)

    # Verify /spaces/empress-garden-pune keeps tomorrow's slots selectable even when booked today
    goto_ready(page, f"{base_url}/spaces/empress-garden-pune")
    page.wait_for_timeout(300)
    space_date_input = page.locator('input[type="date"]').first
    space_date_input.fill(today_str)
    assert page.get_by_role("button", name="09:30–11:30", exact=False).is_disabled()
    assert page.get_by_role("button", name="15:30–18:00", exact=False).is_disabled()

    space_date_input.fill(tomorrow_str)
    assert not page.get_by_role("button", name="09:30–11:30", exact=False).is_disabled()
    assert not page.get_by_role("button", name="15:30–18:00", exact=False).is_disabled()

    # First paid booking via CheckoutModal on future_date_1
    space_date_input.fill(future_date_1)
    page.get_by_role("button", name="09:30–11:30", exact=False).click()
    page.get_by_role("button", name="PROCEED TO CHECKOUT").click()
    modal = page.get_by_role("dialog", name="CommonGround SaaS Checkout")
    modal.wait_for(timeout=6000)
    modal.get_by_role("button", name="Use Test Visa").click()
    modal.locator('button[type="submit"]').click()
    modal.get_by_text("Reservation Confirmed & Paid", exact=False).wait_for(timeout=8000)
    modal.get_by_role("button", name="Close", exact=True).click()

    # Repeated CheckoutModal flow on future_date_2 must clear prior receipt state cleanly
    page.get_by_role("button", name="Plan Another").click()
    page.locator('input[type="date"]').first.fill(future_date_2)
    page.get_by_role("button", name="15:30–18:00", exact=False).click()
    page.get_by_role("button", name="PROCEED TO CHECKOUT").click()
    modal = page.get_by_role("dialog", name="CommonGround SaaS Checkout")
    modal.wait_for(timeout=6000)
    assert modal.get_by_text("Reservation Confirmed & Paid", exact=False).count() == 0, "Expected prior CheckoutModal receipt cleared on reopen"
    modal.get_by_text("COMPLETE RESERVATION", exact=False).wait_for(timeout=4000)
    modal.get_by_role("button", name="Use Test Visa").click()
    modal.locator('button[type="submit"]').click()
    modal.get_by_text("Reservation Confirmed & Paid", exact=False).wait_for(timeout=8000)
    modal.get_by_role("button", name="Close", exact=True).click()
    page.get_by_text("Empress Botanical Garden", exact=False).first.wait_for()
    tracker.check_images(page, "/spaces/empress-garden-pune")
    print("  [OK] /spaces/[id] live Check-In/Out, Open Access booking, today/tomorrow slots & repeated CheckoutModal reset")

    # 6. My Visits (/visits) — verify bookings, reschedule open visit, cancel & refund paid booking
    goto_ready(page, f"{base_url}/visits")
    page.get_by_text("Vetal Tekdi", exact=False).first.wait_for(timeout=8000)
    page.get_by_text("Empress Botanical Garden", exact=False).first.wait_for(timeout=8000)

    # Reschedule Vetal Tekdi booking
    vetal_card = page.locator("article", has_text="Vetal Tekdi").first
    vetal_card.get_by_role("button", name="Reschedule").click()
    vetal_card.locator('input[type="date"]').fill(future_date_2)
    vetal_card.get_by_role("button", name="Save").click()
    page.get_by_text(future_date_2, exact=False).first.wait_for(timeout=6000)

    # Verify Digital Entry Pass then Cancel & Refund Empress Garden paid booking
    empress_card = page.locator("article", has_text="Empress Botanical Garden").first
    empress_card.get_by_role("button", name="Show Pass").click()
    empress_card.get_by_text("Digital Entry Pass", exact=False).first.wait_for(timeout=6000)
    empress_card.get_by_role("button", name="Hide Pass").click()
    empress_card.get_by_role("button", name="Cancel & Refund").click()
    empress_card.get_by_text("Refunded", exact=False).first.wait_for(timeout=6000)
    tracker.check_images(page, "/visits")
    print("  [OK] /visits tracking, Digital Entry Pass, reschedule, and Cancel & Refund")

    # 7. Parkability & CivicSignal deep-links -> Community
    goto_ready(
        page,
        f"{base_url}/parkability?new=1&spaceId=cubbon-park-bengaluru",
    )
    page.wait_for_timeout(300)
    assert page.locator("#park-space").input_value() == "cubbon-park-bengaluru"
    page.locator("#park-location").fill("East Bandstand Path")
    page.locator("#park-notes").fill("Smooth shaded stone walkway with accessible benches.")
    page.get_by_role("button", name="REVIEW OBSERVATION").click()
    page.get_by_role("button", name="PUBLISH OBSERVATION").click()
    page.get_by_text("OBSERVATION PUBLISHED!", exact=False).wait_for(timeout=6000)
    tracker.check_images(page, "/parkability")

    goto_ready(
        page,
        f"{base_url}/civicsignal?new=1&spaceId=lodhi-garden-delhi",
    )
    page.wait_for_timeout(300)
    assert page.locator("#civic-space").input_value() == "lodhi-garden-delhi"
    page.locator("#civic-location").fill("Bara Gumbad Path")
    page.locator("#civic-desc").fill("Low hanging branch partially narrows the north walking loop.")
    page.get_by_role("button", name="REVIEW SUGGESTED REPORT").click()
    page.get_by_role("button", name="PUBLISH REPORT").click()
    page.get_by_text("REPORT PUBLISHED!", exact=False).wait_for(timeout=6000)
    tracker.check_images(page, "/civicsignal")

    goto_ready(page, f"{base_url}/community")
    page.get_by_text("East Bandstand Path", exact=False).first.wait_for(timeout=8000)
    page.get_by_text("Bara Gumbad Path", exact=False).first.wait_for(timeout=8000)
    tracker.check_images(page, "/community")
    print("  [OK] /parkability & /civicsignal deep-link forms + /community persistence")

    # 8. Admin gating (403 as visitor -> sign out -> 401 -> register admin -> 200 Console)
    with tracker.expecting_auth_gate():
        goto_ready(page, f"{base_url}/admin")
        page.get_by_text("HTTP 403", exact=False).wait_for(timeout=6000)

    # Sign out and verify 401
    goto_ready(page, f"{base_url}/profile")
    page.get_by_role("button", name="Sign Out").click()
    page.get_by_role("button", name="REGISTER", exact=True).wait_for(timeout=6000)

    with tracker.expecting_auth_gate():
        goto_ready(page, f"{base_url}/admin")
        page.get_by_text("HTTP 401", exact=False).wait_for(timeout=6000)

    # Register admin@commonground.local and verify 200 Admin Console
    goto_ready(page, f"{base_url}/profile")
    page.get_by_role("button", name="REGISTER").click()
    page.locator("#auth-name").fill("Platform Admin")
    page.locator("#auth-email").fill(ADMIN_EMAIL)
    page.locator("#auth-password").fill("AdminPass123")
    page.get_by_role("button", name="CREATE ACCOUNT").click()
    page.get_by_text("Platform Admin", exact=False).first.wait_for(timeout=8000)

    goto_ready(page, f"{base_url}/admin")
    page.get_by_text("ADMIN CONSOLE", exact=False).first.wait_for(timeout=6000)
    page.get_by_text("PENDING BOOKINGS", exact=False).first.wait_for(timeout=6000)
    tracker.check_images(page, "/admin")
    print("  [OK] /admin 403 visitor, 401 unauthenticated, and 200 admin console")

    # 9. Operator Portal (/operator) in fresh context
    op_context = browser.new_context(viewport={"width": 1440, "height": 900})
    op_page = op_context.new_page()
    tracker.attach(op_page)

    # Register visitor then onboard on /operator
    goto_ready(op_page, f"{base_url}/profile")
    op_page.get_by_role("button", name="REGISTER").click()
    op_page.locator("#auth-name").fill("Host Operator")
    op_page.locator("#auth-email").fill(operator_email)
    op_page.locator("#auth-password").fill("OperatorPass123")
    op_page.get_by_role("button", name="CREATE ACCOUNT").click()
    op_page.get_by_text("Host Operator", exact=False).first.wait_for(timeout=8000)

    goto_ready(op_page, f"{base_url}/operator")
    op_page.locator("#onboard-org").fill("Global Parks Trust")
    op_page.get_by_role("button", name="ACTIVATE OPERATOR PORTAL").click()
    op_page.get_by_text("CLAIM UNOWNED CATALOGUE SPACES", exact=False).wait_for(timeout=8000)

    # Claim first unowned space (Vetal Tekdi or Joggers Park)
    op_page.get_by_role("button", name="Claim Space").first.click()
    op_page.wait_for_timeout(500)

    # Create a new Reservable Space (default INR paid slot or custom)
    op_page.get_by_role("button", name="NEW SPACE LISTING").click()
    op_page.locator('input[placeholder*="Riverside Sculpture Lawn"]').fill("Hudson Pier Courtyard")
    op_page.locator('input[placeholder*="Koregaon Park"]').fill("Tribeca")
    op_page.locator('input[placeholder="Full street address"]').fill("250 West St, New York, NY 10013")
    op_page.locator("textarea").first.fill("Waterfront civic plaza for community events and yoga.")
    op_page.get_by_role("button", name="PUBLISH SPACE LISTING").click()
    op_page.get_by_text("Hudson Pier Courtyard", exact=False).first.wait_for(timeout=8000)
    assert "USD Normalized" in op_page.locator("body").inner_text()

    # Fetch created space + resource + claimed space so we can exercise paid revenue breakdown, queue approval, and paused operator view
    op_spaces_info = op_page.evaluate(
        """async () => {
          const res = await fetch('/api/operator/overview');
          const data = await res.json();
          const created = data.ownedSpaces.find(s => s.name === 'Hudson Pier Courtyard');
          const reqSpace = data.ownedSpaces.find(s => s.accessType === 'Request Based') || data.ownedSpaces[0];
          const spacesRes = await fetch('/api/spaces');
          const spacesData = await spacesRes.json();
          const createdRes = created ? spacesData.resources.find(r => r.spaceId === created.id) : null;
          return {
            createdId: created ? created.id : null,
            createdResourceId: createdRes ? createdRes.id : null,
            createdCurrency: created?.pricing?.currency || 'INR',
            claimedId: reqSpace ? reqSpace.id : null,
          };
        }"""
    )

    paid_ref = None
    if op_spaces_info.get("createdId"):
        # Complete a paid checkout booking on Hudson Pier Courtyard so Local Currency Breakdown renders non-zero formatted currency
        paid_checkout_res = page.evaluate(
            """async ({ spaceId, resourceId, visitDate }) => {
              const res = await fetch('/api/saas/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  kind: 'booking',
                  spaceId,
                  resourceId,
                  visitDate,
                  startTime: '08:00',
                  endTime: '11:00',
                  visitorCount: 2,
                  activity: 'Walking',
                  visitorName: 'Paid Revenue Test Visitor',
                  contact: '+1-555-0188',
                  passType: 'slot',
                  cardholderName: 'Paid Revenue Test Visitor',
                  cardNumber: '4242424242424242',
                  expiry: '12/29'
                })
              });
              return { status: res.status, body: await res.json() };
            }""",
            {
                "spaceId": op_spaces_info["createdId"],
                "resourceId": op_spaces_info["createdResourceId"],
                "visitDate": future_date_3,
            },
        )
        assert paid_checkout_res["status"] == 201, f"Expected 201 paid booking on operator space, got {paid_checkout_res}"
        paid_ref = paid_checkout_res["body"].get("booking", {}).get("reference")

    if op_spaces_info.get("claimedId"):
        page.evaluate(
            """async ({ spaceId, visitDate }) => {
              await fetch('/api/bookings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  spaceId,
                  visitDate,
                  startTime: '10:00',
                  endTime: '12:00',
                  visitorCount: 4,
                  activity: 'Community Events',
                  visitorDetails: { name: 'Queue Test Visitor', contact: '+1-555-0199' }
                })
              });
            }""",
            {"spaceId": op_spaces_info["claimedId"], "visitDate": future_date_3},
        )

    op_page.get_by_role("button", name="Refresh").click()
    op_page.get_by_text("Local Currency Breakdown:", exact=False).wait_for(timeout=8000)
    op_body = op_page.locator("body").inner_text()
    assert "₹0 (" not in op_body and "$0 (" not in op_body, f"Local Currency Breakdown rendered zero amount:\n{op_body}"

    if paid_ref:
        ref_input = op_page.get_by_label("Check in by booking reference")
        ref_input.fill(paid_ref)
        op_page.get_by_role("button", name="Check In", exact=True).click()
        op_page.get_by_text(f"Checked in {paid_ref}", exact=False).wait_for(timeout=6000)

    if op_page.get_by_role("button", name="Approve").count() > 0:
        op_page.get_by_role("button", name="Approve").first.click()
        op_page.wait_for_timeout(400)
    elif op_page.get_by_role("button", name="Mark Completed").count() > 0:
        op_page.get_by_role("button", name="Mark Completed").first.click()
        op_page.wait_for_timeout(400)

    # Pause created space and verify owning operator can still view /spaces/[id]
    created_card = op_page.locator("article", has_text="Hudson Pier Courtyard").first
    created_card.get_by_role("button", name="Pause").click()
    created_card.get_by_text("Paused", exact=False).first.wait_for(timeout=6000)

    if op_spaces_info.get("createdId"):
        goto_ready(op_page, f"{base_url}/spaces/{op_spaces_info['createdId']}")
        op_page.get_by_text("Hudson Pier Courtyard", exact=False).first.wait_for(timeout=6000)
        op_page.get_by_text("Paused", exact=False).first.wait_for(timeout=6000)

    tracker.check_images(op_page, "/operator")
    print("  [OK] /operator onboard, claim, create space, non-zero currency breakdown, booking queue & paused owner access")

    op_context.close()
    context.close()
    tracker.assert_clean()


def run_mobile_suite(browser, base_url: str) -> None:
    print("[Mobile 390x844] Starting responsive & interactive verification...")
    tracker = ErrorTracker("mobile")
    context = browser.new_context(viewport={"width": 390, "height": 844})
    page = context.new_page()
    tracker.attach(page)

    routes = [
        "/",
        "/explore",
        "/spaces/empress-garden-pune",
        "/visits",
        "/parkability?new=1&spaceId=cubbon-park-bengaluru",
        "/civicsignal?new=1&spaceId=lodhi-garden-delhi",
        "/community",
        "/pricing",
        "/profile",
        "/operator",
        "/admin",
    ]

    for route in routes:
        if route == "/admin":
            with tracker.expecting_auth_gate():
                goto_ready(page, f"{base_url}{route}")
                page.get_by_text("HTTP 401", exact=False).wait_for(timeout=6000)
        else:
            goto_ready(page, f"{base_url}{route}")
            page.wait_for_timeout(250)
        overflow = page.evaluate(
            "() => document.documentElement.scrollWidth - window.innerWidth"
        )
        assert overflow <= 2, f"Mobile horizontal overflow on {route}: {overflow}px"
        tracker.check_images(page, f"mobile:{route}")

    # Verify MobileNav is visible and can navigate to /explore and toggle Interactive Map
    mobile_nav = page.locator('nav[aria-label="Mobile navigation"]')
    assert mobile_nav.is_visible(), "Expected MobileNav visible at 390px"
    mobile_nav.get_by_role("link", name="Explore").click()
    page.wait_for_url("**/explore")
    page.get_by_role("button", name="Interactive Map").click()
    assert "GLOBAL CITY CLUSTERS" in page.locator("body").inner_text()
    overflow_map = page.evaluate(
        "() => document.documentElement.scrollWidth - window.innerWidth"
    )
    assert overflow_map <= 2, f"Mobile map overflow: {overflow_map}px"

    context.close()
    tracker.assert_clean()
    print("  [OK] Mobile 390x844 all 11 routes, MobileNav, Interactive Map & zero horizontal overflow")


def launch_chromium(p):
    cache_dir = Path.home() / "Library" / "Caches" / "ms-playwright"
    launch_args = ["--no-proxy-server"]
    if cache_dir.exists():
        for exe in sorted(cache_dir.glob("chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell"), reverse=True):
            if exe.is_file():
                return p.chromium.launch(headless=True, executable_path=str(exe), args=launch_args)
    chrome_app = Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
    if chrome_app.exists():
        return p.chromium.launch(headless=True, executable_path=str(chrome_app), args=launch_args)
    return p.chromium.launch(headless=True, args=launch_args)


def main() -> int:
    had_original_db = DB_FILE.exists()
    original_db_bytes = DB_FILE.read_bytes() if had_original_db else None
    if had_original_db:
        DB_FILE.unlink()

    port = get_free_port()
    base_url = f"http://127.0.0.1:{port}"
    next_bin = str(WORKSPACE_ROOT / "node_modules" / ".bin" / "next")

    child_env = os.environ.copy()
    for k in ["HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy", "ALL_PROXY", "all_proxy"]:
        child_env.pop(k, None)
        os.environ.pop(k, None)
    child_env["ADMIN_EMAILS"] = ADMIN_EMAIL
    child_env["SESSION_SECRET"] = "browser-e2e-session-secret-minimum-32-chars"
    child_env["NEXT_PUBLIC_SITE_URL"] = base_url

    proc = subprocess.Popen(
        [next_bin, "start", "-p", str(port)],
        cwd=str(WORKSPACE_ROOT),
        env=child_env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )

    try:
        wait_for_health(base_url, proc)
        with sync_playwright() as p:
            browser = launch_chromium(p)
            try:
                run_desktop_suite(browser, base_url)
                run_mobile_suite(browser, base_url)
            finally:
                browser.close()
        print("ALL BROWSER E2E CHECKS PASSED (Desktop 1440x900 + Mobile 390x844)")
        return 0
    finally:
        if proc.poll() is None:
            proc.send_signal(signal.SIGTERM)
            try:
                proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait(timeout=2)

        if had_original_db and original_db_bytes is not None:
            DATA_DIR.mkdir(parents=True, exist_ok=True)
            DB_FILE.write_bytes(original_db_bytes)
        elif DB_FILE.exists():
            DB_FILE.unlink()


if __name__ == "__main__":
    sys.exit(main())
