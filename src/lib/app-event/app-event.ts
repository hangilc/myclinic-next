import type { Text } from "@/lib/models/text";
import type { Patient } from "@/lib/models/patient";
import type { Visit } from "@/lib/models/visit";
import type { Wqueue } from "@/lib/models/wqueue";
import type { Payment } from "@/lib/models/payment";
import type { Shinryou } from "@/lib/models/shinryou";
import type { Conduct } from "@/lib/models/conduct";
import type { ConductShinryou } from "@/lib/models/conduct-shinryou";
import type { ConductDrug } from "@/lib/models/conduct-drug";
import type { ConductKizai } from "@/lib/models/conduct-kizai";
import type { GazouLabel } from "@/lib/models/gazou-label";
import type { Charge } from "@/lib/models/charge";
import type { Disease } from "@/lib/models/disease";
import type { DiseaseAdj } from "@/lib/models/disease-adj";
import type { Shahokokuho } from "@/lib/models/shahokokuho";
import type { Koukikourei } from "@/lib/models/koukikourei";
import type { Kouhi } from "@/lib/models/kouhi";
import type { Appoint } from "@/lib/models/appoint";
import type { AppointTime } from "@/lib/models/appoint-time";
import type { Onshi } from "@/lib/models/onshi";

export interface ModelEventMap {
  text: Text;
  patient: Patient;
  visit: Visit;
  wqueue: Wqueue;
  payment: Payment;
  shinryou: Shinryou;
  conduct: Conduct;
  conductShinryou: ConductShinryou;
  conductDrug: ConductDrug;
  conductKizai: ConductKizai;
  gazouLabel: GazouLabel;
  charge: Charge;
  disease: Disease;
  diseaseAdj: DiseaseAdj;
  shahokokuho: Shahokokuho;
  koukikourei: Koukikourei;
  kouhi: Kouhi;
  appoint: Appoint;
  "appoint-time": AppointTime;
  onshi: Onshi;
  hotline: HotlineData;
}

export interface HotlineData {
  message: string;
  sender: string;
  recipient: string;
}

export type AppEventModel = keyof ModelEventMap;
export type AppEventKind = "created" | "updated" | "deleted";

export type AppEventBody<
  M extends AppEventModel = AppEventModel,
  K extends AppEventKind = AppEventKind,
> = {
  model: M;
  kind: K;
  data: ModelEventMap[M];
};

export type AppEventMessage =
  | { format: "appevent"; data: { appEventId: number; model: string; kind: string; data: string } }
  | { format: "catch-up"; nextId: number }
  | { format: "hotline-beep"; data: { recipient: string } }
  | { format: "heart-beat" }
  | { format: "config-change"; data: { name: string; value: string } };
