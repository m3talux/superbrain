import fs from "node:fs";
import path from "node:path";
import type { Block, Message, TextBlock, ToolResultBlock, ToolUseBlock } from "./api.js";
import type { Assembled } from "./assemble.js";
import type { Tokens } from "./budget.js";
import type { RunContext } from "./context.js";
import type { Lane } from "./tool.js";
import { WRAPPERS, render } from "./wrappers.js";

export const CATALOGUE_WHOLE_LINES = 600;
const READ_CAP = 60_000;

export interface RecallOutput {
  lines: string;
  nothingHeld: boolean;
  failed: boolean;
  turns: number;
  usd: number;
  requests: number;
  tokens: Tokens;
}

function readNote(lane: Lane, input: Record<string, unknown>): string {
  const rel = typeof input.path === "string" ? input.path : "";
  const root = fs.realpathSync(lane.store);
  const abs = path.resolve(root, rel);
  if (rel === "" || (abs !== root && !abs.startsWith(root + path.sep))) throw new Error("the path must stay inside the store");
  let real: string;
  try {
    real = fs.realpathSync(abs);
  } catch {
    throw new Error(`no such file in the store: ${rel}`);
  }
  if (!real.startsWith(root + path.sep) || !fs.statSync(real).isFile()) throw new Error(`no such file in the store: ${rel}`);
  let text = fs.readFileSync(real, "utf8");
  if (typeof input.from === "number" || typeof input.to === "number") {
    const all = text.split("\n");
    text = all.slice(Math.max(0, (typeof input.from === "number" ? input.from : 1) - 1), typeof input.to === "number" ? input.to : undefined).join("\n");
  }
  return text.length > READ_CAP ? `${text.slice(0, READ_CAP)}\n[cut at ${READ_CAP} characters]` : text;
}

function runRecall(rc: RunContext, lane: Lane, input: Record<string, unknown>): string {
  if (typeof input.wording !== "string" || input.wording.trim() === "") throw new Error("a wording is needed");
  const area = typeof input.area === "string" && input.area !== "" ? ["--area", input.area] : [];
  const r = rc.tool.run(lane, ["recall", ...area, "--", input.wording]);
  if (r.status !== 0) throw new Error(r.stderr.trim() || `recall exited ${r.status}`);
  return r.stdout;
}

function serve(rc: RunContext, lane: Lane, use: ToolUseBlock): ToolResultBlock {
  try {
    if (use.name === "read_note") return { type: "tool_result", tool_use_id: use.id, content: readNote(lane, use.input) };
    if (use.name === "run_recall") return { type: "tool_result", tool_use_id: use.id, content: runRecall(rc, lane, use.input) };
    throw new Error(`no tool named ${use.name}`);
  } catch (e) {
    return { type: "tool_result", tool_use_id: use.id, content: (e as Error).message, is_error: true };
  }
}

export async function recallLoop(rc: RunContext, laneIndex: number, question: string, assembled: Assembled): Promise<RecallOutput> {
  const lane = rc.tool.lane(laneIndex);
  const ins = rc.instructions(laneIndex);
  const system: TextBlock[] = [
    { type: "text", text: ins.charter },
    { type: "text", text: ins.recallSkill, cache_control: { type: "ephemeral" } },
  ];
  const lineCount = assembled.catalogue.split("\n").filter((l) => l !== "").length;
  const brief =
    lineCount <= CATALOGUE_WHOLE_LINES
      ? render(WRAPPERS.recall, { question, lines: lineCount, catalogue: assembled.catalogue.trimEnd() })
      : render(WRAPPERS.recallLongCatalogue, { question, lines: lineCount });
  const messages: Message[] = [{ role: "user", content: [{ type: "text", text: brief, cache_control: { type: "ephemeral" } }] }];

  const tokens: Tokens = { requests: 0, inputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 0 };
  let usd = 0;
  let turns = 0;
  let text = "";
  let done = false;
  while (turns < rc.settings.maxRecallTurns) {
    turns++;
    const r = await rc.api.claude("recall", { model: rc.settings.model, max_tokens: rc.settings.recallMaxTokens, system, messages, tools: WRAPPERS.tools });
    usd += r.usd;
    tokens.requests! += 1;
    tokens.inputTokens! += r.usage.input_tokens;
    tokens.cacheWriteTokens! += r.usage.cache_creation_input_tokens ?? 0;
    tokens.cacheReadTokens! += r.usage.cache_read_input_tokens ?? 0;
    tokens.outputTokens! += r.usage.output_tokens;
    const uses = r.content.filter((b: Block): b is ToolUseBlock => b.type === "tool_use");
    if (r.stopReason !== "tool_use" || uses.length === 0) {
      text = r.text.trim();
      done = true;
      break;
    }
    messages.push({ role: "assistant", content: r.content.map((b) => (b.type === "tool_use" ? { type: "tool_use", id: b.id, name: b.name, input: b.input } : b)) });
    messages.push({ role: "user", content: uses.map((u) => serve(rc, lane, u)) });
  }
  if (!done) return { lines: `recall failed: no hand-back after ${turns} turns`, nothingHeld: false, failed: true, turns, usd, requests: tokens.requests!, tokens };
  return { lines: text, nothingHeld: /^nothing held\b/i.test(text), failed: false, turns, usd, requests: tokens.requests!, tokens };
}
