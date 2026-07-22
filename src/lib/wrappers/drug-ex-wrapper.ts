import { DRUG_CATEGORY_GAIYOU, DRUG_CATEGORY_NAIFUKU, DRUG_CATEGORY_TONPUKU, DrugEx } from "../models/drug-ex";
import { toZenkaku } from "../zenkaku";

export type DrugCategory = "naifuku" | "tonpuku" | "gaiyou";

export class DrugExWrapper {
  drugEx: DrugEx;

  constructor(drugEx: DrugEx) {
    this.drugEx = drugEx;
  }

  static fromModel(model: DrugEx): DrugExWrapper {
    return new DrugExWrapper(model);
  }

  getDrugCategory(): DrugCategory {
    switch(this.drugEx.categoryStore){
      case DRUG_CATEGORY_NAIFUKU: return "naifuku";
      case DRUG_CATEGORY_TONPUKU: return "tonpuku";
      case DRUG_CATEGORY_GAIYOU: return "gaiyou";
      default: {
        throw new Error(`Unknown drug category: ${this.drugEx.categoryStore}`)
      }
    }
  }

  rep(): string {
    let s: string = "";
    const drug = this.drugEx;
    switch (this.getDrugCategory()) {
      case "naifuku": {
        s = `${drug.master.name} ${drug.amount}${drug.master.unit} ${drug.usage} ${drug.days}日分`;
        break;
      }
      case "tonpuku": {
        s = `${drug.master.name} ${drug.amount}${drug.master.unit} ${drug.usage} ${drug.days}回分`;
        break;
      }
      case "gaiyou": {
        s += `${drug.master.name} ${drug.amount}${drug.master.unit} ${drug.usage}`;
        break;
      }
    }
    return toZenkaku(s);
  }
}
