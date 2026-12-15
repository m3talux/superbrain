export class BudgetStop extends Error {
  constructor(readonly spent: number, readonly cap: number) {
    super(`the next request could take the run past the cap of $${cap.toFixed(2)} (spent $${spent.toFixed(4)}); stopping before it`);
  }
}

export interface StageUsage {
  requests: number;
  usd: number;
  cachedUsd: number;
  cachedRequests: number;
  inputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
}

export interface Tokens {
  requests?: number;
  inputTokens?: number;
  cacheWriteTokens?: number;
  cacheReadTokens?: number;
  outputTokens?: number;
}

const empty = (): StageUsage => ({ requests: 0, usd: 0, cachedUsd: 0, cachedRequests: 0, inputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 0 });

export class Budget {
  private stages: Record<string, StageUsage> = {};
  private inFlight = 0;
  stopped = false;

  constructor(readonly cap: number | null) {}

  private stage(name: string): StageUsage {
    return (this.stages[name] ??= empty());
  }

  total(): number {
    return Object.values(this.stages).reduce((n, s) => n + s.usd + s.cachedUsd, 0);
  }

  reserve(stage: string, estimate: number): void {
    this.stage(stage);
    if (this.cap !== null && this.total() + this.inFlight + estimate > this.cap) {
      this.stopped = true;
      throw new BudgetStop(this.total() + this.inFlight, this.cap);
    }
    this.inFlight += estimate;
  }

  release(estimate: number): void {
    this.inFlight -= estimate;
  }

  settle(stage: string, estimate: number, usd: number, t: Tokens): void {
    this.inFlight -= estimate;
    const s = this.stage(stage);
    s.usd += usd;
    s.requests += t.requests ?? 0;
    s.inputTokens += t.inputTokens ?? 0;
    s.cacheWriteTokens += t.cacheWriteTokens ?? 0;
    s.cacheReadTokens += t.cacheReadTokens ?? 0;
    s.outputTokens += t.outputTokens ?? 0;
  }

  addCached(stage: string, usd: number, t: Tokens = {}): void {
    const s = this.stage(stage);
    s.cachedUsd += usd;
    s.cachedRequests += t.requests ?? 0;
    s.inputTokens += t.inputTokens ?? 0;
    s.cacheWriteTokens += t.cacheWriteTokens ?? 0;
    s.cacheReadTokens += t.cacheReadTokens ?? 0;
    s.outputTokens += t.outputTokens ?? 0;
  }

  byStage(): Record<string, StageUsage> {
    return this.stages;
  }
}
