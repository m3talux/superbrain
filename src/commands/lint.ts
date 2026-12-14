import { formatReport, lintFiles, lintRegisters, resolveTargets, summarise } from "../core/lint.js";
import type { Command } from "./types.js";

export const lint: Command = {
  name: "lint",
  summary: "check notes against the schema",
  usage: "superbrain lint [paths...]",
  options: {},
  run(ctx) {
    const { files, problems } = resolveTargets(ctx.paths, ctx.positionals, ctx.cwd);
    const report = lintFiles(ctx.paths, files, { checkDuplicates: ctx.positionals.length === 0 });
    const registers = ctx.positionals.length === 0 ? lintRegisters(ctx.paths) : [];
    const all = summarise([...problems, ...registers, ...report.entries], report.notes);
    ctx.out(formatReport(all));
    return all.errors > 0 ? 1 : 0;
  },
};
