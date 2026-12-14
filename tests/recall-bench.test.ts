import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { lintStore } from "../src/core/lint.js";
import { resolvePaths, type Paths } from "../src/core/paths.js";
import { loadCatalogue, search, type CatalogueRow } from "../src/session/recall.js";
import { cli } from "./cli-helpers.js";
import { sandbox, type Sandbox } from "./helpers.js";

const FIXTURES = path.join(__dirname, "fixtures", "recall");

const FLOOR_WITH_CUES = 36;
const FLOOR_WITHOUT_CUES = 30;
const FLOOR_NOTHING_HELD = 1;

interface Case {
  answer: string;
  question: string;
}

const cases: Case[] = fs
  .readFileSync(path.join(FIXTURES, "questions.tsv"), "utf8")
  .trim()
  .split("\n")
  .slice(1)
  .map((line) => {
    const [answer, question] = line.split("\t");
    return { answer, question };
  });

let sb: Sandbox;
let p: Paths;
let rows: CatalogueRow[];

beforeAll(async () => {
  sb = sandbox();
  await cli(sb, ["init"]);
  fs.cpSync(path.join(FIXTURES, "store"), sb.store, { recursive: true });
  p = resolvePaths(sb.env);
  rows = loadCatalogue(p);
});
afterAll(() => sb?.cleanup());

function landed(withRows: CatalogueRow[]): { found: number; nothingHeld: number } {
  let found = 0;
  let nothingHeld = 0;
  for (const c of cases) {
    const hits = search(p, withRows, c.question);
    if (c.answer === "none") nothingHeld += hits.length === 0 ? 1 : 0;
    else found += hits.some((h) => h.startsWith(`${c.answer} `)) ? 1 : 0;
  }
  return { found, nothingHeld };
}

describe("the keyword recall bench", () => {
  it("holds about forty well-formed invented notes, each with an answering question, and five with none", () => {
    expect(lintStore(p).errors).toBe(0);
    expect(rows.length).toBe(40);
    const answers = cases.filter((c) => c.answer !== "none").map((c) => c.answer);
    expect(new Set(answers).size).toBe(40);
    for (const a of answers) expect(rows.some((r) => r.id === a), a).toBe(true);
    expect(cases.filter((c) => c.answer === "none")).toHaveLength(5);
  });

  it("lands answers in the five lines, with and without cues, and cues lift the score", () => {
    const withCues = landed(rows);
    const withoutCues = landed(rows.map((r) => ({ ...r, cues: [] })));
    console.log(`recall bench: with cues ${withCues.found}/40, without cues ${withoutCues.found}/40, nothing held ${withCues.nothingHeld}/5`);
    expect(withCues.found).toBeGreaterThanOrEqual(FLOOR_WITH_CUES);
    expect(withoutCues.found).toBeGreaterThanOrEqual(FLOOR_WITHOUT_CUES);
    expect(withCues.found).toBeGreaterThan(withoutCues.found);
    expect(withCues.nothingHeld).toBeGreaterThanOrEqual(FLOOR_NOTHING_HELD);
  });
});
