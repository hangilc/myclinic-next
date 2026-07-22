import { jest, describe, it, expect } from "@jest/globals";

import { eventBroadcaster, type Broadcasting } from "../event-broadcaster";
import type { Patient } from "@/lib/models/patient";

// Mock the service so no DB is needed; the route wiring itself is under test:
// does it run the mutation in a transaction, return `value`, and publish the
// returned broadcasts after commit?
const enterPatientMock =
  jest.fn<(patient: Patient, conn: unknown) => Promise<Broadcasting<Patient>>>();

jest.unstable_mockModule("@/lib/server/patient-service", () => ({
  enterPatient: enterPatientMock
}));

// withTransaction just runs the handler with a dummy connection (its own
// commit/rollback semantics are covered in transaction-broadcast.test.ts).
jest.unstable_mockModule("@/lib/server/database", () => ({
  withTransaction: async (handler: (conn: unknown) => unknown) => handler({}),
  getMysqlPool: jest.fn(),
  queryRows: jest.fn()
}));

const { POST } = await import("../../../../app/api/enter-patient/route");

const VALID: Patient = {
  patientId: 0,
  lastName: "山田",
  firstName: "太郎",
  lastNameYomi: "やまだ",
  firstNameYomi: "たろう",
  sex: "M",
  birthday: "1990-01-01",
  address: "東京都",
  phone: "03-0000-0000"
};

function request(body: unknown) {
  return { json: async () => body } as never;
}

function subscribeAppEventIds(): { ids: number[]; stop: () => void } {
  const ids: number[] = [];
  const stop = eventBroadcaster.subscribe((m) => {
    if (m.format === "appevent") ids.push(m.data.appEventId);
  });
  return { ids, stop };
}

describe("POST /api/enter-patient", () => {
  it("enters the patient, returns it, and publishes the created event", async () => {
    const entered: Patient = { ...VALID, patientId: 42 };
    enterPatientMock.mockResolvedValue({
      value: entered,
      broadcasts: [
        { appEventId: 5, model: "patient", kind: "created", data: entered }
      ]
    });
    const sub = subscribeAppEventIds();

    const res = await POST(request(VALID));
    sub.stop();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(entered);
    expect(enterPatientMock).toHaveBeenCalledTimes(1);
    expect(sub.ids).toEqual([5]);
  });

  it("returns 400 and publishes nothing for an invalid payload", async () => {
    enterPatientMock.mockReset();
    const sub = subscribeAppEventIds();

    const res = await POST(request({ lastName: "only-one-field" }));
    sub.stop();

    expect(res.status).toBe(400);
    expect(enterPatientMock).not.toHaveBeenCalled();
    expect(sub.ids).toEqual([]);
  });
});
