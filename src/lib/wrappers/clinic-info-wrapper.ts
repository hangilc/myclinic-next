import type { ClinicInfo } from "../models/clinic-info";

export class ClinicInfoWrapper {
  clinicInfo: ClinicInfo;

  constructor(clinicInfo: ClinicInfo) {
    this.clinicInfo = clinicInfo;
  }

  static fromModel(clinicInfo: ClinicInfo): ClinicInfoWrapper {
    return new ClinicInfoWrapper(clinicInfo);
  }

  doctorFullName(): string {
    return `${this.clinicInfo.doctorLastName}\u3000${this.clinicInfo.doctorFirstName}`;
  }

  postalCodeClean(): string {
    return this.clinicInfo.postalCode.replace(/^〒/, "");
  }

  getShohouKikancode(): string {
    let clinicInfo = this.clinicInfo;
    return `${clinicInfo.todoufukencode}${clinicInfo.tensuuhyoucode}${clinicInfo.kikancode}`;
  }
}
