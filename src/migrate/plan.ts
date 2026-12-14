import fs from "node:fs";
import path from "node:path";
import { parseNote, stringifyNote } from "../core/frontmatter.js";
import type { Paths } from "../core/paths.js";
import { capitalise, MAX_NAME, validateNote } from "../core/schema.js";
import { FOLDER_KIND, listNotes, type KindFolder } from "../core/store.js";
import { aliasesOf, loadRegisters, type Register } from "../core/topics.js";
import { readLogs } from "./log.js";
import { hashOf, type Source, type SourceFile } from "./source.js";
import { cutAtHyphen, cutAtWord, demoteHeadings, deriveSummary, firstHeading, isoDate, rewriteLinks, slugify } from "./text.js";

export const SESSION_CONSTANT = "migration-from-superbrain-0.x";
export const GENERAL_TOPIC = "migrated-notes";
export const UNFILED_DIR = ".machine/migration/unfiled";

const KIND_OF_TYPE: Record<string, KindFolder> = {
  project: "projects",
  person: "people",
  decision: "decisions",
  lesson: "lessons",
  daily: "daily",
  session: "sessions",
};

const CONSUMED = new Set(["type", "status", "created", "updated", "project", "superbrain", "superseded_by"]);

export interface NewNote {
  fields: Record<string, unknown>;
  body: string;
}

export interface NewTopic {
  slug: string;
  type: "general" | "project";
  hub?: string;
  description: string;
  reason: string;
}

export type FateName = "migrate" | "unfiled" | "skipped" | "already";

export interface Item {
  file: SourceFile;
  legacyType: string;
  fate: FateName;
  reason?: string;
  dest?: string;
  note?: NewNote;
  rename?: string;
  collision?: string;
  changed?: string;
  oldRule?: boolean;
}

export interface Plan {
  source: Source;
  label: string;
  area: string;
  items: Item[];
  topics: NewTopic[];
}

interface Candidate {
  item: Item;
  folder: KindFolder;
  name: string;
  data: Record<string, unknown>;
  body: string;
  summary: string;
  created: string;
  updated: string;
  session: string;
  status: string;
  rawStatus: string | undefined;
  rawProject: string | undefined;
  topic: { slug: string; reason: string; projectNote: boolean } | null;
  supersededRaw: string | undefined;
  daily: boolean;
}

export interface PlanOptions {
  paths: Paths;
  source: Source;
  area: string;
  areas: string[];
  today: string;
}

const singleLine = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" && !v.includes("\n") ? v.trim() : undefined);

function mtimeDate(abs: string): string {
  return fs.statSync(abs).mtime.toISOString().slice(0, 10);
}

function sessionDate(stem: string): string | undefined {
  const m = /-(\d{9,13})$/.exec(stem);
  if (!m) return undefined;
  const n = Number(m[1]);
  const d = new Date(m[1].length > 10 ? n : n * 1000);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
}

function resolveTopic(register: Register | undefined, slug: string): string {
  if (!register) return slug;
  if (register.some((e) => e.slug === slug)) return slug;
  return register.find((e) => aliasesOf(e).includes(slug))?.slug ?? slug;
}

function statusFor(folder: KindFolder, raw: string | undefined, superseded: boolean): { status: string; archiveReason?: string } {
  const flexible = folder === "decisions" || folder === "lessons";
  if (flexible && superseded) return { status: "superseded" };
  if (flexible && raw === "archived") return { status: "archived", archiveReason: "archived in the earlier store" };
  return { status: "active" };
}

export function planMigration(opts: PlanOptions): Plan {
  const { paths, source, area, today } = opts;
  const label = source.legacy ? "superbrain-0.x" : `folder:${path.basename(source.root)}`;
  const register = loadRegisters(paths, [area]).get(area);
  const logs = readLogs(paths);
  const sameSourceLogged = logs.rows.some((r) => r.source === source.display && r.label === label);
  const hashed = new Map<string, Set<string>>();
  const unhashed = new Set<string>();
  for (const n of listNotes(paths.store)) {
    try {
      const d = parseNote(fs.readFileSync(n.abs, "utf8")).data;
      if (d.migrated_from !== label || typeof d.migrated_path !== "string") continue;
      if (typeof d.migrated_source === "string" && typeof d.migrated_hash === "string") {
        if (d.migrated_source === source.root) hashed.set(d.migrated_path, (hashed.get(d.migrated_path) ?? new Set()).add(d.migrated_hash));
      } else if (d.migrated_source === undefined && sameSourceLogged) {
        unhashed.add(d.migrated_path);
      }
    } catch {
      continue;
    }
  }
  const storedAs = (dest: string, hash: string): boolean => {
    try {
      return hashOf(fs.readFileSync(path.join(paths.store, dest))) === hash;
    } catch {
      return false;
    }
  };

  const items: Item[] = [];
  const candidates: Candidate[] = [];
  const used = new Map<string, string>();
  const unfiledOf = new Map<Item, string>();
  const take = (folder: string, name: string): boolean => used.has(`${folder}/${name}`) || fs.existsSync(path.join(paths.store, folder, `${name}.md`));

  for (const file of source.files) {
    const item: Item = { file, legacyType: "(none)", fate: "unfiled" };
    items.push(item);
    if (file.trash) {
      Object.assign(item, { fate: "skipped", legacyType: "(trash)", reason: "soft-deleted in the earlier store" });
      continue;
    }
    if (file.text === null) {
      Object.assign(item, { fate: "skipped", reason: "the file could not be read" });
      continue;
    }
    const hash = file.hash!;
    const known = hashed.get(file.rel);
    if (known?.has(hash)) {
      Object.assign(item, { fate: "already", dest: `${UNFILED_DIR}/${file.rel}` });
      continue;
    }
    if (known) item.changed = "its content differs from what an earlier run migrated from this source";
    else if (unhashed.has(file.rel)) {
      Object.assign(item, { fate: "already", dest: `${UNFILED_DIR}/${file.rel}`, oldRule: true });
      continue;
    }
    const plainDest = `${UNFILED_DIR}/${file.rel}`;
    const ext = path.posix.extname(file.rel);
    const taggedDest = `${UNFILED_DIR}/${file.rel.slice(0, file.rel.length - ext.length)}-${hash.slice(0, 8)}${ext}`;
    const copied = [plainDest, taggedDest].find((d) => storedAs(d, hash));
    if (copied) {
      Object.assign(item, { fate: "already", dest: copied });
      continue;
    }
    const unfiledDest = fs.existsSync(path.join(paths.store, plainDest)) ? taggedDest : plainDest;
    if (unfiledDest === taggedDest) item.collision = `${plainDest} is taken by a different file; copied to ${taggedDest} instead`;
    item.dest = unfiledDest;
    unfiledOf.set(item, unfiledDest);
    const note = parseNote(file.text);
    if (note.hasFrontMatter && !note.error) item.legacyType = String(note.data.type ?? "").trim().toLowerCase() || "(none)";
    if (!source.legacy) {
      item.reason = "not a SuperBrain 0.x vault, so every note is filed by judgement";
      continue;
    }
    if (note.error) {
      item.reason = `the front matter cannot be read (${note.error.split("\n")[0]})`;
      continue;
    }
    const folder = KIND_OF_TYPE[item.legacyType];
    if (!folder) {
      item.reason = item.legacyType === "(none)" ? "no type" : `type "${item.legacyType}" has no kind of the same meaning`;
      continue;
    }
    const built = buildCandidate(item, folder, note.data, note.body, { paths, register, area, take });
    if ("reason" in built) {
      item.reason = built.reason;
      continue;
    }
    candidates.push(built);
    used.set(`${built.folder}/${built.name}`, file.rel);
  }

  const keyOf = (f: SourceFile) => f.rel.replace(/\.md$/, "");
  const stems = new Map<string, string[]>();
  for (const f of source.files) if (!f.trash) stems.set(path.posix.basename(keyOf(f)), [...(stems.get(path.posix.basename(keyOf(f))) ?? []), keyOf(f)]);

  let survivors = [...candidates];
  let topics: NewTopic[] = [];
  const existing = register ?? [];
  for (;;) {
    const names = new Map(survivors.map((c) => [keyOf(c.item.file), `${c.folder}/${c.name}`]));
    const resolve = (target: string): string | undefined => {
      const t = target.replace(/\.md$/, "");
      if (names.has(t)) return names.get(t);
      const hits = stems.get(t);
      return !t.includes("/") && hits?.length === 1 ? names.get(hits[0]) : undefined;
    };
    topics = collectTopics(survivors, existing, today, label);
    const registerNow: Register = [...existing, ...topics.map((t) => ({ slug: t.slug, fields: { topic_type: t.type, status: "live" } }))];
    const failed: Candidate[] = [];
    for (const c of survivors) {
      c.item.note = render(c, opts, label, resolve);
      const text = stringifyNote(c.item.note.fields, c.item.note.body);
      const issue = validateNote({ rel: `${c.folder}/${c.name}.md`, text, areas: opts.areas, registers: new Map([[area, registerNow]]) }).find((i) => i.level === "error");
      if (issue) {
        c.item.fate = "unfiled";
        c.item.reason = `it would not pass the repository lint (${issue.message})`;
        c.item.dest = unfiledOf.get(c.item);
        c.item.note = undefined;
        c.item.rename = undefined;
        c.item.collision = undefined;
        failed.push(c);
      }
    }
    if (failed.length === 0) break;
    survivors = survivors.filter((c) => !failed.includes(c));
  }
  for (const c of survivors) {
    c.item.fate = "migrate";
    c.item.dest = `${c.folder}/${c.name}.md`;
    c.item.rename = c.item.dest === c.item.file.rel ? undefined : c.item.dest;
  }
  return { source, label, area, items, topics };
}

interface BuildCtx {
  paths: Paths;
  register: Register | undefined;
  area: string;
  take(folder: string, name: string): boolean;
}

function buildCandidate(item: Item, folder: KindFolder, data: Record<string, unknown>, body: string, ctx: BuildCtx): Candidate | { reason: string } {
  const rel = item.file.rel;
  const stem = path.posix.basename(rel, ".md");
  const daily = folder === "daily";
  const archive = folder === "projects" && (rel.startsWith("projects/_archive/") || /-\d{4}-q\d$/i.test(stem));
  const rawProject = Array.isArray(data.project) ? singleLine(data.project[0]) : singleLine(data.project);
  const projectSlug = rawProject ? slugify(rawProject) : "";

  let name: string;
  if (daily) {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(stem) ? stem : isoDate(data.created);
    if (!day) return { reason: "its day cannot be told from its name or its created date" };
    name = day;
  } else {
    let base = stem;
    if (folder === "sessions") base = slugify(firstHeading(body) ?? "") || stem.replace(/-\d{9,13}$/, "");
    name = cutAtHyphen(slugify(base)) || FOLDER_KIND[folder];
  }

  let collision: string | undefined;
  if (ctx.take(folder, name)) {
    if (daily) return { reason: `a daily for ${name} already exists` };
    const wanted = `${folder}/${name}.md`;
    const word = !archive && folder !== "projects" && projectSlug && !name.includes(projectSlug) ? projectSlug : "";
    let next = word ? cutAtHyphen(`${name}-${word}`) : "";
    for (let n = 2; !next || ctx.take(folder, next); n++) next = `${cutAtHyphen(name, MAX_NAME - String(n).length - 1)}-${n}`;
    collision = `${wanted} is taken; named ${folder}/${next}.md instead`;
    name = next;
  }
  item.collision = collision;

  const fileDate = daily ? name : /^\d{4}-\d{2}-\d{2}/.test(stem) ? stem.slice(0, 10) : sessionDate(stem);
  const created = isoDate(data.created) ?? fileDate ?? mtimeDate(item.file.abs);
  let updated = isoDate(data.updated) ?? created;
  if (updated < created) updated = created;

  const rawStatus = singleLine(data.status);
  const supersededRaw = singleLine(data.superseded_by);
  const session = folder === "sessions" ? singleLine(data.session) ?? SESSION_CONSTANT : SESSION_CONSTANT;
  const summary = cutAtWord(singleLine(data.summary) ?? deriveSummary(body) ?? stem.replace(/[-_]+/g, " "));

  let topic: Candidate["topic"] = null;
  if (folder === "projects") {
    const slug = slugify(archive ? stem.replace(/-\d{4}-q\d$/i, "") : stem) || "project";
    topic = { slug: resolveTopic(ctx.register, slug), reason: archive ? "the project this quarter's notes belong to, taken from the earlier store's file name" : "the project's own topic, made when the notes were migrated", projectNote: !archive };
  } else if (!daily) {
    if (projectSlug) topic = { slug: resolveTopic(ctx.register, projectSlug), reason: `the earlier store's project field named "${rawProject}"`, projectNote: false };
    else if (folder !== "people") topic = { slug: GENERAL_TOPIC, reason: "the earlier note named no project, so it takes the general migration topic", projectNote: false };
  }

  const status = statusFor(folder, rawStatus, supersededRaw !== undefined).status;
  return { item, folder, name, data, body, summary, created, updated, session, status, rawStatus, rawProject, topic, supersededRaw, daily };
}

function collectTopics(survivors: Candidate[], existing: Register, today: string, label: string): NewTopic[] {
  const out: NewTopic[] = [];
  for (const c of survivors) {
    const t = c.topic;
    if (!t || existing.some((e) => e.slug === t.slug) || out.some((o) => o.slug === t.slug)) continue;
    const hub = survivors.find((s) => s.topic?.slug === t.slug && s.topic.projectNote);
    const reason = `came from the migration of ${label} on ${today}, run by the user`;
    if (hub) out.push({ slug: t.slug, type: "project", hub: `projects/${hub.name}.md`, description: `The ${t.slug} project, brought in from an earlier store.`, reason });
    else if (t.slug === GENERAL_TOPIC) out.push({ slug: t.slug, type: "general", description: "Notes brought in from an earlier store that named no project of their own.", reason });
    else out.push({ slug: t.slug, type: "general", description: `Notes from an earlier store that named ${t.slug} as their project.`, reason });
  }
  return out;
}

function render(c: Candidate, opts: PlanOptions, label: string, resolve: (target: string) => string | undefined): NewNote {
  const link = (v: unknown): unknown => (typeof v === "string" ? rewriteLinks(v, resolve) : Array.isArray(v) ? v.map(link) : v);
  const flexible = c.folder === "decisions" || c.folder === "lessons";
  const fields: Record<string, unknown> = {
    summary: c.summary,
    kind: FOLDER_KIND[c.folder],
    area: c.daily ? [opts.area] : opts.area,
  };
  if (c.topic) {
    fields.topics = [c.topic.slug];
    fields.topic_reason = c.topic.reason;
  }
  fields.status = c.status;
  fields.created = c.created;
  fields.updated = c.updated;
  if (!c.daily) fields.session = c.session;
  if (c.status === "superseded" && c.supersededRaw) {
    const target = c.supersededRaw.replace(/^\[\[|\]\]$/g, "").replace(/\.md$/, "");
    fields.superseded_by = resolve(target) ? `${resolve(target)}.md` : c.supersededRaw;
  }
  if (c.status === "archived") fields.archive_reason = statusFor(c.folder, c.rawStatus, false).archiveReason;
  fields.migrated_from = label;
  fields.migrated_path = c.item.file.rel;
  fields.migrated_source = opts.source.root;
  fields.migrated_hash = c.item.file.hash;
  if (c.rawStatus !== undefined && c.rawStatus !== c.status) fields.legacy_status = c.rawStatus;
  if (c.supersededRaw !== undefined && !flexible) fields.legacy_superseded_by = c.supersededRaw;
  if (c.data.project !== undefined && (c.rawProject === undefined || slugify(c.rawProject) !== c.rawProject)) fields.legacy_project = c.data.project;
  const used = new Set(CONSUMED);
  if (c.folder === "sessions") used.add("session");
  for (const [k, v] of Object.entries(c.data)) {
    if (used.has(k)) continue;
    if (k === "summary" && singleLine(v) !== undefined) continue;
    fields[`legacy_${k}`] = link(v);
  }
  const trimmed = c.body.replace(/^\s*\n/, "");
  const body = c.daily
    ? `# ${c.name}\n\n## ${capitalise(opts.area)}\n\n${demoteHeadings(rewriteLinks(trimmed, resolve))}`
    : rewriteLinks(c.body, resolve);
  return { fields, body: body.endsWith("\n") ? body : `${body}\n` };
}
