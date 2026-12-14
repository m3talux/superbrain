import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withLock } from "../src/core/lock.js";

const DEAD = 2147483646;
let root: string;
let lock: string;
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "sb-lock-"));
  lock = path.join(root, "locks", "t");
  fs.mkdirSync(lock, { recursive: true });
  fs.writeFileSync(path.join(lock, "pid"), String(DEAD));
});
afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(root, { recursive: true, force: true });
});

function onFirstJudgement(act: () => void): void {
  const real = process.kill.bind(process);
  let acted = false;
  vi.spyOn(process, "kill").mockImplementation(((pid: number, signal?: string | number) => {
    if (pid === DEAD) {
      if (!acted) {
        acted = true;
        act();
      }
      throw Object.assign(new Error("no such process"), { code: "ESRCH" });
    }
    return real(pid, signal);
  }) as typeof process.kill);
}

describe("breaking a dead holder's lock", () => {
  it("does not take a lock another waiter has just taken", () => {
    onFirstJudgement(() => {
      fs.rmSync(lock, { recursive: true, force: true });
      fs.mkdirSync(lock);
      fs.writeFileSync(path.join(lock, "pid"), String(process.pid));
    });
    let ran = false;
    expect(() => withLock(lock, () => (ran = true), { timeoutMs: 150 })).toThrow(/could not take the lock/);
    expect(ran).toBe(false);
    expect(fs.readFileSync(path.join(lock, "pid"), "utf8")).toBe(String(process.pid));
  });

  it("carries on when another waiter broke and released it first", () => {
    onFirstJudgement(() => fs.rmSync(lock, { recursive: true, force: true }));
    expect(withLock(lock, () => "ok", { timeoutMs: 500 })).toBe("ok");
    expect(fs.readdirSync(path.dirname(lock))).toEqual([]);
  });

  it("leaves nothing behind after breaking a dead lock", () => {
    expect(withLock(lock, () => "ok", { timeoutMs: 500 })).toBe("ok");
    expect(fs.readdirSync(path.dirname(lock))).toEqual([]);
  });
});
