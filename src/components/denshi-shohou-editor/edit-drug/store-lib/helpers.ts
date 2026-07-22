import {
  RP剤情報,
  薬品レコード,
  薬品情報,
} from "@/lib/denshi-shohou/presc-info";
import { getIyakuhinMasterBy薬品レコード } from "./errors";

export type GenericKind =
  | "generic"
  | "convertible"
  | "no-generic"
  | "no-master"
  | "master-inconsistent"
  | "unknown";

export async function getGenericKind(
  drug: 薬品レコード,
  at: string,
): Promise<GenericKind> {
  const rMaster = await getIyakuhinMasterBy薬品レコード(drug, at);
  if (!rMaster.ok) {
    return "no-master";
  }
  const m = rMaster.value;
  if (drug.薬品コード種別 === "一般名コード") {
    if (drug.薬品名称 === m.ippanmei) {
      return "generic";
    }
    return "master-inconsistent";
  }
  if (drug.薬品コード種別 === "レセプト電算処理システム用コード") {
    if (drug.薬品名称 != m.name) {
      return "master-inconsistent";
    }
    if (m.ippanmei) {
      return "convertible";
    }
    return "no-generic";
  }
  return "unknown";
}

export async function rezeptIppanmeiKasanOf(
  groups: RP剤情報[],
  at: string,
): Promise<"一般名加算１" | "一般名加算２" | ""> {
  let senpatsu = 0;
  let kasan1 = 0;
  let kasan12 = 0;
  for (const group of groups) {
    for (const drug of group.薬品情報グループ) {
      const k = await ippanmeiKasanKindOf(drug.薬品レコード, at);
      console.log("k", k, drug);
      switch (k) {
        case "先発": {
          senpatsu += 1;
          break;
        }
        case "加算１": {
          kasan1 += 1;
          break;
        }
        case "加算１２": {
          kasan12 += 1;
          break;
        }
        default: {
          break;
        }
      }
    }
  }
  if( senpatsu === 0 ){
    if( kasan1 + kasan12 > 1 ){
      return "一般名加算１";
    }
    if( kasan12 > 0 ){
      return "一般名加算２";
    }
    return "";
  }
  if( senpatsu > 0 ){
    if( kasan12 > 0 ){
      return "一般名加算２";
    }
  }
  return "";

  // let gen = 0;
  // let ipn = 0;
  // for (const group of groups) {
  //   for (const drug of group.薬品情報グループ) {
  //     const gk = await getGenericKind(drug.薬品レコード, at);
  //     if (gk === "generic") {
  //       gen += 1;
  //     }
  //     if (gk === "generic" || gk === "convertible") {
  //       ipn += 1;
  //     }
  //   }
  // }
  // if (ipn === 1 && gen === 1) {
  //   return "一般名加算２";
  // }
  // if (ipn >= 2 && gen > 0) {
  //   return gen === ipn ? "一般名加算１" : "一般名加算２";
  // }
  // return "";
}

export type IppanmeiKasanKind = "先発" | "加算１" | "加算１２" | "その他";

export async function ippanmeiKasanKindOf(
  drug: 薬品レコード,
  at: string,
): Promise<IppanmeiKasanKind> {
  const rMaster = await getIyakuhinMasterBy薬品レコード(drug, at);
  if (!rMaster.ok) {
    return "その他";
  }
  const m = rMaster.value;
  console.log("m", m);
  if (drug.薬品コード種別 === "一般名コード") {
    if (drug.薬品名称 === m.ippanmei) {
      switch(m.ippanmeiShohouKasanKubun){
        case 1: return "加算１";
        case 2: return "加算１２";
        default: return "その他";
      }
    } else {
      console.error(`inconsistent ippanmei ${drug.薬品名称} ${m.ippanmei}`);
      return "その他";
    }
  }
  if (drug.薬品コード種別 === "レセプト電算処理システム用コード") {
    if (drug.薬品名称 != m.name) {
      console.error(`inconsistent drug name ${drug.薬品名称} ${m.name}`);
      return "その他";
    }
    if (m.ippanmei) {
      return "先発";
    }
    return "その他";
  }
  return "その他";
}
