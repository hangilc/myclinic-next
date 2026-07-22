"use client";

import { useState } from "react";
import RecordConductMenu from "@/components/practice/exam/record/RecordConductMenu";
import RecordConducts from "@/components/practice/exam/record/RecordConducts";
import RecordDrugs from "@/components/practice/exam/record/RecordDrugs";
import RecordHoken from "@/components/practice/exam/record/RecordHoken";
import RecordLeftColumnMenu from "@/components/practice/exam/record/RecordLeftColumnMenu";
import RecordNewTextForm from "@/components/practice/exam/record/RecordNewTextForm";
import RecordPayment from "@/components/practice/exam/record/RecordPayment";
import RecordShinryouList from "@/components/practice/exam/record/RecordShinryouList";
import RecordShinryouMenu from "@/components/practice/exam/record/RecordShinryouMenu";
import RecordTitle from "@/components/practice/exam/record/RecordTitle";
import RecordText from "@/components/practice/exam/record/RecordText";
import { useExamDispatch, useExamState, VisitRecord } from "../exam-state";
import RecordRcptError from "./RecordRcptError";
import { checkForRcptVisits } from "../../rcpt-check/check";

interface RecordBoxProps {
  visit: VisitRecord;
}

export default function Record({ visit }: RecordBoxProps) {
  const { currentVisitId } = useExamState();
  const dispatch = useExamDispatch();
  const [showNewTextForm, setShowNewTextForm] = useState(false);
  const isCurrent = visit.visitId === currentVisitId;
  const rcptErrors = visit.rcptErrors;

  async function onShinryouMenuDone() {
    const errors = await checkForRcptVisits([visit.visitId]);
    await dispatch({
      type: "update-rcpt-check",
      visitId: visit.visitId,
      modifier: () => errors,
    });
  }

  return (
    <div
      className="border rounded-md p-2 bg-white"
      style={{
        borderLeftWidth: isCurrent ? "4px" : "1px",
        borderLeftColor: isCurrent ? "orange" : undefined,
      }}
    >
      <div className="flex flex-col gap-2">
        <RecordTitle visit={visit} />
        <div>
          <div className="flex gap-2.5">
            <div className="flex-1">
              <div className="flex flex-col gap-2">
                {visit.texts.map((text) => (
                  <RecordText
                    key={text.textId}
                    text={text}
                    at={visit.visitedAt.substring(0, 10)}
                  />
                ))}
                {showNewTextForm ? (
                  <RecordNewTextForm
                    visit={visit}
                    onClose={() => setShowNewTextForm(false)}
                  />
                ) : (
                  <RecordLeftColumnMenu
                    visit={visit}
                    onNewText={() => setShowNewTextForm(true)}
                  />
                )}
              </div>
            </div>
            <div className="flex-1">
              <div className="flex flex-col gap-0">
                <RecordHoken visit={visit} />
                <RecordShinryouMenu visit={visit} onDone={onShinryouMenuDone} />
                {rcptErrors.length > 0 && (
                  <RecordRcptError errors={rcptErrors} onFixed={onShinryouMenuDone} visitId={visit.visitId}/>
                )}
                <RecordShinryouList visit={visit} />
                <RecordDrugs visit={visit} />
                <RecordConductMenu visit={visit} />
                <RecordConducts visit={visit} />
                <RecordPayment visit={visit} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
