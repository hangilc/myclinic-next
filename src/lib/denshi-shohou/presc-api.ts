import { dictGet, getConfig } from "@/lib/api"
import type {
  SearchResult,
  StatusResult,
  UnregisterResult,
} from "./shohou-interface";

async function getPrescUrl(): Promise<string> {
  const resp = await getConfig("presc-server");
  if (
    typeof resp === "object" &&
    resp !== null &&
    "url" in resp &&
    typeof (resp as { url: unknown }).url === "string" &&
    (resp as { url: string }).url !== ""
  ) {
    return (resp as { url: string }).url;
  }
  throw new Error(`presc-server returned invalid value: ${JSON.stringify(resp)}`);
}

async function getOnshiViewSecret(): Promise<string> {
  const resp = await dictGet("onshi-secret");
  if( !resp ) {
    throw new Error("cannot get onshi-secret");
  }
  return resp;
}

export async function registerPresc(
  presc_info: string,
  kikancode: string,
  issue_type: string,
): Promise<string> {
  let prescUrl = await getPrescUrl();
  let url = `${prescUrl}/register`;
  let result = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-ONSHI-VIEW-SECRET": await getOnshiViewSecret(),
    },
    body: JSON.stringify({
      presc_info,
      kikancode,
      issue_type,
    }),
  });
  if (!result.ok) {
    throw new Error(await result.text());
  }
  return result.text();
}

export async function modifyPresc(
  prescription_id: string,
  presc_info: string,
  kikancode: string,
  issue_type: string,
): Promise<string> {
  let prescUrl = await getPrescUrl();
  let url = `${prescUrl}/modify`;
  let result = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-ONSHI-VIEW-SECRET": await getOnshiViewSecret(),
    },
    body: JSON.stringify({
      prescription_id,
      presc_info,
      kikancode,
      issue_type,
    }),
  });
  if (!result.ok) {
    throw new Error(await result.text());
  }
  return result.text();
}

export async function searchPrescribed(
  kikancode: string,
  start_date: string,
  end_date: string,
): Promise<string> {
  let prescUrl = await getPrescUrl();
  let url = `${prescUrl}/search-prescribed`;
  let result = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-ONSHI-VIEW-SECRET": await getOnshiViewSecret(),
    },
    body: JSON.stringify({
      kikancode,
      body: {
        DispensingResultListStartDate: start_date,
        DispensingResultListEndDate: end_date,
      },
    }),
  });
  if (!result.ok) {
    throw new Error(await result.text());
  }
  return result.text();
}

export async function searchPresc(
  kikancode: string,
  insurerNumber: string,
  insuredCardSymbol: string | undefined,
  insuredIdentificationNumber: string,
  insuredBranchNumber: string | undefined,
  issueDateFrom: string | undefined,
  issueDateTo: string | undefined,
): Promise<SearchResult> {
  let prescUrl = await getPrescUrl();
  let url = `${prescUrl}/search`;
  let result = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-ONSHI-VIEW-SECRET": await getOnshiViewSecret(),
    },
    body: JSON.stringify({
      kikancode,
      body: {
        InsurerNumber: insurerNumber,
        InsuredCardSymbol: insuredCardSymbol,
        InsuredIdentificationNumber: insuredIdentificationNumber,
        InsuredBranchNumber: insuredBranchNumber,
        IssueDateFrom: issueDateFrom,
        IssueDateTo: issueDateTo,
      },
    }),
  });
  if (!result.ok) {
    throw new Error(await result.text());
  }
  let json = await result.text();
  return JSON.parse(json) as SearchResult;
}

export async function prescStatus(
  kikancode: string,
  prescriptionId: string,
): Promise<StatusResult> {
  let prescUrl = await getPrescUrl();
  let url = `${prescUrl}/presc-status`;
  let result = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-ONSHI-VIEW-SECRET": await getOnshiViewSecret(),
    },
    body: JSON.stringify({
      kikancode,
      body: {
        PrescriptionId: prescriptionId,
      },
    }),
  });
  if (!result.ok) {
    throw new Error(await result.text());
  }
  let json = await result.text();
  return JSON.parse(json);
}

export async function unregisterPresc(
  kikancode: string,
  prescriptionId: string,
): Promise<UnregisterResult> {
  let prescUrl = await getPrescUrl();
  let url = `${prescUrl}/unregister`;
  let result = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-ONSHI-VIEW-SECRET": await getOnshiViewSecret(),
    },
    body: JSON.stringify({
      kikancode,
      body: {
        PrescriptionId: prescriptionId,
      },
    }),
  });
  if (!result.ok) {
    throw new Error(await result.text());
  }
  let json = await result.text();
  return JSON.parse(json);
}

export async function shohouHikae(
  kikancode: string,
  prescriptionId: string,
): Promise<string> {
  let prescUrl = await getPrescUrl();
  let url = `${prescUrl}/hikae`;
  let result = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-ONSHI-VIEW-SECRET": await getOnshiViewSecret(),
    },
    body: JSON.stringify({
      kikancode,
      body: { PrescriptionId: prescriptionId },
    }),
  });
  if (!result.ok) {
    throw new Error(await result.text());
  }
  let json = await result.text();
  return json;
}

export async function createQrCode(content: string): Promise<ArrayBuffer> {
  let prescUrl = await getPrescUrl();
  let url = `${prescUrl}/qr-code`;
  let result = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-ONSHI-VIEW-SECRET": await getOnshiViewSecret(),
    },
    body: JSON.stringify({ content }),
  });
  if (!result.ok) {
    throw new Error(await result.text());
  }
  let bytes = await result.arrayBuffer();
  return bytes;
}

export function shohouHikaeFilename(prescriptionId: string): string {
  return `shohou-hikae-${prescriptionId}.pdf`;
}

export function portalTmpFileUrl(fileName: string): string {
  return `/api/portal-tmp/${encodeURIComponent(fileName)}`;
}

