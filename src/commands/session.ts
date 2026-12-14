import { NOT_IMPLEMENTED, type Command } from "./types.js";

export const session: Command = {
  name: "session",
  summary: "open a session or check it can close",
  usage: 'superbrain session open|close-check [--id <id>] [--label <text>]',
  options: {},
  lenient: true,
  run(ctx) {
    ctx.err("superbrain session: not implemented yet\n");
    return NOT_IMPLEMENTED;
  },
};
