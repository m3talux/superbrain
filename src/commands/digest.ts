import { str } from "../session/args.js";
import { buildDigest } from "../session/digest.js";
import { requireStore } from "./shared.js";
import type { Command } from "./types.js";

export const digest: Command = {
  name: "digest",
  summary: "print the session-start digest",
  usage: "superbrain digest [--area a] [--days 7]",
  options: { area: { type: "string" }, days: { type: "string" } },
  lenient: true,
  run(ctx) {
    const err = requireStore(ctx);
    if (err) return err;
    const raw = str(ctx.values.days) ?? "7";
    const days = Number(raw);
    if (!/^\d+$/.test(raw) || days < 1) {
      ctx.err(`superbrain digest: --days must be a whole number of days, got "${raw}".\n`);
      return 1;
    }
    ctx.out(`${buildDigest(ctx.paths, { area: str(ctx.values.area), days })}\n`);
    return 0;
  },
};
