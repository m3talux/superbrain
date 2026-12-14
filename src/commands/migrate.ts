import path from "node:path";
import { readStoreConfig } from "../core/paths.js";
import { applyPlan } from "../migrate/apply.js";
import { planMigration } from "../migrate/plan.js";
import { formatReport } from "../migrate/report.js";
import { defaultSource, openSource } from "../migrate/source.js";
import { lintStore, formatReport as formatLint } from "../core/lint.js";
import { requireStore } from "./shared.js";
import type { Command } from "./types.js";

export const migrate: Command = {
  name: "migrate",
  summary: "import an existing brain",
  usage: "superbrain migrate [--from <path>] [--area <area>] [--apply]",
  options: { from: { type: "string" }, area: { type: "string" }, apply: { type: "boolean" } },
  run(ctx) {
    const missing = requireStore(ctx);
    if (missing) return missing;
    const config = readStoreConfig(ctx.paths)!;
    const area = typeof ctx.values.area === "string" ? ctx.values.area : config.areas[0];
    if (!config.areas.includes(area)) {
      ctx.err(`superbrain migrate: unknown area "${area}"; configured areas are ${config.areas.join(", ")}.\n`);
      return 1;
    }
    const from = typeof ctx.values.from === "string" ? path.resolve(ctx.cwd, ctx.values.from) : defaultSource(ctx.paths);
    if (!from) {
      ctx.err(`superbrain migrate: no source. Pass --from <path>; no vault was found through ${path.join(ctx.paths.home, "vault-path")} or ${path.join(ctx.paths.home, "vault")}.\n`);
      return 1;
    }
    const opened = openSource(from, ctx.paths.store);
    if (!opened.ok) {
      ctx.err(opened.error);
      return 1;
    }
    const apply = ctx.values.apply === true;
    const today = new Date().toISOString().slice(0, 10);
    const plan = planMigration({ paths: ctx.paths, source: opened.source, area, areas: config.areas, today });
    ctx.out(formatReport(plan, ctx.paths.store, apply));
    if (!apply) return 0;
    const done = applyPlan(ctx.paths, plan, today);
    if (done.log === null) {
      ctx.out("\nnothing to migrate\n");
      return 0;
    }
    ctx.out(`\nwrote ${done.migrated} notes and copied ${done.unfiled} to .machine/migration/unfiled/\nlog: ${done.log}\n`);
    if (done.brief) ctx.out("brief for the Librarian: .machine/migration/filing-brief.md\n");
    const report = lintStore(ctx.paths);
    ctx.out(`lint: ${report.errors} errors, ${report.warnings} warnings in ${report.notes} notes\n`);
    if (report.errors > 0) ctx.out(formatLint(report));
    ctx.out("run `superbrain finalise` to rebuild the catalogue and commit\n");
    return report.errors > 0 ? 1 : 0;
  },
};
