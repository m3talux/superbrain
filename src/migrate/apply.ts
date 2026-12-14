import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../core/atomic.js";
import { stringifyNote } from "../core/frontmatter.js";
import { mintIds } from "../core/ids.js";
import type { Paths } from "../core/paths.js";
import { registerFile } from "../core/topics.js";
import { writeBrief } from "./brief.js";
import { writeLog } from "./log.js";
import type { Plan } from "./plan.js";
import { countItems, RULES, totalsLine } from "./report.js";

export interface Applied {
  migrated: number;
  unfiled: number;
  log: string | null;
  brief: boolean;
}

function topicEntry(t: Plan["topics"][number], today: string): string {
  const lines = [`## ${t.slug}`, `topic_type: ${t.type}`];
  if (t.hub) lines.push(`hub: ${t.hub}`);
  lines.push(`description: ${t.description}`, "borders: none", "aliases: none", "status: live", `decided: ${today}`, `reason: ${t.reason}`);
  return `${lines.join("\n")}\n`;
}

export function applyPlan(paths: Paths, plan: Plan, today: string): Applied {
  const migrate = plan.items.filter((i) => i.fate === "migrate");
  const unfiled = plan.items.filter((i) => i.fate === "unfiled");
  if (migrate.length === 0 && unfiled.length === 0) return { migrated: 0, unfiled: 0, log: null, brief: false };

  if (plan.topics.length > 0) {
    const file = registerFile(paths, plan.area);
    const prior = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : `# Topics: ${plan.area}\n`;
    const sep = prior.endsWith("\n") ? "\n" : "\n\n";
    atomicWrite(file, `${prior}${sep}${plan.topics.map((t) => topicEntry(t, today)).join("\n")}`);
  }

  const ids = migrate.length > 0 ? mintIds(paths, migrate.length) : [];
  migrate.forEach((item, n) => {
    const note = item.note!;
    atomicWrite(path.join(paths.store, item.dest!), stringifyNote({ id: ids[n], ...note.fields }, note.body));
  });

  for (const item of unfiled) atomicWrite(path.join(paths.store, item.dest!), fs.readFileSync(item.file.abs));

  const rows = plan.items.filter((i) => i.fate === "migrate" || i.fate === "unfiled" || i.fate === "skipped").map((i) => (i.fate === "skipped" ? `- \`${i.file.rel}\` -> skipped (${i.reason})` : `- \`${i.file.rel}\` -> \`${i.dest}\`${i.fate === "unfiled" ? ` (${i.reason})` : ""}`));
  const counts = countItems(plan.items);
  const changed = plan.items.filter((i) => i.changed).map((i) => `changed since an earlier run: \`${i.file.rel}\` -> \`${i.dest}\``);
  const oldRule = plan.items.filter((i) => i.oldRule).map((i) => `matched by path alone, no hash recorded: \`${i.file.rel}\``);
  const extra = [...changed, ...oldRule];
  const text = [
    `# Migration ${today}`,
    "",
    `source: ${plan.source.display}`,
    `source-root: ${plan.source.root}`,
    `label: ${plan.label}`,
    `area: ${plan.area}`,
    totalsLine(counts),
    "",
    "Fields the earlier notes lacked were filled by these rules:",
    ...RULES.map((r) => `- ${r}`),
    "",
    "## Where every source file went",
    "",
    ...rows,
    "",
    ...(extra.length > 0 ? [...extra, ""] : []),
  ].join("\n");
  const log = writeLog(paths, today, text);
  if (unfiled.length > 0) writeBrief(paths, plan.label);
  return { migrated: migrate.length, unfiled: unfiled.length, log, brief: unfiled.length > 0 };
}
