import { describe, it, expect } from "@jest/globals";
import type { Patient } from "@/lib/models/patient";
import type { ResultItem } from "@/lib/onshi-result/ResultItem";
import { resolveOnshiPatient } from "../onshi-patient-matcher";

// ---- fixtures ----

function makeResultItem(name: string): ResultItem {
  // Only `.name` is accessed by the matcher; cast a minimal stub.
  return { name } as unknown as ResultItem;
}

function makePatient(overrides: Partial<Patient> = {}): Patient {
  return {
    patientId: 1,
    lastName: "山田",
    firstName: "太郎",
    lastNameYomi: "やまだ",
    firstNameYomi: "たろう",
    sex: "M",
    birthday: "1957-06-02",
    address: "",
    phone: "",
    ...overrides,
  };
}

describe("resolveOnshiPatient", () => {
  describe("empty candidates", () => {
    it("returns null", () => {
      expect(resolveOnshiPatient(makeResultItem("山田　太郎"), [])).toBeNull();
    });
  });

  describe("exact name match", () => {
    it("matches the single candidate whose full name equals onshi name", () => {
      const target = makePatient({ patientId: 1 });
      const noise = makePatient({
        patientId: 2,
        lastName: "佐藤",
        firstName: "花子",
      });
      const r = resolveOnshiPatient(
        makeResultItem("山田　太郎"),
        [noise, target],
      );
      expect(r).toBe(target);
    });

    it("returns null when no candidate matches by name or onshi-name", () => {
      const noise = makePatient({
        patientId: 1,
        lastName: "佐藤",
        firstName: "花子",
      });
      const r = resolveOnshiPatient(makeResultItem("山田　太郎"), [noise]);
      expect(r).toBeNull();
    });

    it("returns null when two candidates both have the same full name", () => {
      const dup1 = makePatient({ patientId: 1 });
      const dup2 = makePatient({ patientId: 2 });
      const r = resolveOnshiPatient(
        makeResultItem("山田　太郎"),
        [dup1, dup2],
      );
      expect(r).toBeNull();
    });
  });

  describe("onshi-name match", () => {
    it("matches via memo['onshi-name'] when no candidate name matches", () => {
      // Patient registered under a different kanji form; memo['onshi-name']
      // holds the onshi spelling.
      const target = makePatient({
        patientId: 42,
        lastName: "山田",
        firstName: "太朗", // different kanji from onshi
        memo: { "onshi-name": "山田　太郎" },
      });
      const r = resolveOnshiPatient(
        makeResultItem("山田　太郎"),
        [target],
      );
      expect(r).toBe(target);
    });

    it("prefers exact name match over onshi-name match", () => {
      const byName = makePatient({ patientId: 1 });
      const byOnshi = makePatient({
        patientId: 2,
        lastName: "山田",
        firstName: "太朗",
        memo: { "onshi-name": "山田　太郎" },
      });
      const r = resolveOnshiPatient(
        makeResultItem("山田　太郎"),
        [byOnshi, byName],
      );
      expect(r).toBe(byName);
    });

    it("returns null when two candidates share the same onshi-name", () => {
      const a = makePatient({
        patientId: 1,
        lastName: "山田",
        firstName: "太朗",
        memo: { "onshi-name": "山田　太郎" },
      });
      const b = makePatient({
        patientId: 2,
        lastName: "山田",
        firstName: "太楼",
        memo: { "onshi-name": "山田　太郎" },
      });
      const r = resolveOnshiPatient(makeResultItem("山田　太郎"), [a, b]);
      expect(r).toBeNull();
    });

    it("ignores candidates without a memo field", () => {
      const target = makePatient({
        patientId: 2,
        lastName: "山田",
        firstName: "太朗",
        memo: { "onshi-name": "山田　太郎" },
      });
      const noMemo = makePatient({
        patientId: 1,
        lastName: "佐藤",
        firstName: "花子",
      });
      const r = resolveOnshiPatient(
        makeResultItem("山田　太郎"),
        [noMemo, target],
      );
      expect(r).toBe(target);
    });

    it("ignores candidates whose memo['onshi-name'] is missing or not a string", () => {
      const nullOnshi = makePatient({
        patientId: 1,
        lastName: "佐藤",
        firstName: "花子",
        memo: { "onshi-name": null },
      });
      const nonString = makePatient({
        patientId: 2,
        lastName: "鈴木",
        firstName: "一郎",
        memo: { "onshi-name": 123 as unknown as string },
      });
      const r = resolveOnshiPatient(
        makeResultItem("山田　太郎"),
        [nullOnshi, nonString],
      );
      expect(r).toBeNull();
    });

    it("ignores memo entries with other keys", () => {
      const other = makePatient({
        patientId: 1,
        lastName: "佐藤",
        firstName: "花子",
        memo: { "rezept-name": "山田　太郎" },
      });
      const r = resolveOnshiPatient(makeResultItem("山田　太郎"), [other]);
      expect(r).toBeNull();
    });
  });

  describe("hankaku / zenkaku normalization", () => {
    it("matches when patient uses zenkaku space and onshi uses half-width space", () => {
      const target = makePatient({
        patientId: 1,
        lastName: "山田",
        firstName: "太郎",
      });
      // Patient-built full name will be "山田　太郎" (ideographic space)
      // Onshi provides "山田 太郎" (half-width space)
      const r = resolveOnshiPatient(
        makeResultItem("山田 太郎"),
        [target],
      );
      expect(r).toBe(target);
    });

    it("matches zenkaku digit in name to hankaku digit", () => {
      const target = makePatient({
        patientId: 1,
        lastName: "山田",
        firstName: "太郎１",
      });
      const r = resolveOnshiPatient(
        makeResultItem("山田　太郎1"),
        [target],
      );
      expect(r).toBe(target);
    });

    it("matches via onshi-name across hankaku/zenkaku differences", () => {
      const target = makePatient({
        patientId: 1,
        lastName: "山田",
        firstName: "太朗",
        memo: { "onshi-name": "山田 太郎" }, // half-width space
      });
      const r = resolveOnshiPatient(
        makeResultItem("山田　太郎"), // ideographic space
        [target],
      );
      expect(r).toBe(target);
    });

    it("matches zenkaku ascii letters in name to hankaku", () => {
      const target = makePatient({
        patientId: 1,
        lastName: "ＳＭＩＴＨ",
        firstName: "Ｊｏｈｎ",
      });
      const r = resolveOnshiPatient(
        makeResultItem("SMITH　John"),
        [target],
      );
      expect(r).toBe(target);
    });
  });

  describe("purity", () => {
    it("does not mutate inputs", () => {
      const target = makePatient({ patientId: 1 });
      const targetSnapshot = { ...target };
      const candidates = [target];
      const candidatesSnapshot = [...candidates];
      resolveOnshiPatient(makeResultItem("山田　太郎"), candidates);
      expect(target).toEqual(targetSnapshot);
      expect(candidates).toEqual(candidatesSnapshot);
    });
  });
});
