import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export interface LockOptions {
  timeoutMs?: number;
  staleMs?: number;
}

export const INSTALL_LOCK_WAIT_MS = 120_000;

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

// WHY: two waiters can both judge a dead holder's lock stale. Renaming it to a name only this caller knows means one
// rename wins. The renamed directory is judged again, because a waiter that was slow may have moved a lock another
// waiter took in between; that one is handed back.
function breakStale(dir: string, staleMs: number): void {
  const grave = `${dir}.stale-${process.pid}-${crypto.randomBytes(4).toString("hex")}`;
  try {
    fs.renameSync(dir, grave);
  } catch {
    return;
  }
  if (isStale(grave, staleMs)) {
    fs.rmSync(grave, { recursive: true, force: true });
    return;
  }
  try {
    fs.renameSync(grave, dir);
  } catch {
    fs.rmSync(grave, { recursive: true, force: true });
  }
}

function acquire(dir: string, opts: LockOptions): () => void {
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
        breakStale(dir, staleMs);
        continue;
      }
      if (Date.now() > deadline) throw new Error(`could not take the lock at ${dir} within ${timeoutMs} ms`);
      sleep(5);
    }
  }
  const release = () => fs.rmSync(dir, { recursive: true, force: true });
  try {
    fs.writeFileSync(path.join(dir, "pid"), String(process.pid));
  } catch (e) {
    release();
    throw e;
  }
  return release;
}

export function withLock<T>(dir: string, fn: () => T, opts: LockOptions = {}): T {
  const release = acquire(dir, opts);
  try {
    return fn();
  } finally {
    release();
  }
}

export async function withLockAsync<T>(dir: string, fn: () => Promise<T>, opts: LockOptions = {}): Promise<T> {
  const release = acquire(dir, opts);
  try {
    return await fn();
  } finally {
    release();
  }
}
