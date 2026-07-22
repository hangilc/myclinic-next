import type { RegularName } from "./regular-names";

export const kensaNames: {
  left: RegularName[];
  right: RegularName[];
  preset: string[];
} = {
  left: [
    { label: "血算", name: "末梢血液一般検査" },
    { label: "末梢血液像", name: "末梢血液像（自動機械法）" },
    "ＨｂＡ１ｃ",
    "ＰＴ",
    "---",
    { label: "ＧＯＴ", name: "ＡＳＴ" },
    { label: "ＧＰＴ", name: "ＡＬＴ" },
    { label: "γＧＴＰ", name: "γ－ＧＴ" },
    { label: "ＣＰＫ", name: "ＣＫ" },
    "クレアチニン",
    { label: "尿酸", name: "ＵＡ" },
    "カリウム",
    "ＬＤＬ－コレステロール",
    "ＨＤＬ－コレステロール",
    "ＴＧ",
    "グルコース"
  ],
  right: [
    "ＣＲＰ",
    "---",
    "ＴＳＨ",
    "ＦＴ４",
    "ＦＴ３",
    "ＰＳＡ",
    "---",
    { label: "蛋白定量（尿）", name: "尿蛋白" },
    "クレアチニン（尿）",
    { label: "非特異的ＩｇＥ", name: "特異的ＩｇＥ半定量・定量" },
  ],
  preset: [
    "末梢血液一般検査",
    "ＨｂＡ１ｃ",
    "ＡＳＴ",
    "ＡＬＴ",
    "γ－ＧＴ",
    "クレアチニン",
    "ＵＡ",
    "ＬＤＬ－コレステロール",
    "ＨＤＬ－コレステロール",
    "ＴＧ"
  ]
};
