import { z } from "zod";

export const conductKindSchema = z.union([
  z.object({ HikaChuusha: z.any() }).passthrough(),
  z.object({ JoumyakuChuusha: z.any() }).passthrough(),
  z.object({ OtherChuusha: z.any() }).passthrough(),
  z.object({ Gazou: z.any() }).passthrough(),
]);

export type ConductKind = z.infer<typeof conductKindSchema>;

export const CONDUCT_KIND_HIKA_CHUUSHA: ConductKind = { "HikaChuusha": true };
export const CONDUCT_KIND_JOUMYAKU_CHUUSHA: ConductKind = { "JoumyakuChuusha": true };
export const CONDUCT_KIND_OTHER_CHUUSHA: ConductKind = { "OtherChuusha" : true };
export const CONDUCT_KIND_GAZOU: ConductKind = { "Gazou": true };

export const CONDUCT_KIND_CODE_HIKA_CHUUSHA = 0;
export const CONDUCT_KIND_CODE_JOUMYAKU_CHUUSHA = 1;
export const CONDUCT_KIND_CODE_OTHER_CHUUSHA = 2;
export const CONDUCT_KIND_CODE_GAZOU = 3;

export type ConductKindCode = 0 | 1 | 2 | 3;

export function conductKindToCode(kind: ConductKind): ConductKindCode {
  if ("HikaChuusha" in kind) {
    return 0;
  }
  if ("JoumyakuChuusha" in kind) {
    return 1;
  }
  if ("OtherChuusha" in kind) {
    return 2;
  }
  if ("Gazou" in kind) {
    return 3;
  }
  throw new Error(`Invalid kind: ${kind}`);
}

export function conductKindRep(kindCode: ConductKindCode): string {
  switch(kindCode) {
    case CONDUCT_KIND_CODE_HIKA_CHUUSHA: return "皮下・筋肉注射";
    case CONDUCT_KIND_CODE_JOUMYAKU_CHUUSHA: return "静脈注射";
    case CONDUCT_KIND_CODE_OTHER_CHUUSHA: return "その他の注射";
    case CONDUCT_KIND_CODE_GAZOU: return "画像";
    default: throw new Error(`Invalid conduct kind: ${kindCode}`);
  }
}
