import { describe, it, expect } from "@jest/globals";

import {
  eventBroadcaster,
  flushBroadcasts,
  type PendingBroadcast
} from "../event-broadcaster";

function collectAppEvents(run: () => void): Array<{
  appEventId: number;
  model: string;
  kind: string;
  data: string;
}> {
  const received: Array<{
    appEventId: number;
    model: string;
    kind: string;
    data: string;
  }> = [];
  const unsubscribe = eventBroadcaster.subscribe((m) => {
    if (m.format === "appevent") received.push(m.data);
  });
  try {
    run();
  } finally {
    unsubscribe();
  }
  return received;
}

describe("flushBroadcasts", () => {
  it("emits each broadcast in order, skipping ids <= 0", () => {
    const broadcasts: PendingBroadcast[] = [
      { appEventId: 11, model: "patient", kind: "created", data: { patientId: 3 } },
      { appEventId: 0, model: "patient", kind: "updated", data: { patientId: 3 } },
      { appEventId: 12, model: "text", kind: "deleted", data: { textId: 8 } }
    ];

    const received = collectAppEvents(() => flushBroadcasts(broadcasts));

    expect(received.map((r) => r.appEventId)).toEqual([11, 12]);
    expect(received[0]).toMatchObject({ model: "patient", kind: "created" });
    expect(JSON.parse(received[0].data)).toEqual({ patientId: 3 });
    expect(received[1]).toMatchObject({ model: "text", kind: "deleted" });
  });

  it("is a no-op for an empty list (e.g. a mutation that emitted no events)", () => {
    const received = collectAppEvents(() => flushBroadcasts([]));
    expect(received).toEqual([]);
  });

  it("advances lastAppEventId to the highest emitted id", () => {
    flushBroadcasts([
      { appEventId: 100, model: "visit", kind: "created", data: {} },
      { appEventId: 101, model: "wqueue", kind: "created", data: {} }
    ]);
    expect(eventBroadcaster.lastAppEventId).toBeGreaterThanOrEqual(101);
  });
});
