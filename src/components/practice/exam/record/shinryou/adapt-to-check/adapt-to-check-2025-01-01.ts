import { DateWrapper } from "@/lib/date-wrapper";
import { getConfig, getVisit } from "@/lib/api";
import {
  dxKasanAppliedSchema,
  resolveDxKasanLevel,
  type DxKasanApplied,
} from "@/lib/models/dx-kasan";
import {
  checkIryouJouhouShutokuKasanForSaishin,
  checkIryouJouhouShutokuKasanForShoshin,
} from "@/lib/rezept-seikyuu/iryou-jouhou-shutoku-kasan";
import { ShinryouCheckProc } from "./adapt-to-check-resolver";


async function getDxKasanSeries(): Promise<DxKasanApplied[]> {
  const value = await getConfig("dx-kasan");
  if (!value) {
    return [];
  }
  const parsed = dxKasanAppliedSchema.array().safeParse(value);
  return parsed.success ? parsed.data : [];
}

export async function adaptToCheck(
  name: string,
  checked: boolean,
  visitId: number,
): Promise<ShinryouCheckProc[]> {
  const procs: ShinryouCheckProc[] = [];
  switch (name) {
    case "初診料": {
      const visit = await getVisit(visitId);
      if (checked) {
        const at = DateWrapper.from(visit.visitedAt);
        const applicable = await checkIryouJouhouShutokuKasanForShoshin(
          visit.patientId,
          at.getYear(),
          at.getMonth(),
        );
        if (applicable) {
          procs.push({ name: "医療情報取得加算（初診）", check: true });
        }
      } else {
        procs.push({ name: "医療情報取得加算（初診）", check: false });
      }
      const dxSeries = await getDxKasanSeries();
      const dxKasanLevel = resolveDxKasanLevel(
        dxSeries,
        visit.visitedAt.substring(0, 10),
      );
      if (dxKasanLevel === 2) {
        procs.push({
          name: "医療ＤＸ推進体制整備加算２（初診）",
          check: checked,
        });
      } else if (dxKasanLevel === 3) {
        procs.push({
          name: "医療ＤＸ推進体制整備加算３（初診）",
          check: checked,
        });
      }
      break;
    }
    case "再診料": {
      if (checked) {
        const visit = await getVisit(visitId);
        const at = DateWrapper.from(visit.visitedAt);
        const applicable = await checkIryouJouhouShutokuKasanForSaishin(
          visit.patientId,
          at.getYear(),
          at.getMonth(),
        );
        if (applicable) {
          procs.push({ name: "医療情報取得加算（再診）", check: true });
        }
      } else {
        procs.push({ name: "医療情報取得加算（再診）", check: false });
      }
      break;
    }
    case "生活習慣病管理料２": {
      procs.push({
        name: "外来データ提出加算（生活習慣病管理料１・２）",
        check: checked,
      });
      break;
    }
  }
  return procs;
}
