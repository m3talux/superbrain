/*
 * Prices in US dollars per million tokens, read 2026-12-15 from
 *   https://platform.claude.com/docs/en/about-claude/pricing
 *   https://platform.claude.com/docs/en/about-claude/models/overview
 *   https://developers.openai.com/api/docs/models/gpt-4o
 * Claude cache reads cost 10% of the base input price and five-minute cache writes 1.25 times it. Where a model has a
 * higher tier, a request whose prompt (all input tokens, cache reads and writes included) is over `tierAbove`
 * tokens is billed at the higher tier for every token. Add a model here before running it: a model with no entry
 * has no price and the runner refuses to start.
 */

export interface ClaudePrice {
  vendor: "anthropic";
  input: number;
  output: number;
  high?: { input: number; output: number };
  tierAbove: number;
}

export interface OpenAIPrice {
  vendor: "openai";
  input: number;
  cachedInput: number;
  output: number;
}

export type Price = ClaudePrice | OpenAIPrice;

export const CACHE_READ_FACTOR = 0.1;
export const CACHE_WRITE_FACTOR = 1.25;

const PRICES: Record<string, Price> = {
  "claude-haiku-5-5": { vendor: "anthropic", input: 0.1, output: 0.5, high: { input: 0.5, output: 2.5 }, tierAbove: 100_000 },
  "claude-sonnet-5-5": { vendor: "anthropic", input: 2, output: 10, tierAbove: 100_000 },
  "gpt-4o-2024-08-06": { vendor: "openai", input: 2.5, cachedInput: 1.25, output: 10 },
};

const ALIASES: Record<string, string> = { "gpt-4o": "gpt-4o-2024-08-06" };

export function canonicalModel(model: string): string {
  return ALIASES[model] ?? model;
}

export function priceOf(model: string): Price {
  const p = PRICES[canonicalModel(model)];
  if (!p) throw new Error(`no price for model "${model}" in bench/prices.ts; add its prices there with their source before running it`);
  return p;
}

export interface AnthropicUsage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

export interface OpenAIUsage {
  prompt_tokens: number;
  completion_tokens: number;
  prompt_tokens_details?: { cached_tokens?: number | null } | null;
}

export function anthropicTier(model: string, promptTokens: number): { input: number; output: number } {
  const p = priceOf(model);
  if (p.vendor !== "anthropic") throw new Error(`${model} is not a Claude model`);
  return p.high && promptTokens > p.tierAbove ? p.high : p;
}

export function anthropicCost(model: string, u: AnthropicUsage): number {
  const write = u.cache_creation_input_tokens ?? 0;
  const read = u.cache_read_input_tokens ?? 0;
  const tier = anthropicTier(model, u.input_tokens + write + read);
  return (u.input_tokens * tier.input + write * tier.input * CACHE_WRITE_FACTOR + read * tier.input * CACHE_READ_FACTOR + u.output_tokens * tier.output) / 1e6;
}

export function openaiCost(model: string, u: OpenAIUsage): number {
  const p = priceOf(model);
  if (p.vendor !== "openai") throw new Error(`${model} is not an OpenAI model`);
  const cached = u.prompt_tokens_details?.cached_tokens ?? 0;
  return ((u.prompt_tokens - cached) * p.input + cached * p.cachedInput + u.completion_tokens * p.output) / 1e6;
}
