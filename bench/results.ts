import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { StageUsage } from "./budget.js";
import type { RunReport } from "./pipeline.js";
import { QUESTION_TYPES } from "./score.js";

export interface ResultsMeta {
  driver: string;
  judgeOfficial: boolean;
  claudeCode?: string;
  commit: string;
  dirty: boolean;
  contentHash: string;
  toolHash: string;
  variant: string;
  model: string;
  judgeModel: string;
  sampleSize: number;
  seed: number;
  datasetSha256: string;
  countsVerified: boolean;
  readerPrompt: string;
  readerMaxTokens: number;
}

export interface ResultsFile extends ResultsMeta {
  runs: Record<string, RunReport & { finishedAt: string }>;
}

export function gitState(root: string): { commit: string; dirty: boolean } {
  try {
    const run = (...a: string[]) => execFileSync("git", a, { cwd: root, encoding: "utf8", input: "", stdio: ["pipe", "pipe", "ignore"] }).trim();
    return { commit: run("rev-parse", "HEAD"), dirty: run("status", "--porcelain", "--", ".") !== "" };
  } catch {
    return { commit: "unknown", dirty: false };
  }
}

export const safeName = (s: string): string => s.replace(/[^A-Za-z0-9._-]/g, "-");

export function resultsPath(dir: string, now: Date, variant: string, model: string, driver = "api"): string {
  return path.join(dir, `${now.toISOString().slice(0, 10)}-${variant}-${driver === "api" ? "" : "claude-code-"}${safeName(model)}.json`);
}

export function writeResults(dir: string, now: Date, meta: ResultsMeta, run: RunReport): { json: string; md: string } {
  const json = resultsPath(dir, now, meta.variant, meta.model, meta.driver);
  fs.mkdirSync(dir, { recursive: true });
  let prior: Partial<ResultsFile> = {};
  try {
    prior = JSON.parse(fs.readFileSync(json, "utf8")) as ResultsFile;
  } catch {}
  const file: ResultsFile = { ...meta, runs: { ...(prior.runs ?? {}), [run.name]: { ...run, finishedAt: now.toISOString() } } };
  fs.writeFileSync(json, `${JSON.stringify(file, null, 2)}\n`);
  const md = json.replace(/\.json$/, ".md");
  fs.writeFileSync(md, markdownFor(file));
  return { json, md };
}

const pct = (t: { n: number; correct: number; accuracy: number | null }): string => (t.accuracy === null ? "n/a" : `${(t.accuracy * 100).toFixed(1)}% (${t.correct}/${t.n})`);
const num = (n: number): string => n.toLocaleString("en-US");
const usd = (n: number): string => `$${n.toFixed(4)}`;

export function spendLines(byStage: Record<string, StageUsage>): string[] {
  const rows = Object.entries(byStage).map(([stage, s]) => {
    const cached = s.cachedUsd > 0 ? `, plus ${usd(s.cachedUsd)} from earlier runs` : "";
    return `  ${stage.padEnd(14)}${String(s.requests).padStart(6)} requests, ${usd(s.usd)}${cached}${s.seconds > 0 ? `, ${Math.round(s.seconds)} s` : ""}; tokens in ${num(s.inputTokens)}, cache write ${num(s.cacheWriteTokens)}, cache read ${num(s.cacheReadTokens)}, out ${num(s.outputTokens)}`;
  });
  const total = Object.values(byStage).reduce((n, s) => n + s.usd + s.cachedUsd, 0);
  return [...rows, `  total ${usd(total)}`];
}

export function markdownFor(f: ResultsFile): string {
  const runs = Object.values(f.runs);
  const types = QUESTION_TYPES.filter((t) => runs.some((r) => r.score.perType[t]));
  const lines: string[] = [
    `# LongMemEval ${f.variant.toUpperCase()}${f.driver === "api" ? "" : " through Claude Code"}: ${f.model}, judged by ${f.judgeModel}`,
    "",
    ...(f.judgeOfficial
      ? []
      : [`The judge is ${f.judgeModel}, run through Claude Code. It is not the benchmark's official judge model (gpt-4o-2024-08-06), so these figures are not comparable with published ones.`, ""]),
    `Commit \`${f.commit}\`${f.dirty ? " (working tree had changes)" : ""}. Content hash \`${f.contentHash}\`. Sample of ${f.sampleSize} questions, seed ${f.seed}. Dataset sha256 \`${f.datasetSha256}\`; the per-type counts ${f.countsVerified ? "matched the reported ones" : "were not checked"}. Baseline reader prompt: ${f.readerPrompt}, at most ${f.readerMaxTokens} output tokens.${f.claudeCode ? ` Claude Code ${f.claudeCode}.` : ""}`,
    "",
    "## Accuracy",
    "",
    `| run | judged | overall | ${types.join(" | ")} |`,
    `| --- | --- | --- | ${types.map(() => "---").join(" | ")} |`,
    ...runs.map((r) => `| ${r.name} | ${r.judged} of ${r.sampled} | ${pct(r.score.overall)} | ${types.map((t) => (r.score.perType[t] ? pct(r.score.perType[t]) : "n/a")).join(" | ")} |`),
    "",
    "Overall is the mean over the judged questions, as the official script computes it. A sample spread evenly across the types does not weight the types as the full set does.",
    "",
    "## What happened to the memory",
    "",
    "| run | Librarian called | gate refusals, first try | dropped after a second refusal | unparsable closes | `nothing held` answers | failed recalls | stopped early |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ...runs.map((r) => `| ${r.name} | ${r.librarianCalled ? `${r.librarianCalled.called} of ${r.librarianCalled.of}` : "n/a"} | ${r.gateRefusals?.first ?? "n/a"} | ${r.gateRefusals?.dropped ?? "n/a"} | ${r.unparsableCloses ?? "n/a"} | ${r.nothingHeld ?? "n/a"} | ${r.recallFailed ?? "n/a"} | ${r.stoppedByCap ? "yes" : "no"} |`),
    "",
    "## Spend",
    "",
    "| run | stage | requests or runs | input tokens | cache write | cache read | output tokens | seconds | dollars |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...runs.flatMap((r) =>
      Object.entries(r.spend.byStage).map(([stage, s]) => `| ${r.name} | ${stage} | ${s.requests + s.cachedRequests} | ${num(s.inputTokens)} | ${num(s.cacheWriteTokens)} | ${num(s.cacheReadTokens)} | ${num(s.outputTokens)} | ${Math.round(s.seconds)} | ${usd(s.usd + s.cachedUsd)} |`),
    ),
    ...runs.map((r) => `| ${r.name} | total | | | | | | | ${usd(r.spend.totalUsd)} |`),
    "",
    ...(f.driver === "api" ? [] : ["Dollars are what Claude Code reports for each run. On a subscription they are an estimate, not a charge.", ""]),
    ...runs.flatMap((r) => (r.notes ?? []).map((n) => `${r.name}: ${n}`)),
    ...runs.flatMap((r) => ((r.allowListRefusals ?? []).length > 0 ? [`${r.name}: the allow-list refused ${r.allowListRefusals!.join("; ")}. The runs went on; the list was not widened.`] : [])),
    "",
  ];
  return lines.join("\n");
}
