import { describe, expect, it } from "vitest";
import { AllowListStop, Budget, BudgetStop, RunStop, SessionStop, UsageLimitStop } from "../bench/budget.js";
import { anthropicCost, canonicalModel, openaiCost, priceOf } from "../bench/prices.js";

describe("price table", () => {
  it("prices an Anthropic response from its four usage fields, cache reads at a tenth and writes at 1.25 times", () => {
    const usd = anthropicCost("claude-haiku-5-5", { input_tokens: 1_000_000, output_tokens: 1_000_000, cache_creation_input_tokens: 1_000_000, cache_read_input_tokens: 1_000_000 });
    expect(usd).toBeCloseTo(0.5 + 2.5 + 0.5 * 1.25 + 0.5 * 0.1, 10);
  });

  it("uses the base tier up to 100,000 prompt tokens and the higher one above, counting cached tokens in the total", () => {
    const base = anthropicCost("claude-haiku-5-5", { input_tokens: 100_000, output_tokens: 0 });
    expect(base).toBeCloseTo(0.01, 10);
    const high = anthropicCost("claude-haiku-5-5", { input_tokens: 1, output_tokens: 0, cache_read_input_tokens: 100_000 });
    expect(high).toBeCloseTo((1 * 0.5 + 100_000 * 0.05) / 1e6, 10);
  });

  it("treats null cache fields as zero", () => {
    expect(anthropicCost("claude-haiku-5-5", { input_tokens: 10, output_tokens: 10, cache_creation_input_tokens: null, cache_read_input_tokens: null })).toBeCloseTo((10 * 0.1 + 10 * 0.5) / 1e6, 12);
  });

  it("prices an OpenAI response with cached prompt tokens at the cached rate", () => {
    const usd = openaiCost("gpt-4o-2024-08-06", { prompt_tokens: 1000, completion_tokens: 10, prompt_tokens_details: { cached_tokens: 400 } });
    expect(usd).toBeCloseTo((600 * 2.5 + 400 * 1.25 + 10 * 10) / 1e6, 12);
  });

  it("knows the judge by its short name and refuses a model it has no price for", () => {
    expect(canonicalModel("gpt-4o")).toBe("gpt-4o-2024-08-06");
    expect(() => priceOf("some-new-model")).toThrow(/no price/);
  });
});

describe("budget", () => {
  it("stops before the request that would pass the cap, counting what is in flight", () => {
    const b = new Budget(1);
    b.reserve("ingest", 0.4);
    b.reserve("ingest", 0.4);
    expect(() => b.reserve("ingest", 0.4)).toThrow(BudgetStop);
    b.settle("ingest", 0.4, 0.1, { requests: 1 });
    b.reserve("ingest", 0.4);
    expect(b.total()).toBeCloseTo(0.1, 10);
    expect(() => b.reserve("ingest", 0.4)).toThrow(BudgetStop);
  });

  it("charges the real cost on settling, not the estimate", () => {
    const b = new Budget(10);
    b.reserve("recall", 5);
    b.settle("recall", 5, 0.25, { requests: 1 });
    expect(b.total()).toBe(0.25);
  });

  it("counts the cost of cached results toward the total without a request", () => {
    const b = new Budget(1);
    b.addCached("ingest", 0.9);
    expect(() => b.reserve("ingest", 0.2)).toThrow(BudgetStop);
    expect(b.byStage().ingest.cachedUsd).toBeCloseTo(0.9, 10);
    expect(b.byStage().ingest.requests).toBe(0);
  });

  it("never stops when there is no cap", () => {
    const b = new Budget(null);
    b.reserve("answer", 1e9);
  });

  it("releases a reservation whose request failed", () => {
    const b = new Budget(1);
    b.reserve("answer", 0.9);
    b.release(0.9);
    b.reserve("answer", 0.9);
  });
});

describe("session cap", () => {
  it("stops before the run that would pass the number of sessions, and counts only the runs this invocation starts", () => {
    const b = new Budget(null, 2);
    b.reserve("ingest", 0);
    b.reserve("ingest", 0);
    expect(() => b.reserve("ingest", 0)).toThrow(SessionStop);
    expect(b.stopped).toBe(true);
  });

  it("does not count a result taken from the cache as a session", () => {
    const b = new Budget(null, 1);
    b.addCached("ingest", 0.5, { requests: 1 });
    b.reserve("ingest", 0);
  });

  it("keeps the seconds a stage took, cached ones included", () => {
    const b = new Budget(null);
    b.reserve("ingest", 0);
    b.settle("ingest", 0, 0.1, { requests: 1, seconds: 12 });
    b.addCached("ingest", 0.1, { requests: 1, seconds: 8 });
    expect(b.byStage().ingest.seconds).toBe(20);
  });

  it("makes every kind of stop one family", () => {
    for (const e of [new BudgetStop(1, 1), new SessionStop(2), new UsageLimitStop("limit reached"), new AllowListStop(["Bash"])]) expect(e).toBeInstanceOf(RunStop);
    expect(new AllowListStop(["Bash", "WebFetch"]).message).toMatch(/Bash, WebFetch/);
  });
});

