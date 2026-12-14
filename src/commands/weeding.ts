import { todayUtc } from "../session/args.js";
import { findWeeding, KINDS, plural, writeWeeding } from "../session/weeding.js";
import { requireStore } from "./shared.js";
import type { Command } from "./types.js";

export const weeding: Command = {
  name: "weeding",
  summary: "list notes due for review",
  usage: "superbrain weeding",
  options: {},
  lenient: true,
  run(ctx) {
    const err = requireStore(ctx);
    if (err) return err;
    try {
      const result = findWeeding(ctx.paths, todayUtc());
      writeWeeding(ctx.paths, result);
      ctx.out(`weeding: ${plural(result.flags.length)}\n`);
      for (const kind of KINDS) if (result.counts.has(kind)) ctx.out(`  ${kind}: ${result.counts.get(kind)}\n`);
      if (result.due) ctx.out("weeding due: run job:curate for a weeding pass, listed in .machine/weeding.md\n");
      return 0;
    } catch (e) {
      ctx.err(`superbrain weeding: ${(e as Error).message}\n`);
      return 1;
    }
  },
};
