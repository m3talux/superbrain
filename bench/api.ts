import { Budget } from "./budget.js";
import { anthropicCost, anthropicTier, openaiCost, priceOf, type AnthropicUsage, type OpenAIUsage } from "./prices.js";

export interface ApiConfig {
  anthropicUrl: string;
  openaiUrl: string;
  anthropicKey: string | undefined;
  openaiKey: string | undefined;
  backoffMs: number;
  maxRetries: number;
}

export interface TextBlock {
  type: "text";
  text: string;
  cache_control?: { type: "ephemeral" };
}

export interface ToolUseBlock {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResultBlock {
  type: "tool_result";
  tool_use_id: string;
  content: string;
  is_error?: boolean;
}

export type Block = TextBlock | ToolUseBlock | ToolResultBlock;

export interface Message {
  role: "user" | "assistant";
  content: string | Block[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

export interface ClaudeRequest {
  model: string;
  max_tokens: number;
  system?: TextBlock[];
  messages: Message[];
  tools?: ToolDefinition[];
}

export interface ClaudeResult {
  text: string;
  content: Block[];
  stopReason: string;
  usage: AnthropicUsage;
  usd: number;
}

export interface OpenAIRequest {
  model: string;
  messages: { role: "user" | "system" | "assistant"; content: string }[];
  n: number;
  temperature: number;
  max_tokens: number;
}

export interface OpenAIResult {
  text: string;
  usage: OpenAIUsage;
  usd: number;
}

const CHARS_PER_TOKEN = 3;
const MAX_WAIT_MS = 30_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Api {
  constructor(private cfg: ApiConfig, readonly budget: Budget) {}

  private async send(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
    const payload = JSON.stringify(body);
    let last = "";
    for (let attempt = 0; attempt <= this.cfg.maxRetries; attempt++) {
      let res: Response | undefined;
      try {
        res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: payload });
      } catch (e) {
        last = `network error: ${(e as Error).message}`;
      }
      if (res) {
        const text = await res.text();
        if (res.ok) return JSON.parse(text);
        let message = text.slice(0, 300);
        try {
          message = (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? message;
        } catch {
          /* the body was not JSON; the first 300 characters stand */
        }
        last = `HTTP ${res.status}: ${message}`;
        if (res.status !== 429 && res.status < 500) throw new Error(`${new URL(url).host} refused the request (${last})`);
        const after = Number(res.headers.get("retry-after"));
        if (Number.isFinite(after) && res.headers.get("retry-after") !== null) {
          await sleep(Math.min(after * 1000, MAX_WAIT_MS));
          continue;
        }
      }
      await sleep(Math.min(this.cfg.backoffMs * 2 ** attempt + Math.random() * this.cfg.backoffMs, MAX_WAIT_MS));
    }
    throw new Error(`${new URL(url).host} did not answer after ${this.cfg.maxRetries + 1} tries (${last})`);
  }

  async claude(stage: string, req: ClaudeRequest): Promise<ClaudeResult> {
    if (!this.cfg.anthropicKey) throw new Error("ANTHROPIC_API_KEY is not set");
    const tokens = Math.ceil(JSON.stringify(req).length / CHARS_PER_TOKEN);
    const tier = anthropicTier(req.model, tokens);
    const estimate = (tokens * tier.input + req.max_tokens * tier.output) / 1e6;
    this.budget.reserve(stage, estimate);
    let raw: { content: Block[]; stop_reason: string; usage: AnthropicUsage };
    try {
      raw = (await this.send(`${this.cfg.anthropicUrl}/v1/messages`, { "x-api-key": this.cfg.anthropicKey, "anthropic-version": "2023-06-01" }, req)) as typeof raw;
    } catch (e) {
      this.budget.release(estimate);
      throw e;
    }
    const usd = anthropicCost(req.model, raw.usage);
    this.budget.settle(stage, estimate, usd, {
      requests: 1,
      inputTokens: raw.usage.input_tokens,
      cacheWriteTokens: raw.usage.cache_creation_input_tokens ?? 0,
      cacheReadTokens: raw.usage.cache_read_input_tokens ?? 0,
      outputTokens: raw.usage.output_tokens,
    });
    const text = raw.content.filter((b): b is TextBlock => b.type === "text").map((b) => b.text).join("");
    return { text, content: raw.content, stopReason: raw.stop_reason, usage: raw.usage, usd };
  }

  async openai(stage: string, req: OpenAIRequest): Promise<OpenAIResult> {
    if (!this.cfg.openaiKey) throw new Error("OPENAI_API_KEY is not set");
    const p = priceOf(req.model);
    if (p.vendor !== "openai") throw new Error(`${req.model} is not an OpenAI model`);
    const tokens = Math.ceil(JSON.stringify(req).length / CHARS_PER_TOKEN);
    const estimate = (tokens * p.input + req.max_tokens * p.output) / 1e6;
    this.budget.reserve(stage, estimate);
    let raw: { choices: { message: { content: string | null } }[]; usage: OpenAIUsage };
    try {
      raw = (await this.send(`${this.cfg.openaiUrl}/v1/chat/completions`, { authorization: `Bearer ${this.cfg.openaiKey}` }, req)) as typeof raw;
    } catch (e) {
      this.budget.release(estimate);
      throw e;
    }
    const usd = openaiCost(req.model, raw.usage);
    const cached = raw.usage.prompt_tokens_details?.cached_tokens ?? 0;
    this.budget.settle(stage, estimate, usd, { requests: 1, inputTokens: raw.usage.prompt_tokens - cached, cacheReadTokens: cached, outputTokens: raw.usage.completion_tokens });
    return { text: raw.choices[0]?.message.content ?? "", usage: raw.usage, usd };
  }
}
