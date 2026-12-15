import type { Item } from "./dataset.js";

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(xs: T[], next: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const isAbs = (i: Item): boolean => i.question_id.includes("_abs");

export function sample(items: Item[], n: number, seed: number): Item[] {
  if (n >= items.length) return items;
  const byType = new Map<string, Item[]>();
  for (const i of items) byType.set(i.question_type, [...(byType.get(i.question_type) ?? []), i]);
  const names = [...byType.keys()].sort((a, b) => byType.get(a)!.length - byType.get(b)!.length || (a < b ? -1 : 1));

  const quota = new Map<string, number>();
  let remaining = n;
  names.forEach((t, i) => {
    const take = Math.min(byType.get(t)!.length, Math.floor(remaining / (names.length - i)));
    quota.set(t, take);
    remaining -= take;
  });
  const largestFirst = [...names].reverse();
  while (remaining > 0) {
    for (const t of largestFirst) {
      if (remaining > 0 && quota.get(t)! < byType.get(t)!.length) {
        quota.set(t, quota.get(t)! + 1);
        remaining--;
      }
    }
  }

  const next = rng(seed);
  const chosen = new Set<Item>();
  for (const t of [...names].sort()) {
    const group = byType.get(t)!;
    const k = quota.get(t)!;
    const abs = shuffled(group.filter(isAbs), next);
    const rest = shuffled(group.filter((i) => !isAbs(i)), next);
    const absTake = Math.min(abs.length, Math.round((k * abs.length) / group.length));
    for (const i of [...abs.slice(0, absTake), ...rest.slice(0, k - absTake)]) chosen.add(i);
  }
  return items.filter((i) => chosen.has(i));
}
