import type { Op } from "./compiler/op";

const printServerBase = "http://localhost:48080";

export interface PrintRequest {
  setup: Op[];
  pages: Op[][];
}

export interface ScannerDevice {
  deviceId: string;
  name: string;
  description: string;
}


async function get<T>(path: string): Promise<T> {
  const res = await window.fetch(`${printServerBase}/${path}`);
  if (!res.ok) {
    throw new Error(await res.text());
  }
  return res.json();
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await window.fetch(`${printServerBase}/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await res.text());
  }
  return res.json();
}

async function put<T>(path: string, body: unknown): Promise<T> {
  const res = await window.fetch(`${printServerBase}/${path}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await res.text());
  }
  return res.json();
}

async function del<T>(path: string): Promise<T> {
  const res = await window.fetch(`${printServerBase}/${path}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(await res.text());
  }
  return res.json();
}

export const printApi = {
  printDrawer(req: PrintRequest, setting: string = ""): Promise<boolean> {
    return post(`print/${setting}`, req);
  },

  listPrintSetting(): Promise<string[]> {
    return get("setting/");
  },

  getPrintPref(kind: string): Promise<string | null> {
    return get(`pref/${kind}`);
  },

  setPrintPref(kind: string, pref: string): Promise<string | null> {
    return post(`pref/${kind}`, pref);
  },

  beep(): Promise<boolean> {
    return get("beep");
  },

  createPrintSetting(name: string): Promise<boolean> {
    return post(`setting/${name}`, null);
  },

  deletePrintSetting(name: string): Promise<boolean> {
    return del(`setting/${name}`);
  },

  getPrintSettingDetail(name: string): Promise<string> {
    return get(`setting/${name}/detail`);
  },

  getPrintAuxSetting(name: string): Promise<{ dx: number; dy: number; scale: number }> {
    return get(`setting/${name}/aux`);
  },

  setPrintAuxSetting(name: string, auxSetting: { dx: number; dy: number; scale: number }): Promise<boolean> {
    return put(`setting/${name}/aux`, auxSetting);
  },

  listScannerDevices(): Promise<ScannerDevice[]> {
    return get("scanner/device/");
  },

  async scan(
    deviceId: string,
    progress: (loaded: number, total: number) => void,
    resolution: number = 100,
  ): Promise<string> {
    const url = `${printServerBase}/scanner/scan?device-id=${encodeURIComponent(deviceId)}&resolution=${resolution}`;
    const resp = await window.fetch(url);
    if (!resp.ok) {
      throw new Error(await resp.text());
    }
    const len = parseInt(resp.headers.get("Content-Length") ?? "0");
    const reader = resp.body!.getReader();
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      loaded += value.length;
      if (len > 0) progress(loaded, len);
    }
    return resp.headers.get("x-saved-image") ?? "";
  },

  scannedFileUrl(savedFile: string): string {
    return encodeURI(`${printServerBase}/scanner/image/${savedFile}`);
  },

  deleteScannedFile(savedFile: string): Promise<boolean> {
    return del(`scanner/image/${savedFile}`);
  },

  async getScannedFile(savedFile: string): Promise<ArrayBuffer> {
    const url = encodeURI(`${printServerBase}/scanner/image/${savedFile}`);
    const resp = await window.fetch(url);
    if (!resp.ok) {
      throw new Error(await resp.text());
    }
    return resp.arrayBuffer();
  },
};
