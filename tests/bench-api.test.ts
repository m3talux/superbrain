import { afterEach, describe, expect, it } from "vitest";
import { Api } from "../bench/api.js";
import { Budget, BudgetStop, UsageLimitStop } from "../bench/budget.js";
import { runPool } from "../bench/pool.js";
import { claudeReply, fakeApis, openaiReply, type FakeApis } from "./bench-fake-server.js";

let apis: FakeApis | undefined;
afterEach(async () => {
  await apis?.close();
  apis = undefined;
});

const make = (fake: FakeApis, budget = new Budget(null)) =>
  new Api({ anthropicUrl: fake.url, openaiUrl: fake.url, anthropicKey: "test-anthropic-key", openaiKey: "test-openai-key", backoffMs: 1, maxRetries: 4 }, budget);

describe("Anthropic requests", () => {
  it("sends the key and version in headers, reads the reply and prices the usage", async () => {
    apis = await fakeApis(() => claudeReply("hi", { input_tokens: 2000, output_tokens: 10, cache_read_input_tokens: 1000 }), () => openaiReply("yes"));
    const budget = new Budget(null);
    const r = await make(apis, budget).claude("answer", { model: "claude-haiku-5-5", max_tokens: 50, messages: [{ role: "user", content: "hello" }] });
    expect(r.text).toBe("hi");
    expect(apis.seen[0].headers["x-api-key"]).toBe("test-anthropic-key");
    expect(apis.seen[0].headers["anthropic-version"]).toBe("2023-06-01");
    expect(apis.seen[0].body.model).toBe("claude-haiku-5-5");
    expect(r.usd).toBeCloseTo((2000 * 0.1 + 1000 * 0.01 + 10 * 0.5) / 1e6, 12);
    expect(budget.byStage().answer.requests).toBe(1);
    expect(budget.total()).toBeCloseTo(r.usd, 12);
  });

  it("retries a 429 and a 500 and does not charge the failures", async () => {
    apis = await fakeApis((_r, n) => (n === 0 ? { status: 429, headers: { "retry-after": "0" }, json: { error: { message: "slow down" } } } : n === 1 ? { status: 500, json: {} } : claudeReply("ok")), () => openaiReply("yes"));
    const budget = new Budget(null);
    const r = await make(apis, budget).claude("answer", { model: "claude-haiku-5-5", max_tokens: 50, messages: [{ role: "user", content: "x" }] });
    expect(r.text).toBe("ok");
    expect(apis.anthropic).toHaveLength(3);
    expect(budget.byStage().answer.requests).toBe(1);
  });

  it("gives up after the retries and says what the server said, without the key", async () => {
    apis = await fakeApis(() => ({ status: 503, json: { error: { message: "overloaded" } } }), () => openaiReply("yes"));
    const err = await make(apis).claude("answer", { model: "claude-haiku-5-5", max_tokens: 5, messages: [{ role: "user", content: "x" }] }).catch((e: Error) => e);
    expect((err as Error).message).toMatch(/503.*overloaded/s);
    expect((err as Error).message).not.toContain("test-anthropic-key");
    expect(apis.anthropic).toHaveLength(5);
  });

  it("does not retry a 400", async () => {
    apis = await fakeApis(() => ({ status: 400, json: { error: { message: "bad field" } } }), () => openaiReply("yes"));
    await expect(make(apis).claude("answer", { model: "claude-haiku-5-5", max_tokens: 5, messages: [{ role: "user", content: "x" }] })).rejects.toThrow(/400.*bad field/s);
    expect(apis.anthropic).toHaveLength(1);
  });

  it("stops before a request that could pass the cap and sends nothing", async () => {
    apis = await fakeApis(() => claudeReply("x"), () => openaiReply("yes"));
    const api = make(apis, new Budget(0.0001));
    await expect(api.claude("recall", { model: "claude-haiku-5-5", max_tokens: 4000, messages: [{ role: "user", content: "x".repeat(300_000) }] })).rejects.toBeInstanceOf(BudgetStop);
    expect(apis.seen).toHaveLength(0);
  });
});

describe("OpenAI requests", () => {
  it("sends the official judge settings and reads the verdict and usage", async () => {
    apis = await fakeApis(() => claudeReply("x"), () => openaiReply("yes"));
    const budget = new Budget(null);
    const r = await make(apis, budget).openai("judge", { model: "gpt-4o-2024-08-06", messages: [{ role: "user", content: "p" }], n: 1, temperature: 0, max_tokens: 10 });
    expect(r.text).toBe("yes");
    expect(apis.seen[0].headers.authorization).toBe("Bearer test-openai-key");
    expect(apis.seen[0].body).toMatchObject({ model: "gpt-4o-2024-08-06", n: 1, temperature: 0, max_tokens: 10 });
    expect(r.usd).toBeCloseTo((300 * 2.5 + 1 * 10) / 1e6, 12);
  });
});

describe("pool", () => {
  it("runs no more tasks at once than there are lanes and gives each a lane number", async () => {
    let live = 0;
    let peak = 0;
    const lanes = new Set<number>();
    await runPool([1, 2, 3, 4, 5, 6], 2, async (_n, lane) => {
      lanes.add(lane);
      peak = Math.max(peak, ++live);
      await new Promise((r) => setTimeout(r, 5));
      live--;
    });
    expect(peak).toBe(2);
    expect([...lanes].sort()).toEqual([0, 1]);
  });

  it("stops handing out work after a budget stop and reports what it left", async () => {
    const done: number[] = [];
    const res = await runPool([1, 2, 3, 4, 5], 1, async (n) => {
      if (n === 3) throw new BudgetStop(1, 1);
      done.push(n);
    });
    expect(done).toEqual([1, 2]);
    expect(res.stopped).toBe(true);
    expect(res.left).toEqual([3, 4, 5]);
  });

  it("stops the same way on a usage limit", async () => {
    const res = await runPool([1, 2, 3], 1, async (n) => {
      if (n === 2) throw new UsageLimitStop("limit reached");
    });
    expect(res).toMatchObject({ stopped: true, left: [2, 3] });
  });

  it("rethrows any other error once the running tasks have finished", async () => {
    await expect(runPool([1, 2], 1, async (n) => { if (n === 1) throw new Error("boom"); })).rejects.toThrow("boom");
  });
});
