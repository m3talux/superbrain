import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { QUESTION_TYPES } from "./score.js";

const HF = "https://huggingface.co/datasets/xiaowu0162/longmemeval-cleaned/resolve/main";

export const VARIANT_URLS: Record<string, string> = {
  s: `${HF}/longmemeval_s_cleaned.json`,
  m: `${HF}/longmemeval_m_cleaned.json`,
  oracle: `${HF}/longmemeval_oracle.json`,
};

export interface Turn {
  role: "user" | "assistant";
  content: string;
  has_answer?: boolean;
}

export interface Item {
  question_id: string;
  question_type: string;
  question: string;
  answer: string | number;
  question_date: string;
  haystack_session_ids: string[];
  haystack_dates: string[];
  haystack_sessions: Turn[][];
  answer_session_ids: string[];
}

export interface Counts {
  total: number;
  abstention: number;
  perType: Record<string, number>;
}

// WHY: the totals come from the dataset's README; the per-type counts come from a third-party report of a run, not from a
// page of the repository, which is why a mismatch stops the run until a person has looked at it.
export const EXPECTED_COUNTS: Counts = {
  total: 500,
  abstention: 30,
  perType: {
    "single-session-user": 70,
    "single-session-assistant": 56,
    "single-session-preference": 30,
    "multi-session": 133,
    "temporal-reasoning": 133,
    "knowledge-update": 78,
  },
};

const DATE = /^(\d{4})[/-](\d{2})[/-](\d{2})(?:\D+?(\d{2}):(\d{2}))?/;

export function parseDate(raw: string): { iso: string; time: string } {
  const m = DATE.exec(raw);
  if (!m) throw new Error(`the date "${raw}" is not in the form YYYY/MM/DD (Day) HH:MM that the dataset is reported to use`);
  return { iso: `${m[1]}-${m[2]}-${m[3]}`, time: m[4] ? `${m[4]}:${m[5]}` : "00:00" };
}

export function loadDataset(file: string): Item[] {
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as unknown;
  if (!Array.isArray(raw)) throw new Error(`${file} is not a JSON array of questions`);
  return raw as Item[];
}

export async function fetchDataset(source: string, dest: string): Promise<{ sha256: string; bytes: number }> {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.part`;
  const hash = crypto.createHash("sha256");
  let bytes = 0;
  const out = fs.createWriteStream(tmp);
  const write = (chunk: Uint8Array) =>
    new Promise<void>((resolve, reject) => {
      hash.update(chunk);
      bytes += chunk.length;
      out.write(chunk, (e) => (e ? reject(e) : resolve()));
    });
  try {
    if (/^https?:\/\//.test(source)) {
      const res = await fetch(source);
      if (!res.ok || !res.body) throw new Error(`downloading ${source} failed: HTTP ${res.status}`);
      for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) await write(chunk);
    } else {
      for await (const chunk of fs.createReadStream(source.replace(/^file:\/\//, ""))) await write(chunk as Buffer);
    }
    await new Promise<void>((resolve, reject) => out.end((e: Error | null | undefined) => (e ? reject(e) : resolve())));
  } catch (e) {
    out.destroy();
    fs.rmSync(tmp, { force: true });
    throw e;
  }
  fs.renameSync(tmp, dest);
  return { sha256: hash.digest("hex"), bytes };
}

function fail(item: unknown, index: number, what: string): never {
  const id = item && typeof item === "object" && typeof (item as Item).question_id === "string" ? (item as Item).question_id : `item ${index}`;
  throw new Error(`${id}: ${what}`);
}

export function verifyDataset(items: Item[], expected: Counts | null): { verified: boolean; counts: Counts } {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    for (const f of ["question_id", "question_type", "question", "question_date"] as const) {
      if (typeof item?.[f] !== "string" || item[f] === "") fail(item, index, `field ${f} is missing or not a string`);
    }
    if (item.answer === undefined || item.answer === null || !["string", "number"].includes(typeof item.answer)) fail(item, index, "field answer is missing");
    if (seen.has(item.question_id)) fail(item, index, "question_id is used twice");
    seen.add(item.question_id);
    if (!(QUESTION_TYPES as readonly string[]).includes(item.question_type)) fail(item, index, `question_type "${item.question_type}" is not one of the six types`);
    for (const f of ["haystack_session_ids", "haystack_dates", "haystack_sessions", "answer_session_ids"] as const) {
      if (!Array.isArray(item[f])) fail(item, index, `field ${f} is missing or not a list`);
    }
    const n = item.haystack_session_ids.length;
    if (item.haystack_dates.length !== n || item.haystack_sessions.length !== n) fail(item, index, "haystack_session_ids, haystack_dates and haystack_sessions are not parallel lists");
    parseDate(item.question_date);
    item.haystack_dates.forEach((d) => parseDate(d));
    for (const session of item.haystack_sessions) {
      if (!Array.isArray(session)) fail(item, index, "a haystack session is not a list of turns");
      for (const turn of session) {
        if (turn?.role !== "user" && turn?.role !== "assistant") fail(item, index, `a turn has the role ${JSON.stringify(turn?.role)}, not user or assistant`);
        if (typeof turn.content !== "string") fail(item, index, "a turn has no text content");
      }
    }
  });

  const counts: Counts = { total: items.length, abstention: items.filter((i) => i.question_id.includes("_abs")).length, perType: {} };
  for (const i of items) counts.perType[i.question_type] = (counts.perType[i.question_type] ?? 0) + 1;
  if (!expected) return { verified: false, counts };

  const problems: string[] = [];
  if (counts.total !== expected.total) problems.push(`questions: expected ${expected.total}, found ${counts.total}`);
  if (counts.abstention !== expected.abstention) problems.push(`abstention questions: expected ${expected.abstention}, found ${counts.abstention}`);
  for (const t of Object.keys(expected.perType)) {
    if ((counts.perType[t] ?? 0) !== expected.perType[t]) problems.push(`${t}: expected ${expected.perType[t]}, found ${counts.perType[t] ?? 0}`);
  }
  if (problems.length > 0) throw new Error(`the dataset does not have the counts that were reported for it:\n  ${problems.join("\n  ")}\nLook at the file, then pass --accept-counts to run on what it holds.`);
  return { verified: true, counts };
}
