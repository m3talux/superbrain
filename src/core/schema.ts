import { parseNote } from "./frontmatter.js";
import { aliasesOf, type Register } from "./topics.js";
import { FOLDER_KIND, isKindFolder, type KindFolder } from "./store.js";

export interface Issue {
  level: "error" | "warning";
  message: string;
}

export const STATUSES = ["active", "superseded", "archived"] as const;
export const TODO_STATES = ["open", "done", "dropped"] as const;
export const SESSION_OUTCOMES = ["open", "met", "partly met", "not met", "ended unclosed"] as const;
export const CONFIDENCES = ["confirmed", "reported", "unresolved"] as const;

export const BASE_FIELDS = ["id", "summary", "cues", "kind", "owner", "area", "topics", "topic_reason", "status", "created", "updated", "session"] as const;

const FLOATING = ["superseded_by", "archive_reason"];
const COMMON_EXTRAS = ["linked", "migrated_from", "migrated_path", "migrated_source", "migrated_hash"];

interface KindSpec {
  topics: "required" | "optional" | "none";
  session: boolean;
  cues: boolean;
  areaList: boolean;
  statuses: readonly string[];
  extras: string[];
}

const ALL_STATUSES = STATUSES;
const ACTIVE_ONLY = ["active"] as const;
const REFS = ["refs", "people"];

export const KIND_SPECS: Record<KindFolder, KindSpec> = {
  daily: { topics: "none", session: false, cues: false, areaList: true, statuses: ACTIVE_ONLY, extras: [] },
  weekly: { topics: "none", session: false, cues: false, areaList: true, statuses: ACTIVE_ONLY, extras: [] },
  monthly: { topics: "none", session: false, cues: false, areaList: true, statuses: ACTIVE_ONLY, extras: [] },
  sessions: { topics: "required", session: true, cues: true, areaList: false, statuses: ACTIVE_ONLY, extras: ["outcome", "part", "refs"] },
  decisions: { topics: "required", session: true, cues: true, areaList: false, statuses: ALL_STATUSES, extras: ["signed", "supersedes", ...REFS] },
  lessons: { topics: "required", session: true, cues: true, areaList: false, statuses: ALL_STATUSES, extras: ["supersedes", ...REFS] },
  projects: { topics: "required", session: true, cues: true, areaList: false, statuses: ACTIVE_ONLY, extras: ["project_dir", "aliases"] },
  people: { topics: "optional", session: true, cues: true, areaList: false, statuses: ACTIVE_ONLY, extras: ["aliases", "emails", "phones", "country"] },
  todos: { topics: "required", session: true, cues: true, areaList: false, statuses: ACTIVE_ONLY, extras: ["raised", "state", "due", "part", "refs"] },
  research: { topics: "required", session: true, cues: true, areaList: false, statuses: ALL_STATUSES, extras: ["confidence", ...REFS] },
};

export const MAX_SUMMARY = 200;
export const MAX_CUES = 5;
export const MAX_CUE = 80;
export const MAX_NAME = 60;
export const FLAG_LINES = 500;
export const MAX_BYTES = 100 * 1024;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export interface ValidateInput {
  rel: string;
  text: string;
  areas?: string[];
  registers?: Map<string, Register>;
  requireId?: boolean;
}

export const capitalise = (area: string): string => area.charAt(0).toUpperCase() + area.slice(1);

function checkName(folder: string, name: string, err: (m: string) => void): void {
  if (folder === "daily") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(name)) err(`name "${name}" must be <YYYY-MM-DD> in daily/`);
    return;
  }
  if (folder === "weekly") {
    if (!/^\d{4}-W\d{2}$/.test(name)) err(`name "${name}" must be <YYYY>-W<nn> in weekly/`);
    return;
  }
  if (folder === "monthly") {
    if (!/^\d{4}-\d{2}$/.test(name)) err(`name "${name}" must be <YYYY>-<MM> in monthly/`);
    return;
  }
  if (name.length > MAX_NAME) err(`name is ${name.length} characters; at most ${MAX_NAME}`);
  if (!SLUG.test(name)) err(`name "${name}" must be lower-case words joined by hyphens`);
  else if (/\d{4}-\d{2}-\d{2}/.test(name) || /^m-\d+(-|$)/.test(name)) err(`name "${name}" must not carry a date or an id`);
}

const words = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

function checkCues(value: unknown, title: string, err: (m: string) => void): void {
  if (!Array.isArray(value) || value.some((c) => typeof c !== "string")) {
    err("cues must be a list of short phrases, for example [flaky network, how long to wait]");
    return;
  }
  if (value.length > MAX_CUES) err(`cues holds ${value.length} phrases; at most ${MAX_CUES}`);
  const titleWords = new Set(words(title));
  const seen = new Set<string>();
  for (const cue of value as string[]) {
    const own = words(cue);
    if (own.length === 0) err("a cue is empty");
    else if (cue.length > MAX_CUE) err(`cue "${cue}" is ${cue.length} characters; at most ${MAX_CUE}`);
    else if (own.every((w) => titleWords.has(w))) err(`cue "${cue}" only repeats words of the title; give words a searcher would use that the title lacks`);
    const key = own.join(" ");
    if (key !== "" && seen.has(key)) err(`cue "${cue}" is given twice`);
    seen.add(key);
  }
}

function sectionHeadings(body: string): string[] {
  const out: string[] = [];
  let fenced = false;
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) fenced = !fenced;
    else if (!fenced) {
      const m = /^##\s+(.+?)\s*$/.exec(line);
      if (m) out.push(m[1]);
    }
  }
  return out;
}

export const FACTS_SECTION = "Facts";
const FACT_LINE = /^- \d{4}(?:-\d{2}(?:-\d{2})?)?(?: \("[^"]+"\))?(?:, [^:]+)?: \S/;
const EMPTY_SECTION = /^(None in the conversation\.|Not recorded: .+)$/;

function checkFacts(body: string, err: (m: string) => void): void {
  let inFacts = false;
  let fenced = false;
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^##\s+(.+?)\s*$/.exec(line);
    if (heading) inFacts = heading[1] === FACTS_SECTION;
    else if (inFacts && line.trim() !== "" && !FACT_LINE.test(line) && !EMPTY_SECTION.test(line)) {
      err(`a line in ${FACTS_SECTION} must read "- <date>: <the fact>", with the words as said and who stated it where they apply (see sessions/README.md): ${line}`);
    }
  }
}

export function validateNote(input: ValidateInput): Issue[] {
  const issues: Issue[] = [];
  const err = (message: string) => issues.push({ level: "error", message });
  const warn = (message: string) => issues.push({ level: "warning", message });

  const parts = input.rel.split("/");
  const folder = parts[0];
  if (!isKindFolder(folder)) {
    err(`"${folder}" is not one of the store's kind folders`);
    return issues;
  }
  const spec = KIND_SPECS[folder];
  if (parts.length > 2) err("notes sit directly in their kind folder; a sub-folder is not allowed");
  checkName(folder, parts[parts.length - 1].replace(/\.md$/, ""), err);

  const bytes = Buffer.byteLength(input.text, "utf8");
  if (bytes > MAX_BYTES) err(`note is ${bytes} bytes; refused past 100 KB`);
  if (input.text.split("\n").length > FLAG_LINES) warn(`note is past ${FLAG_LINES} lines; consider splitting it`);

  const note = parseNote(input.text);
  if (!note.hasFrontMatter) {
    err("front matter is missing");
    return issues;
  }
  if (note.error) {
    err(`front matter is malformed: ${note.error}`);
    return issues;
  }
  const d = note.data;
  const kind = FOLDER_KIND[folder];
  const str = (k: string) => (d[k] === undefined || d[k] === null ? "" : String(d[k]));
  const present = (k: string) => str(k) !== "";

  const required = ["summary", "kind", "area", "status", "created", "updated"];
  if (input.requireId) required.unshift("id");
  if (spec.session) required.push("session");
  for (const k of required) if (!present(k)) err(`missing field "${k}"`);

  if (present("id") && !/^m-\d+$/.test(str("id"))) err(`id "${str("id")}" must be m-<number>`);
  if (present("summary")) {
    const s = str("summary");
    if (s.includes("\n")) err("summary must be one line");
    else if (s.length > MAX_SUMMARY) err(`summary is ${s.length} characters; at most ${MAX_SUMMARY}`);
  }
  if (d.cues !== undefined) {
    if (!spec.cues) err(`a ${kind} note carries no cues`);
    else checkCues(d.cues, /^#\s+(.+?)\s*$/m.exec(note.body)?.[1] ?? "", err);
  }
  if (present("kind") && str("kind") !== kind) err(`kind must be "${kind}" in ${folder}/, found "${str("kind")}"`);

  let areaList: string[] = [];
  if (present("area")) {
    if (spec.areaList) {
      if (!Array.isArray(d.area)) err(`area must be a list in ${folder}/, for example [personal, work]`);
      else areaList = d.area.map(String);
    } else if (Array.isArray(d.area)) err(`area must be a single area in ${folder}/, not a list`);
    else areaList = [str("area")];
    if (input.areas) {
      for (const a of areaList) if (!input.areas.includes(a)) err(`unknown area "${a}"; configured areas are ${input.areas.join(", ")}`);
      const idx = areaList.map((a) => input.areas!.indexOf(a)).filter((i) => i >= 0);
      if (spec.areaList && idx.some((v, i) => i > 0 && v < idx[i - 1])) err(`areas must follow the configured order: ${input.areas.join(", ")}`);
    }
  }

  const topics = Array.isArray(d.topics) ? d.topics.map(String) : [];
  if (d.topics !== undefined && !Array.isArray(d.topics)) err("topics must be a list");
  if (spec.topics === "none") {
    if (d.topics !== undefined) err(`a ${kind} note carries no topics`);
  } else {
    const topicsDue = spec.topics === "required" && !(folder === "sessions" && ["open", "ended unclosed"].includes(str("outcome")));
    if (topicsDue && topics.length === 0) err('missing field "topics"');
    if ((folder === "todos" || folder === "projects") && topics.length > 1) err(`${kind} notes take exactly one topic`);
    if (topics.length > 0 && !present("topic_reason")) warn("topics are set without a topic_reason");
    const register = areaList.length === 1 ? input.registers?.get(areaList[0]) : undefined;
    if (register) {
      for (const t of topics) {
        const entry = register.find((e) => e.slug === t);
        if (entry) {
          if ((entry.fields.status ?? "live") === "retired") warn(`topic "${t}" is retired and takes no new notes`);
          continue;
        }
        const aliased = register.find((e) => aliasesOf(e).includes(t));
        if (aliased) err(`topic "${t}" is an alias; write its slug "${aliased.slug}"`);
        else err(`topic "${t}" is not in the ${areaList[0]} register; add it there first`);
      }
    }
  }
  if (spec.session === false && d.session !== undefined) err(`a ${kind} note carries no session`);

  if (present("status")) {
    const status = str("status");
    if (!(STATUSES as readonly string[]).includes(status)) err(`status "${status}" must be one of ${STATUSES.join(", ")}`);
    else if (!spec.statuses.includes(status)) err(`a ${kind} note is always active, not ${status}`);
    if (status === "superseded" && !present("superseded_by")) err('status "superseded" needs superseded_by');
    if (status === "archived" && !present("archive_reason")) err('status "archived" needs archive_reason');
  }
  for (const k of ["created", "updated"]) if (present(k) && !ISO_DATE.test(str(k))) err(`${k} "${str(k)}" must be an ISO date`);
  if (ISO_DATE.test(str("created")) && ISO_DATE.test(str("updated")) && str("created") > str("updated")) err("created is later than updated");

  if (present("state") && !(TODO_STATES as readonly string[]).includes(str("state"))) err(`state "${str("state")}" must be one of ${TODO_STATES.join(", ")}`);
  if (present("outcome") && !(SESSION_OUTCOMES as readonly string[]).includes(str("outcome"))) err(`outcome "${str("outcome")}" must be one of ${SESSION_OUTCOMES.join(", ")}`);
  if (present("confidence") && !(CONFIDENCES as readonly string[]).includes(str("confidence"))) err(`confidence "${str("confidence")}" must be one of ${CONFIDENCES.join(", ")}`);

  if (folder === "sessions") checkFacts(note.body, err);

  if (spec.areaList && Array.isArray(d.area) && input.areas) {
    const expected = areaList.map(capitalise);
    const found = sectionHeadings(note.body);
    if (JSON.stringify(found) !== JSON.stringify(expected)) {
      err(`section headings must be the area names in order (${expected.map((h) => `## ${h}`).join(", ")}), found ${found.length > 0 ? found.map((h) => `## ${h}`).join(", ") : "none"}`);
    }
  }

  const base = BASE_FIELDS as readonly string[];
  const order = note.keys.filter((k) => base.includes(k)).map((k) => base.indexOf(k));
  if (order.some((v, i) => i > 0 && v < order[i - 1])) err(`base fields are out of order; expected ${base.join(", ")}`);
  const lastBase = Math.max(...note.keys.map((k, i) => (base.includes(k) ? i : -1)));
  if (note.keys.some((k, i) => !base.includes(k) && !FLOATING.includes(k) && i < lastBase)) err("per-kind fields come after the base fields");

  const allowed = new Set([...spec.extras, ...COMMON_EXTRAS, ...(spec.statuses.length > 1 ? FLOATING : [])]);
  for (const k of note.keys) if (!base.includes(k) && !allowed.has(k)) warn(`unknown field "${k}" for kind ${kind}`);
  return issues;
}
