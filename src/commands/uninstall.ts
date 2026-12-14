import fs from "node:fs";
import { adapters, findAdapter } from "../adapters/index.js";
import { removeRecorded } from "../adapters/shared.js";
import type { AdapterContext } from "../adapters/types.js";
import { readManifest } from "../core/manifest.js";
import type { Command } from "./types.js";

export const uninstall: Command = {
  name: "uninstall",
  summary: "remove everything install wrote",
  usage: "superbrain uninstall [--harness <name>] [--dry-run]",
  options: { harness: { type: "string" }, "dry-run": { type: "boolean" } },
  run(ctx) {
    const dryRun = ctx.values["dry-run"] === true;
    const actx: AdapterContext = { scope: "user", paths: ctx.paths, userHome: ctx.paths.userHome, projectDir: ctx.cwd, env: ctx.env, dryRun };
    const only = typeof ctx.values.harness === "string" ? ctx.values.harness : undefined;
    if (only && !findAdapter(only) && !readManifest(ctx.paths).entries.some((e) => e.harness === only)) {
      ctx.err(`superbrain uninstall: nothing is recorded for "${only}".\n`);
      return 1;
    }
    const targets = only ? adapters.filter((a) => a.id === only) : adapters;
    for (const a of targets) if (a.implemented && !dryRun) a.uninstall(actx);
    for (const path of removeRecorded(actx, only)) ctx.out(`${dryRun ? "would remove" : "removed"} ${path}\n`);
    if (!only && !dryRun) {
      fs.rmSync(ctx.paths.appDir, { recursive: true, force: true });
      fs.rmSync(ctx.paths.shim, { force: true });
      try {
        fs.rmdirSync(ctx.paths.binDir);
      } catch {
        /* a directory the user put other files in stays */
      }
      if (readManifest(ctx.paths).entries.length === 0) fs.rmSync(ctx.paths.installed, { force: true });
    }
    return 0;
  },
};
