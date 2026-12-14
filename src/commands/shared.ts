import fs from "node:fs";
import { readStoreConfig } from "../core/paths.js";
import type { CommandContext } from "./types.js";

export function requireStore(ctx: CommandContext): number {
  if (readStoreConfig(ctx.paths) && fs.existsSync(ctx.paths.store)) return 0;
  ctx.err(
    `superbrain: no store at ${ctx.paths.store} (SuperBrain home ${ctx.paths.home}). To create a store there, run \`superbrain init\`. ` +
      "If another store was meant, SUPERBRAIN_HOME or SUPERBRAIN_STORE points at the wrong place.\n",
  );
  return 1;
}
