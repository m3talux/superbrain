import { RunStop } from "./budget.js";

export async function runPool<T>(items: T[], lanes: number, fn: (item: T, lane: number) => Promise<void>): Promise<{ stopped: boolean; left: T[]; reason?: string }> {
  let next = 0;
  let stopped = false;
  let reason: string | undefined;
  let failure: unknown;
  const worker = async (lane: number) => {
    while (!stopped && failure === undefined && next < items.length) {
      const at = next++;
      try {
        await fn(items[at], lane);
      } catch (e) {
        if (e instanceof RunStop) {
          stopped = true;
          reason ??= e.message;
          next = Math.min(next, at);
        } else {
          failure ??= e;
        }
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(lanes, items.length)) }, (_, lane) => worker(lane)));
  if (failure !== undefined) throw failure;
  return { stopped, left: items.slice(next), reason };
}
