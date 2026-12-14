import fs from "node:fs";
import { parseNote } from "../core/frontmatter.js";
import type { Paths } from "../core/paths.js";
import { capitalise } from "../core/schema.js";
import { listNotes } from "../core/store.js";
import { todayUtc } from "./args.js";

export const DIGEST_CAP = 9200;
export const LINE_GUARD = 500;
const HANDLES_PER_KIND = 12;

interface Line {
  text: string;
  header: boolean;
}

interface Options {
  area?: string;
  days: number;
}

const oneLine = (v: unknown): string => String(v ?? "").replace(/\s+/g, " ").trim();
const guard = (text: string): string => (text.length > LINE_GUARD ? `${text.slice(0, LINE_GUARD - 3)}...` : text);

function sectionOpening(body: string, area: string): string {
  const lines = body.split("\n");
  const at = lines.findIndex((l) => l.trim() === `## ${capitalise(area)}`);
  if (at < 0) return "";
  for (const line of lines.slice(at + 1)) {
    if (/^#{2,}\s/.test(line)) break;
    if (line.trim() !== "") return oneLine(line);
  }
  return "";
}

function title(body: string, rel: string): string {
  const heading = /^#\s+(.+?)\s*$/m.exec(body);
  return oneLine(heading?.[1]) || rel.replace(/^.*\//, "").replace(/\.md$/, "");
}

function dayLines(p: Paths, opts: Options): string[] {
  const cutoff = new Date(Date.parse(`${todayUtc()}T00:00:00Z`) - (opts.days - 1) * 86400000).toISOString().slice(0, 10);
  const days: { date: string; text: string }[] = [];
  for (const n of listNotes(p.store)) {
    const m = /^daily\/(\d{4}-\d{2}-\d{2})\.md$/.exec(n.rel);
    if (!m || m[1] < cutoff) continue;
    const note = parseNote(fs.readFileSync(n.abs, "utf8"));
    const areas = Array.isArray(note.data.area) ? note.data.area.map(String) : [String(note.data.area ?? "")];
    if (opts.area && !areas.includes(opts.area)) continue;
    const opening = opts.area ? sectionOpening(note.body, opts.area) : "";
    const first = areas[0] ? sectionOpening(note.body, areas[0]) : "";
    const text = opening || oneLine(note.data.summary) || first;
    if (text) days.push({ date: m[1], text });
  }
  return days.sort((a, b) => (a.date < b.date ? 1 : -1)).map((d) => `- ${d.date}: ${d.text}`);
}

function handleLines(p: Paths, folder: string, opts: Options): string[] {
  const found: { when: string; rel: string; line: string }[] = [];
  for (const n of listNotes(p.store)) {
    if (!n.rel.startsWith(`${folder}/`)) continue;
    const note = parseNote(fs.readFileSync(n.abs, "utf8"));
    if (String(note.data.status ?? "active") !== "active") continue;
    if (opts.area && String(note.data.area) !== opts.area) continue;
    found.push({ when: oneLine(note.data.updated ?? note.data.created), rel: n.rel, line: `- ${title(note.body, n.rel)} - ${n.rel}` });
  }
  found.sort((a, b) => (a.when === b.when ? (a.rel < b.rel ? -1 : 1) : a.when < b.when ? 1 : -1));
  return found.slice(0, HANDLES_PER_KIND).map((f) => f.line);
}

export function buildDigest(p: Paths, opts: Options): string {
  const hasMemory = listNotes(p.store).some((n) => !n.rel.startsWith("sessions/"));
  if (!hasMemory) return "SuperBrain: memory is empty, nothing is held yet.";
  const lines: Line[] = [];
  const add = (heading: string, items: string[]) => {
    if (items.length === 0) return;
    lines.push({ text: heading, header: true }, ...items.map((text) => ({ text, header: false })));
  };
  const scope = opts.area ? `, area ${opts.area}` : "";
  add(`## Last ${opts.days} days${scope}`, dayLines(p, opts));
  add("## Recent lessons (title - path)", handleLines(p, "lessons", opts));
  add("## Recent decisions (title - path)", handleLines(p, "decisions", opts));
  const head = `# SuperBrain memory digest${scope}: pointers to recent notes, not the whole memory`;
  if (lines.length === 0) return `${head}\nNothing recent in the last ${opts.days} days, and no lessons or decisions yet.`;

  const rendered = lines.map((l) => guard(l.text));
  const total = head.length + rendered.reduce((sum, t) => sum + t.length + 1, 0) + 1;
  if (total <= DIGEST_CAP) return [head, ...rendered].join("\n");

  const reserve = "[digest clipped: 99999 more lines not shown]".length + 1;
  let used = head.length + 1;
  let count = 0;
  while (count < lines.length && used + rendered[count].length + 1 + reserve <= DIGEST_CAP) used += rendered[count++].length + 1;
  while (count > 0 && lines[count - 1].header) count--;
  const dropped = lines.slice(count).filter((l) => !l.header).length;
  return [head, ...rendered.slice(0, count), `[digest clipped: ${dropped} more lines not shown]`].join("\n");
}
