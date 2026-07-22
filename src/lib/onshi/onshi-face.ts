import { dictGet } from "@/lib/api";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { OnshiResult } from "@/lib/onshi-result/result";

// fast-xml-parser represents a repeated XML element as an array but a single
// occurrence as a bare object. OnshiResult expects list-typed fields to always
// be arrays, so normalize them here (mirroring the Go backend's JSON shape).
function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

export function parseFaceXml(xml: string): OnshiResult {
  const validation = XMLValidator.validate(xml);
  if (validation !== true) {
    throw new Error(`XMLが不正です: ${validation.err.msg}`);
  }
  const parser = new XMLParser({
    numberParseOptions: {
      leadingZeros: true,
      hex: false,
      skipLike: /\d+/,
    },
  });
  const json = parser.parse(xml) as any;
  if (!json?.XmlMsg?.MessageBody) {
    throw new Error("XmlMsg/MessageBody が見つかりません");
  }
  const body = json.XmlMsg.MessageBody;
  body.ResultList = asArray(body.ResultList);
  for (const item of body.ResultList) {
    const result = item?.ResultOfQualificationConfirmation;
    // <SpecificDiseasesCertificateList> wraps its <SpecificDiseasesCertificateInfo>
    // children; unwrap them into the array OnshiResult expects.
    if (
      result?.SpecificDiseasesCertificateList !== undefined &&
      !Array.isArray(result.SpecificDiseasesCertificateList)
    ) {
      result.SpecificDiseasesCertificateList = asArray(
        result.SpecificDiseasesCertificateList.SpecificDiseasesCertificateInfo,
      );
    }
  }
  return OnshiResult.cast(json);
}

export async function onshiFaceXml(
  faceFile: string,
  timeout: number = 10,
): Promise<string> {
  const server = await dictGet("onshi-server");
  const secret = await dictGet("onshi-secret");
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeout * 1000);
  const response = await fetch(server + "/face/" + faceFile, {
    method: "GET",
    headers: {
      "X-ONSHI-VIEW-SECRET": secret,
      "Content-Type": "application/json",
    },
    signal: controller.signal,
  });
  clearTimeout(timerId);
  return await response.text();
}

export interface OnshiFaceConfirmed {
  name: string;
  fileName: string;
  createdAt: string;
}

export async function onshiFaceList(timeout: number = 10): Promise<OnshiFaceConfirmed[]> {
  const server = await dictGet("onshi-server");
  const secret = await dictGet("onshi-secret");
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeout * 1000);
  const response = await fetch(server + "/face", {
    method: "GET",
    headers: { "X-ONSHI-VIEW-SECRET": secret },
    signal: controller.signal,
  });
  clearTimeout(timerId);
  return await response.json();
}
