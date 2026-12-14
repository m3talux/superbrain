import fs from "node:fs";
import { readStoreConfig } from "../core/paths.js";
import type { CommandContext } from "./types.js";

export function requireStore(ctx: CommandContext): number {
  if (readStoreConfig(ctx.paths) && fs.existsSync(ctx.paths.store)) return 0;
  ctx.err(`superbrain: no store at ${ctx.paths.store}. Run \`superbrain init\` first.\n`);
  return 1;
}
