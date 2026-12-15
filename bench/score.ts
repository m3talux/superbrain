export const QUESTION_TYPES = [
  "single-session-user",
  "single-session-assistant",
  "single-session-preference",
  "multi-session",
  "temporal-reasoning",
  "knowledge-update",
] as const;

export interface Judged {
  id: string;
  type: string;
  label: boolean;
}

export interface Tally {
  n: number;
  correct: number;
  accuracy: number | null;
}

export interface Score {
  overall: Tally;
  perType: Record<string, Tally>;
  abstention: Tally;
}

const round4 = (x: number): number => Math.round(x * 10000) / 10000;

function tally(items: Judged[]): Tally {
  const correct = items.filter((i) => i.label).length;
  return { n: items.length, correct, accuracy: items.length === 0 ? null : round4(correct / items.length) };
}

export function score(items: Judged[]): Score {
  const perType: Record<string, Tally> = {};
  const known = QUESTION_TYPES as readonly string[];
  const types = [...new Set(items.map((i) => i.type))].sort((a, b) => (known.indexOf(a) + 1 || 99) - (known.indexOf(b) + 1 || 99) || (a < b ? -1 : 1));
  for (const t of types) perType[t] = tally(items.filter((i) => i.type === t));
  return { overall: tally(items), perType, abstention: tally(items.filter((i) => i.id.includes("_abs"))) };
}
