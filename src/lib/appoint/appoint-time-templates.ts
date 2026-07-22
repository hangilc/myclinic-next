export interface AppointTimeTemplate {
  kind: string;
  capacity: number;
}

const MAX_TEMPLATES = 3;
let templates: AppointTimeTemplate[] = [];

function keyOf(t: AppointTimeTemplate): string {
  return `${t.kind}|${t.capacity}`;
}

export function getAppointTimeTemplates(): AppointTimeTemplate[] {
  return templates.slice();
}

export function recordAppointTimeTemplate(t: AppointTimeTemplate): void {
  const k = keyOf(t);
  templates = [t, ...templates.filter((x) => keyOf(x) !== k)].slice(
    0,
    MAX_TEMPLATES,
  );
}
