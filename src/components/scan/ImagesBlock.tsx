"use client";

import { useState } from "react";
import { listPatientImage, patientImageUrl, searchPatient } from "@/lib/api";
import type { Patient } from "@/lib/models/patient";
import { sortPatientImages } from "@/lib/sort-patient-images";
import SearchPatientResultDialog from "@/components/cashier/SearchPatientResultDialog";
import { makePatientText } from "./misc";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

interface ImagesBlockProps {
  remove: () => void;
}

export default function ImagesBlock({ remove }: ImagesBlockProps) {
  const [patient, setPatient] = useState<Patient | undefined>();
  const [images, setImages] = useState<string[]>([]);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<Patient[] | null>(null);

  async function doSearch() {
    const text = searchText.trim();
    if (!text) return;
    const result = await searchPatient(text);
    if (result.length === 1) {
      await handleSelectPatient(result[0]);
    } else {
      setSearchResults(result);
    }
    setSearchText("");
  }

  async function handleSelectPatient(p: Patient) {
    setPatient(p);
    const infoList = await listPatientImage(p.patientId);
    sortPatientImages(infoList);
    setImages(infoList.map((i) => i.name));
  }

  function doShowImage(img: string) {
    if (!patient) return;
    const url = patientImageUrl(patient.patientId, img);
    window.open(url, "_blank");
  }

  return (
    <div className="m-2.5 p-2.5 border border-gray-400">
      <div className="flex flex-col gap-2">
        <div className="font-bold text-[1.2rem]">保存画像</div>

        <div className="font-bold">患者選択</div>
        <div className="mx-2.5">
          <div className="flex items-center gap-2">
            <div className="text-sm">{makePatientText(patient)}</div>
            <form onSubmit={(e) => { e.preventDefault(); void doSearch(); }}>
              <div className="flex items-center gap-1">
                <AppInput
                  size="sm"
                  className="w-[10em]"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="患者検索"
                />
                <AppButton size="xs" type="submit">検索</AppButton>
              </div>
            </form>
          </div>
        </div>

        <div className="font-bold">画像リスト</div>
        <div className="mx-2.5 max-h-40 overflow-y-auto">
          {images.map((img) => (
            <AppLink
              key={img}
              className="block text-sm"
              href="#"
              onClick={(e) => {
                e.preventDefault();
                doShowImage(img);
              }}
            >
              {img}
            </AppLink>
          ))}
        </div>

        <div className="my-1">
          <AppButton size="sm" variant="outline" onClick={remove}>
            閉じる
          </AppButton>
        </div>
      </div>

      {searchResults !== null && (
        <SearchPatientResultDialog
          isOpen={true}
          results={searchResults}
          onSelect={(p) => {
            setSearchResults(null);
            void handleSelectPatient(p);
          }}
          onClose={() => setSearchResults(null)}
        />
      )}
    </div>
  );
}
