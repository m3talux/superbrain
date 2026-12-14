import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { writeCatalogue } from "../core/catalogue.js";
import { assignMissingIds } from "../core/ids.js";
import { formatReport, lintStore } from "../core/lint.js";
import { requireStore } from "./shared.js";
import type { Command, CommandContext } from "./types.js";

function commit(ctx: CommandContext): string {
  const store = ctx.paths.store;
  if (!fs.existsSync(path.join(store, ".git"))) return "not a git repository; nothing committed";
  const git = (...args: string[]) => execFileSync("git", args, { cwd: store, env: ctx.env, stdio: "pipe" });
  try {
    git("add", "-A");
    try {
      git("diff", "--cached", "--quiet");
      return "nothing to commit";
    } catch {
      git("commit", "-q", "-m", "update memory store");
      return "committed";
    }
  } catch (e) {
    const detail = String((e as { stderr?: Buffer }).stderr ?? (e as Error).message).trim().split("\n")[0];
    return `WARNING: could not commit (${detail})`;
  }
}

export const finalise: Command = {
  name: "finalise",
  summary: "finish a Librarian job: mint ids, lint, rebuild the catalogue, commit",
  usage: "superbrain finalise",
  options: {},
  run(ctx) {
    const err = requireStore(ctx);
    if (err) return err;
    const minted = assignMissingIds(ctx.paths);
    for (const m of minted) ctx.out(`minted ${m.id} for ${m.rel}\n`);
    const report = lintStore(ctx.paths);
    ctx.out(formatReport(report));
    ctx.out(`catalogue rebuilt: ${writeCatalogue(ctx.paths)} notes\n`);
    ctx.out(`${commit(ctx)}\n`);
    return report.errors > 0 ? 1 : 0;
  },
};
