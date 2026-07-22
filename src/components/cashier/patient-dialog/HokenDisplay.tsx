"use client";

import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import { shahokokuhoName } from "@/lib/wrappers/shahokokuho-wrapper";
import { KouhiWrapper } from "@/lib/wrappers/kouhi-wrapper";
import { DateWrapper } from "@/lib/date-wrapper";

interface HokenDisplayProps {
  hoken: Shahokokuho | Koukikourei | Kouhi;
}

function formatValidFrom(sqldate: string): string {
  if (!sqldate || sqldate === "0000-00-00") return "";
  return DateWrapper.from(sqldate).format1();
}

function formatValidUpto(sqldate: string): string {
  if (!sqldate || sqldate === "0000-00-00") return "（期限なし）";
  return DateWrapper.from(sqldate).format1();
}

function ShahokokuhoDisplay({ h }: { h: Shahokokuho }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-0 leading-[1.4]">
      <div className="text-right mr-2">種類</div>
      <div>{shahokokuhoName(h.hokenshaBangou)}</div>
      <div className="text-right mr-2">保険者番号</div>
      <div>{h.hokenshaBangou}</div>
      <div className="text-right mr-2">記号・番号</div>
      <div>{h.hihokenshaKigou}・{h.hihokenshaBangou}</div>
      {h.edaban && (
        <>
          <div className="text-right mr-2">枝番</div>
          <div>{h.edaban}</div>
        </>
      )}
      <div className="text-right mr-2">本人・家族</div>
      <div>{h.honninStore === 1 ? "本人" : "家族"}</div>
      <div className="text-right mr-2">期限開始</div>
      <div>{formatValidFrom(h.validFrom)}</div>
      <div className="text-right mr-2">期限終了</div>
      <div>{formatValidUpto(h.validUpto)}</div>
      {h.koureiStore > 0 && (
        <>
          <div className="text-right mr-2">高齢</div>
          <div>{h.koureiStore}割</div>
        </>
      )}
    </div>
  );
}

function KoukikoureiDisplay({ h }: { h: Koukikourei }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-0 leading-[1.4]">
      <div className="text-right mr-2">保険者番号</div>
      <div>{h.hokenshaBangou}</div>
      <div className="text-right mr-2">被保険者番号</div>
      <div>{h.hihokenshaBangou}</div>
      <div className="text-right mr-2">負担割</div>
      <div>{h.futanWari}割</div>
      <div className="text-right mr-2">期限開始</div>
      <div>{formatValidFrom(h.validFrom)}</div>
      <div className="text-right mr-2">期限終了</div>
      <div>{formatValidUpto(h.validUpto)}</div>
    </div>
  );
}

function KouhiDisplay({ h }: { h: Kouhi }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-0 leading-[1.4]">
      <div className="text-right mr-2">種類</div>
      <div>{KouhiWrapper.fromModel(h).rep()}</div>
      <div className="text-right mr-2">負担者番号</div>
      <div>{h.futansha}</div>
      <div className="text-right mr-2">受給者番号</div>
      <div>{h.jukyuusha}</div>
      <div className="text-right mr-2">期限開始</div>
      <div>{formatValidFrom(h.validFrom)}</div>
      <div className="text-right mr-2">期限終了</div>
      <div>{formatValidUpto(h.validUpto)}</div>
    </div>
  );
}

export default function HokenDisplay({ hoken }: HokenDisplayProps) {
  if ("shahokokuhoId" in hoken) return <ShahokokuhoDisplay h={hoken} />;
  if ("koukikoureiId" in hoken) return <KoukikoureiDisplay h={hoken} />;
  return <KouhiDisplay h={hoken} />;
}
