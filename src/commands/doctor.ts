import fs from "node:fs";
import path from "node:path";
import { LEGACY_PLUGIN, legacyPluginEnabled } from "../adapters/claude-code/index.js";
import { buildCatalogue } from "../core/catalogue.js";
import { lintStore } from "../core/lint.js";
import { checkNode, NODE_END_OF_LIFE, NODE_FLOOR } from "../core/node-support.js";
import { readManifest } from "../core/manifest.js";
import { readStoreConfig } from "../core/paths.js";
import { VERSION } from "../core/version.js";
import { KIND_FOLDERS } from "../core/store.js";
import type { Command } from "./types.js";

const START = "<!-- superbrain:start -->";

export const doctor: Command = {
  name: "doctor",
  summary: "check the store and what is installed",
  usage: "superbrain doctor",
  options: {},
  run(ctx) {
    const p = ctx.paths;
    let failed = false;
    const ok = (m: string) => ctx.out(`ok    ${m}\n`);
    const warn = (m: string) => ctx.out(`warn  ${m}\n`);
    const fail = (m: string) => {
      failed = true;
      ctx.out(`fail  ${m}\n`);
    };

    ok(`superbrain ${VERSION}, node ${process.versions.node}`);
    const node = checkNode(process.versions.node);
    if (!node.ok) fail(`node ${NODE_FLOOR} or later is required`);
    else if (node.endOfLife) warn(`node ${process.versions.node} is on a line that no longer gets security fixes (checked ${NODE_END_OF_LIFE.checked}); move to a supported line`);

    const cfg = readStoreConfig(p);
    if (!fs.existsSync(p.store)) fail(`store: nothing at ${p.store}; run \`superbrain init\``);
    else if (!cfg) fail(`store: ${p.store} has no format 1 config at .machine/config/store.json`);
    else {
      ok(`store: ${p.store} (areas: ${cfg.areas.join(", ")})`);
      const missing = KIND_FOLDERS.filter((k) => !fs.existsSync(path.join(p.store, k)));
      if (missing.length > 0) fail(`store: missing folders ${missing.join(", ")}`);
      const report = lintStore(p);
      if (report.errors > 0) fail(`lint: ${report.errors} errors in ${report.notes} notes; run \`superbrain lint\``);
      else ok(`lint: ${report.notes} notes, ${report.warnings} warnings`);
      let stale = true;
      try {
        stale = fs.readFileSync(p.catalogue, "utf8") !== buildCatalogue(p.store);
      } catch {
        stale = true;
      }
      if (stale) warn("catalogue: missing or out of date; run `superbrain index`");
      else ok("catalogue: up to date");
      ok(fs.existsSync(path.join(p.store, ".git")) ? "git: the store is a repository" : "git: the store is not a repository");
    }

    const { entries } = readManifest(p);
    if (entries.length === 0) ok("installed: nothing recorded");
    const groups = new Map<string, { files: number; blocks: number }>();
    for (const e of entries) {
      if (!fs.existsSync(e.path)) {
        fail(`installed (${e.harness}): ${e.path} is missing`);
      } else if (e.kind === "block" && !fs.readFileSync(e.path, "utf8").includes(START)) {
        fail(`installed (${e.harness}): the marked block is gone from ${e.path}`);
      }
      if (e.kind === "dir") continue;
      const key = e.scope ? `${e.harness} (${e.scope})` : e.harness;
      const g = groups.get(key) ?? { files: 0, blocks: 0 };
      if (e.kind === "file") g.files += 1;
      else g.blocks += 1;
      groups.set(key, g);
    }
    for (const [key, g] of groups) ok(`installed ${key}: ${g.files} files${g.blocks > 0 ? `, ${g.blocks} marked block${g.blocks > 1 ? "s" : ""}` : ""}`);

    for (const scope of ["user", "project"] as const) {
      const legacy = legacyPluginEnabled({ scope, userHome: p.userHome, projectDir: ctx.cwd });
      if (legacy.enabled) warn(`${LEGACY_PLUGIN} (SuperBrain 0.x) is enabled in ${legacy.file} (${scope} scope) beside SuperBrain 1.0, so both sets of hooks would run; disable the old plugin with /plugin`);
    }

    const legacyData = ["vault", "index.db", "sessions", "transcripts"].filter((n) => fs.existsSync(path.join(p.home, n)));
    if (legacyData.length > 0) ok(`0.x data found in ${p.home} (${legacyData.join(", ")}); left untouched`);
    return failed ? 1 : 0;
  },
};
