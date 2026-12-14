import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../core/atomic.js";
import { parseNote } from "../core/frontmatter.js";
import { readStoreConfig, type Paths } from "../core/paths.js";
import { FLAG_LINES } from "../core/schema.js";
import { KIND_FOLDERS, listNotes } from "../core/store.js";
import { loadRegisters } from "../core/topics.js";

export const KINDS = ["broken link", "too long", "superseded without a successor", "retired topic", "duplicate title"] as const;
export type FlagKind = (typeof KINDS)[number];

export interface Flag {
  kind: FlagKind;
  line: string;
}

export interface WeedingResult {
  flags: Flag[];
  counts: Map<FlagKind, number>;
  due: boolean;
}

const FLAG_THRESHOLD = 20;
const STALE_DAYS = 30;
const DAY_MS = 86400000;
const UNDATED_FOLDERS = new Set(["daily", "weekly", "monthly"]);

const oneLine = (v: unknown): string => String(v ?? "").replace(/\s+/g, " ").trim();

function proseOf(body: string): string {
  let fenced = false;
  const kept: string[] = [];
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) fenced = !fenced;
    else if (!fenced) kept.push(line.replace(/`[^`]*`/g, ""));
  }
  return kept.join("\n");
}

function wikiTargets(body: string): string[] {
  const out: string[] = [];
  for (const m of proseOf(body).matchAll(/\[\[([^\]]+)\]\]/g)) {
    const target = m[1].split("|")[0].split("#")[0].trim().replace(/\.md$/, "");
    if (target !== "" && !out.includes(target)) out.push(target);
  }
  return out;
}

export function weedingFile(p: Paths): string {
  return path.join(p.machine, "weeding.md");
}

export function lastPassDate(p: Paths): string | undefined {
  let text: string;
  try {
    text = fs.readFileSync(path.join(p.machine, "meta", "weeding-log.md"), "utf8");
  } catch {
    return undefined;
  }
  const dates = [...text.matchAll(/^- (\d{4}-\d{2}-\d{2}):/gm)].map((m) => m[1]);
  return dates.sort().pop();
}

export function findWeeding(p: Paths, today: string): WeedingResult {
  const notes = listNotes(p.store).map((n) => ({ ...n, text: fs.readFileSync(n.abs, "utf8") }));
  const parsed = notes.map((n) => ({ ...n, note: parseNote(n.text) }));
  const exists = (target: string): boolean => {
    if (target.includes("/")) return fs.existsSync(path.join(p.store, `${target}.md`));
    return KIND_FOLDERS.some((f) => fs.existsSync(path.join(p.store, f, `${target}.md`)));
  };
  const ids = new Set(parsed.map((n) => oneLine(n.note.data.id)).filter(Boolean));
  const areas = readStoreConfig(p)?.areas ?? [];
  const registers = loadRegisters(p, areas);
  const flags: Flag[] = [];
  const flag = (kind: FlagKind, line: string) => flags.push({ kind, line: `- ${line}` });
  const titles = new Map<string, string[]>();

  for (const n of parsed) {
    for (const target of wikiTargets(n.note.body)) {
      if (!exists(target)) flag("broken link", `${n.rel}: links to [[${target}]], which does not exist`);
    }
    const lineCount = n.text.split("\n").length;
    if (lineCount > FLAG_LINES) flag("too long", `${n.rel}: ${lineCount} lines, past ${FLAG_LINES}`);

    const data = n.note.data;
    if (oneLine(data.status) === "superseded") {
      const by = oneLine(data.superseded_by);
      const target = by.replace(/^\[\[|\]\]$/g, "").replace(/\.md$/, "");
      if (by === "") flag("superseded without a successor", `${n.rel}: superseded, with no superseded_by`);
      else if (!(/^m-\d+$/.test(target) ? ids.has(target) : exists(target))) flag("superseded without a successor", `${n.rel}: superseded_by "${by}" points at no note`);
    }
    if (oneLine(data.status) === "active" && !Array.isArray(data.area) && Array.isArray(data.topics)) {
      const register = registers.get(oneLine(data.area));
      for (const t of data.topics.map(String)) {
        if (register?.find((e) => e.slug === t)?.fields.status === "retired") flag("retired topic", `${n.rel}: topic "${t}" is retired in the ${oneLine(data.area)} register`);
      }
    }
    const folder = n.rel.split("/")[0];
    if (!UNDATED_FOLDERS.has(folder)) {
      const heading = /^#\s+(.+?)\s*$/m.exec(n.note.body);
      const key = `${folder}\n${oneLine(heading?.[1] ?? n.rel).toLowerCase()}`;
      titles.set(key, [...(titles.get(key) ?? []), n.rel]);
    }
  }
  for (const [key, rels] of titles) {
    if (rels.length > 1) flag("duplicate title", `${rels.join(", ")}: the same title "${key.split("\n")[1]}"`);
  }

  flags.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.line < b.line ? -1 : 1));
  const counts = new Map<FlagKind, number>();
  for (const f of flags) counts.set(f.kind, (counts.get(f.kind) ?? 0) + 1);

  const created = parsed.map((n) => oneLine(n.note.data.created).slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const since = lastPassDate(p) ?? created[0];
  const stale = since !== undefined && (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${since}T00:00:00Z`)) / DAY_MS > STALE_DAYS;
  return { flags, counts, due: flags.length > FLAG_THRESHOLD || (flags.length > 0 && stale) };
}

export const WEEDING_DUE_LINE = "weeding due: run job:curate for a weeding pass, listed in .machine/weeding.md";

export const plural = (n: number): string => `${n} ${n === 1 ? "flag" : "flags"}`;

export function writeWeeding(p: Paths, result: WeedingResult): void {
  const header = "# Weeding list (derived from the notes; rebuilt by `superbrain weeding`, never edit by hand)";
  const body = KINDS.filter((k) => result.counts.has(k))
    .map((k) => `\n## ${k}\n${result.flags.filter((f) => f.kind === k).map((f) => f.line).join("\n")}\n`)
    .join("");
  atomicWrite(weedingFile(p), `${header}\n\n${plural(result.flags.length)}\n${body}`);
}
