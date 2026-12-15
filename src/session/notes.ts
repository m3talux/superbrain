import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../core/atomic.js";
import { parseNote, setField, stringifyNote } from "../core/frontmatter.js";
import { withLock } from "../core/lock.js";
import { readStoreConfig, type Paths } from "../core/paths.js";
import { FACTS_SECTION, MAX_NAME, MAX_SUMMARY } from "../core/schema.js";
import { listNotes } from "../core/store.js";

export const SECTIONS = ["TLDR", "Goal", FACTS_SECTION, "Struggles", "Decided and rejected", "Accepted solution", "Owed", "For later", "Refs", "Written to memory"];

const DEFAULT_LABEL = "untitled-session";
const UNTITLED = "Untitled session";

/** A session whose opening day ended at least this many hours ago is taken to be dead; a younger one may still be running beside another. */
export const LIVE_WINDOW_HOURS = 12;
const UNCLOSED_LINE = "The session ended without a close and nothing was recorded for it.";

export interface SessionNote {
  rel: string;
  abs: string;
  name: string;
  id: string;
  outcome: string;
  created: string;
  body: string;
}

const lockDir = (p: Paths) => path.join(p.machine, "locks", "sessions");
const sessionsDir = (p: Paths) => path.join(p.store, "sessions");

export function listSessions(p: Paths): SessionNote[] {
  let entries: string[];
  try {
    entries = fs.readdirSync(sessionsDir(p));
  } catch {
    return [];
  }
  const out: SessionNote[] = [];
  for (const file of entries.sort()) {
    if (!file.endsWith(".md") || file === "README.md" || file.startsWith(".")) continue;
    const abs = path.join(sessionsDir(p), file);
    const note = parseNote(fs.readFileSync(abs, "utf8"));
    if (note.data.session === undefined || note.data.session === null) continue;
    const name = file.replace(/\.md$/, "");
    out.push({
      rel: `sessions/${file}`,
      abs,
      name,
      id: String(note.data.session),
      outcome: String(note.data.outcome ?? ""),
      created: String(note.data.created ?? ""),
      body: note.body,
    });
  }
  return out;
}

export function findSession(p: Paths, id: string): SessionNote | undefined {
  return listSessions(p).find((s) => s.id === id);
}

export function nameFromLabel(label: string, suffix = ""): string {
  let slug = label
    .toLowerCase()
    .replace(/\d{4}-\d{2}-\d{2}/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  slug = slug.replace(/^m-\d+(-|$)/, "").replace(/^-+/, "");
  if (slug === "") slug = DEFAULT_LABEL;
  const room = MAX_NAME - suffix.length;
  if (slug.length > room) {
    const cut = slug.slice(0, room + 1).lastIndexOf("-");
    slug = cut > 0 ? slug.slice(0, cut) : slug.slice(0, room);
  }
  return `${slug}${suffix}`;
}

function freeName(p: Paths, label: string, ignore?: string): string {
  const taken = new Set(fs.existsSync(sessionsDir(p)) ? fs.readdirSync(sessionsDir(p)) : []);
  for (let n = 1; ; n++) {
    const name = nameFromLabel(label, n === 1 ? "" : `-${n}`);
    if (name === ignore || !taken.has(`${name}.md`)) return name;
  }
}

const cleanLabel = (label: string): string => label.replace(/\s+/g, " ").trim().slice(0, MAX_SUMMARY);

export function openSession(p: Paths, id: string, label: string | undefined, today: string): SessionNote {
  return withLock(lockDir(p), () => {
    const existing = findSession(p, id);
    if (existing) return existing;
    const summary = cleanLabel(label ?? "") || UNTITLED;
    const config = readStoreConfig(p);
    const fields: Record<string, unknown> = { summary, kind: "session" };
    if (config?.owner) fields.owner = config.owner;
    Object.assign(fields, { area: config?.areas[0] ?? "personal", status: "active", created: today, updated: today, session: id, outcome: "open" });
    const body = `# ${summary}\n\n${SECTIONS.map((s) => `## ${s}\n`).join("\n")}`;
    const name = freeName(p, label ? summary : "");
    fs.mkdirSync(sessionsDir(p), { recursive: true });
    atomicWrite(path.join(sessionsDir(p), `${name}.md`), stringifyNote(fields, body));
    return findSession(p, id)!;
  });
}

function rename(current: SessionNote, summary: string, text: string, today: string, p: Paths): void {
  text = setField(setField(text, "summary", summary), "updated", today);
  text = text.replace(/^# .*$/m, () => `# ${summary}`);
  const name = freeName(p, summary, current.name);
  const target = path.join(sessionsDir(p), `${name}.md`);
  atomicWrite(target, text);
  if (target !== current.abs) fs.rmSync(current.abs);
}

export function relabelSession(p: Paths, id: string, label: string, today: string): SessionNote {
  return withLock(lockDir(p), () => {
    const current = findSession(p, id);
    if (!current) throw new Error(`no session note for "${id}"`);
    if (current.outcome !== "open") throw new Error(`session "${id}" is already closed (outcome ${current.outcome}); a closed note is not renamed`);
    const summary = cleanLabel(label);
    if (summary === "") throw new Error("the label is empty");
    rename(current, summary, fs.readFileSync(current.abs, "utf8"), today, p);
    return findSession(p, id)!;
  });
}

function isStale(created: string, now: Date): boolean {
  const opened = Date.parse(`${created}T00:00:00Z`);
  return !Number.isNaN(opened) && now.getTime() - (opened + 24 * 3600_000) >= LIVE_WINDOW_HOURS * 3600_000;
}

function titleFromStore(p: Paths, id: string): string | undefined {
  const found: { created: string; rel: string; title: string }[] = [];
  for (const n of listNotes(p.store)) {
    if (n.rel.startsWith("sessions/")) continue;
    const note = parseNote(fs.readFileSync(n.abs, "utf8"));
    if (String(note.data.session ?? "") !== id) continue;
    const heading = /^#\s+(.+?)\s*$/m.exec(note.body);
    const title = cleanLabel(heading?.[1] ?? String(note.data.summary ?? ""));
    if (title !== "") found.push({ created: String(note.data.created ?? ""), rel: n.rel, title });
  }
  found.sort((a, b) => (a.created + a.rel < b.created + b.rel ? -1 : 1));
  return found[0]?.title;
}

export function closeStaleSessions(p: Paths, exceptId: string, today: string, now = new Date()): number {
  return withLock(lockDir(p), () => {
    const stale = listSessions(p).filter((s) => s.outcome === "open" && s.id !== exceptId && isStale(s.created, now));
    for (const s of stale) {
      let text = fs.readFileSync(s.abs, "utf8");
      text = setField(setField(text, "outcome", "ended unclosed"), "updated", today);
      text = text.replace(/^## TLDR\n/m, () => `## TLDR\n${UNCLOSED_LINE}\n`);
      text = text.replace(new RegExp(`^## ${FACTS_SECTION}\\n\\n(?=## )`, "m"), "");
      const summary = /^summary: (.*)$/m.exec(text)?.[1];
      const title = summary === UNTITLED ? titleFromStore(p, s.id) : undefined;
      if (title) rename(s, title, text, today, p);
      else atomicWrite(s.abs, text);
    }
    return stale.length;
  });
}

export function sectionContent(body: string): Map<string, string> {
  const out = new Map<string, string[]>();
  let current: string[] | null = null;
  let fenced = false;
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      current = [];
      out.set(heading[1], current);
    } else if (current) current.push(line);
  }
  return new Map([...out].map(([k, v]) => [k, v.join("\n").trim()]));
}

export function closeProblems(p: Paths, session: SessionNote): string[] {
  const problems: string[] = [];
  if (session.outcome === "open" || session.outcome === "") problems.push(`${session.rel}: the outcome is still open`);
  const sections = sectionContent(session.body);
  for (const title of SECTIONS) {
    const text = sections.get(title);
    if (text === undefined) problems.push(`${session.rel}: section ${title} is missing`);
    else if (text === "" || /^none\.?$/i.test(text)) problems.push(`${session.rel}: section ${title} is empty`);
  }
  const dailyRel = `daily/${session.created.slice(0, 10)}.md`;
  const link = `[[sessions/${session.name}]]`;
  let daily = "";
  try {
    daily = fs.readFileSync(path.join(p.store, dailyRel), "utf8");
  } catch {
    problems.push(`${dailyRel}: the day's daily does not exist, so it has no line for ${session.rel.replace(/\.md$/, "")}`);
    return problems;
  }
  if (!daily.includes(link)) problems.push(`${dailyRel}: no line for ${session.rel.replace(/\.md$/, "")}`);
  return problems;
}
