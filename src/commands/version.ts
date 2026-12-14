import { VERSION } from "../core/version.js";
import type { Command } from "./types.js";

export const version: Command = {
  name: "version",
  summary: "print the version",
  usage: "superbrain version",
  options: {},
  run(ctx) {
    ctx.out(`${VERSION}\n`);
    return 0;
  },
};
