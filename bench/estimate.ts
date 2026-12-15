import type { Settings } from "./context.js";
import type { Instructions } from "./librarian.js";
import type { Item } from "./dataset.js";
import { anthropicCost, openaiCost } from "./prices.js";
import { transcript } from "./ingest.js";
import { EXPECTED_COUNTS } from "./dataset.js";
import { historyString } from "./reader.js";

/*
 * WHY: a projection, not a measurement. Every figure that is not read from the data or the instructions is an assumption
 * named here and printed with the projection.
 */

export const ASSUMED = {
  charsPerToken: 3.5,
  sessionsPerQuestionS: 50,
  historyTokensS: 115_000 * 1.3,
  ingestOutputTokens: 1200,
  ingestRetryShare: 0.1,
  notesPerSession: 2,
  catalogueLineTokens: 60,
  recallTurns: 4,
  recallFreshTokensPerTurn: 1500,
  recallOutputTokensPerTurn: 300,
  answerInputTokens: 500,
  answerOutputTokens: 120,
  judgeInputTokens: 400,
  judgeOutputTokens: 10,
};

export interface Line {
  stage: string;
  requests: number;
  usd: number;
}

export interface Projection {
  lines: Line[];
  totalUsd: number;
  questions: number;
  uniqueSessions: number;
  source: string;
  assumptions: string[];
}

const tok = (chars: number): number => Math.ceil(chars / ASSUMED.charsPerToken);

interface Shape {
  questions: number;
  uniqueSessions: number;
  sessionsPerQuestion: number;
  sessionTokens: number;
  historyTokens: number;
  source: string;
}

export function shapeOf(items: Item[]): Shape {
  const unique = new Map<string, number>();
  let history = 0;
  for (const i of items) {
    i.haystack_session_ids.forEach((id, k) => unique.set(`${id}\0${i.haystack_dates[k]}`, tok(transcript(i.haystack_sessions[k]).length)));
    history += tok(historyString(i).length);
  }
  const sessions = items.reduce((n, i) => n + i.haystack_session_ids.length, 0);
  return {
    questions: items.length,
    uniqueSessions: unique.size,
    sessionsPerQuestion: items.length === 0 ? 0 : sessions / items.length,
    sessionTokens: unique.size === 0 ? 0 : [...unique.values()].reduce((a, b) => a + b, 0) / unique.size,
    historyTokens: items.length === 0 ? 0 : history / items.length,
    source: "counted from the downloaded data",
  };
}

export function profileS(limit: number | null): Shape {
  const questions = limit === null ? EXPECTED_COUNTS.total : Math.min(limit, EXPECTED_COUNTS.total);
  const per = ASSUMED.sessionsPerQuestionS;
  return {
    questions,
    uniqueSessions: questions * per,
    sessionsPerQuestion: per,
    sessionTokens: ASSUMED.historyTokensS / per,
    historyTokens: ASSUMED.historyTokensS,
    source: `assumed from the reported sizes of the S variant: ${EXPECTED_COUNTS.total} questions, about ${per} sessions and ${Math.round(ASSUMED.historyTokensS / 1000)}k Claude tokens of history each, no session shared between questions (an upper bound on closes)`,
  };
}

export function project(command: string, shape: Shape, s: Settings, ins: Instructions): Projection {
  const lines: Line[] = [];
  const cost = (input: number, cacheRead: number, cacheWrite: number, output: number) =>
    anthropicCost(s.model, { input_tokens: input, output_tokens: output, cache_read_input_tokens: cacheRead, cache_creation_input_tokens: cacheWrite });
  const judge = (n: number): Line => ({
    stage: "judge",
    requests: n,
    usd: n * openaiCost(s.judgeModel, { prompt_tokens: ASSUMED.judgeInputTokens, completion_tokens: ASSUMED.judgeOutputTokens }),
  });
  const q = shape.questions;

  if (command === "superbrain") {
    const prefix = tok([ins.charter, ins.closeSkill, ...s.ingestReadmes.map((f) => ins.readme(f))].join("").length);
    const n = shape.uniqueSessions;
    const calls = Math.ceil(n * (1 + ASSUMED.ingestRetryShare));
    const writes = Math.min(s.lanes, calls);
    lines.push({
      stage: "ingest",
      requests: calls,
      usd: writes * cost(0, 0, prefix, 0) + (calls - writes) * cost(0, prefix, 0, 0) + calls * cost(shape.sessionTokens + 150, 0, 0, ASSUMED.ingestOutputTokens),
    });
    const recallPrefix = tok((ins.charter + ins.recallSkill).length);
    const catalogue = Math.round(shape.sessionsPerQuestion * ASSUMED.notesPerSession * ASSUMED.catalogueLineTokens);
    const turns = ASSUMED.recallTurns;
    lines.push({
      stage: "recall",
      requests: q * turns,
      usd: q * (cost(0, recallPrefix, catalogue, ASSUMED.recallOutputTokensPerTurn) + (turns - 1) * cost(ASSUMED.recallFreshTokensPerTurn, recallPrefix + catalogue, 0, ASSUMED.recallOutputTokensPerTurn)),
    });
    lines.push({ stage: "answer", requests: q, usd: q * cost(ASSUMED.answerInputTokens, 0, 0, ASSUMED.answerOutputTokens) });
    lines.push(judge(q));
  } else {
    const input = command === "baseline-full" ? shape.historyTokens + 200 : 200;
    lines.push({ stage: command, requests: q, usd: q * cost(input, 0, 0, s.readerMaxTokens / 4) });
    lines.push(judge(q));
  }
  const assumptions = [
    `sizes: ${shape.source}`,
    `${ASSUMED.charsPerToken} characters to a token where text is measured`,
    command === "superbrain"
      ? `a close writes about ${ASSUMED.ingestOutputTokens} tokens and ${Math.round(ASSUMED.ingestRetryShare * 100)}% of closes are sent back once; a recall takes ${ASSUMED.recallTurns} requests, with ${ASSUMED.notesPerSession} notes a session at ${ASSUMED.catalogueLineTokens} tokens a catalogue line`
      : `an answer uses a quarter of the ${s.readerMaxTokens} output tokens allowed`,
    "no cache from an earlier run is counted, so a resumed run costs less than this",
  ];
  return { lines, totalUsd: lines.reduce((n, l) => n + l.usd, 0), questions: q, uniqueSessions: shape.uniqueSessions, source: shape.source, assumptions };
}

export function projectionText(command: string, model: string, p: Projection): string {
  const rows = p.lines.map((l) => `  ${l.stage.padEnd(14)}${String(l.requests).padStart(7)} requests  about $${l.usd.toFixed(2)}`);
  return [
    `Dry run of ${command} on ${model}: ${p.questions} questions${command === "superbrain" ? `, ${p.uniqueSessions} sessions to close` : ""}. Nothing was called.`,
    ...rows,
    `  projected total $${p.totalUsd.toFixed(2)}`,
    "Assumptions:",
    ...p.assumptions.map((a) => `  - ${a}`),
    "",
  ].join("\n");
}
