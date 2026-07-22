"use client";

import { useRef, useState } from "react";
import { uploadPatientImage } from "@/lib/api";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppInput from "@/components/ui-app/AppInput";
import AppLink from "@/components/ui-app/AppLink";

interface UploadImageDialogProps {
  isOpen: boolean;
  onClose: () => void;
  patientId: number;
}

const TAG_EXAMPLES: [string, string][] = [
  ["画像", "image"],
  ["保険証", "hokensho"],
  ["健診結果", "checkup"],
  ["在宅報告", "zaitaku"],
  ["同意書", "douisho"],
  ["その他", "other"],
];

function getFileExtension(name: string): string | undefined {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.substring(i + 1) : undefined;
}

function zeroPad(n: number, width: number): string {
  return n.toString().padStart(width, "0");
}

function composeFileName(
  patientId: number,
  tag: string,
  at: Date,
  index: number,
  ext: string | undefined,
): string {
  const stamp =
    `${at.getFullYear()}${zeroPad(at.getMonth() + 1, 2)}${zeroPad(at.getDate(), 2)}` +
    `-${zeroPad(at.getHours(), 2)}${zeroPad(at.getMinutes(), 2)}${zeroPad(at.getSeconds(), 2)}`;
  const indexPart = index <= 0 ? "" : `-${index}`;
  const extPart = ext ? `.${ext}` : "";
  return `${patientId}-${tag}-${stamp}${indexPart}${extPart}`;
}

export default function UploadImageDialog({
  isOpen,
  onClose,
  patientId,
}: UploadImageDialogProps) {
  const [tag, setTag] = useState("other");
  const [showExamples, setShowExamples] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSave() {
    const files = fileInputRef.current?.files;
    if (!files || files.length === 0) {
      alert("ファイルを選択してください。");
      return;
    }
    if (tag.trim() === "") {
      alert("タグを入力してください。");
      return;
    }
    setSaving(true);
    try {
      const formData = new FormData();
      const now = new Date();
      if (files.length === 1) {
        const f = files[0];
        const ext = getFileExtension(f.name);
        const fn = composeFileName(patientId, tag, now, 0, ext);
        formData.append("uploadfile-1", f, fn);
      } else {
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          const ext = getFileExtension(f.name);
          const fn = composeFileName(patientId, tag, now, i + 1, ext);
          formData.append(`uploadfile-${i + 1}`, f, fn);
        }
      }
      await uploadPatientImage(patientId, formData);
      onClose();
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : String(ex);
      alert("画像保存に失敗しました：" + msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="画像保存"
      className="max-w-[400px]"
      footer={
        <>
          <AppButton size="sm" onClick={() => void handleSave()} disabled={saving}>
            保存
          </AppButton>
          <AppButton size="sm" variant="outline" onClick={onClose}>
            キャンセル
          </AppButton>
        </>
      }
    >
      <div className="flex items-center gap-2 mb-3">
        <div className="text-sm shrink-0">Tag:</div>
        <AppInput
          size="sm"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
        />
        <AppLink
          className="text-sm shrink-0"
          onClick={() => setShowExamples((s) => !s)}
        >
          例
        </AppLink>
      </div>
      {showExamples && (
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {TAG_EXAMPLES.map(([label, value]) => (
            <AppLink
              key={value}
              className="text-sm"
              onClick={() => {
                setTag(value);
                setShowExamples(false);
              }}
            >
              {label}
            </AppLink>
          ))}
        </div>
      )}
      <div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          style={{ fontSize: "14px" }}
        />
      </div>
    </AppDialog>
  );
}
