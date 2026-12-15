import fs from "node:fs";
import path from "node:path";
import { adapters, findAdapter } from "../adapters/index.js";
import { removeRecorded } from "../adapters/shared.js";
import type { AdapterContext } from "../adapters/types.js";
import { INSTALL_LOCK_WAIT_MS, withLock } from "../core/lock.js";
import { readManifest } from "../core/manifest.js";
import { rejectStrayArguments } from "./shared.js";
import type { Command, CommandContext } from "./types.js";

function uninstallNow(ctx: CommandContext): number {
  const dryRun = ctx.values["dry-run"] === true;
  const scope = (ctx.values.scope ?? "user") as string;
  if (scope !== "user" && scope !== "project") {
    ctx.err(`superbrain uninstall: --scope must be user or project, got "${scope}".\n`);
    return 1;
  }
  const actx: AdapterContext = { scope, paths: ctx.paths, userHome: ctx.paths.userHome, projectDir: ctx.cwd, env: ctx.env, dryRun, held: { keep: new Set(), files: new Set() }, out: ctx.out, err: ctx.err };
  const only = typeof ctx.values.harness === "string" ? ctx.values.harness : undefined;
  if (only && !findAdapter(only) && !readManifest(ctx.paths).entries.some((e) => e.harness === only)) {
    ctx.err(`superbrain uninstall: nothing is recorded for "${only}".\n`);
    return 1;
  }
  const targets = only ? adapters.filter((a) => a.id === only) : adapters;
  const removed = new Set<string>();
  if (!dryRun) for (const a of targets) if (a.implemented) for (const f of a.uninstall(actx)) removed.add(f);
  const unread = [...(actx.held?.files ?? [])];
  const keep = [...(actx.held?.keep ?? [])];
  if (unread.length > 0) keep.push(...readManifest(ctx.paths).entries.filter((e) => e.harness === "core").map((e) => e.path));
  for (const f of removeRecorded(actx, only, { keep })) removed.add(f);
  if (!dryRun) {
    try {
      fs.rmdirSync(path.join(ctx.paths.home, "backups"));
    } catch {
      /* a folder that still holds something stays */
    }
  }
  for (const f of removed) ctx.out(`${dryRun ? "would remove" : "removed"} ${f}\n`);
  if (unread.length > 0) {
    ctx.out(`kept the hook scripts, the app and the manifest because ${unread.join(", ")} could not be read; repair it, then run superbrain uninstall again to finish the removal\n`);
  } else if (!only && !dryRun) {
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
}

export const uninstall: Command = {
  name: "uninstall",
  summary: "remove everything install wrote",
  usage: "superbrain uninstall [--harness <name>] [--scope user|project] [--dry-run]",
  options: { harness: { type: "string" }, scope: { type: "string" }, "dry-run": { type: "boolean" } },
  run(ctx) {
    const stray = rejectStrayArguments(ctx, "uninstall");
    if (stray !== 0) return stray;
    if (ctx.values["dry-run"] === true || !fs.existsSync(ctx.paths.home)) return uninstallNow(ctx);
    return withLock(ctx.paths.installLock, () => uninstallNow(ctx), { timeoutMs: INSTALL_LOCK_WAIT_MS });
  },
};
