import { describe, it, expect } from "@jest/globals";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import {
  resolveOnshiHoken,
  type AvailableHoken,
} from "../onshi-hoken-matcher";

// ---- fixtures ----

function makeShaho(overrides: Partial<Shahokokuho> = {}): Shahokokuho {
  return {
    shahokokuhoId: 1,
    patientId: 100,
    hokenshaBangou: 123456,
    hihokenshaKigou: "ABC",
    hihokenshaBangou: "12345",
    honninStore: 1,
    validFrom: "2024-04-01",
    validUpto: "0000-00-00",
    koureiStore: 0,
    edaban: "01",
    ...overrides,
  };
}

function makeKouki(overrides: Partial<Koukikourei> = {}): Koukikourei {
  return {
    koukikoureiId: 1,
    patientId: 100,
    hokenshaBangou: "39130012",
    hihokenshaBangou: "98765432",
    futanWari: 1,
    validFrom: "2024-04-01",
    validUpto: "0000-00-00",
    ...overrides,
  };
}

describe("resolveOnshiHoken", () => {
  describe("empty available list", () => {
    it("returns [null, []] when no available hoken", () => {
      const onshi = makeShaho();
      const [matched, unmatched] = resolveOnshiHoken(onshi, []);
      expect(matched).toBeNull();
      expect(unmatched).toEqual([]);
    });
  });

  describe("shaho onshi", () => {
    it("matches the single consistent shaho in the list", () => {
      const existing = makeShaho({ shahokokuhoId: 42 });
      const onshi = makeShaho({ shahokokuhoId: 0 });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [existing]);
      expect(matched).toBe(existing);
      expect(unmatched).toEqual([]);
    });

    it("returns [null, all] when the only shaho is inconsistent", () => {
      const existing = makeShaho({
        shahokokuhoId: 42,
        hokenshaBangou: 999999,
      });
      const onshi = makeShaho({ hokenshaBangou: 123456 });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [existing]);
      expect(matched).toBeNull();
      expect(unmatched).toEqual([existing]);
    });

    it("matches first consistent and pushes the rest to unmatched", () => {
      const stale1 = makeShaho({ shahokokuhoId: 10, hokenshaBangou: 111111 });
      const good = makeShaho({ shahokokuhoId: 20 });
      const stale2 = makeShaho({ shahokokuhoId: 30, hokenshaBangou: 222222 });
      const onshi = makeShaho({ shahokokuhoId: 0 });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [
        stale1,
        good,
        stale2,
      ]);
      expect(matched).toBe(good);
      expect(unmatched).toEqual([stale1, stale2]);
    });

    it("picks only one match even when two available are both consistent", () => {
      const dup1 = makeShaho({ shahokokuhoId: 10 });
      const dup2 = makeShaho({ shahokokuhoId: 20 });
      const onshi = makeShaho({ shahokokuhoId: 0 });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [dup1, dup2]);
      expect(matched).toBe(dup1);
      expect(unmatched).toEqual([dup2]);
    });

    it("treats a koukikourei in the list as unmatched (type mismatch)", () => {
      const kouki = makeKouki({ koukikoureiId: 99 });
      const onshi = makeShaho();
      const [matched, unmatched] = resolveOnshiHoken(onshi, [kouki]);
      expect(matched).toBeNull();
      expect(unmatched).toEqual([kouki]);
    });

    it("mixed list: matches shaho and flags kouki as unmatched", () => {
      const kouki = makeKouki({ koukikoureiId: 5 });
      const existing = makeShaho({ shahokokuhoId: 42 });
      const onshi = makeShaho({ shahokokuhoId: 0 });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [kouki, existing]);
      expect(matched).toBe(existing);
      expect(unmatched).toEqual([kouki]);
    });
  });

  describe("koukikourei onshi", () => {
    it("matches the single consistent kouki in the list", () => {
      const existing = makeKouki({ koukikoureiId: 42 });
      const onshi = makeKouki({ koukikoureiId: 0 });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [existing]);
      expect(matched).toBe(existing);
      expect(unmatched).toEqual([]);
    });

    it("returns [null, all] when the only kouki differs by futanWari", () => {
      const existing = makeKouki({ koukikoureiId: 42, futanWari: 3 });
      const onshi = makeKouki({ futanWari: 1 });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [existing]);
      expect(matched).toBeNull();
      expect(unmatched).toEqual([existing]);
    });

    it("treats a shahokokuho in the list as unmatched (type mismatch)", () => {
      const shaho = makeShaho({ shahokokuhoId: 77 });
      const onshi = makeKouki();
      const [matched, unmatched] = resolveOnshiHoken(onshi, [shaho]);
      expect(matched).toBeNull();
      expect(unmatched).toEqual([shaho]);
    });

    it("mixed list: matches kouki and flags shaho as unmatched", () => {
      const shaho = makeShaho({ shahokokuhoId: 77 });
      const existing = makeKouki({ koukikoureiId: 42 });
      const onshi = makeKouki({ koukikoureiId: 0 });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [shaho, existing]);
      expect(matched).toBe(existing);
      expect(unmatched).toEqual([shaho]);
    });
  });

  describe("consistency normalization", () => {
    it("shaho: treats full-width digits in hihokenshaBangou as consistent", () => {
      const existing = makeShaho({
        shahokokuhoId: 42,
        hihokenshaBangou: "１２３４５",
      });
      const onshi = makeShaho({ hihokenshaBangou: "12345" });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [existing]);
      expect(matched).toBe(existing);
      expect(unmatched).toEqual([]);
    });

    it("kouki: ignores leading zeros in hokenshaBangou", () => {
      const existing = makeKouki({
        koukikoureiId: 42,
        hokenshaBangou: "00039130012",
      });
      const onshi = makeKouki({ hokenshaBangou: "39130012" });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [existing]);
      expect(matched).toBe(existing);
      expect(unmatched).toEqual([]);
    });

    it("shaho: differing edaban is inconsistent", () => {
      const existing = makeShaho({ shahokokuhoId: 42, edaban: "02" });
      const onshi = makeShaho({ edaban: "01" });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [existing]);
      expect(matched).toBeNull();
      expect(unmatched).toEqual([existing]);
    });

    it("shaho: differing honninStore is inconsistent", () => {
      const existing = makeShaho({ shahokokuhoId: 42, honninStore: 0 });
      const onshi = makeShaho({ honninStore: 1 });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [existing]);
      expect(matched).toBeNull();
      expect(unmatched).toEqual([existing]);
    });

    it("shaho: ignores validFrom / validUpto differences", () => {
      const existing = makeShaho({
        shahokokuhoId: 42,
        validFrom: "2020-01-01",
        validUpto: "2030-12-31",
      });
      const onshi = makeShaho({
        validFrom: "2024-04-01",
        validUpto: "0000-00-00",
      });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [existing]);
      expect(matched).toBe(existing);
      expect(unmatched).toEqual([]);
    });
  });

  describe("order preservation", () => {
    it("unmatched preserves the original ordering of the available list", () => {
      const a = makeShaho({ shahokokuhoId: 1, hokenshaBangou: 111111 });
      const b = makeShaho({ shahokokuhoId: 2, hokenshaBangou: 222222 });
      const c = makeShaho({ shahokokuhoId: 3, hokenshaBangou: 333333 });
      const onshi = makeShaho({ hokenshaBangou: 999999 });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [a, b, c]);
      expect(matched).toBeNull();
      expect(unmatched).toEqual([a, b, c]);
    });

    it("unmatched after a middle match still preserves surrounding order", () => {
      const a = makeShaho({ shahokokuhoId: 1, hokenshaBangou: 111111 });
      const b = makeShaho({ shahokokuhoId: 2 }); // matches onshi
      const c = makeShaho({ shahokokuhoId: 3, hokenshaBangou: 333333 });
      const d = makeShaho({ shahokokuhoId: 4, hokenshaBangou: 444444 });
      const onshi = makeShaho({ shahokokuhoId: 0 });
      const [matched, unmatched] = resolveOnshiHoken(onshi, [a, b, c, d]);
      expect(matched).toBe(b);
      expect(unmatched).toEqual([a, c, d]);
    });
  });

  describe("purity", () => {
    it("does not mutate inputs", () => {
      const existing = makeShaho({ shahokokuhoId: 42 });
      const existingSnapshot = { ...existing };
      const onshi = makeShaho({ shahokokuhoId: 0 });
      const onshiSnapshot = { ...onshi };
      const available: AvailableHoken[] = [existing];
      const availableSnapshot = [...available];
      resolveOnshiHoken(onshi, available);
      expect(existing).toEqual(existingSnapshot);
      expect(onshi).toEqual(onshiSnapshot);
      expect(available).toEqual(availableSnapshot);
    });
  });
});
