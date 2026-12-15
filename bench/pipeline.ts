import { assembleStore } from "./assemble.js";
import type { Tokens } from "./budget.js";
import { sha256, stableHash } from "./cache.js";
import type { RunContext } from "./context.js";
import { parseDate, type Item } from "./dataset.js";
import { ingestSession, type IngestOutput } from "./ingest.js";
import { JUDGE_MAX_TOKENS, JUDGE_TEMPERATURE, JUDGE_TEMPLATES, judgePrompt, verdict } from "./judge-prompts.js";
import { runPool } from "./pool.js";
import { recallLoop, type RecallOutput } from "./recall.js";
import { historyString, READER_TEMPLATES, readerPrompt } from "./reader.js";
import { score, type Judged, type Score } from "./score.js";
import { WRAPPERS, render, wrapperHash } from "./wrappers.js";
import type { StageUsage } from "./budget.js";

interface Entry<T> {
  value: T;
  usd: number;
  tokens: Tokens;
}

export interface Produced<T> {
  value: T;
  usd: number;
  tokens: Tokens;
}

function lookup<T>(rc: RunContext, stage: string, key: string): T | undefined {
  const hit = rc.cache.get<Entry<T>>(stage, key);
  if (!hit) return undefined;
  rc.budget.addCached(stage, hit.usd, hit.tokens);
  return hit.value;
}

export async function cached<T>(rc: RunContext, stage: string, key: string, produce: () => Promise<Produced<T>>): Promise<T> {
  const hit = lookup<T>(rc, stage, key);
  if (hit !== undefined) return hit;
  const made = await produce();
  rc.cache.put(stage, key, { value: made.value, usd: made.usd, tokens: made.tokens } satisfies Entry<T>);
  return made.value;
}

const tokensOf = (u: { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null }): Tokens => ({
  requests: 1,
  inputTokens: u.input_tokens,
  cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
  cacheReadTokens: u.cache_read_input_tokens ?? 0,
  outputTokens: u.output_tokens,
});

export interface JudgedItem extends Judged {
  hypothesis: string;
}

export async function judgeOne(rc: RunContext, item: Item, hypothesis: string): Promise<boolean> {
  const key = stableHash({ stage: "judge", model: rc.settings.judgeModel, templates: JUDGE_TEMPLATES, id: item.question_id, type: item.question_type, question: item.question, answer: item.answer, hypothesis });
  const reply = await cached<string>(rc, "judge", key, async () => {
    const r = await rc.api.openai("judge", {
      model: rc.settings.judgeModel,
      messages: [{ role: "user", content: judgePrompt(item.question_id, item.question_type, item.question, item.answer, hypothesis) }],
      n: 1,
      temperature: JUDGE_TEMPERATURE,
      max_tokens: JUDGE_MAX_TOKENS,
    });
    return { value: r.text, usd: r.usd, tokens: { requests: 1, inputTokens: r.usage.prompt_tokens, outputTokens: r.usage.completion_tokens } };
  });
  return verdict(reply);
}

export async function answerOne(rc: RunContext, item: Item, lines: string): Promise<string> {
  const key = stableHash({ stage: "answer", model: rc.settings.model, wrapper: wrapperHash("answer"), question: item.question, date: item.question_date, lines, maxTokens: rc.settings.readerMaxTokens });
  return cached<string>(rc, "answer", key, async () => {
    const r = await rc.api.claude("answer", {
      model: rc.settings.model,
      max_tokens: rc.settings.readerMaxTokens,
      messages: [{ role: "user", content: render(WRAPPERS.answer, { questionDate: item.question_date, question: item.question, lines }) }],
    });
    return { value: r.text.trim(), usd: r.usd, tokens: tokensOf(r.usage) };
  });
}

export async function baselineOne(rc: RunContext, item: Item, mode: "full" | "none"): Promise<string> {
  const stage = `baseline-${mode}`;
  const history = mode === "full" ? historyString(item) : "";
  const prompt = readerPrompt(history, item, rc.settings.readerPrompt);
  const key = stableHash({ stage, model: rc.settings.model, templates: READER_TEMPLATES, mode: rc.settings.readerPrompt, maxTokens: rc.settings.readerMaxTokens, prompt: sha256(prompt) });
  return cached<string>(rc, stage, key, async () => {
    const r = await rc.api.claude(stage, { model: rc.settings.model, max_tokens: rc.settings.readerMaxTokens, messages: [{ role: "user", content: prompt }] });
    return { value: r.text.trim(), usd: r.usd, tokens: tokensOf(r.usage) };
  });
}

export interface RunReport {
  name: string;
  sampled: number;
  judged: number;
  score: Score;
  stoppedByCap: boolean;
  questions: { id: string; type: string; label: boolean }[];
  spend: { byStage: Record<string, StageUsage>; totalUsd: number };
  gateRefusals?: { first: number; dropped: number | null };
  unparsableCloses?: number;
  lintErrors?: number;
  collisions?: { renamed: number; dropped: number };
  nothingHeld?: number;
  recallFailed?: number;
  driver?: string;
  stopReason?: string;
  librarianCalled?: { called: number; of: number };
  notes?: string[];
  allowListRefusals?: string[];
}

export function finish(rc: RunContext, name: string, sampled: number, judged: JudgedItem[], stopped: boolean, extra: Partial<RunReport> = {}): RunReport {
  const ordered = [...judged].sort((a, b) => (a.id < b.id ? -1 : 1));
  return {
    name,
    sampled,
    judged: ordered.length,
    score: score(ordered),
    stoppedByCap: stopped,
    questions: ordered.map(({ id, type, label }) => ({ id, type, label })),
    spend: { byStage: rc.budget.byStage(), totalUsd: rc.budget.total() },
    ...extra,
  };
}

export async function runBaseline(rc: RunContext, mode: "full" | "none", items: Item[]): Promise<RunReport> {
  const judged: JudgedItem[] = [];
  const pool = await runPool(items, rc.settings.lanes, async (item) => {
    const hypothesis = await baselineOne(rc, item, mode);
    const label = await judgeOne(rc, item, hypothesis);
    judged.push({ id: item.question_id, type: item.question_type, label, hypothesis });
  });
  return finish(rc, `baseline-${mode}`, items.length, judged, pool.stopped, { driver: "api", stopReason: pool.reason });
}

interface SessionRef {
  key: string;
  id: string;
  dateRaw: string;
  turns: Item["haystack_sessions"][number];
}

function sessionRefs(rc: RunContext, item: Item): SessionRef[] {
  return item.haystack_session_ids.map((id, i) => {
    const turns = item.haystack_sessions[i].map(({ role, content }) => ({ role, content }));
    const dateRaw = item.haystack_dates[i];
    const key = stableHash({
      stage: "ingest",
      model: rc.settings.model,
      wrappers: wrapperHash("ingest", "ingestRefused"),
      content: rc.fingerprint.content,
      tool: rc.fingerprint.tool,
      readmes: rc.settings.ingestReadmes,
      maxTokens: rc.settings.ingestMaxTokens,
      session: { id, dateRaw, turns },
    });
    return { key, id, dateRaw, turns };
  });
}

function recallKey(rc: RunContext, item: Item, refs: SessionRef[]): string {
  return stableHash({
    stage: "recall",
    model: rc.settings.model,
    wrappers: wrapperHash("recall", "recallLongCatalogue", "tools"),
    content: rc.fingerprint.content,
    tool: rc.fingerprint.tool,
    maxTokens: rc.settings.recallMaxTokens,
    maxTurns: rc.settings.maxRecallTurns,
    question: item.question,
    sessions: refs.map((r) => r.key),
  });
}

export async function runSuperBrain(rc: RunContext, items: Item[]): Promise<RunReport> {
  const refsOf = new Map(items.map((i) => [i.question_id, sessionRefs(rc, i)]));
  const ingests = new Map<string, IngestOutput>();

  const needed = new Map<string, SessionRef>();
  const answered: RecalledQuestion[] = [];
  for (const item of items) {
    const refs = refsOf.get(item.question_id)!;
    const hit = rc.cache.get<{ value: RecalledQuestion }>("recall", recallKey(rc, item, refs));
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
  let stopped = false;
  const closing = await runPool([...needed.values()], rc.settings.lanes, async (ref, lane) => {
    const out = await cached<IngestOutput>(rc, "ingest", ref.key, async () => {
      const made = await ingestSession(rc, lane, { id: ref.id, dateRaw: ref.dateRaw, turns: ref.turns });
      return { value: made, usd: made.usd, tokens: made.tokens };
    });
    ingests.set(ref.key, out);
  });
  stopped ||= closing.stopped;

  const judged: JudgedItem[] = [];
  let refusedFirst = 0;
  let dropped = 0;
  let unparsable = 0;
  let lintErrors = 0;
  let nothingHeld = 0;
  let recallFailed = 0;
  const collisions = { renamed: 0, dropped: 0 };
  const counted = new Set<string>();

  const asking = await runPool(items, rc.settings.lanes, async (item, lane) => {
    const refs = refsOf.get(item.question_id)!;
    const rkey = recallKey(rc, item, refs);
    const recall = await cached<RecalledQuestion>(rc, "recall", rkey, async () => {
      const outs = refs.map((r) => ingests.get(r.key));
      if (outs.some((o) => o === undefined)) throw new MissingIngest();
      const assembled = assembleStore(rc, lane, refs.map((r, i) => ({ id: r.id, date: parseDate(r.dateRaw), out: outs[i]! })));
      const made = await recallLoop(rc, lane, item.question, assembled);
      const sessions = refs.map((r, i) => ({ key: r.key, refusedFirst: outs[i]!.refusedFirst, dropped: outs[i]!.dropped.length, unparsable: outs[i]!.unparsable, lintErrors: outs[i]!.lintErrors, usd: outs[i]!.usd, tokens: outs[i]!.tokens }));
      return { value: { ...made, collisions: assembled.collisions, sessions }, usd: made.usd, tokens: made.tokens };
    }).catch((e) => {
      if (e instanceof MissingIngest) return undefined;
      throw e;
    });
    if (!recall) return;
    const hypothesis = await answerOne(rc, item, recall.lines);
    const label = await judgeOne(rc, item, hypothesis);
    judged.push({ id: item.question_id, type: item.question_type, label, hypothesis });
    if (recall.nothingHeld) nothingHeld++;
    if (recall.failed) recallFailed++;
    collisions.renamed += recall.collisions.renamed;
    collisions.dropped += recall.collisions.dropped;
    for (const st of recall.sessions) {
      if (counted.has(st.key)) continue;
      counted.add(st.key);
      refusedFirst += st.refusedFirst;
      dropped += st.dropped;
      if (st.unparsable) unparsable++;
      lintErrors += st.lintErrors;
    }
  });
  stopped ||= asking.stopped;

  return finish(rc, "superbrain", items.length, judged, stopped, {
    driver: "api",
    stopReason: closing.reason ?? asking.reason,
    gateRefusals: { first: refusedFirst, dropped },
    unparsableCloses: unparsable,
    lintErrors,
    collisions,
    nothingHeld,
    recallFailed,
  });
}

class MissingIngest extends Error {}

interface RecalledQuestion extends RecallOutput {
  collisions: { renamed: number; dropped: number };
  sessions: { key: string; refusedFirst: number; dropped: number; unparsable: boolean; lintErrors: number; usd: number; tokens: Tokens }[];
}
