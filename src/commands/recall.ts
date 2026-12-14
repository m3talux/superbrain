import { NOT_IMPLEMENTED, type Command } from "./types.js";

export const recall: Command = {
  name: "recall",
  summary: "answer a question from the catalogue",
  usage: 'superbrain recall "<question>" [--area a]',
  options: {},
  lenient: true,
  run(ctx) {
    ctx.err("superbrain recall: not implemented yet\n");
    return NOT_IMPLEMENTED;
  },
};
