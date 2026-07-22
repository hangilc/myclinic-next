"use client";

import { useEffect, useState } from "react";
import type { Patient } from "@/lib/models/patient";
import { DateWrapper } from "@/lib/date-wrapper";
import { toZenkakuWith, digitMap } from "@/lib/zenkaku";
import AppLink from "@/components/ui-app/AppLink";

interface PatientInfoBoxProps {
  patient: Patient;
}

function sexRep(sex: string): string {
  switch (sex) {
    case "M":
      return "男";
    case "F":
      return "女";
    default:
      return "??";
  }
}

function parseBirthday(birthday: string): Date | null {
  if (!birthday || birthday === "0000-00-00") {
    return null;
  }
  const [year, month, day] = birthday.split("-").map(Number);
  if (!year || !month || !day) {
    return null;
  }
  return new Date(year, month - 1, day);
}

function formatJapaneseDate(birthday: string): string {
  const d = DateWrapper.from(birthday);
  return toZenkakuWith(digitMap, d.format1());
}

function formatSeireki(date: Date): string {
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tokyo"
  }).format(date);
}

function getTokyoDateParts(date: Date): [number, number, number] {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value ?? 0);
  const month = Number(
    parts.find((part) => part.type === "month")?.value ?? 0
  );
  const day = Number(parts.find((part) => part.type === "day")?.value ?? 0);
  return [year, month, day];
}

function calcAge(birthday: Date, today: Date): number {
  const [year, month, day] = getTokyoDateParts(today);
  const [bYear, bMonth, bDay] = getTokyoDateParts(birthday);
  let age = year - bYear;
  if (month < bMonth || (month === bMonth && day < bDay)) {
    age -= 1;
  }
  return age;
}

export default function PatientInfoBox({ patient }: PatientInfoBoxProps) {
  const [showDetail, setShowDetail] = useState(false);

  useEffect(() => {
    setShowDetail(false);
  }, [patient.patientId]);

  const birthdayDate = parseBirthday(patient.birthday);
  const birthdayLabel = birthdayDate ? formatJapaneseDate(patient.birthday) : "";
  const birthdayTitle = birthdayDate ? formatSeireki(birthdayDate) : "";
  const age = birthdayDate ? calcAge(birthdayDate, new Date()) : null;

  return (
    <div className="text-base">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <div className="font-bold">
            [{String(patient.patientId).padStart(4, "0")}] {patient.lastName}
            {patient.firstName}
          </div>
          <div>
            ({patient.lastNameYomi} {patient.firstNameYomi})
          </div>
          {birthdayLabel ? (
            <div title={birthdayTitle}>{birthdayLabel}生</div>
          ) : null}
          {age !== null ? <div>{age}才</div> : null}
          <div>{sexRep(patient.sex)}性</div>
          <AppLink onClick={() => setShowDetail((value) => !value)}>詳細</AppLink>
        </div>

        {showDetail ? (
          <div className="flex flex-col gap-1 pl-[2em] leading-none text-gray-600 pt-1">
            <div>住所：{patient.address}</div>
            <div>電話：{patient.phone}</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
