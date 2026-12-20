/**
 * #1444 — authenticated Cleaning workflow and recovery acceptance.
 *
 * This is deliberately a browser test, not a projection/unit test. Setup and
 * assertions use the authenticated native web routes while the page is loaded
 * through the real apps/web surface. It is intended to run under scripts/gate.sh
 * against the disposable company-scoped PostgreSQL database.
 */
import { test, expect, type Page, type APIResponse } from "@playwright/test";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const ADMIN = { email: "admin@test.com", password: "password" };

type ApiResult<T = any> = { response: APIResponse; data: T };

async function login(page: Page, credentials = ADMIN) {
  await page.goto(`${BASE}/login`);
  await page.fill("#email", credentials.email);
  await page.fill("#password", credentials.password);
  await page.click('[type="submit"]');
  await page.waitForURL(`${BASE}/app`);
}

async function api<T = any>(page: Page, method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
  const response = await page.request.fetch(`${BASE}${path}`, {
    method,
    data: body,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
  });
  const data = (await response.json().catch(() => ({}))) as T;
  return { response, data };
}

async function expectStatus(result: ApiResult, status: number) {
  expect(result.response.status(), JSON.stringify(result.data)).toBe(status);
}

async function createCleaningBooking(page: Page, label: string, start: Date) {
  const end = new Date(start.getTime() + 90 * 60_000);
  const result = await api<{ data: { job_id: string; visit_id: string; client_id: string; property_id: string; work_order_id: string } }>(
    page,
    "POST",
    "/api/v1/quick-book",
    {
      client_name: `${label} client`,
      job_title: `${label} cleaning service`,
      job_type: "maintenance",
      notes: "Cleaning launch acceptance; company-configured cleaning scope and materials only.",
      address: `${Date.now()} ${label} Street, Testville`,
      scheduled_start: start.toISOString(),
      scheduled_end: end.toISOString(),
    },
  );
  await expectStatus(result, 201);
  // Quick-book creates a second standard work-day placeholder. Cancel only
  // that placeholder; keep the booked execution visit for closeout/invoice.
  const placeholderCancel = await api(page, "POST", `/api/v1/visits/${result.data.data.visit_id}/transition`, {
    status: "cancelled",
    tech_notes: "Placeholder cancelled; the booked execution visit owns closeout.",
  });
  await expectStatus(placeholderCancel, 200);

  // Attach a draft estimate to the real standard visit using the company's own
  // Cleaning price-book row (approved before closeout). This removes the quick-book evidence exemption and
  // keeps closeout/invoice correlation on the execution visit that was booked.
  const services = await api<{
    data: Array<{
      id: string;
      name?: string;
      title?: string;
      default_price_cents?: number | null;
      price_min_cents?: number | null;
    }>;
  }>(page, "GET", "/api/v1/price-book?search=cleaning");
  await expectStatus(services, 200);
  const service = services.data.data[0];
  expect(service?.id, "company-configured Cleaning price-book row is unavailable").toBeTruthy();
  const configuredPrice = service?.default_price_cents ?? service?.price_min_cents;
  expect(typeof configuredPrice).toBe("number");
  expect(configuredPrice).toBeGreaterThan(0);

  const estimate = await api<{ id: string }>(page, "POST", "/api/v1/estimates", {
    client_id: result.data.data.client_id,
    job_id: result.data.data.job_id,
    property_id: result.data.data.property_id,
    notes: "Cleaning acceptance estimate sourced from the company price book.",
    pricing_mode: "flat_rate",
    line_items: [{
      description: service?.name ?? service?.title ?? "Configured Cleaning service",
      quantity: 1,
      unit_price_cents: configuredPrice,
      line_item_type: "labor",
      visible_to_customer: true,
      sort_order: 0,
      price_book_id: service?.id,
    }],
  });
  await expectStatus(estimate, 201);
  expect(estimate.data.id).toBeTruthy();

  const sent = await api(page, "POST", `/api/v1/estimates/${estimate.data.id}/send`, {
    markOnly: true,
  });
  await expectStatus(sent, 200);

  const approved = await api(page, "POST", `/api/v1/estimates/${estimate.data.id}/transition`, {
    status: "approved",
  });
  await expectStatus(approved, 200);

  // Replace the cancelled quick-book placeholder with the governed execution
  // visit used for assignment, evidence enforcement, and invoice correlation.
  const executionVisit = await api<{ data: { id: string } }>(
    page,
    "POST",
    `/api/v1/jobs/${result.data.data.job_id}/visits`,
    {
      scheduled_start: new Date(start.getTime() + 2 * 60 * 60_000).toISOString(),
      scheduled_end: new Date(start.getTime() + 3.5 * 60 * 60_000).toISOString(),
      visit_type: "standard",
      work_order_id: result.data.data.work_order_id,
    },
  );
  await expectStatus(executionVisit, 201);

  return { ...result.data.data, visit_id: executionVisit.data.data.id };
}

async function completeWithEvidence(page: Page, visitId: string, expectedInvoice: boolean) {
  const transition = await api(page, "POST", `/api/v1/visits/${visitId}/transition`, {
    status: "arrived",
    tech_notes: "Cleaning crew arrived for the governed acceptance visit.",
  });
  await expectStatus(transition, 200);

  const missing = await api(page, "POST", `/api/v1/visits/${visitId}/closeout`, {
    kind: "done",
    today_notes: "Must be rejected before evidence exists.",
  });
  await expectStatus(missing, 422);
  expect((missing.data as any).error.code).toMatch(/MISSING_(PHOTO|SIGNATURE)/);

  const packetBody = {
    photo_urls: [`https://evidence.invalid/${visitId}/before-after.jpg`],
    signature_url: `https://evidence.invalid/${visitId}/customer-signature.svg`,
    signature_waiver: false,
    notes: "Configured supplies recorded; no unsupported service or price inferred.",
  };
  const packet = await api<{ data: { id: string } }>(page, "PATCH", `/api/v1/visits/${visitId}/completion-packet`, packetBody);
  await expectStatus(packet, 200);
  const replay = await api<{ data: { id: string } }>(page, "PATCH", `/api/v1/visits/${visitId}/completion-packet`, packetBody);
  await expectStatus(replay, 200);
  expect(replay.data.data.id).toBe(packet.data.data.id);

  const closeout = await api<{ data: { visit_id: string; job_id: string; invoice_id: string | null; job_status: string | null } }>(
    page,
    "POST",
    `/api/v1/visits/${visitId}/closeout`,
    { kind: "done", today_notes: "Cleaning completed; independent reread required." },
  );
  await expectStatus(closeout, 200);
  expect(closeout.data.data.visit_id).toBe(visitId);
  if (expectedInvoice) expect(closeout.data.data.invoice_id).toBeTruthy();
  return closeout.data.data;
}

test.describe("#1444 authenticated Cleaning workflow and recovery", () => {
  test.describe.configure({ mode: "serial" });

  test("proves one-off closeout, evidence denial, replay recovery, invoice correlation, and company isolation", async ({ page, browser }) => {
    await login(page);

    // The real authenticated route must expose the configured service catalog;
    // this prevents a projection-only or invented-price acceptance pass.
    const services = await api<{ data: Array<{ id: string; name?: string; title?: string }> }>(page, "GET", "/api/v1/price-book?search=cleaning");
    await expectStatus(services, 200);
    expect(services.data.data.length, "company-configured Cleaning service is unavailable").toBeGreaterThan(0);

    const users = await api<{ data: Array<{ id: string; role: string }> }>(page, "GET", "/api/v1/users");
    await expectStatus(users, 200);
    const cleaner = users.data.data.find((user) => user.role === "tech");
    expect(cleaner, "no company-scoped eligible cleaner is configured").toBeTruthy();

    const oneOff = await createCleaningBooking(page, "Residential one-off", new Date(Date.now() + 86_400_000));
    const assigned = await api(page, "POST", "/api/v1/dispatch/assign", {
      visit_id: oneOff.visit_id,
      assigned_user_id: cleaner!.id,
      sync_work_order_lead: true,
    });
    await expectStatus(assigned, 200);

    // Browser-level coverage of the native authenticated visit route.
    await page.goto(`${BASE}/app/visits/${oneOff.visit_id}`);
    await expect(page.locator('[data-testid="visit-status"]')).toBeVisible();
    await page.reload(); // restart/reload recovery before the mutation resumes

    const completed = await completeWithEvidence(page, oneOff.visit_id, true);
    const reread = await api<{ data: { id: string; status: string; job_id: string } }>(page, "GET", `/api/v1/visits/${oneOff.visit_id}`);
    await expectStatus(reread, 200);
    expect(reread.data.data.status).toBe("completed");
    expect(reread.data.data.job_id).toBe(completed.job_id);

    const invoice = await api<{ data: { id: string; job_id: string; status: string } }>(page, "GET", `/api/v1/invoices/${completed.invoice_id}`);
    await expectStatus(invoice, 200);
    expect(invoice.data.data.job_id).toBe(completed.job_id);

    const companyBContext = await browser.newContext();
    const companyB = await companyBContext.newPage();
    try {
      await login(companyB, { email: "owner-b@test.com", password: "password" });
      const foreign = await api(companyB, "GET", `/api/v1/visits/${oneOff.visit_id}`);
      await expectStatus(foreign, 404);
    } finally {
      await companyBContext.close();
    }

    await api(page, "POST", "/api/v1/auth/logout");
    const stale = await api(page, "GET", `/api/v1/visits/${oneOff.visit_id}`);
    await expectStatus(stale, 401);
  });

  test("proves recurring continuation and duplicate-window rejection before completion", async ({ page }) => {
    await login(page);
    const start = new Date(Date.now() + 3 * 86_400_000);
    const recurring = await createCleaningBooking(page, "Commercial recurring", start);

    const duplicate = await api(page, "POST", `/api/v1/jobs/${recurring.job_id}/visits`, {
      scheduled_start: new Date(start.getTime() + 2 * 60 * 60_000).toISOString(),
      scheduled_end: new Date(start.getTime() + 3.5 * 60 * 60_000).toISOString(),
      visit_type: "standard",
      work_order_id: recurring.work_order_id,
    });
    await expectStatus(duplicate, 422);
    expect((duplicate.data as any).error.code).toMatch(/VISIT_OVERLAP|TECHNICIAN_CONFLICT/);

    const transition = await api(page, "POST", `/api/v1/visits/${recurring.visit_id}/transition`, { status: "arrived" });
    await expectStatus(transition, 200);
    const packet = await api(page, "PATCH", `/api/v1/visits/${recurring.visit_id}/completion-packet`, {
      photo_urls: [`https://evidence.invalid/${recurring.visit_id}/commercial.jpg`],
      signature_url: `https://evidence.invalid/${recurring.visit_id}/commercial-signature.svg`,
      signature_waiver: false,
      notes: "Commercial recurring supplies and scope recorded from company configuration.",
    });
    await expectStatus(packet, 200);

    const returned = await api<{ data: { next_visit_id: string | null; invoice_id: string | null } }>(page, "POST", `/api/v1/visits/${recurring.visit_id}/closeout`, {
      kind: "return",
      today_notes: "Recurring commercial visit complete; continue the configured cadence.",
      first_up: "Verify the configured Cleaning supplies before the next visit.",
      next_when: "tomorrow",
    });
    await expectStatus(returned, 200);
    expect(returned.data.data.next_visit_id).toBeTruthy();
    expect(returned.data.data.invoice_id).toBeNull();
    const next = await api(page, "GET", `/api/v1/visits/${returned.data.data.next_visit_id}`);
    await expectStatus(next, 200);
  });
});
