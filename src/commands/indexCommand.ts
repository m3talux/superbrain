import { writeCatalogue } from "../core/catalogue.js";
import { requireStore } from "./shared.js";
import type { Command } from "./types.js";

export const indexCommand: Command = {
  name: "index",
  summary: "rebuild the catalogue",
  usage: "superbrain index",
  options: {},
  run(ctx) {
    const err = requireStore(ctx);
    if (err) return err;
    ctx.out(`catalogue rebuilt: ${writeCatalogue(ctx.paths)} notes\n`);
    return 0;
  },
};
