import type { CommandContext, OptionValues } from "../commands/types.js";

export function str(v: OptionValues[string]): string | undefined {
  const last = Array.isArray(v) ? v[v.length - 1] : v;
  return typeof last === "string" && last !== "" ? last : undefined;
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function readStdinIfPiped(ctx: CommandContext): Promise<string> {
  if (ctx.env === process.env && process.stdin.isTTY) return "";
  return ctx.stdin(500);
}

export function sessionIdFromJson(text: string): string | undefined {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  for (const key of ["session_id", "sessionId", "sessionID"]) {
    const v = obj[key];
    if (typeof v === "string" && v.trim() !== "") return v.trim();
  }
  return undefined;
}
