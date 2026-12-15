import fs from "node:fs";
import path from "node:path";
import { Api } from "./api.js";
import { Budget } from "./budget.js";
import { DiskCache, sha256 } from "./cache.js";
import { contentHash, loadInstructions, type Instructions } from "./librarian.js";
import { Tool } from "./tool.js";

export interface Settings {
  driver: "api" | "claude-code";
  variant: string;
  model: string;
  judgeModel: string;
  lanes: number;
  seed: number;
  limit: number | null;
  ingestMaxTokens: number;
  recallMaxTokens: number;
  readerMaxTokens: number;
  maxRecallTurns: number;
  readerPrompt: "direct" | "cot";
  ingestReadmes: string[];
  ingestBatch: number;
  claudeBin: string;
  runTimeoutS: number;
  maxTurnsIngest: number;
  maxTurnsQuestion: number;
  extraAllow: string[];
  contextTokens: number | null;
  stopOnRefusal: boolean;
}

export const DEFAULTS: Settings = {
  driver: "claude-code",
  variant: "s",
  model: "claude-haiku-5-5",
  judgeModel: "gpt-4o-2024-08-06",
  lanes: 4,
  seed: 1,
  limit: null,
  ingestMaxTokens: 8192,
  recallMaxTokens: 2048,
  readerMaxTokens: 800,
  maxRecallTurns: 12,
  readerPrompt: "cot",
  ingestReadmes: ["sessions"],
  ingestBatch: 1,
  claudeBin: "claude",
  runTimeoutS: 1200,
  maxTurnsIngest: 40,
  maxTurnsQuestion: 30,
  extraAllow: [],
  contextTokens: null,
  stopOnRefusal: false,
};

export const CC_DEFAULTS = { model: "haiku", judgeModel: "sonnet", lanes: 2 };

export interface ContextOptions {
  root: string;
  cacheDir: string;
  env: NodeJS.ProcessEnv;
  settings: Settings;
  maxUsd: number | null;
  maxSessions?: number | null;
  anthropicUrl?: string;
  openaiUrl?: string;
  backoffMs?: number;
}

export interface RunContext {
  root: string;
  settings: Settings;
  budget: Budget;
  baseEnv: NodeJS.ProcessEnv;
  denials: string[];
  api: Api;
  cache: DiskCache;
  tool: Tool;
  content: string;
  fingerprint: { content: string; tool: string };
  workDir: string;
  cacheDir: string;
  instructions(laneIndex: number): Instructions;
}

export function createContext(o: ContextOptions): RunContext {
  const content = path.join(o.root, "content");
  const bin = path.join(o.root, "dist", "superbrain.mjs");
  if (!fs.existsSync(bin)) throw new Error("dist/superbrain.mjs is missing; run `npm run build` first");
  const budget = new Budget(o.maxUsd, o.maxSessions ?? null);
  const api = new Api(
    {
      anthropicUrl: o.anthropicUrl ?? "https://api.anthropic.com",
      openaiUrl: o.openaiUrl ?? "https://api.openai.com",
      anthropicKey: o.env.ANTHROPIC_API_KEY,
      openaiKey: o.env.OPENAI_API_KEY,
      backoffMs: o.backoffMs ?? 1000,
      maxRetries: 6,
    },
    budget,
  );
  const workDir = path.join(o.cacheDir, "work");
  const tool = new Tool(bin, content, workDir, o.env);
  const made = new Map<number, Instructions>();
  return {
    root: o.root,
    settings: o.settings,
    budget,
    baseEnv: o.env,
    denials: [],
    api,
    cache: new DiskCache(path.join(o.cacheDir, "stages")),
    tool,
    content,
    fingerprint: { content: contentHash(content), tool: sha256(fs.readFileSync(bin)) },
    workDir,
    cacheDir: o.cacheDir,
    instructions(i) {
      let found = made.get(i);
      if (!found) {
        const lane = tool.lane(i);
        found = loadInstructions({ content, store: lane.store, bin, home: lane.home, folders: o.settings.ingestReadmes });
        made.set(i, found);
      }
      return found;
    },
  };
}
