import fs from "node:fs";
import { CATALOGUE_HEADER, writeCatalogue } from "../core/catalogue.js";
import { parseNote } from "../core/frontmatter.js";
import { readStoreConfig, type Paths } from "../core/paths.js";
import { listNotes } from "../core/store.js";

const STOPWORDS = new Set(
  "a an and are as at be but by can did do does for from had has have how i if in is it its me my of on or our so than that the their then there these they this to us was we were what when where which who why will with you your about after again also any been before could into just more not now only other should some such than them those very would many much get got ever up down out off over".split(" "),
);

const KIND_WORDS: Record<string, string> = {
  decision: "decision", decisions: "decision", decide: "decision", decided: "decision",
  lesson: "lesson", lessons: "lesson", learned: "lesson", learnt: "lesson",
  todo: "todo", todos: "todo", task: "todo", tasks: "todo",
  research: "research", researched: "research",
  project: "project", projects: "project",
  person: "person", people: "person",
  session: "session", sessions: "session",
};

const WEIGHT = { title: 3, cue: 2, summary: 1 };
const KIND_BONUS = 2;

export const MAX_HITS = 5;

export interface CatalogueRow {
  id: string;
  rel: string;
  title: string;
  summary: string;
  cues: string[];
  kind: string;
  area: string;
  status: string;
  updated: string;
}

export function parseCatalogue(text: string): CatalogueRow[] {
  const rows: CatalogueRow[] = [];
  for (const line of text.split("\n")) {
    if (line === "" || line.startsWith("#")) continue;
    const head = /^(\S+) (\S+) (.*)$/.exec(line);
    if (!head) continue;
    const fields = head[3].split(" | ");
    if (fields.length < 5) continue;
    const [updated, status, area, kind] = [fields.pop()!, fields.pop()!, fields.pop()!, fields.pop()!];
    const cues = fields.length > 2 && fields[fields.length - 1].startsWith("cues: ") ? fields.pop()!.slice(6).split("; ") : [];
    const [title, ...rest] = fields;
    rows.push({ id: head[1], rel: head[2], title, summary: rest.join(" | "), cues, kind, area, status, updated });
  }
  return rows;
}

function stem(word: string): string {
  if (word.length <= 3) return word;
  let w = word.replace(/ies$/, "y");
  for (const suffix of ["ing", "ed", "es", "s"]) {
    if (!w.endsWith(suffix) || w.length - suffix.length < 3) continue;
    if (suffix === "s" && w.endsWith("ss")) break;
    w = w.slice(0, -suffix.length);
    break;
  }
  return w.length > 3 ? w.replace(/e$/, "") : w;
}

const rawWords = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

function terms(text: string): string[] {
  return rawWords(text).filter((w) => w.length >= 2 && !STOPWORDS.has(w)).map(stem);
}

export function keywords(question: string): string[] {
  return [...new Set(terms(question))];
}

const pairs = (seq: string[]): Set<string> => new Set(seq.slice(1).map((w, i) => `${seq[i]} ${w}`));

interface Field {
  weight: number;
  words: Set<string>;
  pairs: Set<string>;
}

function field(weight: number, texts: string[]): Field {
  const seqs = texts.map(terms);
  return { weight, words: new Set(seqs.flat()), pairs: new Set(seqs.flatMap((s) => [...pairs(s)])) };
}

function score(words: string[], phrase: string[], row: CatalogueRow): number {
  const fields = [field(WEIGHT.title, [row.title]), field(WEIGHT.cue, row.cues), field(WEIGHT.summary, [row.summary])];
  let total = 0;
  for (const f of fields) {
    for (const w of words) if (f.words.has(w)) total += f.weight;
    for (const p of phrase) if (f.pairs.has(p)) total += f.weight;
  }
  return total;
}

function catalogueIsStale(p: Paths): boolean {
  let built: fs.Stats;
  try {
    built = fs.statSync(p.catalogue);
  } catch {
    return true;
  }
  if (!built.isFile()) return true;
  const notes = listNotes(p.store);
  if (notes.some((n) => fs.statSync(n.abs).mtimeMs > built.mtimeMs)) return true;
  const text = fs.readFileSync(p.catalogue, "utf8").split("\n");
  if (text[0] !== CATALOGUE_HEADER) return true;
  return text.filter((l) => l !== "" && !l.startsWith("#")).length !== notes.length;
}

export function loadCatalogue(p: Paths): CatalogueRow[] {
  if (catalogueIsStale(p)) writeCatalogue(p);
  return parseCatalogue(fs.readFileSync(p.catalogue, "utf8"));
}

function mark(p: Paths, row: CatalogueRow): string {
  let data: Record<string, unknown> = {};
  try {
    data = parseNote(fs.readFileSync(`${p.store}/${row.rel}`, "utf8")).data;
  } catch {
    return "";
  }
  if (row.status === "superseded") return ` [superseded by ${String(data.superseded_by ?? "an unnamed note")}]`;
  if (row.status === "archived") return ` [archived: ${String(data.archive_reason ?? "no reason recorded")}]`;
  if (row.kind === "todo" && (data.state === "done" || data.state === "dropped")) return ` [${String(data.state)}]`;
  return "";
}

export function search(p: Paths, rows: CatalogueRow[], question: string, area?: string): string[] {
  const words = keywords(question);
  const phrase = [...pairs(terms(question))];
  const raw = rawWords(question);
  const kinds = new Set(raw.map((w) => KIND_WORDS[w]).filter(Boolean));
  const preferred = area ?? readStoreConfig(p)?.areas.find((a) => raw.includes(a.toLowerCase()));
  const inArea = (row: CatalogueRow) => (preferred && row.area.split(",").includes(preferred) ? 1 : 0);
  const scored = rows
    .map((row) => ({ row, score: score(words, phrase, row) }))
    .filter((s) => s.score > 0)
    .map((s) => ({ ...s, score: s.score + (kinds.has(s.row.kind) ? KIND_BONUS : 0) }))
    .sort((a, b) => inArea(b.row) - inArea(a.row) || b.score - a.score || (a.row.updated < b.row.updated ? 1 : a.row.updated > b.row.updated ? -1 : 0) || (a.row.rel < b.row.rel ? -1 : 1));
  return scored.slice(0, MAX_HITS).map(({ row }) => `${row.id} ${row.rel} ${row.title} | ${row.summary}${mark(p, row)}`);
}
