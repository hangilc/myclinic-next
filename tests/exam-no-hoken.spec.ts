import { test, expect, type APIRequestContext, type Page } from "@playwright/test";

/**
 * E2E: full no-insurance visit — register → exam → charge → cashier.
 *
 *  1. Reception: register a seeded (no-hoken) patient for exam (→ 診待).
 *  2. Practice:  open the patient's exam, add a free-text record "テスト診療",
 *                then end the exam via 会計, overriding the charge to 1000円
 *                (→ 会計待ち).
 *  3. Reception: confirm the patient waits for cashier (会待) and the cashier
 *                dialog shows 請求額 1,000円.
 *
 * Data strategy: the test seeds its own throwaway patient via the API so the
 * run is deterministic and independent of the dev DB contents, and tears the
 * visit + patient down in afterEach. A no-hoken (self-pay) patient has no
 * billable points, so the charge is set manually to 1000 in the cashier dialog
 * rather than computed from the record.
 *
 * Requires the dev server (npm run dev on :3200) + dev DB — the Playwright
 * webServer config starts it automatically.
 */

const TEST_PATIENT = {
  patientId: 0, // ignored on insert (auto-increment); the API assigns the real id
  lastName: "テスト",
  firstName: "太郎",
  lastNameYomi: "てすと",
  firstNameYomi: "たろう",
  sex: "M",
  birthday: "1990-01-01",
  address: "",
  phone: "",
};

const FULL_NAME_SPACED = "テスト 太郎"; // WqTable / dialogs show lastName + " " + firstName
const FULL_NAME_JOINED = "テスト太郎"; // practice patient-select dialog shows lastName+firstName (no space)
const BASE_URL = "http://localhost:3200"; // matches playwright.config webServer/baseURL

async function createTestPatient(request: APIRequestContext): Promise<number> {
  const res = await request.post("/api/enter-patient", { data: TEST_PATIENT });
  expect(res.ok(), `enter-patient failed: ${res.status()}`).toBeTruthy();
  const patient = await res.json();
  expect(typeof patient.patientId).toBe("number");
  return patient.patientId as number;
}

/**
 * Fully delete a visit. deleteVisitWithChecks refuses while a visit_text row
 * exists (and delete-visit-from-reception also requires 診待), so the texts go
 * first, then plain delete-visit (no wait-state check) removes the wqueue row,
 * charge, and visit. The test cancels payment, so there is never a visit_payment.
 */
async function fullyDeleteVisit(request: APIRequestContext, visitId: number) {
  const res = await request.get(`/api/list-text-for-visit?visit-id=${visitId}`);
  if (res.ok()) {
    const texts = (await res.json()) as Array<{ textId: number }>;
    for (const t of texts) {
      await request.post(`/api/delete-text?text-id=${t.textId}`);
    }
  }
  await request.post(`/api/delete-visit?visit-id=${visitId}`);
}

/**
 * Remove every wqueue visit belonging to the patient, then the patient row.
 * Runs even if the test failed partway, so leftover rows never accumulate.
 * delete-patient refuses (503) while any visit exists, so visits go first.
 */
async function fullyDeletePatient(request: APIRequestContext, patientId: number) {
  const res = await request.get("/api/list-wqueue-full");
  if (res.ok()) {
    // Response is the Go-shaped tuple [gen, wqueueList, visitMap, patientMap];
    // visitMap is keyed by visitId and each visit carries its patientId.
    const payload = await res.json();
    const visitMap = (payload?.[2] ?? {}) as Record<string, { visitId: number; patientId: number }>;
    for (const visit of Object.values(visitMap)) {
      if (visit.patientId === patientId) {
        await fullyDeleteVisit(request, visit.visitId);
      }
    }
  }
  await request.post(`/api/delete-patient?patient-id=${patientId}`);
}

/**
 * Sweep away any leftover test patients (same name) before/after a run. Guards
 * against contamination from a previous crashed run — a stale テスト太郎 still in
 * the queue would otherwise be picked by the name-based practice selection.
 */
async function cleanupAllTestPatients(request: APIRequestContext) {
  const res = await request.get(
    `/api/search-patient?text=${encodeURIComponent(TEST_PATIENT.lastName)}`,
  );
  if (!res.ok()) return;
  const body = await res.json(); // [gen, Patient[]]
  const patients = (Array.isArray(body?.[1]) ? body[1] : []) as Array<{
    patientId: number;
    lastName: string;
    firstName: string;
  }>;
  for (const p of patients) {
    if (p.lastName === TEST_PATIENT.lastName && p.firstName === TEST_PATIENT.firstName) {
      await fullyDeletePatient(request, p.patientId);
    }
  }
}

/** Scope to one of the app's custom modals (AppDialog exposes role="dialog"). */
function dialog(page: Page, containsText: string) {
  return page.getByRole("dialog").filter({ hasText: containsText });
}

test.describe("No-hoken visit: reception → exam → cashier", () => {
  // Reception and practice run in SEPARATE browser contexts, mirroring the real
  // deployment (reception clerk and doctor on different machines). Separate
  // contexts have separate connection pools, so the two pages cannot churn each
  // other's keep-alive connections — the churn that made the browser
  // transparently retry mutating requests and double-write them server-side when
  // everything ran through one browser. Each attempt starts from a clean slate
  // (beforeEach sweep); a small retry budget covers any residual timing race.
  test.describe.configure({ retries: 2 });

  let patientId: number;

  test.beforeEach(async ({ request }) => {
    // Clean slate: remove any stale test patients left by a crashed run.
    await cleanupAllTestPatients(request);
    patientId = await createTestPatient(request);
  });

  test.afterEach(async ({ request }) => {
    if (patientId) {
      await fullyDeletePatient(request, patientId);
    }
  });

  test("registers, exams with text, charges 1000円, and reaches cashier", async ({ browser, request }) => {
    // Two independent browsers, as in production: the reception/cashier clerk and
    // the examining doctor. Separate contexts ⇒ separate connection pools.
    const receptionCtx = await browser.newContext({ baseURL: BASE_URL });
    const practiceCtx = await browser.newContext({ baseURL: BASE_URL });
    const reception = await receptionCtx.newPage();
    const practice = await practiceCtx.newPage();

    try {
      // ---- 1. Reception clerk: register for exam ----------------------------
      await reception.goto("/reception");
      await expect(reception.getByText("受付患者")).toBeVisible();

      // Search by exact patient id → opens the patient dialog directly.
      await reception.getByPlaceholder("患者検索").fill(String(patientId));
      await reception.getByRole("button", { name: "検索" }).click();

      const registerButton = reception.getByRole("button", { name: "診察受付" });
      await expect(registerButton).toBeVisible();
      await registerButton.click();

      // No insurance → 入力 button shown directly in the start-visit dialog.
      await reception.getByRole("button", { name: "入力" }).click();

      const receptionRow = reception.getByRole("row").filter({ hasText: String(patientId) });
      await expect(receptionRow).toContainText("診待");

      // ---- 2. Doctor: open exam, add record text, end via 会計 (charge 1000) --
      await practice.goto("/practice");

      // Select the waiting patient: 患者選択 → 受付患者選択 → pick row → 選択.
      // Open the Base UI menu via keyboard — a mouse click can open-then-toggle
      // it closed (its trigger reacts on mousedown), which flakes intermittently.
      await practice.getByRole("button", { name: "患者選択" }).press("ArrowDown");
      await practice.getByRole("menuitem", { name: "受付患者選択" }).click();

      const selectDialog = dialog(practice, "受付患者選択");
      await expect(selectDialog).toBeVisible();
      await selectDialog.getByRole("button", { name: FULL_NAME_JOINED }).first().click();
      await selectDialog.getByRole("button", { name: "選択" }).click();

      // Add a free-text record entry "テスト診療".
      const newTextLink = practice.getByText("新規文章").first();
      await expect(newTextLink).toBeVisible();
      await newTextLink.click();

      // The record text form's textarea is the rows=10 one (RecordNewTextForm).
      const textarea = practice.locator('textarea[rows="10"]');
      await textarea.fill("テスト診療");
      // Click the 入力 button immediately following that textarea (the form's save).
      await textarea.locator("xpath=following::button[normalize-space(.)='入力'][1]").click();
      // Assert the saved record entry (a div), not the form textarea's value.
      await expect(practice.getByText("テスト診療").and(practice.locator("div")).first()).toBeVisible();

      // End the exam via 会計. No-hoken → the 自費保険外項目 dialog opens first.
      await practice.getByRole("button", { name: "会計" }).click();

      const hokengaiDialog = dialog(practice, "自費保険外項目");
      await expect(hokengaiDialog).toBeVisible();
      await hokengaiDialog.locator('input:not([type="checkbox"])').fill("テスト自費");
      await hokengaiDialog.getByRole("button", { name: "入力" }).click();

      // Cashier dialog: override the (0円) charge to 1000 via 変更. Anchor on 総点
      // (always shown once meisai loads) — 変更 disappears while editing.
      const cashierDialog = dialog(practice, "総点");
      await expect(cashierDialog).toBeVisible(); // meisai loaded
      await cashierDialog.getByText("変更").click();
      const chargeInput = cashierDialog.locator('input:not([type="checkbox"])');
      await chargeInput.fill("1000");
      // Confirm the edit via the edit-box's own 入力 button (first 入力 after the input).
      await chargeInput.locator("xpath=following::button[normalize-space(.)='入力'][1]").click();
      await expect(cashierDialog).toContainText(/請求額：1000円/);
      // Footer 入力 → persists the charge and moves the patient to 会計待ち.
      await cashierDialog.getByRole("button", { name: "入力" }).click();

      // Barrier: wait until the visit actually reaches 会計待ち (wait state 2) in
      // the backend before the clerk looks, so the reception read is committed
      // (the end-patient writes are async).
      await expect
        .poll(
          async () => {
            const res = await request.get("/api/list-wqueue-full");
            if (!res.ok()) return null;
            const payload = await res.json();
            const wqueueList = (payload?.[1] ?? []) as Array<{ visitId: number; waitState: number }>;
            const visitMap = (payload?.[2] ?? {}) as Record<string, { visitId: number; patientId: number }>;
            const myVisit = Object.values(visitMap).find((v) => v.patientId === patientId);
            if (!myVisit) return null;
            return wqueueList.find((w) => w.visitId === myVisit.visitId)?.waitState ?? null;
          },
          { timeout: 10_000 },
        )
        .toBe(2);

      // ---- 3. Reception clerk: patient now waits for cashier at 1,000円 -------
      await reception.goto("/reception");
      const cashierRow = reception.getByRole("row").filter({ hasText: String(patientId) });
      await expect(cashierRow).toContainText("会待");
      await expect(cashierRow).toContainText(FULL_NAME_SPACED);

      await cashierRow.getByRole("button", { name: "会計" }).click();
      const receptionCashier = dialog(reception, "請求額");
      await expect(receptionCashier).toContainText(/請求額：1,?000円/);
      // Close without completing payment, so afterEach can delete the visit.
      await receptionCashier.getByRole("button", { name: "キャンセル" }).click();
    } finally {
      await receptionCtx.close();
      await practiceCtx.close();
    }
  });
});
