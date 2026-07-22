import { IyakuhinMaster } from "./models/iyakuhin-master";
import { getIyakuhinMaster } from "./server/master-service";

const cache: Record<number, IyakuhinMaster> = {};

export function getIyakuhinMasterCache(iyakuhincode: number, at: string): IyakuhinMaster | null {
  const c = cache[iyakuhincode];
  if( c ){
    if( c.validUpto === "0000-00-00" && at >= c.validFrom ){
      return c;
    }
  }
  return null;
}

export function setIyakuhinMasterCache(iyakuhincode: number, master: IyakuhinMaster) {
  cache[iyakuhincode] = master;
}