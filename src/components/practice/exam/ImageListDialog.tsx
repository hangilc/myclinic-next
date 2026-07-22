"use client";

import { useEffect, useRef, useState } from "react";
import {
  listPatientImage,
  deletePatientImage,
  patientImageUrl,
} from "@/lib/api";
import type { FileInfo } from "@/lib/models/file-info";
import { cn } from "@/lib/utils";
import AppDialog from "@/components/ui-app/AppDialog";
import AppButton from "@/components/ui-app/AppButton";
import AppLink from "@/components/ui-app/AppLink";

interface ImageListDialogProps {
  isOpen: boolean;
  onClose: () => void;
  patientId: number;
}

function getFileExtension(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.substring(i + 1).toLowerCase() : "";
}

const EXTERNAL_EXTS = new Set(["pdf"]);

export default function ImageListDialog({
  isOpen,
  onClose,
  patientId,
}: ImageListDialogProps) {
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [scale, setScale] = useState<number>(1);
  const [rotation, setRotation] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelected(null);
    setScale(1);
    setRotation(0);
    void loadFiles();
  }, [isOpen, patientId]);

  async function loadFiles() {
    const data = await listPatientImage(patientId);
    setFiles(data);
  }

  function handleSelect(name: string) {
    setSelected(name);
    setScale(1);
    setRotation(0);
  }

  async function handleDelete() {
    if (selected && confirm(`この画像を削除していいですか？\n${selected}`)) {
      await deletePatientImage(patientId, selected);
      setSelected(null);
      await loadFiles();
    }
  }

  function handleImageLoaded() {
    if (imgRef.current && contentRef.current) {
      const containerWidth = contentRef.current.clientWidth - 16;
      const natWidth = imgRef.current.naturalWidth;
      if (natWidth > 0) {
        setScale(containerWidth / natWidth);
      }
    }
  }

  const ext = selected ? getFileExtension(selected) : "";
  const isExternal = EXTERNAL_EXTS.has(ext);
  const imageUrl = selected ? patientImageUrl(patientId, selected) : "";

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      title="画像一覧"
      className="max-w-[700px]"
      footer={
        <AppButton size="sm" variant="outline" onClick={onClose}>
          閉じる
        </AppButton>
      }
    >
      <div className="h-[6em] min-h-[3em] resize-y overflow-y-auto border border-gray-300 p-1 mb-2 text-sm">
        {files.length === 0 ? (
          <div className="text-gray-500">画像がありません</div>
        ) : (
          <div className="flex flex-col">
            {files.map((f) => (
              <div
                key={f.name}
                className={cn(
                  "px-1 cursor-pointer",
                  selected === f.name ? "bg-gray-200" : "hover:bg-gray-100"
                )}
                onClick={() => handleSelect(f.name)}
              >
                {f.name}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 mb-2 text-sm">
        {selected && !isExternal && (
          <>
            <AppLink href={imageUrl} download={selected}>ダウンロード</AppLink>
            <AppLink onClick={() => setScale((s) => s * 1.3)}>拡大</AppLink>
            <AppLink onClick={() => setScale((s) => s / 1.3)}>縮小</AppLink>
            <AppLink onClick={() => setRotation((r) => r - 90)}>左回転</AppLink>
            <AppLink onClick={() => setRotation((r) => r + 90)}>右回転</AppLink>
          </>
        )}
        {selected && isExternal && (
          <AppLink href={imageUrl} target="_blank" rel="noreferrer" onClick={onClose}>
            別のタブで開く
          </AppLink>
        )}
        {selected && (
          <AppLink className="text-[#e53e3e]" onClick={handleDelete}>削除</AppLink>
        )}
      </div>

      <div
        ref={contentRef}
        className="w-full h-[500px] overflow-auto border border-gray-300 relative"
      >
        {selected && isExternal && (
          <div className="p-4 text-gray-600 text-sm">
            PDF ファイルです。「別のタブで開く」をクリックして表示してください。
          </div>
        )}
        {selected && !isExternal && (() => {
          const natW = imgRef.current?.naturalWidth ?? 0;
          const natH = imgRef.current?.naturalHeight ?? 0;
          const w = natW * scale;
          const h = natH * scale;
          const isVertical = rotation % 180 !== 0;
          const boxW = isVertical ? h : w;
          const boxH = isVertical ? w : h;
          const normRot = ((rotation % 360) + 360) % 360;
          let tx = 0, ty = 0;
          if (normRot === 90) { tx = h; ty = 0; }
          else if (normRot === 180) { tx = w; ty = h; }
          else if (normRot === 270) { tx = 0; ty = w; }
          return (
            <div style={{ width: `${boxW}px`, height: `${boxH}px` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={imageUrl}
                alt={selected ?? ""}
                onLoad={handleImageLoaded}
                className="block max-w-none"
                style={{
                  width: `${w}px`,
                  transformOrigin: "top left",
                  transform: `translate(${tx}px, ${ty}px) rotate(${rotation}deg)`,
                }}
              />
            </div>
          );
        })()}
      </div>
    </AppDialog>
  );
}
