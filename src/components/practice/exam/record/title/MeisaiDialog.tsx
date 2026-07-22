"use client";

import { useEffect, useState } from "react";
import {
  calcRezeptMeisai,
  MeisaiWrapper,
  totalTenOfMeisaiItems,
  type Meisai,
} from "@/lib/rezept-meisai";
import AppDialog from "@/components/ui-app/AppDialog";

interface MeisaiDialogProps {
  isOpen: boolean;
  visitId: number;
  onClose: () => void;
}

export default function MeisaiDialog({
  isOpen,
  visitId,
  onClose,
}: MeisaiDialogProps) {
  const [meisai, setMeisai] = useState<Meisai | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMeisai(null);
    void calcRezeptMeisai(visitId).then(setMeisai);
  }, [isOpen, visitId]);

  const wrapper = meisai ? new MeisaiWrapper(meisai) : null;
  const grouped = wrapper?.getGrouped();

  return (
    <AppDialog open={isOpen} onClose={onClose} title="診療明細" className="max-w-md">
      {wrapper == null ? (
        <div>計算中...</div>
      ) : (
        <div className="flex flex-col gap-3">
          {grouped &&
            Array.from(grouped.entries()).map(([section, data]) => (
              <div key={section}>
                <div className="font-bold text-sm mb-1">{data.sectionName}</div>
                <div className="flex flex-col pl-2">
                  {data.items.map((item, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <div className="flex-1">{item.label}</div>
                      <div className="w-[6em] text-right">
                        {item.ten}×{item.count}
                      </div>
                      <div className="w-[5em] text-right">
                        {(item.ten * item.count).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          <div className="border-t border-gray-300 pt-2">
            <div className="flex justify-between text-sm">
              <div>総点：{totalTenOfMeisaiItems(wrapper.items)}点</div>
              <div>負担割：{wrapper.futanWari}割</div>
              <div>請求額：{wrapper.charge.toLocaleString()}円</div>
            </div>
          </div>
        </div>
      )}
    </AppDialog>
  );
}
