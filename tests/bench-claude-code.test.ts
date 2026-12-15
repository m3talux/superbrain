import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { main } from "../bench/main.js";
import { historyString, readerPrompt } from "../bench/reader.js";
import { loadDataset } from "../bench/dataset.js";
import { WRAPPERS } from "../bench/wrappers.js";
import { invocations, setStandIn, writeStandIn, type Invocation } from "./bench-standin-claude.js";

vi.setConfig({ testTimeout: 120_000 });

const ROOT = path.join(__dirname, "..");
const FIXTURE = path.join(__dirname, "fixtures", "bench", "dataset.json");
const DIST = path.join(ROOT, "dist", "superbrain.mjs");
const SRC = ["--source", FIXTURE, "--accept-counts", "--lanes", "2"];
const SECRETS = { ANTHROPIC_API_KEY: "test-anthropic-key-0001", OPENAI_API_KEY: "test-openai-key-0002", CLAUDE_CODE_OAUTH_TOKEN: "test-oauth-0003" };

let tmp: string;
let out: string;
let bin: string;
let standIn: string;
let ownTmp: string;
let shared: { tmp: string; standIn: string; out: string } | undefined;

beforeEach(() => {
  ownTmp = fs.mkdtempSync(path.join(os.tmpdir(), "sb-bench-cc-"));
  tmp = ownTmp;
  standIn = path.join(tmp, "stand-in");
  bin = writeStandIn(standIn, { dist: DIST });
  out = "";
});
afterEach(() => fs.rmSync(ownTmp, { recursive: true, force: true }));
afterAll(() => {
  if (shared) fs.rmSync(shared.tmp, { recursive: true, force: true });
});

async function run(args: string[], env: NodeJS.ProcessEnv = {}): Promise<number> {
  return main([...args, "--claude-bin", bin, "--cache-dir", path.join(tmp, "cache"), "--results-dir", path.join(tmp, "results")], {
    env: { PATH: process.env.PATH, HOME: path.join(tmp, "owner-home"), ...SECRETS, ...env },
    root: ROOT,
    out: (t) => (out += t),
    err: (t) => (out += t),
  });
}

const results = (): any => {
  const dir = path.join(tmp, "results");
  const file = fs.readdirSync(dir).find((f) => f.endsWith(".json"))!;
  return JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
};

const kindOf = (i: Invocation): string => {
  if (i.prompt.startsWith("Here is the transcript") || i.prompt.startsWith("Here are the transcripts")) return "ingest";
  if (i.prompt.startsWith("Today is")) return i.hasProject ? "question" : "bare";
  if (i.prompt.startsWith("I will give you several history chats")) return "full";
  return "judge";
};

async function fullRun(): Promise<void> {
  if (!shared) {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sb-bench-cc-"));
    standIn = path.join(tmp, "stand-in");
    bin = writeStandIn(standIn, { dist: DIST });
    out = "";
    expect(await run(["superbrain", ...SRC])).toBe(0);
    shared = { tmp, standIn, out };
  }
  tmp = shared.tmp;
  standIn = shared.standIn;
  bin = path.join(standIn, "claude");
  out = shared.out;
}

describe("claude-code driver, one complete run on the fixture", () => {
  it("closes each session once, asks each question in a fresh run, judges, and prints the table with the Librarian count", async () => {
    await fullRun();
    const log = invocations(standIn);
    expect(log.filter((i) => kindOf(i) === "ingest")).toHaveLength(5);
    expect(log.filter((i) => kindOf(i) === "question")).toHaveLength(7);
    expect(log.filter((i) => kindOf(i) === "judge")).toHaveLength(7);
    expect(log).toHaveLength(19);
    const r = results();
    expect(r.driver).toBe("claude-code");
    expect(r.model).toBe("haiku");
    expect(r.judgeModel).toBe("sonnet");
    expect(r.judgeOfficial).toBe(false);
    expect(r.claudeCode).toBe("2.1.347 (Claude Code)");
    expect(r.runs.superbrain.judged).toBe(7);
    expect(r.runs.superbrain.librarianCalled).toEqual({ called: 7, of: 7 });
    expect(r.runs.superbrain.score.perType["temporal-reasoning"]).toEqual({ n: 1, correct: 0, accuracy: 0 });
    expect(r.runs.superbrain.score.overall).toEqual({ n: 7, correct: 6, accuracy: 0.8571 });
    const file = fs.readdirSync(path.join(tmp, "results")).find((f) => f.endsWith(".md"))!;
    expect(file).toMatch(/-s-claude-code-haiku\.md$/);
    expect(out).toMatch(/\| superbrain \| 7 of 7 \|/);
    expect(out).toMatch(/not the benchmark's official judge model/);
    expect(out).toMatch(/Averages per run/);
    expect(out).toMatch(/ingest\s+5 runs, per run: 1,000 tokens in/);
    expect(out).toMatch(/question\s+7 runs/);
    expect(out).toMatch(/\$0\.0100 reported/);
  });

  it("builds one command line for each kind of run, with the allow-list and no bypass", async () => {
    await fullRun();
    const log = invocations(standIn);
    const real = (p: string) => fs.realpathSync(p);
    for (const kind of ["ingest", "question", "judge"]) {
      const i = log.find((x) => kindOf(x) === kind)!;
      const a = i.args;
      expect(a).toEqual(expect.arrayContaining(["-p", "--output-format", "stream-json", "--verbose", "--no-session-persistence", "--strict-mcp-config", "--permission-prompts", "none"]));
      expect(a[a.indexOf("--setting-sources") + 1]).toBe("project,local");
      expect(a[a.indexOf("--settings") + 1]).toBe('{"autoMemoryEnabled":false}');
      expect(a[a.indexOf("--model") + 1]).toBe(kind === "judge" ? "sonnet" : "haiku");
      expect(Number(a[a.indexOf("--max-turns") + 1])).toBeGreaterThan(0);
      expect(a.slice(a.indexOf("--disallowedTools") + 1, a.indexOf("--disallowedTools") + 3)).toEqual(["WebFetch", "WebSearch"]);
      expect(a.join(" ")).not.toMatch(/dangerously|bypassPermissions|skip-permissions/);
    }
    const ingest = log.find((x) => kindOf(x) === "ingest")!;
    const allowed = ingest.args.slice(ingest.args.indexOf("--allowedTools") + 1);
    const rules = allowed.slice(0, allowed.indexOf("--add-dir") === -1 ? undefined : allowed.indexOf("--add-dir"));
    const homes = [...new Set([ingest.env.SUPERBRAIN_HOME!, real(ingest.env.SUPERBRAIN_HOME!)])];
    const expected = ["Agent", "Skill", ...homes.flatMap((h) => [`Edit(/${path.join(h, "brain")}/**)`, `Write(/${path.join(h, "brain")}/**)`, `Bash(${path.join(h, "bin", "superbrain")})`, `Bash(${path.join(h, "bin", "superbrain")} *)`])];
    expect(rules).toEqual(expected);
    expect(allowed).toContain("--add-dir");
    expect(allowed.slice(allowed.indexOf("--add-dir") + 1)).toEqual(homes);
    const question = log.find((x) => kindOf(x) === "question")!;
    expect(question.args.slice(question.args.indexOf("--allowedTools") + 1, question.args.indexOf("--allowedTools") + 1 + rules.length)).toEqual(rules);
    const judge = log.find((x) => kindOf(x) === "judge")!;
    expect(judge.args[judge.args.indexOf("--tools") + 1]).toBe("");
    expect(judge.args).not.toContain("--allowedTools");
    expect(judge.args).not.toContain("--add-dir");
  });

  it("documents every flag it passes to Claude Code", async () => {
    await fullRun();
    const docs = fs.readFileSync(path.join(ROOT, "docs", "benchmarks.md"), "utf8");
    const flags = new Set(invocations(standIn).flatMap((i) => i.args.filter((a) => a.startsWith("--"))));
    expect(flags.size).toBeGreaterThan(10);
    for (const f of flags) expect(docs, f).toContain(f);
  });

  it("runs every agent run in the project with the store of its own lane, and the judge in an empty folder", async () => {
    await fullRun();
    const log = invocations(standIn);
    for (const i of log.filter((x) => ["ingest", "question"].includes(kindOf(x)))) {
      expect(path.basename(i.cwd)).toBe("project");
      expect(i.hasProject).toBe(true);
      expect(fs.realpathSync(i.env.SUPERBRAIN_HOME!)).toBe(path.join(path.dirname(i.cwd), "home"));
      expect(i.env.SUPERBRAIN_HOME!.startsWith(path.join(tmp, "cache"))).toBe(true);
    }
    for (const i of log.filter((x) => kindOf(x) === "judge")) {
      expect(path.basename(i.cwd)).toBe("judge");
      expect(i.hasProject).toBe(false);
      expect(i.env.SUPERBRAIN_HOME).toBeUndefined();
      expect(fs.readdirSync(i.cwd)).toEqual([]);
    }
  });

  it("passes no key to Claude Code, keeps auto memory off, and keeps the owner's home as the only home it sees", async () => {
    await fullRun();
    for (const i of invocations(standIn)) {
      expect(i.env.ANTHROPIC_API_KEY).toBeUndefined();
      expect(i.env.OPENAI_API_KEY).toBeUndefined();
      expect(i.env.CLAUDE_CODE_DISABLE_AUTO_MEMORY).toBe("1");
      expect(i.env.HOME).toBe(path.join(tmp, "owner-home"));
    }
    const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    for (const f of walk(tmp).filter((x) => !x.endsWith("claude"))) {
      const text = fs.readFileSync(f, "utf8");
      for (const v of Object.values(SECRETS)) expect(text, f).not.toContain(v);
    }
    expect(out).not.toContain("test-oauth-0003");
  });

  it("hands over only a host's words: where the transcript is, its id and date, and then the question with its date", async () => {
    await fullRun();
    const log = invocations(standIn);
    const items = loadDataset(FIXTURE);
    const ingest = log.filter((x) => kindOf(x) === "ingest");
    const ids = ingest.map((i) => /Its id is (\S+) and/.exec(i.prompt)![1]).sort();
    expect(ids).toEqual(["s1", "s2", "s3", "s4", "s5"]);
    for (const i of ingest) {
      expect(i.prompt).toMatch(/^Here is the transcript of a past session, in the file \S+\/project\/transcripts\/1\.txt\. Its id is s\d and it is dated \d{4}-\d{2}-\d{2} \(\d{4}\/\d{2}\/\d{2} \(\w{3}\) \d{2}:\d{2}\)\. Have the Librarian close it\.$/);
    }
    const q = log.filter((x) => kindOf(x) === "question");
    for (const i of items) {
      expect(q.map((x) => x.prompt)).toContain(`Today is ${i.question_date}.\n${i.question}`);
    }
    for (const x of q) expect(x.prompt).not.toMatch(/memory|librarian|recall|remember|superbrain/i);
    expect(JSON.stringify([WRAPPERS.hostClose, WRAPPERS.hostQuestion])).not.toMatch(/longmemeval|benchmark/i);
  });

  it("leaves out the note the session-start hook opens for the closing run itself, and gives each question only its sessions", async () => {
    await fullRun();
    const q = invocations(standIn).filter((x) => kindOf(x) === "question");
    for (const i of q) {
      expect(i.storeNotes!.length).toBeGreaterThan(0);
      expect(i.storeNotes!.every((f) => f.startsWith("chat-"))).toBe(true);
    }
    const sizes = items3(q);
    expect(sizes).toEqual([3, 3, 3, 3, 3, 3, 3]);
  });

  it("makes no run at all the second time, with the same figures and the same total reported cost", async () => {
    await fullRun();
    const before = invocations(standIn).length;
    const first = results();
    out = "";
    expect(await run(["superbrain", ...SRC])).toBe(0);
    expect(invocations(standIn)).toHaveLength(before);
    const second = results();
    expect(second.runs.superbrain.score).toEqual(first.runs.superbrain.score);
    expect(second.runs.superbrain.spend.totalUsd).toBeCloseTo(first.runs.superbrain.spend.totalUsd, 10);
    expect(out).toMatch(/Averages per run/);
  });
});

function items3(q: Invocation[]): number[] {
  return q.map((i) => i.storeNotes!.length);
}

describe("claude-code driver, limits and safety", () => {
  it("stops before the run that would pass the session cap, says so, and continues from the cache", async () => {
    expect(await run(["superbrain", ...SRC, "--max-sessions", "4"])).toBe(0);
    expect(invocations(standIn)).toHaveLength(4);
    expect(results().runs.superbrain.stoppedByCap).toBe(true);
    expect(out).toMatch(/The run stopped early: the next run would pass the cap of 4 sessions/);
    out = "";
    expect(await run(["superbrain", ...SRC, "--max-sessions", "40"])).toBe(0);
    expect(results().runs.superbrain.judged).toBe(7);
    expect(invocations(standIn)).toHaveLength(4 + 15);
  });

  it("stops cleanly on a usage-limit reply, runs nothing after it, and resumes from the cache", async () => {
    setStandIn(standIn, { dist: DIST, limitAtRun: 3 });
    expect(await run(["superbrain", ...SRC, "--lanes", "1"])).toBe(0);
    expect(invocations(standIn)).toHaveLength(3);
    expect(out).toMatch(/usage or rate limit/);
    expect(results().runs.superbrain.stoppedByCap).toBe(true);
    setStandIn(standIn, { dist: DIST });
    out = "";
    expect(await run(["superbrain", ...SRC, "--lanes", "1"])).toBe(0);
    expect(results().runs.superbrain.judged).toBe(7);
    expect(invocations(standIn)).toHaveLength(3 + 17);
  });

  it("lists what the allow-list refused, and carries on when the work was done anyway", async () => {
    setStandIn(standIn, { dist: DIST, denyAtRun: 1 });
    expect(await run(["superbrain", ...SRC, "--lanes", "1"])).toBe(0);
    expect(results().runs.superbrain.judged).toBe(7);
    expect(results().runs.superbrain.allowListRefusals).toEqual(['Bash {"command":"ls /"}']);
    expect(out).toMatch(/The allow-list refused 1 tool call: Bash \{"command":"ls \/"\}/);
    for (const i of invocations(standIn)) expect(i.args.join(" ")).not.toMatch(/bypass|dangerously/);
  });

  it("stops, names the tool and does not widen the list when a close could do nothing under it", async () => {
    setStandIn(standIn, { dist: DIST, denyAtRun: 1, denyWithoutNotes: true });
    expect(await run(["superbrain", ...SRC, "--lanes", "1"])).toBe(2);
    expect(out).toMatch(/the allow-list refused Bash \{"command":"ls \/"\}/);
    expect(invocations(standIn)).toHaveLength(1);
    expect(fs.existsSync(path.join(tmp, "cache", "stages", "ingest"))).toBe(false);
  });

  it("stops after the first refusal when asked to, keeping the result of the run that was refused", async () => {
    setStandIn(standIn, { dist: DIST, denyAtRun: 1 });
    expect(await run(["superbrain", ...SRC, "--lanes", "1", "--stop-on-refusal"])).toBe(2);
    expect(invocations(standIn)).toHaveLength(1);
    expect(fs.readdirSync(path.join(tmp, "cache", "stages", "ingest"))).toHaveLength(1);
  });

  it("does not count a write the pre-write check turned back as a refusal by the allow-list", async () => {
    setStandIn(standIn, { dist: DIST, refuseOnce: true });
    expect(await run(["superbrain", ...SRC, "--lanes", "1", "--stop-on-refusal"])).toBe(0);
    expect(results().runs.superbrain.allowListRefusals).toEqual([]);
    expect(results().runs.superbrain.gateRefusals.first).toBeGreaterThan(0);
  });

  it("keeps the whole output of every run beside the cache, for an audit", async () => {
    await run(["superbrain", ...SRC, "--limit", "1"]);
    const dir = path.join(tmp, "cache", "streams");
    const files = fs.readdirSync(dir);
    expect(files.length).toBeGreaterThan(2);
    expect(fs.readFileSync(path.join(dir, files[0]), "utf8")).toContain('"type":"result"');
  });

  it("adds a rule to the allow-list only when it is asked for by name", async () => {
    await run(["superbrain", ...SRC, "--limit", "1", "--allow-tool", "Bash(wc *)"]);
    const i = invocations(standIn).find((x) => kindOf(x) === "ingest")!;
    expect(i.args).toContain("Bash(wc *)");
  });

  it("counts the questions where the Librarian was not called", async () => {
    setStandIn(standIn, { dist: DIST, skipLibrarianFor: ["cat"] });
    await run(["superbrain", ...SRC]);
    expect(results().runs.superbrain.librarianCalled).toEqual({ called: 6, of: 7 });
    expect(out).toMatch(/\| superbrain \| 6 of 7 \|/);
  });

  it("can hand several transcripts to one close run, and still keeps each session's notes apart", async () => {
    expect(await run(["superbrain", ...SRC, "--ingest-batch", "2"])).toBe(0);
    const log = invocations(standIn);
    const closes = log.filter((x) => kindOf(x) === "ingest");
    expect(closes).toHaveLength(3);
    expect(closes[0].prompt).toMatch(/^Here are the transcripts of past sessions, one file each:\n- \S+1\.txt, session id s\d, dated \d{4}-\d{2}-\d{2} \(.*\)\n- \S+2\.txt, session id s\d, dated .*\nHave the Librarian close each of them\.$/);
    expect(results().runs.superbrain.judged).toBe(7);
    const q = log.filter((x) => kindOf(x) === "question");
    expect(items3(q)).toEqual([3, 3, 3, 3, 3, 3, 3]);
  });

  it("stops a run that goes past its time limit and says which", async () => {
    const slow = path.join(tmp, "slow");
    fs.mkdirSync(slow);
    const script = path.join(slow, "claude");
    fs.writeFileSync(script, `#!/bin/sh\nif [ "$1" = "--version" ]; then echo 2.1.347; exit 0; fi\nexec sleep 30\n`, { mode: 0o755 });
    bin = script;
    expect(await run(["superbrain", ...SRC, "--limit", "1", "--run-timeout-s", "1"])).toBe(1);
    expect(out).toMatch(/stopped after 1 seconds, the time limit/);
  });
});

describe("claude-code driver, baselines and the dry run", () => {
  it("runs the no-memory baseline in a project with no SuperBrain installed", async () => {
    expect(await run(["baseline-none", ...SRC])).toBe(0);
    const log = invocations(standIn);
    const asks = log.filter((x) => x.prompt.startsWith("Today is"));
    expect(asks).toHaveLength(7);
    for (const i of asks) {
      expect(i.hasProject).toBe(false);
      expect(path.basename(i.cwd)).toBe("bare");
      expect(i.env.SUPERBRAIN_HOME).toBeUndefined();
      expect(i.args).toContain("--allowedTools");
    }
    expect(results().runs["baseline-none"].judged).toBe(7);
    expect(results().runs["baseline-none"].librarianCalled).toBeUndefined();
  });

  it("runs the whole history only when the model's window holds it, and says when it does not", async () => {
    expect(await run(["baseline-full", ...SRC, "--context-tokens", "50"])).toBe(0);
    expect(invocations(standIn)).toHaveLength(0);
    expect(out).toMatch(/does not fit in the context window of haiku for 7 of 7 questions/);
    out = "";
    expect(await run(["baseline-full", ...SRC])).toBe(0);
    expect(invocations(standIn)).toHaveLength(0);
    expect(out).toMatch(/context window of haiku is not known/);
    out = "";
    expect(await run(["baseline-full", ...SRC, "--context-tokens", "1000000"])).toBe(0);
    const sent = invocations(standIn).filter((x) => x.prompt.startsWith("I will give you several history chats"));
    expect(sent).toHaveLength(7);
    const items = loadDataset(FIXTURE);
    for (const i of items) expect(sent.map((x) => x.prompt)).toContain(readerPrompt(historyString(i), i, "cot"));
    for (const x of sent) {
      expect(x.args[x.args.indexOf("--tools") + 1]).toBe("");
      expect(path.basename(x.cwd)).toBe("judge");
    }
  });

  it("says the cost and the hours are not yet measured before a smoke run, and projects from its averages after", async () => {
    expect(await run(["superbrain", ...SRC, "--dry-run"])).toBe(0);
    expect(out).toMatch(/not yet measured/);
    expect(invocations(standIn)).toHaveLength(0);
    out = "";
    await run(["superbrain", ...SRC, "--limit", "2"]);
    out = "";
    expect(await run(["superbrain", ...SRC, "--dry-run"])).toBe(0);
    expect(out).toMatch(/ingest\s+5 runs\s+about \$0\.05 reported/);
    expect(out).toMatch(/question\s+7 runs\s+about \$0\.07 reported/);
    expect(out).toMatch(/projected: 19 runs, about \$0\.19 of reported cost/);
    expect(out).not.toMatch(/not yet measured/);
  });

  it("needs no key for this driver", async () => {
    expect(await run(["superbrain", ...SRC, "--limit", "1"], { ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "" })).toBe(0);
  });
});
