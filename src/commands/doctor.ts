import fs from "node:fs";
import path from "node:path";
import { buildCatalogue } from "../core/catalogue.js";
import { lintStore } from "../core/lint.js";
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
    if (Number(process.versions.node.split(".")[0]) < 20) fail("node 20 or later is required");

    const cfg = readStoreConfig(p);
    if (!fs.existsSync(p.store)) fail(`store: nothing at ${p.store}; run \`superbrain init\``);
    else if (!cfg) fail(`store: ${p.store} has no format 2 config at .machine/config/store.json`);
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
    for (const e of entries) {
      if (!fs.existsSync(e.path)) {
        fail(`installed (${e.harness}): ${e.path} is missing`);
      } else if (e.kind === "block" && !fs.readFileSync(e.path, "utf8").includes(START)) {
        fail(`installed (${e.harness}): the marked block is gone from ${e.path}`);
      } else {
        ok(`installed (${e.harness}): ${e.path}`);
      }
    }

    const v1 = ["vault", "index.db", "sessions", "transcripts"].filter((n) => fs.existsSync(path.join(p.home, n)));
    if (v1.length > 0) ok(`v1 data found in ${p.home} (${v1.join(", ")}); left untouched`);
    return failed ? 1 : 0;
  },
};
