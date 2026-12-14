import { FOLDER_KIND, isKindFolder } from "./store.js";
import { parseNote } from "./frontmatter.js";

export interface Issue {
  level: "error" | "warning";
  message: string;
}

export const STATUSES = ["active", "superseded", "archived"] as const;
export const TODO_STATES = ["open", "done", "dropped"] as const;
export const SESSION_OUTCOMES = ["open", "met", "partly met", "not met", "ended unclosed"] as const;

export const BASE_FIELDS = [
  "id",
  "summary",
  "kind",
  "owner",
  "area",
  "topics",
  "topic_reason",
  "status",
  "superseded_by",
  "archive_reason",
  "created",
  "updated",
  "session",
] as const;

const COMMON_EXTRAS = ["linked", "migrated_from", "migrated_path"];

export const KIND_EXTRAS: Record<string, string[]> = {
  decision: ["signed", "supersedes", "tickets", "people", "part"],
  lesson: ["signed", "supersedes", "tickets", "people", "part"],
  research: ["confidence"],
  project: ["project_dir", "aliases"],
  person: ["emails", "phones", "country"],
  todo: ["raised", "state", "due"],
  session: ["outcome"],
  daily: [],
  weekly: [],
  monthly: [],
};

const NO_SESSION = new Set(["daily", "weekly", "monthly"]);
export const MAX_SUMMARY = 200;
export const MAX_NAME = 60;
export const FLAG_LINES = 500;
export const MAX_BYTES = 100 * 1024;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export interface ValidateInput {
  rel: string;
  text: string;
  areas?: string[];
  requireId?: boolean;
}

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
  if (parts.length > 2) err("notes sit directly in their kind folder; a sub-folder is not allowed");
  const file = parts[parts.length - 1];
  checkName(folder, file.replace(/\.md$/, ""), err);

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
  const str = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : d[k] === undefined || d[k] === null ? "" : String(d[k]));

  const present = (k: string) => d[k] !== undefined && d[k] !== null && str(k) !== "";
  const required = ["summary", "kind", "area", "topics", "status", "created", "updated"];
  if (input.requireId) required.unshift("id");
  if (!NO_SESSION.has(kind)) required.push("session");
  for (const k of required) if (!present(k) && !(k === "topics" && Array.isArray(d[k]))) err(`missing field "${k}"`);

  if (present("id") && !/^m-\d+$/.test(str("id"))) err(`id "${str("id")}" must be m-<number>`);

  if (present("summary")) {
    const s = str("summary");
    if (s.includes("\n")) err("summary must be one line");
    else if (s.length > MAX_SUMMARY) err(`summary is ${s.length} characters; at most ${MAX_SUMMARY}`);
  }
  if (present("kind") && str("kind") !== kind) err(`kind must be "${kind}" in ${folder}/, found "${str("kind")}"`);

  if (present("area")) {
    const areas = Array.isArray(d.area) ? d.area.map(String) : [str("area")];
    if (input.areas) for (const a of areas) if (!input.areas.includes(a)) err(`unknown area "${a}"; configured areas are ${input.areas.join(", ")}`);
  }
  if (d.topics !== undefined && !Array.isArray(d.topics)) err("topics must be a list");

  if (present("status")) {
    const status = str("status");
    if (!(STATUSES as readonly string[]).includes(status)) err(`status "${status}" must be one of ${STATUSES.join(", ")}`);
    if (status === "superseded" && !present("superseded_by")) err('status "superseded" needs superseded_by');
    if (status === "archived" && !present("archive_reason")) err('status "archived" needs archive_reason');
  }
  for (const k of ["created", "updated"]) if (present(k) && !ISO_DATE.test(str(k))) err(`${k} "${str(k)}" must be an ISO date`);

  if (present("state") && !(TODO_STATES as readonly string[]).includes(str("state"))) err(`state "${str("state")}" must be one of ${TODO_STATES.join(", ")}`);
  if (present("outcome") && !(SESSION_OUTCOMES as readonly string[]).includes(str("outcome"))) err(`outcome "${str("outcome")}" must be one of ${SESSION_OUTCOMES.join(", ")}`);

  const base = BASE_FIELDS as readonly string[];
  const order = note.keys.filter((k) => base.includes(k)).map((k) => base.indexOf(k));
  if (order.some((v, i) => i > 0 && v < order[i - 1])) err(`base fields are out of order; expected ${base.join(", ")}`);
  const lastBase = Math.max(...note.keys.map((k, i) => (base.includes(k) ? i : -1)));
  if (note.keys.some((k, i) => !base.includes(k) && i < lastBase)) err("per-kind fields come after the base fields");

  const allowed = new Set([...KIND_EXTRAS[kind], ...COMMON_EXTRAS]);
  for (const k of note.keys) if (!base.includes(k) && !allowed.has(k)) warn(`unknown field "${k}" for kind ${kind}`);
  return issues;
}
