"use client";

import { useState } from "react";
import { searchDupPatient } from "@/lib/api";
import type { DupPatient as DupPatientType } from "@/lib/models/dup-patient";
import DupDetail from "./DupDetail";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface DupWrapper {
  id: number;
  dup: DupPatientType;
  showDetail: boolean;
}

export default function DupPatient() {
  const [searchResult, setSearchResult] = useState<DupWrapper[]>([]);

  async function doSearch() {
    const result = await searchDupPatient();
    setSearchResult(
      result.map((dup, i) => ({ id: i, dup, showDetail: false }))
    );
  }

  function toggleDetail(id: number) {
    setSearchResult((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, showDetail: !item.showDetail } : item
      )
    );
  }

  function handleMerged(id: number) {
    setSearchResult((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <div>
      <div className="flex flex-col gap-3">
        <div>
          <AppButton size="sm" onClick={() => void doSearch()}>
            検索
          </AppButton>
        </div>
        {searchResult.length > 0 && (
          <div className="flex flex-col gap-2">
            {searchResult.map((item) => (
              <div key={item.id} className="border rounded-md p-2">
                <div>
                  <div className="text-sm">
                    ({item.dup.patient1.patientId}) {item.dup.patient1.lastName}
                    {item.dup.patient1.firstName}
                    {" — "}
                    ({item.dup.patient2.patientId}) {item.dup.patient2.lastName}
                    {item.dup.patient2.firstName}
                    {"  "}
                    <AppLink
                      className="text-xs"
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        toggleDetail(item.id);
                      }}
                    >
                      {item.showDetail ? "閉じる" : "詳細"}
                    </AppLink>
                  </div>
                </div>
                {item.showDetail && (
                  <DupDetail
                    patient1={item.dup.patient1}
                    patient2={item.dup.patient2}
                    onMerged={() => handleMerged(item.id)}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
