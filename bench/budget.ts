export abstract class RunStop extends Error {}

export class BudgetStop extends RunStop {
  constructor(readonly spent: number, readonly cap: number) {
    super(`the next request could take the run past the cap of $${cap.toFixed(2)} (spent $${spent.toFixed(4)}); stopping before it`);
  }
}

export class SessionStop extends RunStop {
  constructor(readonly cap: number) {
    super(`the next run would pass the cap of ${cap} sessions; stopping before it`);
  }
}

export class UsageLimitStop extends RunStop {
  constructor(readonly said: string) {
    super(`Claude Code reported a usage or rate limit (${said}); stopping cleanly`);
  }
}

export class AllowListStop extends RunStop {
  constructor(readonly tools: string[]) {
    super(`the allow-list refused ${tools.join(", ")}; stopping without widening it`);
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
  seconds: number;
}

export interface Tokens {
  requests?: number;
  inputTokens?: number;
  cacheWriteTokens?: number;
  cacheReadTokens?: number;
  outputTokens?: number;
  seconds?: number;
}

const empty = (): StageUsage => ({ requests: 0, usd: 0, cachedUsd: 0, cachedRequests: 0, inputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 0, seconds: 0 });

export class Budget {
  private stages: Record<string, StageUsage> = {};
  private inFlight = 0;
  private started = 0;
  stopped = false;

  constructor(
    readonly cap: number | null,
    readonly maxSessions: number | null = null,
  ) {}

  private stage(name: string): StageUsage {
    return (this.stages[name] ??= empty());
  }

  total(): number {
    return Object.values(this.stages).reduce((n, s) => n + s.usd + s.cachedUsd, 0);
  }

  reserve(stage: string, estimate: number): void {
    this.stage(stage);
    if (this.maxSessions !== null && this.started >= this.maxSessions) {
      this.stopped = true;
      throw new SessionStop(this.maxSessions);
    }
    if (this.cap !== null && this.total() + this.inFlight + estimate > this.cap) {
      this.stopped = true;
      throw new BudgetStop(this.total() + this.inFlight, this.cap);
    }
    this.inFlight += estimate;
    this.started++;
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
    s.seconds += t.seconds ?? 0;
  }

  addCached(stage: string, usd: number, t: Tokens = {}): void {
    const s = this.stage(stage);
    s.cachedUsd += usd;
    s.cachedRequests += t.requests ?? 0;
    s.inputTokens += t.inputTokens ?? 0;
    s.cacheWriteTokens += t.cacheWriteTokens ?? 0;
    s.cacheReadTokens += t.cacheReadTokens ?? 0;
    s.outputTokens += t.outputTokens ?? 0;
    s.seconds += t.seconds ?? 0;
  }

  byStage(): Record<string, StageUsage> {
    return this.stages;
  }
}
