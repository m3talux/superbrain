import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DiskCache, stableHash } from "../bench/cache.js";
import { loadDataset, parseDate, EXPECTED_COUNTS, verifyDataset, fetchDataset, type Item } from "../bench/dataset.js";
import { sample } from "../bench/sample.js";

const FIXTURE = path.join(__dirname, "fixtures", "bench", "dataset.json");
const FIXTURE_COUNTS = {
  total: 7,
  abstention: 1,
  perType: { "single-session-user": 2, "knowledge-update": 1, "multi-session": 1, "temporal-reasoning": 1, "single-session-assistant": 1, "single-session-preference": 1 },
};

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sb-bench-"));
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

describe("dataset", () => {
  it("loads the fixture in the dataset's shape and accepts its counts", () => {
    const items = loadDataset(FIXTURE);
    expect(items).toHaveLength(7);
    expect(verifyDataset(items, FIXTURE_COUNTS).verified).toBe(true);
  });

  it("carries the counts reported for the full set", () => {
    const sum = Object.values(EXPECTED_COUNTS.perType).reduce((a, b) => a + b, 0);
    expect(sum).toBe(500);
    expect(EXPECTED_COUNTS.total).toBe(500);
    expect(EXPECTED_COUNTS.abstention).toBe(30);
  });

  it("fails loudly when the per-type counts differ from the expected ones, naming both", () => {
    const items = loadDataset(FIXTURE);
    expect(() => verifyDataset(items, { ...FIXTURE_COUNTS, perType: { ...FIXTURE_COUNTS.perType, "multi-session": 2 } })).toThrow(/multi-session.*expected 2.*found 1/s);
  });

  it("fails loudly on an item missing a field, a turn without a role, or parallel lists of different length", () => {
    const items = loadDataset(FIXTURE);
    const bad = (mut: (i: Item) => void) => {
      const copy = structuredClone(items);
      mut(copy[0]);
      return () => verifyDataset(copy, null);
    };
    expect(bad((i) => delete (i as Partial<Item>).question_date)).toThrow(/fx-1.*question_date/);
    expect(bad((i) => ((i.haystack_sessions[0][0] as { role: string }).role = "system"))).toThrow(/role/);
    expect(bad((i) => i.haystack_dates.pop())).toThrow(/parallel/);
    expect(bad((i) => ((i as { question_type: string }).question_type = "abstention"))).toThrow(/question_type/);
  });

  it("can accept counts it was not told to expect, and says they are unverified", () => {
    expect(verifyDataset(loadDataset(FIXTURE), null).verified).toBe(false);
  });

  it("reads a session date into an ISO date and a time, and refuses a format it does not know", () => {
    expect(parseDate("2023/05/20 (Sat) 02:21")).toEqual({ iso: "2023-05-20", time: "02:21" });
    expect(() => parseDate("20 May 2023")).toThrow(/20 May 2023/);
  });

  it("copies a local file into the cache and records its hash, without a network request", async () => {
    const dest = path.join(tmp, "data.json");
    const meta = await fetchDataset(FIXTURE, dest);
    expect(fs.readFileSync(dest, "utf8")).toBe(fs.readFileSync(FIXTURE, "utf8"));
    expect(meta.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("cache", () => {
  it("returns what was stored under the same inputs and nothing under changed ones", () => {
    const c = new DiskCache(tmp);
    const k1 = stableHash({ stage: "x", a: 1, b: [1, 2] });
    expect(c.get("x", k1)).toBeUndefined();
    c.put("x", k1, { value: 42 });
    expect(c.get("x", k1)).toEqual({ value: 42 });
    expect(stableHash({ b: [1, 2], a: 1, stage: "x" })).toBe(k1);
    expect(stableHash({ stage: "x", a: 2, b: [1, 2] })).not.toBe(k1);
    expect(new DiskCache(tmp).get("x", k1)).toEqual({ value: 42 });
  });

  it("does not hand back a torn file", () => {
    const c = new DiskCache(tmp);
    const k = stableHash("k");
    fs.mkdirSync(path.join(tmp, "x"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "x", `${k}.json`), '{"value":');
    expect(c.get("x", k)).toBeUndefined();
  });
});

describe("sample", () => {
  const make = (counts: Record<string, number>, abs: Record<string, number> = {}): Item[] =>
    Object.entries(counts).flatMap(([type, n]) =>
      Array.from({ length: n }, (_, i) => ({ question_id: `${type}-${i}${i < (abs[type] ?? 0) ? "_abs" : ""}`, question_type: type }) as Item),
    );
  const types = (xs: Item[]) => Object.fromEntries([...new Set(xs.map((x) => x.question_type))].map((t) => [t, xs.filter((x) => x.question_type === t).length]));

  it("spreads the sample evenly across the types and gives the remainder to the larger ones", () => {
    const items = make({ a: 70, b: 56, c: 78, d: 133, e: 30, f: 133 });
    expect(types(sample(items, 50, 1))).toEqual({ a: 8, b: 8, c: 8, d: 9, e: 8, f: 9 });
  });

  it("lets a small type give what it has and shares the rest", () => {
    const items = make({ a: 2, b: 50, c: 50 });
    expect(types(sample(items, 12, 1))).toEqual({ a: 2, b: 5, c: 5 });
  });

  it("includes abstention items in proportion to their share of the type", () => {
    const items = make({ a: 100, b: 100 }, { a: 10, b: 0 });
    const s = sample(items, 40, 1);
    expect(s.filter((i) => i.question_id.startsWith("a-") && i.question_id.endsWith("_abs"))).toHaveLength(2);
    expect(s.filter((i) => i.question_id.startsWith("b-") && i.question_id.endsWith("_abs"))).toHaveLength(0);
  });

  it("is the same for the same seed and differs for another", () => {
    const items = make({ a: 70, b: 56, c: 78 });
    const ids = (xs: Item[]) => xs.map((x) => x.question_id);
    expect(ids(sample(items, 30, 7))).toEqual(ids(sample(items, 30, 7)));
    expect(ids(sample(items, 30, 7))).not.toEqual(ids(sample(items, 30, 8)));
  });

  it("returns everything when asked for at least as many as there are, in dataset order", () => {
    const items = make({ a: 3, b: 2 });
    expect(sample(items, 99, 1).map((i) => i.question_id)).toEqual(items.map((i) => i.question_id));
  });
});
