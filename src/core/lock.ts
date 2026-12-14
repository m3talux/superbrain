import fs from "node:fs";
import path from "node:path";

export interface LockOptions {
  timeoutMs?: number;
  staleMs?: number;
}

function sleep(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function holderIsDead(dir: string): boolean {
  let pid: number;
  try {
    pid = Number(fs.readFileSync(path.join(dir, "pid"), "utf8").trim());
  } catch {
    return false;
  }
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return false;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "ESRCH";
  }
}

function isStale(dir: string, staleMs: number): boolean {
  try {
    return holderIsDead(dir) || Date.now() - fs.statSync(dir).mtimeMs > staleMs;
  } catch {
    return false;
  }
}

export function withLock<T>(dir: string, fn: () => T, opts: LockOptions = {}): T {
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const staleMs = opts.staleMs ?? 60_000;
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      fs.mkdirSync(dir);
      break;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      if (isStale(dir, staleMs)) {
        fs.rmSync(dir, { recursive: true, force: true });
        continue;
      }
      if (Date.now() > deadline) throw new Error(`could not take the lock at ${dir} within ${timeoutMs} ms`);
      sleep(5);
    }
  }
  try {
    fs.writeFileSync(path.join(dir, "pid"), String(process.pid));
    return fn();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
