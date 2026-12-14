import fs from "node:fs";
import path from "node:path";
import type { Paths } from "./paths.js";

export interface TopicEntry {
  slug: string;
  fields: Record<string, string>;
}

export type Register = TopicEntry[];

export const TOPIC_TYPES = ["general", "project"] as const;
export const TOPIC_STATUSES = ["live", "retired"] as const;

export function registerFile(p: Paths, area: string): string {
  return path.join(p.machine, "topics", `${area}.md`);
}

export function parseRegister(text: string): Register {
  const entries: Register = [];
  let current: TopicEntry | null = null;
  for (const line of text.split(/\r?\n/)) {
    const heading = /^##\s+(\S+)\s*$/.exec(line);
    if (heading) {
      current = { slug: heading[1], fields: {} };
      entries.push(current);
      continue;
    }
    const field = /^([a-z_]+):\s*(.*)$/.exec(line);
    if (current && field) current.fields[field[1]] = field[2].trim();
  }
  return entries;
}

export function loadRegisters(p: Paths, areas: string[]): Map<string, Register> {
  const out = new Map<string, Register>();
  for (const area of areas) {
    try {
      out.set(area, parseRegister(fs.readFileSync(registerFile(p, area), "utf8")));
    } catch {
      continue;
    }
  }
  return out;
}

export function aliasesOf(entry: TopicEntry): string[] {
  const raw = entry.fields.aliases ?? "";
  if (raw === "" || raw === "none") return [];
  return raw.split(",").map((a) => a.trim()).filter(Boolean);
}

export function validateRegister(register: Register): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const e of register) {
    if (seen.has(e.slug)) problems.push(`topic ${e.slug} is listed twice`);
    seen.add(e.slug);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.slug)) problems.push(`topic ${e.slug} must be lower-case words joined by hyphens`);
    const type = e.fields.topic_type;
    if (!(TOPIC_TYPES as readonly string[]).includes(type ?? "")) problems.push(`topic ${e.slug}: topic_type must be one of ${TOPIC_TYPES.join(", ")}`);
    if (type === "project" && !e.fields.hub) problems.push(`topic ${e.slug}: a project topic needs a hub`);
    const status = e.fields.status ?? "live";
    if (!(TOPIC_STATUSES as readonly string[]).includes(status)) problems.push(`topic ${e.slug}: status must be one of ${TOPIC_STATUSES.join(", ")}`);
    if (!e.fields.description) problems.push(`topic ${e.slug}: description is missing`);
  }
  return problems;
}
