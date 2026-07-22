import {
  batchEnterShinryouConduct,
  resolveIyakuhincodeByName,
  resolveKizaicode,
  resolveKizaicodeByName,
  resolveShinryoucode,
  resolveShinryoucodeByName,
} from "@/lib/api";
import { conductKindToCode } from "@/lib/models/conduct-kind";
import type { CreateShinryouConductRequest } from "@/lib/models/create-shinryou-conduct-request";
import type { VisitEx } from "@/lib/models/visit-ex";
import type { ConductSpec } from "./regular-names";

async function resolveShinryoucodeArg(
  src: string | number,
  at: string
): Promise<number> {
  if (typeof src === "number") {
    const result = await resolveShinryoucode(src, at);
    if (result == null) {
      throw new Error(`診療行為が有効でありません: ${src}`);
    }
    return result;
  }

  const result = await resolveShinryoucodeByName(src, at);
  if (result == null) {
    throw new Error(`診療行為をみつけられません: ${src}`);
  }
  return result;
}

async function resolveKizaicodeArg(
  src: string | number,
  at: string
): Promise<number> {
  if (typeof src === "number") {
    const result = await resolveKizaicode(src, at);
    if (result == null) {
      throw new Error(`器材が有効でありません: ${src}`);
    }
    return result;
  }

  const result = await resolveKizaicodeByName(src, at);
  if (result == null) {
    throw new Error(`器材をみつけられません: ${src}`);
  }
  return result;
}

async function resolveIyakuhincodeArg(
  src: string | number,
  at: string
): Promise<number> {
  if (typeof src === "number") {
    return src;
  }

  const result = await resolveIyakuhincodeByName(src, at);
  if (result == null) {
    throw new Error(`薬剤をみつけられません: ${src}`);
  }
  return result;
}

async function batchResolveShinryoucodes(
  list: Array<string | number>,
  at: string
): Promise<Array<{ shinryoucode: number }>> {
  return Promise.all(
    list.map(async (item) => ({ shinryoucode: await resolveShinryoucodeArg(item, at) }))
  );
}

async function batchResolveKizaicodes(
  list: Array<{ code: string | number; amount: number }>,
  at: string
): Promise<Array<{ kizaicode: number; amount: number }>> {
  return Promise.all(
    list.map(async (item) => ({
      kizaicode: await resolveKizaicodeArg(item.code, at),
      amount: item.amount
    }))
  );
}

async function batchResolveIyakuhincodes(
  list: Array<{ name: string | number; amount: number }>,
  at: string
): Promise<Array<{ iyakuhincode: number; amount: number }>> {
  return Promise.all(
    list.map(async (item) => ({
      iyakuhincode: await resolveIyakuhincodeArg(item.name, at),
      amount: item.amount
    }))
  );
}

async function createConductRequest(
  visitId: number,
  at: string,
  spec: ConductSpec
): Promise<CreateShinryouConductRequest["conducts"][number]> {
  const shinryouList = await batchResolveShinryoucodes(spec.shinryou, at);
  const drugList = await batchResolveIyakuhincodes(spec.drug, at);
  const kizaiList = await batchResolveKizaicodes(
    spec.kizai.map((item) => ({ code: item.name, amount: item.amount })),
    at
  );

  return {
    visitId,
    kind: conductKindToCode(spec.kind),
    labelOption: spec.labelOption,
    shinryouList: shinryouList.map((item) => ({
      conductShinryouId: 0,
      conductId: 0,
      shinryoucode: item.shinryoucode,
      memo: undefined
    })),
    drugs: drugList.map((item) => ({
      conductDrugId: 0,
      conductId: 0,
      iyakuhincode: item.iyakuhincode,
      amount: item.amount
    })),
    kizaiList: kizaiList.map((item) => ({
      conductKizaiId: 0,
      conductId: 0,
      kizaicode: item.kizaicode,
      amount: item.amount
    }))
  };
}

export async function enterRegularShinryou(
  visit: VisitEx,
  regularNames: string[],
  conductSpecs: ConductSpec[]
): Promise<void> {
  const at = visit.visitedAt.slice(0, 10);

  const shinryouList = await batchResolveShinryoucodes(regularNames, at);
  const conducts = await Promise.all(
    conductSpecs.map((spec) => createConductRequest(visit.visitId, at, spec))
  );

  const req: CreateShinryouConductRequest = {
    shinryouList: shinryouList.map((item) => ({
      shinryouId: 0,
      visitId: visit.visitId,
      shinryoucode: item.shinryoucode,
      memo: undefined
    })),
    conducts
  };

  await batchEnterShinryouConduct(req);
}