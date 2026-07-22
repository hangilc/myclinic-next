export class AppointKind {
  constructor(
    public code: string,
    public label: string,
    public ord: number,
  ) {}
}

const map: Record<string, AppointKind> = {};

function add(ak: AppointKind): void {
  map[ak.code] = ak;
}

add(new AppointKind("regular", "", 0));
add(new AppointKind("covid-vac", "コロナワクチン", 1));
add(new AppointKind("flu-vac", "インフルワクチン", 2));
add(new AppointKind("covid-vac-pfizer", "コロナワクチン（ファイザー）", 3));
add(new AppointKind("covid-vac-pfizer-om", "コロナワクチン（ファイザー、オミクロン）", 4));
add(new AppointKind("covid-vac-moderna", "コロナワクチン（モデルナ）", 5));

export function resolveAppointKind(code: string): AppointKind | undefined {
  return map[code];
}
