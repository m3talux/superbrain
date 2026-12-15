import fs from "node:fs";
import path from "node:path";
import { parseNote } from "../src/core/frontmatter.js";
import { listNotes } from "../src/core/store.js";
import { assembleStore } from "./assemble.js";
import type { StageUsage, Tokens } from "./budget.js";
import { sha256, stableHash } from "./cache.js";
import { ccLane, runClaude, stopOnDenial, type CcLane } from "./claude.js";
import { AllowListStop } from "./budget.js";
import type { RunContext } from "./context.js";
import { parseDate, type Item } from "./dataset.js";
import { transcript, type IngestOutput } from "./ingest.js";
import { judgePrompt, JUDGE_TEMPLATES, verdict } from "./judge-prompts.js";
import { cached, finish, type JudgedItem, type RunReport } from "./pipeline.js";
import { runPool } from "./pool.js";
import { historyString, READER_TEMPLATES, readerPrompt } from "./reader.js";
import { WRAPPERS, render, wrapperHash } from "./wrappers.js";

const FLAGS = "1";

// WHY: the windows are read from the models page; an alias such as `haiku` moves with the vendor, so a window for a
// model not named here has to be given with --context-tokens.
export const CONTEXT_TOKENS: Record<string, number> = { "claude-haiku-5-5": 1_000_000 };

const CHARS_PER_TOKEN = 3;

interface SessionRef {
  key: string;
  id: string;
  dateRaw: string;
  turns: Item["haystack_sessions"][number];
}

function ccBase(rc: RunContext): Record<string, unknown> {
  return { driver: "claude-code", model: rc.settings.model, flags: FLAGS, turns: [rc.settings.maxTurnsIngest, rc.settings.maxTurnsQuestion], allow: rc.settings.extraAllow };
}

export function ccRefs(rc: RunContext, item: Item): SessionRef[] {
  return item.haystack_session_ids.map((id, i) => {
    const turns = item.haystack_sessions[i].map(({ role, content }) => ({ role, content }));
    const dateRaw = item.haystack_dates[i];
    const key = stableHash({
      ...ccBase(rc),
      stage: "ingest",
      wrappers: wrapperHash("hostClose", "hostCloseMany", "hostCloseItem"),
      batch: rc.settings.ingestBatch,
      content: rc.fingerprint.content,
      tool: rc.fingerprint.tool,
      session: { id, dateRaw, turns },
    });
    return { key, id, dateRaw, turns };
  });
}

function questionKey(rc: RunContext, item: Item, refs: SessionRef[]): string {
  return stableHash({
    ...ccBase(rc),
    stage: "question",
    wrappers: wrapperHash("hostQuestion"),
    content: rc.fingerprint.content,
    tool: rc.fingerprint.tool,
    question: item.question,
    date: item.question_date,
    sessions: refs.map((r) => r.key),
  });
}

export function setupLanes(rc: RunContext, lanes: number): void {
  for (let i = 0; i < lanes; i++) {
    const l = ccLane(rc, i);
    for (const d of [l.project, l.bare, l.judge]) fs.mkdirSync(d, { recursive: true });
    const r = rc.tool.run(l.lane, ["install", "--harness", "claude-code", "--scope", "project"], "", l.project);
    if (r.status !== 0) throw new Error(`installing SuperBrain into the benchmark project failed: ${(r.stderr || r.stdout).trim().split("\n")[0]}`);
  }
}

function lanesNeeded(rc: RunContext): number {
  return rc.settings.lanes;
}

function perSession(t: Tokens, n: number): Tokens {
  const f = (v: number | undefined) => (v ?? 0) / n;
  return { requests: f(t.requests), inputTokens: f(t.inputTokens), cacheWriteTokens: f(t.cacheWriteTokens), cacheReadTokens: f(t.cacheReadTokens), outputTokens: f(t.outputTokens), seconds: f(t.seconds) };
}

function registersOf(l: CcLane): Record<string, string[]> {
  const dir = path.join(l.lane.store, ".machine", "topics");
  const out: Record<string, string[]> = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir)) if (f.endsWith(".md")) out[f.replace(/\.md$/, "")] = [fs.readFileSync(path.join(dir, f), "utf8")];
  return out;
}

async function closeBatch(rc: RunContext, laneIndex: number, refs: SessionRef[]): Promise<Map<string, IngestOutput>> {
  const found = new Map<string, IngestOutput>();
  const missing: SessionRef[] = [];
  for (const r of refs) {
    const hit = rc.cache.get<{ value: IngestOutput; usd: number; tokens: Tokens }>("ingest", r.key);
    if (hit) {
      rc.budget.addCached("ingest", hit.usd, hit.tokens);
      found.set(r.key, hit.value);
    } else {
      missing.push(r);
    }
  }
  if (missing.length === 0) return found;

  const l = ccLane(rc, laneIndex);
  rc.tool.reset(l.lane);
  const init = rc.tool.run(l.lane, ["init"]);
  if (init.status !== 0) throw new Error(`superbrain init failed: ${init.stderr.trim()}`);
  const dir = path.join(l.project, "transcripts");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const items = missing.map((r, i) => {
    const file = path.join(dir, `${i + 1}.txt`);
    fs.writeFileSync(file, transcript(r.turns));
    return { path: file, sessionId: r.id, isoDate: parseDate(r.dateRaw).iso, dateRaw: r.dateRaw };
  });
  const prompt = items.length === 1 ? render(WRAPPERS.hostClose, items[0]) : render(WRAPPERS.hostCloseMany, { items: items.map((i) => render(WRAPPERS.hostCloseItem, i)).join("\n") });
  const run = await runClaude(rc, "ingest", "ingest", l, prompt);

  const lint = rc.tool.run(l.lane, ["lint"]);
  const lintErrors = Number(/(\d+) errors?, \d+ warnings?/.exec(lint.stdout)?.[1] ?? 0);
  const registers = registersOf(l);
  const mine = new Map<string, { path: string; content: string }[]>(missing.map((r) => [r.id, []]));
  for (const n of listNotes(l.lane.store)) {
    const content = fs.readFileSync(n.abs, "utf8");
    const data = parseNote(content).data;
    const owner = String(data.session ?? "");
    if (owner === run.sessionId) continue;
    const byDate = missing.find((r) => parseDate(r.dateRaw).iso === String(data.created ?? "").slice(0, 10));
    const target = mine.has(owner) ? owner : (byDate ?? missing[0]).id;
    mine.get(target)!.push({ path: n.rel, content });
  }
  const total = [...mine.values()].reduce((n, v) => n + v.length, 0);
  if (total === 0 && run.denials.length > 0) throw new AllowListStop([...new Set(run.denials.map((d) => `${d.tool} ${JSON.stringify(d.input)}`.slice(0, 200)))]);
  const share = perSession({ ...run.tokens, seconds: run.seconds }, missing.length);
  for (const [i, r] of missing.entries()) {
    const out: IngestOutput = {
      notes: mine.get(r.id)!,
      registers,
      refusedFirst: i === 0 ? run.gateRefusals : 0,
      dropped: [],
      unparsable: false,
      lintErrors: i === 0 ? lintErrors : 0,
      usd: run.usd / missing.length,
      requests: 1 / missing.length,
      tokens: share,
    };
    rc.cache.put("ingest", r.key, { value: out, usd: out.usd, tokens: share });
    found.set(r.key, out);
  }
  return found;
}

export async function ccJudge(rc: RunContext, item: Item, hypothesis: string, laneIndex: number): Promise<boolean> {
  const prompt = judgePrompt(item.question_id, item.question_type, item.question, item.answer, hypothesis);
  const key = stableHash({ driver: "claude-code", stage: "judge", model: rc.settings.judgeModel, flags: FLAGS, templates: JUDGE_TEMPLATES, prompt: sha256(prompt) });
  const reply = await cached<string>(rc, "judge", key, async () => {
    const r = await runClaude(rc, "judge", "judge", ccLane(rc, laneIndex), prompt);
    return { value: r.text, usd: r.usd, tokens: { ...r.tokens, seconds: r.seconds } };
  });
  return verdict(reply);
}

interface AskedQuestion {
  text: string;
  librarianCalled: boolean;
  collisions: { renamed: number; dropped: number };
  sessions: { key: string; refusedFirst: number; lintErrors: number; usd: number; tokens: Tokens }[];
}

const asked = (item: Item) => render(WRAPPERS.hostQuestion, { questionDate: item.question_date, question: item.question });

export async function runCcSuperBrain(rc: RunContext, items: Item[]): Promise<RunReport> {
  setupLanes(rc, lanesNeeded(rc));
  const refsOf = new Map(items.map((i) => [i.question_id, ccRefs(rc, i)]));
  const ingests = new Map<string, IngestOutput>();

  const needed = new Map<string, SessionRef>();
  const answered: AskedQuestion[] = [];
  for (const item of items) {
    const refs = refsOf.get(item.question_id)!;
    const hit = rc.cache.get<{ value: AskedQuestion }>("question", questionKey(rc, item, refs));
    if (hit) answered.push(hit.value);
    else for (const r of refs) needed.set(r.key, r);
  }
  const carried = new Set<string>();
  for (const q of answered) {
    for (const st of q.sessions) {
      if (needed.has(st.key) || carried.has(st.key)) continue;
      carried.add(st.key);
      rc.budget.addCached("ingest", st.usd, st.tokens);
    }
  }

  const batches: SessionRef[][] = [];
  const todo = [...needed.values()];
  for (let i = 0; i < todo.length; i += rc.settings.ingestBatch) batches.push(todo.slice(i, i + rc.settings.ingestBatch));
  let reason: string | undefined;
  const closing = await runPool(batches, rc.settings.lanes, async (batch, lane) => {
    for (const [k, v] of await closeBatch(rc, lane, batch)) ingests.set(k, v);
    stopOnDenial(rc);
  });
  reason ??= closing.reason;

  const judged: JudgedItem[] = [];
  let called = 0;
  let refused = 0;
  let lintErrors = 0;
  const collisions = { renamed: 0, dropped: 0 };
  const counted = new Set<string>();
  class MissingIngest extends Error {}

  const asking = await runPool(items, rc.settings.lanes, async (item, laneIndex) => {
    const refs = refsOf.get(item.question_id)!;
    const l = ccLane(rc, laneIndex);
    const q = await cached<AskedQuestion>(rc, "question", questionKey(rc, item, refs), async () => {
      const outs = refs.map((r) => ingests.get(r.key));
      if (outs.some((o) => o === undefined)) throw new MissingIngest();
      const assembled = assembleStore(rc, laneIndex, refs.map((r, i) => ({ id: r.id, date: parseDate(r.dateRaw), out: outs[i]! })));
      const run = await runClaude(rc, "question", "question", l, asked(item));
      const sessions = refs.map((r, i) => ({ key: r.key, refusedFirst: outs[i]!.refusedFirst, lintErrors: outs[i]!.lintErrors, usd: outs[i]!.usd, tokens: outs[i]!.tokens }));
      return { value: { text: run.text, librarianCalled: run.librarianCalls > 0, collisions: assembled.collisions, sessions }, usd: run.usd, tokens: { ...run.tokens, seconds: run.seconds } };
    }).catch((e) => {
      if (e instanceof MissingIngest) return undefined;
      throw e;
    });
    if (!q) return;
    const label = await ccJudge(rc, item, q.text, laneIndex);
    judged.push({ id: item.question_id, type: item.question_type, label, hypothesis: q.text });
    if (q.librarianCalled) called++;
    collisions.renamed += q.collisions.renamed;
    collisions.dropped += q.collisions.dropped;
    for (const st of q.sessions) {
      if (counted.has(st.key)) continue;
      counted.add(st.key);
      refused += st.refusedFirst;
      lintErrors += st.lintErrors;
    }
    stopOnDenial(rc);
  });
  reason ??= asking.reason;

  return finish(rc, "superbrain", items.length, judged, closing.stopped || asking.stopped, {
    driver: "claude-code",
    stopReason: reason,
    gateRefusals: { first: refused, dropped: null },
    lintErrors,
    collisions,
    librarianCalled: { called, of: judged.length },
    allowListRefusals: [...new Set(rc.denials)],
  });
}

function fits(rc: RunContext, item: Item): boolean | null {
  const window = rc.settings.contextTokens ?? CONTEXT_TOKENS[rc.settings.model] ?? null;
  if (window === null) return null;
  const chars = readerPrompt(historyString(item), item, rc.settings.readerPrompt).length;
  return chars / CHARS_PER_TOKEN <= window * 0.9;
}

export async function runCcBaseline(rc: RunContext, mode: "full" | "none", items: Item[]): Promise<RunReport> {
  setupLanes(rc, rc.settings.lanes);
  const stage = `baseline-${mode}`;
  const notes: string[] = [];
  let todo = items;
  if (mode === "full") {
    const verdicts = items.map((i) => fits(rc, i));
    if (verdicts.some((v) => v === null)) {
      notes.push(`The whole history was not run: the context window of ${rc.settings.model} is not known here, so whether the history fits cannot be said. Give it with --context-tokens.`);
      todo = [];
    } else {
      const fitting = items.filter((_, i) => verdicts[i]);
      if (fitting.length < items.length) notes.push(`The whole history does not fit in the context window of ${rc.settings.model} for ${items.length - fitting.length} of ${items.length} questions; those were skipped.`);
      todo = fitting;
    }
  }
  const judged: JudgedItem[] = [];
  const pool = await runPool(todo, rc.settings.lanes, async (item, laneIndex) => {
    const l = ccLane(rc, laneIndex);
    const prompt = mode === "full" ? readerPrompt(historyString(item), item, rc.settings.readerPrompt) : asked(item);
    const key = stableHash({ ...ccBase(rc), stage, templates: mode === "full" ? READER_TEMPLATES : wrapperHash("hostQuestion"), mode: rc.settings.readerPrompt, prompt: sha256(prompt) });
    const text = await cached<string>(rc, stage, key, async () => {
      const r = await runClaude(rc, stage, mode === "full" ? "full" : "bare", l, prompt);
      return { value: r.text, usd: r.usd, tokens: { ...r.tokens, seconds: r.seconds } };
    });
    const label = await ccJudge(rc, item, text, laneIndex);
    judged.push({ id: item.question_id, type: item.question_type, label, hypothesis: text });
    stopOnDenial(rc);
  });
  return finish(rc, stage, items.length, judged, pool.stopped, { driver: "claude-code", stopReason: pool.reason, notes, allowListRefusals: [...new Set(rc.denials)] });
}

export interface StageAverage {
  runs: number;
  usd: number;
  seconds: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

const averagesFile = (cacheDir: string, model: string): string => path.join(cacheDir, `cc-averages-${model.replace(/[^A-Za-z0-9._-]/g, "-")}.json`);

export function saveAverages(cacheDir: string, model: string, byStage: Record<string, StageUsage>): void {
  const file = averagesFile(cacheDir, model);
  let prior: Record<string, StageAverage> = {};
  try {
    prior = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, StageAverage>;
  } catch {
    prior = {};
  }
  for (const [stage, s] of Object.entries(byStage)) {
    const runs = s.requests + s.cachedRequests;
    if (runs < 1) continue;
    prior[stage] = { runs, usd: s.usd + s.cachedUsd, seconds: s.seconds, inputTokens: s.inputTokens, outputTokens: s.outputTokens, cacheReadTokens: s.cacheReadTokens, cacheWriteTokens: s.cacheWriteTokens };
  }
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(prior, null, 2)}\n`);
}

export function readAverages(cacheDir: string, model: string): Record<string, StageAverage> | null {
  try {
    return JSON.parse(fs.readFileSync(averagesFile(cacheDir, model), "utf8")) as Record<string, StageAverage>;
  } catch {
    return null;
  }
}

export function averageLines(byStage: Record<string, StageUsage>): string[] {
  return Object.entries(byStage)
    .filter(([, s]) => s.requests + s.cachedRequests > 0)
    .map(([stage, s]) => {
      const n = s.requests + s.cachedRequests;
      const f = (v: number) => Math.round(v / n).toLocaleString("en-US");
      return `  ${stage.padEnd(14)}${String(n).padStart(5)} runs, per run: ${f(s.inputTokens)} tokens in, ${f(s.cacheWriteTokens)} cache write, ${f(s.cacheReadTokens)} cache read, ${f(s.outputTokens)} out, $${((s.usd + s.cachedUsd) / n).toFixed(4)} reported, ${(s.seconds / n).toFixed(1)} seconds`;
    });
}

export function projectCc(command: string, rc: RunContext, items: { questions: number; uniqueSessions: number }, cacheDir: string): string {
  const avg = readAverages(cacheDir, rc.settings.model);
  const q = items.questions;
  const closes = Math.ceil(items.uniqueSessions / rc.settings.ingestBatch);
  const plan: [string, number][] = command === "superbrain" ? [["ingest", closes], ["question", q], ["judge", q]] : [[command, q], ["judge", q]];
  const lines = [`Dry run of ${command} through Claude Code on ${rc.settings.model}: ${q} questions. Nothing was called.`];
  let usd = 0;
  let seconds = 0;
  let measured = true;
  for (const [stage, runs] of plan) {
    const a = avg?.[stage];
    if (!a) {
      measured = false;
      lines.push(`  ${stage.padEnd(14)}${String(runs).padStart(7)} runs  not yet measured`);
      continue;
    }
    const cost = (a.usd / a.runs) * runs;
    const secs = (a.seconds / a.runs) * runs;
    usd += cost;
    seconds += secs;
    lines.push(`  ${stage.padEnd(14)}${String(runs).padStart(7)} runs  about $${cost.toFixed(2)} reported, ${(secs / 3600).toFixed(1)} hours of run time`);
  }
  const total = plan.reduce((n, [, r]) => n + r, 0);
  lines.push(
    measured
      ? `  projected: ${total} runs, about $${usd.toFixed(2)} of reported cost, about ${(seconds / 3600 / rc.settings.lanes).toFixed(1)} hours on ${rc.settings.lanes} lanes`
      : `  projected: ${total} runs; the cost and the hours are not yet measured. Run a smoke test first (--limit 3) and this page will use its averages.`,
  );
  lines.push("  Reported cost is what Claude Code prints for each run; on a subscription it is an estimate, not a charge. Averages come from the runs already made on this model.", "");
  return lines.join("\n");
}
