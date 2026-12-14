import { NOT_IMPLEMENTED, type Command } from "./types.js";

export const migrate: Command = {
  name: "migrate",
  summary: "import an existing brain",
  usage: 'superbrain migrate --from <path> [--apply]',
  options: {},
  lenient: true,
  run(ctx) {
    ctx.err("superbrain migrate: not implemented yet\n");
    return NOT_IMPLEMENTED;
  },
};
