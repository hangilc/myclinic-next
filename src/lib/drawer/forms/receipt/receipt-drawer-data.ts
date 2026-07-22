import type { Patient } from "@/lib/models/patient";
import type { VisitEx } from "@/lib/models/visit-ex";
import type { ClinicInfo } from "@/lib/models/clinic-info";
import { MeisaiWrapper } from "@/lib/rezept-meisai";
import { VisitExWrapper } from "@/lib/wrappers/visit-ex-wrapper";
import { DateWrapper } from "@/lib/date-wrapper";

function f2(date: Date): string {
  return DateWrapper.fromDate(date).render(
    (d) => `${d.gengou}${d.nen}年${d.month}月${d.day}日`,
  );
}

export class ReceiptDrawerData {
  patientName: string = "";
  charge: number = 0;
  visitDate: string = "";
  issueDate: string = "";
  patientId: string = "";
  hoken: string = "";
  futanWari: string = "";
  shoshin: string = "";
  kanri: string = "";
  zaitaku: string = "";
  kensa: string = "";
  gazou: string = "";
  touyaku: string = "";
  chuusha: string = "";
  shochi: string = "";
  sonota: string = "";
  souten: string = "";
  hokengai: string[] = [];
  clinicName: string = "";
  addressLines: string[] = [];

  setPatient(patient: Patient, name?: string): void {
    this.patientName = name ?? `${patient.lastName} ${patient.firstName}`;
    this.patientId = patient.patientId.toString();
  }

  setMeisai(meisai: MeisaiWrapper): void {
    if (meisai.futanWari === 10) {
      this.futanWari = "";
    } else {
      this.futanWari = meisai.futanWari.toString();
    }
    for (const [sect, data] of meisai.getGrouped()) {
      const ten = data.sectionTotalTen > 0
        ? data.sectionTotalTen.toLocaleString()
        : "";
      switch (sect) {
        case "初・再診料":
          this.shoshin = ten;
          break;
        case "医学管理等":
          this.kanri = ten;
          break;
        case "在宅医療":
          this.zaitaku = ten;
          break;
        case "検査":
          this.kensa = ten;
          break;
        case "画像診断":
          this.gazou = ten;
          break;
        case "投薬":
          this.touyaku = ten;
          break;
        case "注射":
          this.chuusha = ten;
          break;
        case "処置":
          this.shochi = ten;
          break;
        case "その他":
          this.sonota = ten;
          break;
      }
    }
    this.souten = meisai.totalTen().toLocaleString();
  }

  setVisitDate(visitDate: Date): void {
    this.visitDate = f2(visitDate);
  }

  setIssueDate(issueDate: Date): void {
    this.issueDate = f2(issueDate);
  }

  setClinic(clinicInfo: ClinicInfo): void {
    this.clinicName = clinicInfo.name;
    this.addressLines = [
      clinicInfo.postalCode,
      clinicInfo.address,
      clinicInfo.tel,
      clinicInfo.fax,
      clinicInfo.homepage,
    ];
  }

  static create(
    visit: VisitEx,
    meisai: MeisaiWrapper,
    clinicInfo: ClinicInfo,
  ): ReceiptDrawerData {
    const attr = (visit.attributes ?? {}) as Record<string, unknown>;
    const cashierReceiptName =
      typeof attr.cashierReceiptName === "string"
        ? attr.cashierReceiptName
        : undefined;
    const hokengai = Array.isArray(attr.hokengai)
      ? (attr.hokengai as unknown[]).filter(
          (v): v is string => typeof v === "string",
        )
      : [];
    const data = new ReceiptDrawerData();
    data.setPatient(visit.patient, cashierReceiptName);
    data.setMeisai(meisai);
    data.setVisitDate(new Date(visit.visitedAt));
    data.setIssueDate(new Date());
    data.hoken = VisitExWrapper.fromModel(visit).hokenRep();
    data.setClinic(clinicInfo);
    data.charge = visit.chargeOption?.charge ?? 0;
    data.hokengai = hokengai;
    return data;
  }
}
