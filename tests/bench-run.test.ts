import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { main } from "../bench/main.js";
import { loadDataset } from "../bench/dataset.js";
import { judgePrompt } from "../bench/judge-prompts.js";
import { loadInstructions } from "../bench/librarian.js";
import { historyString, readerPrompt } from "../bench/reader.js";
import { WRAPPERS } from "../bench/wrappers.js";
import { judge, model, userText } from "./bench-fake-model.js";
import { fakeApis, type FakeApis, type Handler } from "./bench-fake-server.js";

const ROOT = path.join(__dirname, "..");
const FIXTURE = path.join(__dirname, "fixtures", "bench", "dataset.json");
const KEYS = { ANTHROPIC_API_KEY: "test-anthropic-key-0001", OPENAI_API_KEY: "test-openai-key-0002" };

const inflate = { on: false };
const pricey: Handler = (r, n) => {
  const reply = model(r, n);
  if (inflate.on) {
    const usage = (reply.json as { usage: Record<string, number> }).usage;
    usage.input_tokens = 20_000;
    usage.output_tokens = 3_000;
  }
  return reply;
};

vi.setConfig({ testTimeout: 120_000 });
let tmp: string;
let fake: FakeApis | undefined;
let out: string;
let ownTmp: string;
let ownFake: FakeApis | undefined;
let shared: { tmp: string; fake: FakeApis; out: string } | undefined;

beforeEach(() => {
  ownTmp = fs.mkdtempSync(path.join(os.tmpdir(), "sb-bench-"));
  tmp = ownTmp;
  fake = undefined;
  out = "";
  inflate.on = false;
});
afterEach(async () => {
  await ownFake?.close();
  ownFake = undefined;
  fs.rmSync(ownTmp, { recursive: true, force: true });
});
afterAll(async () => {
  await shared?.fake.close();
  if (shared) fs.rmSync(shared.tmp, { recursive: true, force: true });
});

// One complete run on the fixture, made once and read by every test that only looks at what it did.
async function useFullRun(): Promise<void> {
  if (!shared) {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sb-bench-"));
    fake = undefined;
    out = "";
    expect(await run(["superbrain", ...SRC])).toBe(0);
    shared = { tmp, fake: fake!, out };
  }
  tmp = shared.tmp;
  fake = shared.fake;
  out = shared.out;
}

async function run(args: string[], opts: { keys?: Record<string, string>; anthropic?: Handler; openai?: Handler } = {}): Promise<number> {
  if (!fake) {
    fake = await fakeApis(opts.anthropic ?? pricey, opts.openai ?? judge);
    if (tmp === ownTmp) ownFake = fake;
  }
  return main(
    [...args, "--cache-dir", path.join(tmp, "cache"), "--results-dir", path.join(tmp, "results"), "--anthropic-url", fake.url, "--openai-url", fake.url, "--backoff-ms", "1"],
    { env: { PATH: process.env.PATH, ...(opts.keys ?? KEYS) }, root: ROOT, out: (t) => (out += t), err: (t) => (out += t) },
  );
}

const results = (): { file: string; json: any } => {
  const dir = path.join(tmp, "results");
  const file = fs.readdirSync(dir).find((f) => f.endsWith(".json"))!;
  return { file, json: JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) };
};

const SRC = ["--source", FIXTURE, "--accept-counts", "--lanes", "2"];

describe("fetch", () => {
  it("copies the data into the cache and says whether the counts were checked", async () => {
    expect(await run(["fetch", ...SRC])).toBe(0);
    expect(fs.existsSync(path.join(tmp, "cache", "data", "s.json"))).toBe(true);
    expect(out).toMatch(/7 questions/);
    expect(out).toMatch(/counts were not checked/);
  });

  it("stops on counts that differ from the reported ones unless told to accept them", async () => {
    expect(await run(["fetch", "--source", FIXTURE])).toBe(1);
    expect(out).toMatch(/expected 500, found 7/);
    expect(fs.existsSync(path.join(tmp, "cache", "data", "s.json"))).toBe(false);
  });
});

describe("superbrain run end to end", () => {
  it("fetches, closes the sessions once, recalls, answers, judges and writes the table and the spend", async () => {
    await useFullRun();
    const { json, file } = results();
    expect(file).toMatch(/^\d{4}-\d{2}-\d{2}-s-claude-haiku-5-5\.json$/);
    expect(fs.existsSync(path.join(tmp, "results", file.replace(/\.json$/, ".md")))).toBe(true);
    const r = json.runs.superbrain;
    expect(r.sampled).toBe(7);
    expect(r.judged).toBe(7);
    expect(r.score.perType["temporal-reasoning"]).toEqual({ n: 1, correct: 0, accuracy: 0 });
    expect(r.score.overall).toEqual({ n: 7, correct: 6, accuracy: 0.8571 });
    expect(r.stoppedByCap).toBe(false);
    expect(json.commit).toMatch(/^[0-9a-f]{40}/);
    expect(json.contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(json.model).toBe("claude-haiku-5-5");
    expect(json.judgeModel).toBe("gpt-4o-2024-08-06");
    expect(json.countsVerified).toBe(false);
    expect(json.runs.superbrain.gateRefusals).toEqual({ first: 0, dropped: 0 });
    expect(typeof r.nothingHeld).toBe("number");

    // five sessions across the seven questions' histories, each closed once
    expect(fake!.anthropic.filter((s) => userText(s).startsWith("Here is the transcript")).length).toBe(5);
    expect(fake!.openai).toHaveLength(7);
    expect(out).toMatch(/Spend by stage/);
    for (const stage of ["ingest", "recall", "answer", "judge"]) expect(out).toMatch(new RegExp(`${stage}\\s+\\d+ requests`));
    expect(out).toMatch(/\| temporal-reasoning/);
    expect(out).toMatch(/total \$\d+\.\d{4}/);
  });

  it("uses the official judge prompt for each question and the official settings", async () => {
    await useFullRun();
    const items = loadDataset(FIXTURE);
    const judged = fake!.openai.map((s) => s.body);
    for (const b of judged) expect(b).toMatchObject({ model: "gpt-4o-2024-08-06", n: 1, temperature: 0, max_tokens: 10 });
    const prompts = judged.map((b) => b.messages[0].content as string);
    const abs = items.find((i) => i.question_id.endsWith("_abs"))!;
    expect(prompts.some((p) => p.startsWith("I will give you an unanswerable question") && p.includes(`Question: ${abs.question}\n`) && p.includes(`Explanation: ${abs.answer}\n`))).toBe(true);
    const pref = items.find((i) => i.question_type === "single-session-preference")!;
    expect(prompts.some((p) => p.includes("a rubric for desired personalized response") && p.includes(`Rubric: ${pref.answer}\n`))).toBe(true);
    const temporal = items.find((i) => i.question_type === "temporal-reasoning")!;
    expect(prompts.some((p) => p.includes("off-by-one") && p.includes(`Question: ${temporal.question}\n`))).toBe(true);
    expect(judgePrompt(temporal.question_id, temporal.question_type, temporal.question, temporal.answer, "x")).toContain("off-by-one");
  });

  it("makes no request at all the second time, and reports the same figures and the same total spend", async () => {
    await useFullRun();
    const first = results().json;
    const before = fake!.seen.length;
    const firstOut = out;
    out = "";
    expect(await run(["superbrain", ...SRC])).toBe(0);
    expect(fake!.seen.length).toBe(before);
    const second = results().json;
    expect(second.runs.superbrain.score).toEqual(first.runs.superbrain.score);
    expect(second.runs.superbrain.spend.totalUsd).toBeCloseTo(first.runs.superbrain.spend.totalUsd, 10);
    expect(out).toMatch(/0 requests/);
    expect(firstOut).not.toBe(out);
  });

  it("invalidates the closes and the recalls when a word of content/ changes, but not the baselines", async () => {
    const copy = path.join(tmp, "repo");
    fs.mkdirSync(path.join(copy, "dist"), { recursive: true });
    fs.cpSync(path.join(ROOT, "content"), path.join(copy, "content"), { recursive: true });
    fs.copyFileSync(path.join(ROOT, "dist", "superbrain.mjs"), path.join(copy, "dist", "superbrain.mjs"));
    fs.copyFileSync(path.join(ROOT, "package.json"), path.join(copy, "package.json"));
    const go = (args: string[]) =>
      main([...args, "--limit", "2", "--cache-dir", path.join(tmp, "cache"), "--results-dir", path.join(tmp, "results"), "--anthropic-url", fake!.url, "--openai-url", fake!.url, "--backoff-ms", "1"], {
        env: { PATH: process.env.PATH, ...KEYS },
        root: copy,
        out: () => {},
        err: () => {},
      });
    const closes = () => fake!.anthropic.filter((s) => userText(s).startsWith("Here is the transcript")).length;
    fake = await fakeApis(model, judge);
    await go(["superbrain", ...SRC]);
    await go(["baseline-none", ...SRC]);
    const n = fake.seen.length;
    const before = closes();
    expect(before).toBeGreaterThan(0);
    fs.appendFileSync(path.join(copy, "content", "librarian", "charter.md"), "\nOne more standing rule.\n");
    await go(["baseline-none", ...SRC]);
    expect(fake.seen.length).toBe(n);
    await go(["superbrain", ...SRC]);
    expect(closes()).toBe(before * 2);
  });

  it("stops before the request that would pass the cap, says so, and keeps what it has", async () => {
    inflate.on = true;
    expect(await run(["superbrain", ...SRC, "--max-usd", "0.012"])).toBe(0);
    const r = results().json.runs.superbrain;
    expect(r.stoppedByCap).toBe(true);
    expect(r.spend.totalUsd).toBeGreaterThan(0);
    expect(r.spend.totalUsd).toBeLessThanOrEqual(0.012);
    expect(out).toMatch(/stopped before passing the cap/);
    expect(r.judged).toBeLessThan(7);
    const sent = fake!.seen.length;
    inflate.on = false;
    out = "";
    expect(await run(["superbrain", ...SRC, "--max-usd", "5"])).toBe(0);
    expect(fake!.seen.length).toBeGreaterThan(sent);
    expect(results().json.runs.superbrain.judged).toBe(7);
    expect(results().json.runs.superbrain.stoppedByCap).toBe(false);
  });

  it("draws a sample of the size asked, spread across the types", async () => {
    await run(["superbrain", ...SRC, "--limit", "3"]);
    const r = results().json.runs.superbrain;
    expect(r.sampled).toBe(3);
    expect(r.questions).toHaveLength(3);
    expect(new Set(r.questions.map((q: { type: string }) => q.type)).size).toBe(3);
  });
});

describe("what the model is sent", () => {
  const matches = (template: string, text: string): string[] => {
    const pattern = template.split(/<<\w+>>/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("([\\s\\S]*?)");
    const m = new RegExp(`^${pattern}$`).exec(text);
    expect(m, `the message is not the wrapper with data filled in:\n${text.slice(0, 300)}`).not.toBeNull();
    return m!.slice(1);
  };

  it("is only text from content/ and the runner's wrappers, with the store and the tool pointed at the lane", async () => {
    await useFullRun();
    const items = loadDataset(FIXTURE);
    const lanes = [0, 1].map((i) => {
      const home = path.join(tmp, "cache", "work", `lane-${i}`, "home");
      return loadInstructions({ content: path.join(ROOT, "content"), store: path.join(home, "brain"), bin: path.join(ROOT, "dist", "superbrain.mjs"), home, folders: ["sessions"] });
    });
    const allowed = new Set(lanes.flatMap((l) => [l.charter, l.closeSkill, l.recallSkill, l.readme("sessions")]));
    const transcripts = new Set(items.flatMap((i) => i.haystack_sessions.map((t) => t.map((x) => `${x.role}: ${x.content.trim()}`).join("\n\n"))));
    const questions = new Set(items.map((i) => i.question));
    const seen = { ingest: 0, recall: 0, answer: 0 };

    for (const s of fake!.anthropic) {
      for (const b of s.body.system ?? []) expect(allowed.has(b.text)).toBe(true);
      expect(s.body.tools === undefined || JSON.stringify(s.body.tools) === JSON.stringify(WRAPPERS.tools)).toBe(true);
      const text = userText(s);
      if (text.startsWith("Here is the transcript")) {
        seen.ingest++;
        expect(s.body.system).toHaveLength(3);
        const [id, iso, raw, transcript] = matches(WRAPPERS.ingest, text);
        expect(items.some((i) => i.haystack_session_ids.includes(id))).toBe(true);
        expect(raw.startsWith(iso.replace(/-/g, "/"))).toBe(true);
        expect(transcripts.has(transcript)).toBe(true);
      } else if (text.startsWith("Here is a recall brief")) {
        seen.recall++;
        expect(s.body.system).toHaveLength(2);
        const [question, lines, catalogue] = matches(WRAPPERS.recall, text);
        expect(questions.has(question)).toBe(true);
        expect(Number(lines)).toBe(catalogue.split("\n").length);
        for (const line of catalogue.split("\n")) expect(line).toMatch(/^(# Catalogue: |m-\d+ \S+ )/);
      } else if (text.startsWith("Question date:")) {
        seen.answer++;
        expect(s.body.system).toBeUndefined();
        const [date, question] = matches(WRAPPERS.answer, text);
        expect(questions.has(question)).toBe(true);
        expect(items.some((i) => i.question_date === date)).toBe(true);
      }
    }
    expect(seen.ingest).toBe(5);
    expect(seen.recall).toBeGreaterThanOrEqual(7);
    expect(seen.answer).toBe(7);
  });

  it("never lets a key into a file or the printed output", async () => {
    await useFullRun();
    const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    const files = walk(tmp);
    expect(files.length).toBeGreaterThan(20);
    for (const f of files) {
      const text = fs.readFileSync(f, "utf8");
      expect(text, f).not.toContain(KEYS.ANTHROPIC_API_KEY);
      expect(text, f).not.toContain(KEYS.OPENAI_API_KEY);
    }
    expect(shared!.out).not.toContain(KEYS.ANTHROPIC_API_KEY);
    expect(shared!.out).not.toContain(KEYS.OPENAI_API_KEY);
  });

  it("needs both keys in the environment and says which is missing before it does any work", async () => {
    expect(await run(["superbrain", ...SRC], { keys: { ANTHROPIC_API_KEY: "k" } })).toBe(1);
    expect(out).toMatch(/OPENAI_API_KEY/);
    expect(fake!.seen).toHaveLength(0);
  });
});

describe("baselines", () => {
  it("send the whole history in the official format, or none, then judge, into the same results file", async () => {
    await run(["superbrain", ...SRC, "--limit", "2"]);
    out = "";
    expect(await run(["baseline-full", ...SRC])).toBe(0);
    expect(await run(["baseline-none", ...SRC])).toBe(0);
    const items = loadDataset(FIXTURE);
    const sent = fake!.anthropic.map((s) => userText(s)).filter((t) => t.startsWith("I will give you several history chats"));
    expect(sent).toHaveLength(14);
    for (const i of items) {
      expect(sent).toContain(readerPrompt(historyString(i), i, "cot"));
      expect(sent).toContain(readerPrompt("", i, "cot"));
    }
    const { json } = results();
    expect(Object.keys(json.runs).sort()).toEqual(["baseline-full", "baseline-none", "superbrain"]);
    expect(json.runs["baseline-full"].judged).toBe(7);
    expect(out).toMatch(/baseline-full/);
    const full = fake!.anthropic.find((s) => userText(s).includes("### Session 1:"))!;
    expect(full.body.max_tokens).toBe(800);
    expect(full.body.system).toBeUndefined();
  });

  it("can use the direct prompt instead", async () => {
    await run(["baseline-none", ...SRC, "--reader-prompt", "direct"]);
    const t = userText(fake!.anthropic[0]);
    expect(t).toMatch(/Answer:$/);
  });
});

describe("dry run", () => {
  it("counts the requests and projects a cost without calling anything or needing a key", async () => {
    expect(await run(["superbrain", ...SRC, "--dry-run"], { keys: {} })).toBe(0);
    expect(fake!.seen).toHaveLength(0);
    expect(out).toMatch(/Dry run/);
    expect(out).toMatch(/ingest\s+6 requests/);
    expect(out).toMatch(/judge\s+7 requests/);
    expect(out).toMatch(/projected total \$\d+\.\d{2}/);
    expect(fs.existsSync(path.join(tmp, "results"))).toBe(false);
  });

  it("projects the whole S variant from its known sizes when the data is not downloaded", async () => {
    expect(await run(["baseline-full", "--dry-run"], { keys: {} })).toBe(0);
    expect(out).toMatch(/500 questions/);
    expect(out).toMatch(/assumed/);
  });
});
