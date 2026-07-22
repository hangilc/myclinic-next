import { test, expect, type APIRequestContext } from "@playwright/test";

/**
 * Regression test for the practice-exam DOUBLE-SUBMIT bug.
 *
 * ROOT CAUSE (confirmed by server-side observation): the mutation is delivered
 * to the server more than once. A single client `fetch()` produced TWO
 * `enter-charge-value` requests server-side — the browser transparently retries
 * a request when its connection is reset mid-flight, which the practice page's
 * rapid navigations + the `/api/events` SSE stream trigger (keep-alive churn).
 * HTTP delivery is at-least-once; it is not a UI or handler double-fire.
 *
 * The endpoint used to do a bare `INSERT INTO visit_charge` (visit_id is the
 * primary key), so the duplicate delivery hit a duplicate-key error → HTTP 500
 * → the client threw and wedged the "end exam" flow.
 *
 * FIX (two layers): `enter-charge-value` is now a POST (browsers retry GET most
 * freely; using GET for a write invited the retry), and `enterChargeValue`
 * upserts so a duplicate delivery is harmless. This test asserts that invariant
 * directly: submitting the same charge twice must not error.
 *
 * Requires the dev server on :3200 + dev DB (started by the Playwright
 * webServer config).
 */

const TEST_PATIENT = {
  patientId: 0,
  lastName: "テスト",
  firstName: "太郎",
  lastNameYomi: "てすと",
  firstNameYomi: "たろう",
  sex: "M",
  birthday: "1990-01-01",
  address: "",
  phone: "",
};

function sqlNow(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

async function createPatient(request: APIRequestContext): Promise<number> {
  const res = await request.post("/api/enter-patient", { data: TEST_PATIENT });
  expect(res.ok(), `enter-patient failed: ${res.status()}`).toBeTruthy();
  return (await res.json()).patientId as number;
}

async function startVisit(request: APIRequestContext, patientId: number): Promise<number> {
  const res = await request.post("/api/start-visit", {
    params: { "patient-id": patientId, at: sqlNow() },
  });
  expect(res.ok(), `start-visit failed: ${res.status()}`).toBeTruthy();
  return (await res.json()).visitId as number;
}

async function cleanup(request: APIRequestContext, patientId: number, visitId: number) {
  await request.post("/api/delete-visit", { params: { "visit-id": visitId } });
  await request.post("/api/delete-patient", { params: { "patient-id": patientId } });
}

test.describe("enter-charge-value idempotency (double-submit regression)", () => {
  let patientId: number;
  let visitId: number;

  test.beforeEach(async ({ request }) => {
    patientId = await createPatient(request);
    visitId = await startVisit(request, patientId);
  });

  test.afterEach(async ({ request }) => {
    if (visitId && patientId) {
      await cleanup(request, patientId, visitId);
    }
  });

  test("a duplicate charge submit must not error (mirrors the exam double-submit)", async ({ request }) => {
    const charge = () =>
      request.post("/api/enter-charge-value", {
        params: { "visit-id": visitId, "charge-value": 1000 },
      });

    const first = await charge();
    expect(first.ok(), `first enter-charge-value should succeed, got ${first.status()}`).toBeTruthy();

    // The double-submit: same visit, same value, submitted again.
    const second = await charge();
    expect(
      second.ok(),
      `duplicate enter-charge-value should be idempotent, but returned ${second.status()}: ${await second.text()}`,
    ).toBeTruthy();

    // And the persisted charge should still be exactly 1000 (one row, correct value).
    const got = await request.get("/api/get-charge", { params: { "visit-id": visitId } });
    expect(got.ok()).toBeTruthy();
    expect((await got.json()).charge).toBe(1000);
  });
});
