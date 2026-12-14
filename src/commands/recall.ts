import fs from "node:fs";
import { str } from "../session/args.js";
import { loadCatalogue, search } from "../session/recall.js";
import { readStoreConfig } from "../core/paths.js";
import type { Command } from "./types.js";

const FOOTER = "(a keyword pass over titles, cues and summaries; the Librarian's recall job reads the notes and picks by meaning)";

export const recall: Command = {
  name: "recall",
  summary: "answer a question from the catalogue",
  usage: 'superbrain recall "<question>" [--area a]',
  options: { area: { type: "string" } },
  lenient: true,
  run(ctx) {
    try {
      if (!readStoreConfig(ctx.paths) || !fs.existsSync(ctx.paths.store)) {
        throw new Error(`no store at ${ctx.paths.store}; run \`superbrain init\` first`);
      }
      const question = ctx.positionals.join(" ").trim();
      if (question === "") throw new Error('no question given; usage: superbrain recall "<question>" [--area a]');
      const hits = search(ctx.paths, loadCatalogue(ctx.paths), question, str(ctx.values.area));
      ctx.out(`${hits.length > 0 ? hits.join("\n") : "nothing held"}\n${FOOTER}\n`);
      return 0;
    } catch (e) {
      ctx.err(`recall: ${(e as Error).message}\n`);
      return 1;
    }
  },
};
