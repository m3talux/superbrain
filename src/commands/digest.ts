import { NOT_IMPLEMENTED, type Command } from "./types.js";

export const digest: Command = {
  name: "digest",
  summary: "print the session-start digest",
  usage: 'superbrain digest [--area a] [--days 7]',
  options: {},
  lenient: true,
  run(ctx) {
    ctx.err("superbrain digest: not implemented yet\n");
    return NOT_IMPLEMENTED;
  },
};
