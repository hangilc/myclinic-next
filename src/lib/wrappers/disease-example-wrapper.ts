import { diseaseExampleRepr, type DiseaseExample } from "../models/disease-example";

export class DiseaseExampleWrapper {
  diseaseExample: DiseaseExample;

  constructor(diseaseExample: DiseaseExample) {
    this.diseaseExample = diseaseExample;
  }

  static fromModel(model: DiseaseExample): DiseaseExampleWrapper {
    return new DiseaseExampleWrapper(model);
  }

  rep(): string {
    return diseaseExampleRepr(this.diseaseExample);
  }
  
}
