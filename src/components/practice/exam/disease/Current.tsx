"use client";

import { useDiseaseState, useDiseaseDispatch } from "./disease-state";
import DiseaseRep from "./DiseaseRep";

export default function Current() {
  const { currentDiseases } = useDiseaseState();
  const dispatch = useDiseaseDispatch();

  return (
    <div>
      {currentDiseases.map((d) => (
        <div
          key={d.disease.diseaseId}
          className="cursor-pointer"
          onClick={() => void dispatch({ type: "set-mode", mode: "edit", editTarget: d })}
        >
          <DiseaseRep disease={d} />
        </div>
      ))}
    </div>
  );
}
