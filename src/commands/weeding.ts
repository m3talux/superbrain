import { NOT_IMPLEMENTED, type Command } from "./types.js";

export const weeding: Command = {
  name: "weeding",
  summary: "list notes due for review",
  usage: 'superbrain weeding',
  options: {},
  lenient: true,
  run(ctx) {
    ctx.err("superbrain weeding: not implemented yet\n");
    return NOT_IMPLEMENTED;
  },
};
