import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { AllowListStop, UsageLimitStop, type Tokens } from "./budget.js";
import type { RunContext } from "./context.js";
import type { Lane } from "./tool.js";

export type Kind = "ingest" | "question" | "bare" | "judge" | "full";

export interface Denial {
  tool: string;
  input: unknown;
}

export interface ClaudeRun {
  text: string;
  isError: boolean;
  sessionId: string;
  usd: number;
  seconds: number;
  turns: number;
  tokens: Tokens;
  denials: Denial[];
  librarianCalls: number;
  gateRefusals: number;
}

export interface CcLane {
  lane: Lane;
  project: string;
  bare: string;
  judge: string;
}

export function ccLane(rc: RunContext, index: number): CcLane {
  const lane = rc.tool.lane(index);
  return { lane, project: path.join(lane.dir, "project"), bare: path.join(lane.dir, "bare"), judge: path.join(lane.dir, "judge") };
}

const real = (p: string): string => {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
};

// WHY: the instruction text names the shim and the store as the install wrote them, while Claude Code checks file
// paths with symbolic links resolved (a temporary folder on macOS is one), so a rule is given in both spellings.
const spellings = (p: string): string[] => [...new Set([path.resolve(p), real(p)])];

export function allowRules(l: CcLane, extra: string[]): string[] {
  const forms = spellings(l.lane.home);
  return [
    "Agent",
    "Skill",
    ...forms.flatMap((h) => {
      const store = path.join(h, "brain");
      const shim = path.join(h, "bin", "superbrain");
      return [`Edit(/${store}/**)`, `Write(/${store}/**)`, `Bash(${shim})`, `Bash(${shim} *)`];
    }),
    ...extra,
  ];
}

export const DENIED = ["WebFetch", "WebSearch"];

// WHY: an agent run gets only the rules above, and everything else that would need approval is refused without
// asking anyone; a run with no tools gets none, so the judge cannot do anything but answer.
export function commandLine(rc: RunContext, kind: Kind, l: CcLane): string[] {
  const s = rc.settings;
  const model = kind === "judge" ? s.judgeModel : s.model;
  const turns = kind === "ingest" ? s.maxTurnsIngest : kind === "question" || kind === "bare" ? s.maxTurnsQuestion : 2;
  const args = ["-p", "--output-format", "stream-json", "--verbose", "--model", model, "--setting-sources", "project,local", "--settings", '{"autoMemoryEnabled":false}', "--strict-mcp-config", "--no-session-persistence", "--permission-prompts", "none", "--max-turns", String(turns)];
  if (kind === "judge" || kind === "full") return [...args, "--tools", "", "--disallowedTools", ...DENIED];
  const rules = allowRules(l, s.extraAllow);
  const dirs = kind === "bare" ? [] : ["--add-dir", ...spellings(l.lane.home)];
  return [...args, "--disallowedTools", ...DENIED, "--allowedTools", ...rules, ...dirs];
}

export function cwdOf(kind: Kind, l: CcLane): string {
  return kind === "ingest" || kind === "question" ? l.project : kind === "bare" ? l.bare : l.judge;
}

const PASSED = ["PATH", "HOME", "USER", "LOGNAME", "SHELL", "LANG", "LC_ALL", "TMPDIR"];

export function runEnv(rc: RunContext, kind: Kind, l: CcLane): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const k of PASSED) if (rc.baseEnv[k] !== undefined) env[k] = rc.baseEnv[k];
  env.CLAUDE_CODE_DISABLE_AUTO_MEMORY = "1";
  env.GIT_CONFIG_GLOBAL = "/dev/null";
  env.GIT_CONFIG_SYSTEM = "/dev/null";
  env.GIT_AUTHOR_NAME = "bench";
  env.GIT_AUTHOR_EMAIL = "bench@example.com";
  env.GIT_COMMITTER_NAME = "bench";
  env.GIT_COMMITTER_EMAIL = "bench@example.com";
  if (kind === "ingest" || kind === "question") {
    env.SUPERBRAIN_HOME = l.lane.home;
    env.SUPERBRAIN_USER_HOME = l.lane.userHome;
  }
  return env;
}

interface Event {
  type?: string;
  subtype?: string;
  is_error?: boolean;
  result?: string;
  session_id?: string;
  total_cost_usd?: number;
  num_turns?: number;
  usage?: { input_tokens?: number; output_tokens?: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null };
  permission_denials?: { tool_name?: string; tool_use_id?: string; tool_input?: unknown }[];
  message?: { content?: unknown };
}

const blocksOf = (e: Event): Record<string, unknown>[] => (Array.isArray(e.message?.content) ? (e.message!.content as Record<string, unknown>[]) : []);

const flat = (c: unknown): string => (typeof c === "string" ? c : Array.isArray(c) ? c.map((b) => (b && typeof b === "object" && "text" in b ? String((b as { text: unknown }).text) : "")).join("\n") : "");

export function parseStream(stdout: string): Omit<ClaudeRun, "seconds"> | null {
  let result: Event | undefined;
  let librarianCalls = 0;
  let gateRefusals = 0;
  const uses = new Map<string, { name: string; input: { file_path?: string } }>();
  const turnedBack = new Set<string>();
  for (const line of stdout.split("\n")) {
    let e: Event;
    try {
      e = JSON.parse(line) as Event;
    } catch {
      continue;
    }
    if (e.type === "result") result = e;
    if (e.type === "assistant") {
      for (const b of blocksOf(e)) {
        const input = b.input as { subagent_type?: string } | undefined;
        if (b.type === "tool_use" && (b.name === "Agent" || b.name === "Task") && input?.subagent_type === "superbrain-librarian") librarianCalls++;
        if (b.type === "tool_use") uses.set(String(b.id), { name: String(b.name), input: (b.input ?? {}) as { file_path?: string } });
      }
    }
    if (e.type === "user") {
      for (const b of blocksOf(e)) {
        if (b.type === "tool_result" && flat(b.content).includes("superbrain gate: refused")) {
          gateRefusals++;
          turnedBack.add(String(b.tool_use_id));
        }
      }
    }
  }
  if (!result) return null;
  const u = result.usage ?? {};
  return {
    text: String(result.result ?? ""),
    isError: result.is_error === true,
    sessionId: String(result.session_id ?? ""),
    usd: Number(result.total_cost_usd ?? 0),
    turns: Number(result.num_turns ?? 0),
    tokens: { requests: 1, inputTokens: u.input_tokens ?? 0, cacheWriteTokens: u.cache_creation_input_tokens ?? 0, cacheReadTokens: u.cache_read_input_tokens ?? 0, outputTokens: u.output_tokens ?? 0 },
    denials: (result.permission_denials ?? [])
      .filter((d) => {
        const paths = [...turnedBack].map((id) => uses.get(id)?.input.file_path);
        const file = (d.tool_input as { file_path?: string } | undefined)?.file_path;
        return !(d.tool_use_id && turnedBack.has(d.tool_use_id)) && !(file !== undefined && paths.includes(file));
      })
      .map((d) => ({ tool: String(d.tool_name ?? "unknown"), input: d.tool_input })),
    librarianCalls,
    gateRefusals,
  };
}

const LIMIT = /usage limit|rate limit|limit reached|too many requests|hit your limit|quota/i;

interface Spawned {
  stdout: string;
  stderr: string;
  code: number | null;
  signal: NodeJS.Signals | null;
}

function spawned(bin: string, args: string[], cwd: string, env: NodeJS.ProcessEnv, input: string, timeoutMs: number): Promise<Spawned> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd, env, timeout: timeoutMs, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d: Buffer) => (stdout += d.toString("utf8")));
    child.stderr.on("data", (d: Buffer) => (stderr += d.toString("utf8")));
    child.on("error", (e) => reject(new Error(`could not start ${bin}: ${e.message}`)));
    child.on("close", (code, signal) => resolve({ stdout, stderr, code, signal }));
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

function typicalCost(rc: RunContext, stage: string): number {
  const s = rc.budget.byStage()[stage];
  const runs = s ? s.requests + s.cachedRequests : 0;
  return s && runs > 0 ? (s.usd + s.cachedUsd) / runs : 0;
}

export async function runClaude(rc: RunContext, stage: string, kind: Kind, l: CcLane, prompt: string): Promise<ClaudeRun> {
  const estimate = typicalCost(rc, stage);
  rc.budget.reserve(stage, estimate);
  const started = Date.now();
  let out: Spawned;
  try {
    out = await spawned(rc.settings.claudeBin, commandLine(rc, kind, l), cwdOf(kind, l), runEnv(rc, kind, l), prompt, rc.settings.runTimeoutS * 1000);
  } catch (e) {
    rc.budget.release(estimate);
    throw e;
  }
  const seconds = (Date.now() - started) / 1000;
  const streams = path.join(rc.cacheDir, "streams");
  fs.mkdirSync(streams, { recursive: true });
  fs.writeFileSync(path.join(streams, `${stage}-${started}-${Math.random().toString(36).slice(2, 8)}.jsonl`), out.stdout);
  const parsed = parseStream(out.stdout);
  if (out.signal) {
    rc.budget.settle(stage, estimate, 0, { requests: 1, seconds });
    throw new Error(`a ${kind} run of claude was stopped after ${rc.settings.runTimeoutS} seconds, the time limit (${out.signal})`);
  }
  const said = `${parsed?.text ?? ""}\n${out.stderr}`;
  if ((parsed?.isError || out.code !== 0) && LIMIT.test(said)) {
    rc.budget.settle(stage, estimate, parsed?.usd ?? 0, { ...(parsed?.tokens ?? { requests: 1 }), seconds });
    throw new UsageLimitStop(said.trim().split("\n")[0].slice(0, 200));
  }
  if (!parsed || parsed.isError || out.code !== 0) {
    rc.budget.settle(stage, estimate, parsed?.usd ?? 0, { ...(parsed?.tokens ?? { requests: 1 }), seconds });
    const why = parsed ? parsed.text.slice(0, 300) : out.stderr.trim().split("\n")[0].slice(0, 300) || "no result was printed";
    throw new Error(`a ${kind} run of claude failed (exit ${out.code}): ${why}`);
  }
  rc.budget.settle(stage, estimate, parsed.usd, { ...parsed.tokens, seconds });
  for (const d of parsed.denials) rc.denials.push(`${d.tool} ${JSON.stringify(d.input)}`.slice(0, 200));
  return { ...parsed, seconds };
}

export function stopOnDenial(rc: RunContext): void {
  if (rc.settings.stopOnRefusal && rc.denials.length > 0) throw new AllowListStop([...new Set(rc.denials)]);
}

export async function claudeVersion(bin: string, env: NodeJS.ProcessEnv): Promise<string> {
  const r = await spawned(bin, ["--version"], process.cwd(), env, "", 20_000);
  if (r.code !== 0) throw new Error(`${bin} --version failed; is Claude Code installed and on the path?`);
  return r.stdout.trim();
}
