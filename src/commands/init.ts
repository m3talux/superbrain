import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { atomicWrite } from "../core/atomic.js";
import { writeCatalogue } from "../core/catalogue.js";
import { contentDir } from "../core/content.js";
import { DEFAULT_AREAS, readHomeConfig, readStoreConfig, resolvePaths } from "../core/paths.js";
import { KIND_FOLDERS } from "../core/store.js";
import type { Command } from "./types.js";

const GITIGNORE = [".machine/index.md", ".machine/weeding.md", ".machine/locks/", ""].join("\n");

function writeIfAbsent(file: string, content: string): boolean {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(file, content, { flag: "wx" });
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw e;
  }
}

function readmeFor(content: string | null, folder: string): string {
  if (content) {
    const file = path.join(content, "store", folder, "README.md");
    if (fs.existsSync(file)) return fs.readFileSync(file, "utf8");
  }
  return `# ${folder}: notes of this kind live here; the full schema ships with the packaged content.\n`;
}

export const init: Command = {
  name: "init",
  summary: "create the store",
  usage: "superbrain init [--store <path>] [--areas a,b]",
  options: { store: { type: "string" }, areas: { type: "string" } },
  run(ctx) {
    const areas = typeof ctx.values.areas === "string" ? ctx.values.areas.split(",").map((a) => a.trim()) : DEFAULT_AREAS;
    const bad = areas.filter((a) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a));
    if (areas.length === 0 || bad.length > 0) {
      ctx.err(`superbrain init: areas must be lower-case words joined by hyphens, got ${bad.map((b) => `"${b}"`).join(", ") || "none"}.\n`);
      return 1;
    }
    let paths = ctx.paths;
    if (typeof ctx.values.store === "string") {
      const store = path.resolve(ctx.cwd, ctx.values.store);
      paths = resolvePaths({ ...ctx.env, SUPERBRAIN_STORE: store });
      const cfg = readHomeConfig(paths.config);
      atomicWrite(paths.config, `${JSON.stringify({ ...cfg, store }, null, 2)}\n`);
    }
    if (readStoreConfig(paths)) {
      ctx.out(`store already initialised at ${paths.store}; nothing changed\n`);
      return 0;
    }
    const content = contentDir(ctx.env);
    for (const folder of KIND_FOLDERS) writeIfAbsent(path.join(paths.store, folder, "README.md"), readmeFor(content, folder));
    for (const area of areas) writeIfAbsent(path.join(paths.machine, "topics", `${area}.md`), `# Topics: ${area}\n\nEach topic is a "## <slug>" entry with topic_type, description, borders, aliases, status, decided and reason.\n`);
    writeIfAbsent(path.join(paths.store, ".gitignore"), GITIGNORE);
    writeIfAbsent(paths.storeConfig, `${JSON.stringify({ format: 1, areas, owner: null }, null, 2)}\n`);
    writeCatalogue(paths);
    let git = "git not found; the store is not under version control";
    if (!fs.existsSync(path.join(paths.store, ".git"))) {
      try {
        execFileSync("git", ["init", "-q"], { cwd: paths.store, env: ctx.env, stdio: "ignore" });
        git = "git repository created";
      } catch {
        git = "git not found; the store is not under version control";
      }
    } else {
      git = "already a git repository";
    }
    ctx.out(`store created at ${paths.store}\nareas: ${areas.join(", ")}\n${git}\n`);
    return 0;
  },
};
