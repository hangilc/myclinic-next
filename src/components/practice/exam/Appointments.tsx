"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { listAppoints } from "@/lib/api";
import type { Appoint } from "@/lib/models/appoint";
import type { AppointTime } from "@/lib/models/appoint-time";
import { useExamDispatch, useExamState } from "./exam-state";
import { useAppModelEvent } from "@/lib/app-event/use-app-event";
import { DateWrapper } from "@/lib/date-wrapper";
import EditableDate from "@/components/EditableDate";
import { cn } from "@/lib/utils";
import AppLink from "@/components/ui-app/AppLink";

interface AppointSlot {
  appointTime: AppointTime;
  appoints: Appoint[];
}

interface AppointmentsProps {
  isVisible: boolean;
  onClose: () => void;
}

function getTodayString(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

function formatPatientLabel(appoint: AppointSlot["appoints"][number]) {
  const id = String(appoint.patientId).padStart(4, "0");
  return `${id} ${appoint.patientName}`.trim();
}

export default function Appointments({
  isVisible,
  onClose,
}: AppointmentsProps) {
  const dispatch = useExamDispatch();
  const { currentPatient } = useExamState();
  const today = useMemo(() => getTodayString(), []);
  const [curDate, setCurDate] = useState<string>(today);
  const [slots, setSlots] = useState<AppointSlot[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDate, setShowDate] = useState(false);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      let data = await listAppoints(curDate);
      data = data.filter((slot) => slot.appoints.length > 0);
      setSlots(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setIsLoading(false);
    }
  }, [curDate]);

  useEffect(() => {
    if (!isVisible) {
      return;
    }
    void refresh();
  }, [isVisible, refresh, curDate]);

  useAppModelEvent(
    "appoint",
    useCallback(() => {
      if (isVisible) {
        void refresh();
      }
    }, [isVisible, refresh]),
  );

  function handleDateChange(value: DateWrapper) {
    setCurDate(value.asSqlDate());
  }

  return (
    <div className="border border-[gray] rounded-md p-2.5">
      <div className="flex items-center gap-2 mb-2">
        <div className="font-bold">予約患者</div>
        {(curDate !== today || showDate) && (
          <EditableDate
            variant="sm"
            date={DateWrapper.fromSqlDate(curDate)}
            onChange={handleDateChange}
          />
        )}
      </div>

      <div className="flex flex-col gap-0 mt-3">
        {isLoading ? (
          <div>Loading...</div>
        ) : error ? (
          <div className="text-[#e53e3e]">Error: {error}</div>
        ) : (
          slots.map((slot, index) => (
            <div className="flex flex-col gap-0" key={slot.appointTime.appointTimeId}>
              {slot.appoints.map((appoint) => {
                const isDisabled = appoint.patientId <= 0;
                const isCurrent =
                  !!currentPatient &&
                  appoint.patientId === currentPatient.patientId;
                return (
                  <div
                    key={appoint.appointId}
                    onClick={async () => {
                      if (isDisabled) {
                        return;
                      }
                      void dispatch({
                        type: "start-patient",
                        patientId: appoint.patientId,
                        visitId: 0,
                      });
                    }}
                    className={cn(
                      "text-base leading-none py-0.5 select-none",
                      isDisabled
                        ? "cursor-default text-gray-500"
                        : "cursor-pointer hover:bg-gray-200",
                      isCurrent ? "font-bold" : "font-normal"
                    )}
                  >
                    {formatPatientLabel(appoint)}
                  </div>
                );
              })}
              {slot.appointTime.untilTime <= "12:00:00" &&
              slots[index + 1] &&
              slots[index + 1].appointTime.fromTime >= "12:00:00" ? (
                <hr className="border-[gray] my-2" />
              ) : null}
            </div>
          ))
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 mt-3 pt-2 border-t">
        <AppLink onClick={() => setShowDate(!showDate)}>日付変更</AppLink>
        <AppLink onClick={refresh}>更新</AppLink>
        <AppLink onClick={onClose}>閉じる</AppLink>
      </div>
    </div>
  );
}
