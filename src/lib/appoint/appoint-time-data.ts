import type { Appoint } from "@/lib/models/appoint";
import type { AppointTime } from "@/lib/models/appoint-time";

export class AppointTimeData {
  constructor(
    public appointTime: AppointTime,
    public appoints: Appoint[],
    public followingVacant: AppointTime | undefined,
  ) {}

  get isRegularVacant(): boolean {
    return (
      this.appointTime.kind === "regular" &&
      this.appoints.length < this.appointTime.capacity
    );
  }

  get hasVacancy(): boolean {
    return this.appoints.length < this.appointTime.capacity;
  }

  isConsecutiveTo(next: AppointTimeData): boolean {
    return (
      this.appointTime.date === next.appointTime.date &&
      this.appointTime.untilTime === next.appointTime.fromTime
    );
  }
}
