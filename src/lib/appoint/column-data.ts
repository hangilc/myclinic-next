import type { ClinicOperation } from "@/lib/models/clinic-operation";
import type { AppointTimeData } from "./appoint-time-data";

export class ColumnData {
  constructor(
    public date: string,
    public op: ClinicOperation,
    public appointTimes: AppointTimeData[],
  ) {}
}
