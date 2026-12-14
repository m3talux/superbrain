import type { Item, Plan } from "./plan.js";

export const RULES = [
  "area: the --area value, else the store's first area",
  "summary: the note's own summary when it has one, else its first heading, else its first sentence, cut to 200 characters on a word boundary",
  "topics: the earlier project field, as a topic; a project topic with the project's note as its hub when that note is migrated, else a general topic. A note with no project takes the general topic migrated-notes; people and dailies take none",
  "session: the note's own session id when it has one, else migration-from-superbrain-0.x",
  "created and updated: the note's own dates, else the date in its file name, else the file's modification date",
  "status: active stays; paused and done become active with the old value kept in legacy_status; archived stays archived with an archive_reason for decisions and lessons, and becomes active with legacy_status for the other kinds; a superseded_by makes a decision or lesson superseded",
  "every other earlier field is kept as legacy_<field>; nothing is dropped",
  "names: no date and no id; a collision takes the project's word, else -2",
];

export interface Counts {
  read: number;
  migrated: number;
  unfiled: number;
  already: number;
  skipped: number;
}

export function countItems(items: Item[]): Counts {
  const c: Counts = { read: items.length, migrated: 0, unfiled: 0, already: 0, skipped: 0 };
  for (const i of items) c[i.fate === "migrate" ? "migrated" : i.fate]++;
  return c;
}

export const totalsLine = (c: Counts): string => `files read: ${c.read} = ${c.migrated} migrated + ${c.unfiled} unfiled + ${c.already} already migrated + ${c.skipped} skipped`;

function groups(items: Item[]): string[] {
  const byType = new Map<string, Item[]>();
  for (const i of items) byType.set(i.legacyType, [...(byType.get(i.legacyType) ?? []), i]);
  const lines: string[] = [];
  for (const [type, list] of [...byType].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const parts: string[] = [];
    const folders = [...new Set(list.filter((i) => i.fate === "migrate").map((i) => `${i.dest!.split("/")[0]}/`))];
    const n = (f: Item["fate"]) => list.filter((i) => i.fate === f).length;
    if (n("migrate")) parts.push(`${n("migrate")} migrated to ${folders.join(", ")}`);
    if (n("unfiled")) parts.push(`${n("unfiled")} left for the Librarian in .machine/migration/unfiled/`);
    if (n("already")) parts.push(`${n("already")} already migrated`);
    if (n("skipped")) parts.push(`${n("skipped")} skipped`);
    lines.push(`  ${type.padEnd(12)} ${list.length} found: ${parts.join("; ")}`);
  }
  return lines;
}

export function formatReport(plan: Plan, store: string, apply: boolean): string {
  const c = countItems(plan.items);
  const out: string[] = [];
  out.push(apply ? "migrate: applying" : "migrate: dry run (nothing is written; pass --apply to write)");
  out.push(`source: ${plan.source.display} (${plan.source.legacy ? "a SuperBrain 0.x vault" : "a folder of Markdown"}; opened read-only)`);
  out.push(`destination: ${store}`);
  out.push(`area: ${plan.area}`);
  out.push(totalsLine(c));
  if (plan.source.ignored > 0) out.push(`other files not read: ${plan.source.ignored}`);
  out.push("", "by earlier type:", ...groups(plan.items));
  const renames = plan.items.filter((i) => i.rename);
  out.push("", `name changes: ${renames.length}`);
  for (const i of renames) out.push(`  ${i.file.rel} -> ${i.rename}${/\d{4}-\d{2}-\d{2}/.test(i.file.rel) ? " (the date stays in created)" : ""}`);
  const collisions = plan.items.filter((i) => i.collision);
  out.push("", `collisions: ${collisions.length}`);
  for (const i of collisions) out.push(`  ${i.file.rel}: ${i.collision}`);
  out.push("", `topics to add to the ${plan.area} register: ${plan.topics.length}`);
  for (const t of plan.topics) out.push(`  ${t.slug} (${t.type}${t.hub ? `, hub ${t.hub}` : ""})`);
  const changed = plan.items.filter((i) => i.changed);
  out.push("", `changed since an earlier run: ${changed.length}`);
  for (const i of changed) out.push(`  ${i.file.rel}: ${i.changed}; treated as new work (${i.fate === "migrate" ? i.dest : `copied to ${i.dest}`})`);
  const oldRule = plan.items.filter((i) => i.oldRule);
  out.push("", `matched by path alone: ${oldRule.length}`);
  for (const i of oldRule) out.push(`  ${i.file.rel}: migrated before content hashes were kept, counted as already migrated by the earlier rule`);
  const left = plan.items.filter((i) => i.fate === "unfiled");
  out.push("", `left for the Librarian: ${left.length}`);
  for (const i of left) out.push(`  ${i.file.rel}: ${i.reason}`);
  const skipped = plan.items.filter((i) => i.fate === "skipped");
  out.push("", `skipped and counted: ${skipped.length}`);
  for (const i of skipped) out.push(`  ${i.file.rel}: ${i.reason}`);
  out.push("", "fields the earlier notes lacked are filled by these rules:", ...RULES.map((r) => `  ${r}`));
  return `${out.join("\n")}\n`;
}
