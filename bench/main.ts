import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { createContext, CC_DEFAULTS, DEFAULTS, type Settings } from "./context.js";
import { averageLines, projectCc, runCcBaseline, runCcSuperBrain, saveAverages } from "./cc-pipeline.js";
import { claudeVersion } from "./claude.js";
import { sha256 } from "./cache.js";
import { EXPECTED_COUNTS, VARIANT_URLS, fetchDataset, verifyDataset, type Counts, type Item } from "./dataset.js";
import { profileS, project, projectionText, shapeOf } from "./estimate.js";
import { loadInstructions } from "./librarian.js";
import { runBaseline, runSuperBrain, type RunReport } from "./pipeline.js";
import { JUDGE_MODEL } from "./judge-prompts.js";
import { canonicalModel, priceOf } from "./prices.js";
import { gitState, markdownFor, spendLines, writeResults, type ResultsMeta } from "./results.js";
import { sample } from "./sample.js";

export interface Io {
  env: NodeJS.ProcessEnv;
  root: string;
  out(text: string): void;
  err(text: string): void;
}

const COMMANDS = ["fetch", "superbrain", "baseline-full", "baseline-none"];

const USAGE = `Usage: npm run bench -- <command> [options]

Commands
  fetch           download the dataset variant into the cache and check it
  superbrain      close the sessions, recall, answer and judge, with the shipped Librarian
  baseline-full   the whole history in the reader's context, then judge
  baseline-none   no memory at all, then judge

Options
  --driver claude-code|api  claude-code (default) drives the real Claude Code with SuperBrain installed and needs
                            no key; api calls the Anthropic and OpenAI APIs and needs both keys
  --variant s|m|oracle      dataset variant (default s)
  --model <id>              answering and Librarian model (default ${CC_DEFAULTS.model} for claude-code, ${DEFAULTS.model} for api)
  --judge-model <id>        judge model (default ${CC_DEFAULTS.judgeModel} for claude-code, ${DEFAULTS.judgeModel} for api)
  --limit <n>               a sample of n questions spread evenly across the question types
  --seed <n>                seed of the sample (default ${DEFAULTS.seed})
  --lanes <n>               runs or requests in parallel (default ${CC_DEFAULTS.lanes} for claude-code, ${DEFAULTS.lanes} for api)
  --max-usd <x>             stop before a request or run that could take the total past x dollars
  --max-sessions <n>        claude-code: stop before the run that would start the n+1th Claude Code session
  --ingest-batch <n>        claude-code: transcripts handed to one close run (default 1)
  --claude-bin <path>       claude-code: the claude executable (default claude)
  --run-timeout-s <n>       claude-code: time limit of one run (default ${DEFAULTS.runTimeoutS})
  --max-turns-ingest <n>, --max-turns-question <n>   claude-code: turn limits (default ${DEFAULTS.maxTurnsIngest}, ${DEFAULTS.maxTurnsQuestion})
  --allow-tool <rule>       claude-code: one more allow rule for the agent runs; repeatable
  --context-tokens <n>      claude-code: the model's context window, for baseline-full
  --stop-on-refusal         claude-code: stop at the first tool call the allow-list refuses (by default it is listed
                            and the work goes on, unless a close could do nothing under it)
  --dry-run                 count requests and project the cost; call nothing
  --source <url or path>    where fetch downloads from (default: the variant's published file)
  --accept-counts           run on a file whose per-type counts differ from the reported ones
  --reader-prompt direct|cot    the baselines' answer prompt (default ${DEFAULTS.readerPrompt})
  --reader-max-tokens <n>   output limit of answers (default ${DEFAULTS.readerMaxTokens})
  --ingest-max-tokens <n>   output limit of a close (default ${DEFAULTS.ingestMaxTokens})
  --recall-max-tokens <n>   output limit of one recall turn (default ${DEFAULTS.recallMaxTokens})
  --max-recall-turns <n>    requests one recall may take (default ${DEFAULTS.maxRecallTurns})
  --ingest-readmes <list>   store READMEs given to a close, comma separated (default ${DEFAULTS.ingestReadmes.join(",")})
  --cache-dir <dir>         default bench/.cache
  --results-dir <dir>       default bench/results
  --anthropic-url, --openai-url, --backoff-ms   for a stand-in server

The api driver reads its keys from ANTHROPIC_API_KEY and OPENAI_API_KEY in the environment, and nowhere else. The
claude-code driver needs a signed-in Claude Code and no key, and passes no key to it.
`;

const OPTIONS = {
  driver: { type: "string" },
  "max-sessions": { type: "string" },
  "ingest-batch": { type: "string" },
  "claude-bin": { type: "string" },
  "run-timeout-s": { type: "string" },
  "max-turns-ingest": { type: "string" },
  "max-turns-question": { type: "string" },
  "allow-tool": { type: "string", multiple: true },
  "stop-on-refusal": { type: "boolean" },
  "context-tokens": { type: "string" },
  variant: { type: "string" },
  model: { type: "string" },
  "judge-model": { type: "string" },
  limit: { type: "string" },
  seed: { type: "string" },
  lanes: { type: "string" },
  "max-usd": { type: "string" },
  "dry-run": { type: "boolean" },
  source: { type: "string" },
  "accept-counts": { type: "boolean" },
  "reader-prompt": { type: "string" },
  "reader-max-tokens": { type: "string" },
  "ingest-max-tokens": { type: "string" },
  "recall-max-tokens": { type: "string" },
  "max-recall-turns": { type: "string" },
  "ingest-readmes": { type: "string" },
  "cache-dir": { type: "string" },
  "results-dir": { type: "string" },
  "anthropic-url": { type: "string" },
  "openai-url": { type: "string" },
  "backoff-ms": { type: "string" },
  help: { type: "boolean" },
} as const;

function positive(name: string, raw: string | undefined, fallback: number | null, integer = true): number | null {
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || (integer && !Number.isInteger(n))) throw new Error(`--${name} needs a positive ${integer ? "whole " : ""}number, got "${raw}"`);
  return n;
}

function readItems(file: string): { items: Item[]; sha256: string } {
  const buf = fs.readFileSync(file);
  const items = JSON.parse(buf.toString("utf8")) as unknown;
  if (!Array.isArray(items)) throw new Error(`${file} is not a JSON array of questions`);
  return { items: items as Item[], sha256: sha256(buf) };
}

export async function main(argv: string[], io: Io): Promise<number> {
  try {
    return await run(argv, io);
  } catch (e) {
    io.err(`bench: ${(e as Error).message}\n`);
    return 1;
  }
}

async function run(argv: string[], io: Io): Promise<number> {
  const { values, positionals } = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true });
  const command = positionals[0];
  if (values.help || !command) {
    io.out(USAGE);
    return values.help ? 0 : 1;
  }
  if (!COMMANDS.includes(command) || positionals.length > 1) throw new Error(`unknown command "${positionals.join(" ")}"; use one of ${COMMANDS.join(", ")}`);

  const driver = values.driver ?? "claude-code";
  if (driver !== "claude-code" && driver !== "api") throw new Error("--driver must be claude-code or api");
  const cc = driver === "claude-code";
  const variant = values.variant ?? DEFAULTS.variant;
  if (!(variant in VARIANT_URLS)) throw new Error(`--variant must be one of ${Object.keys(VARIANT_URLS).join(", ")}`);
  if (values["reader-prompt"] !== undefined && values["reader-prompt"] !== "direct" && values["reader-prompt"] !== "cot") throw new Error("--reader-prompt must be direct or cot");
  const settings: Settings = {
    ...DEFAULTS,
    driver,
    variant,
    model: values.model ?? (cc ? CC_DEFAULTS.model : DEFAULTS.model),
    judgeModel: values["judge-model"] ?? (cc ? CC_DEFAULTS.judgeModel : DEFAULTS.judgeModel),
    lanes: positive("lanes", values.lanes, cc ? CC_DEFAULTS.lanes : DEFAULTS.lanes)!,
    seed: positive("seed", values.seed, DEFAULTS.seed)!,
    limit: positive("limit", values.limit, null),
    ingestMaxTokens: positive("ingest-max-tokens", values["ingest-max-tokens"], DEFAULTS.ingestMaxTokens)!,
    recallMaxTokens: positive("recall-max-tokens", values["recall-max-tokens"], DEFAULTS.recallMaxTokens)!,
    readerMaxTokens: positive("reader-max-tokens", values["reader-max-tokens"], DEFAULTS.readerMaxTokens)!,
    maxRecallTurns: positive("max-recall-turns", values["max-recall-turns"], DEFAULTS.maxRecallTurns)!,
    readerPrompt: (values["reader-prompt"] as "direct" | "cot" | undefined) ?? DEFAULTS.readerPrompt,
    ingestReadmes: values["ingest-readmes"] ? values["ingest-readmes"].split(",").map((s) => s.trim()) : DEFAULTS.ingestReadmes,
    ingestBatch: positive("ingest-batch", values["ingest-batch"], DEFAULTS.ingestBatch)!,
    claudeBin: values["claude-bin"] ?? DEFAULTS.claudeBin,
    runTimeoutS: positive("run-timeout-s", values["run-timeout-s"], DEFAULTS.runTimeoutS)!,
    maxTurnsIngest: positive("max-turns-ingest", values["max-turns-ingest"], DEFAULTS.maxTurnsIngest)!,
    maxTurnsQuestion: positive("max-turns-question", values["max-turns-question"], DEFAULTS.maxTurnsQuestion)!,
    extraAllow: values["allow-tool"] ?? [],
    contextTokens: positive("context-tokens", values["context-tokens"], null),
    stopOnRefusal: values["stop-on-refusal"] === true,
  };
  const maxUsd = positive("max-usd", values["max-usd"], null, false);
  const maxSessions = positive("max-sessions", values["max-sessions"], null);
  if (!cc) {
    priceOf(settings.model);
    priceOf(settings.judgeModel);
  }

  const cacheDir = path.resolve(values["cache-dir"] ?? path.join(io.root, "bench", ".cache"));
  const resultsDir = path.resolve(values["results-dir"] ?? path.join(io.root, "bench", "results"));
  const dataFile = path.join(cacheDir, "data", `${variant}.json`);
  const accept = values["accept-counts"] === true;
  const expected: Counts | null = accept ? null : EXPECTED_COUNTS;

  if (command === "fetch") {
    await ensureData(io, dataFile, values.source ?? VARIANT_URLS[variant], expected, true);
    return 0;
  }

  if (values["dry-run"]) {
    const local = values.source && !/^https?:\/\//.test(values.source) ? values.source : fs.existsSync(dataFile) ? dataFile : null;
    const ctx = createContext({ root: io.root, cacheDir, env: {}, settings, maxUsd: null });
    const items = local ? sampled(readItems(local).items, settings) : null;
    const shape = items ? shapeOf(items) : profileS(settings.limit);
    if (!items && variant !== "s") throw new Error(`there is no downloaded ${variant} data to count, and only the S variant has known sizes to assume; run fetch first`);
    if (cc) {
      io.out(projectCc(command, ctx, shape, cacheDir));
      return 0;
    }
    const lane = ctx.tool.lane(0);
    const ins = loadInstructions({ content: ctx.content, store: lane.store, bin: path.join(io.root, "dist", "superbrain.mjs"), home: lane.home, folders: settings.ingestReadmes });
    io.out(projectionText(command, settings.model, project(command, shape, settings, ins)));
    return 0;
  }

  if (!cc) {
    for (const key of ["ANTHROPIC_API_KEY", "OPENAI_API_KEY"]) {
      if (!io.env[key]) throw new Error(`${key} is not set in the environment; keys are read from there and from nowhere else`);
    }
  }
  const data = await ensureData(io, dataFile, values.source ?? VARIANT_URLS[variant], expected, false);
  const items = sampled(data.items, settings);

  const ctx = createContext({
    root: io.root,
    cacheDir,
    env: io.env,
    settings,
    maxUsd,
    maxSessions,
    anthropicUrl: values["anthropic-url"],
    openaiUrl: values["openai-url"],
    backoffMs: positive("backoff-ms", values["backoff-ms"], null) ?? undefined,
  });

  const mode = command === "baseline-full" ? "full" : "none";
  const claudeCode = cc ? await claudeVersion(settings.claudeBin, io.env) : undefined;
  const report: RunReport = cc
    ? command === "superbrain"
      ? await runCcSuperBrain(ctx, items)
      : await runCcBaseline(ctx, mode, items)
    : command === "superbrain"
      ? await runSuperBrain(ctx, items)
      : await runBaseline(ctx, mode, items);
  if (cc) saveAverages(cacheDir, settings.model, report.spend.byStage);

  const git = gitState(io.root);
  const meta: ResultsMeta = {
    ...git,
    driver,
    judgeOfficial: !cc && canonicalModel(settings.judgeModel) === JUDGE_MODEL,
    claudeCode,
    contentHash: ctx.fingerprint.content,
    toolHash: ctx.fingerprint.tool,
    variant,
    model: settings.model,
    judgeModel: settings.judgeModel,
    sampleSize: items.length,
    seed: settings.seed,
    datasetSha256: data.sha256,
    countsVerified: data.verified,
    readerPrompt: settings.readerPrompt,
    readerMaxTokens: settings.readerMaxTokens,
  };
  const written = writeResults(resultsDir, new Date(), meta, report);
  io.out(`${markdownFor(JSON.parse(fs.readFileSync(written.json, "utf8")))}\nSpend by stage\n${spendLines(report.spend.byStage).join("\n")}\n`);
  if (cc) io.out(`\nAverages per run\n${averageLines(report.spend.byStage).join("\n")}\n`);
  io.out(`\nResults: ${written.json}\n`);
  for (const n of report.notes ?? []) io.out(`${n}\n`);
  const refused = report.allowListRefusals ?? [];
  if (refused.length > 0) io.out(`The allow-list refused ${refused.length} tool call${refused.length === 1 ? "" : "s"}: ${refused.join("; ")}. The runs went on; the list was not widened.\n`);
  if (report.stoppedByCap) {
    const why = /cap of \$/.test(report.stopReason ?? "") ? `before passing the cap of $${maxUsd}` : `early: ${report.stopReason}`;
    io.out(`The run stopped ${why}. ${report.judged} of ${report.sampled} questions were judged. Run the same command again to continue from the cache.\n`);
    if (report.stopReason?.startsWith("the allow-list refused")) return 2;
  }
  return 0;
}

function sampled(items: Item[], s: Settings): Item[] {
  return s.limit === null ? items : sample(items, s.limit, s.seed);
}

async function ensureData(io: Io, dataFile: string, source: string, expected: Counts | null, announce: boolean): Promise<{ items: Item[]; sha256: string; verified: boolean }> {
  if (!fs.existsSync(dataFile)) {
    const part = `${dataFile}.check`;
    io.out(`Downloading ${source}\n`);
    await fetchDataset(source, part);
    try {
      const got = readItems(part);
      verifyDataset(got.items, expected);
    } catch (e) {
      fs.rmSync(part, { force: true });
      throw e;
    }
    fs.renameSync(part, dataFile);
  } else if (announce) {
    io.out(`${dataFile} is already in the cache.\n`);
  }
  const got = readItems(dataFile);
  const { verified, counts } = verifyDataset(got.items, expected);
  if (announce) {
    io.out(`${counts.total} questions, ${counts.abstention} of them abstention; sha256 ${got.sha256}.\n${verified ? "The per-type counts match the reported ones." : "The per-type counts were not checked (--accept-counts)."}\n`);
  }
  return { ...got, verified };
}
