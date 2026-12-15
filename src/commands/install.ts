import fs from "node:fs";
import path from "node:path";
import { adapters, findAdapter } from "../adapters/index.js";
import {
  fillPlaceholders,
  howToCallWithoutSubagents,
  readCharter,
  readInstruction,
  writeManagedFile,
} from "../adapters/shared.js";
import type { Adapter, AdapterContext, Scope } from "../adapters/types.js";
import { atomicWrite } from "../core/atomic.js";
import { contentDir, packageRoot } from "../core/content.js";
import { INSTALL_LOCK_WAIT_MS, withLockAsync } from "../core/lock.js";
import { recordEntry } from "../core/manifest.js";
import { readStoreConfig, type Paths } from "../core/paths.js";
import { VERSION } from "../core/version.js";
import { fileURLToPath } from "node:url";
import { init } from "./init.js";
import { rejectStrayArguments } from "./shared.js";
import { NOT_IMPLEMENTED, type Command, type CommandContext } from "./types.js";

const HARNESS_CORE = "core";

function appSource(): string {
  const here = fileURLToPath(import.meta.url);
  if (here.endsWith(".mjs")) return here;
  const root = packageRoot();
  const bundle = root ? path.join(root, "dist", "superbrain.mjs") : "";
  if (!bundle || !fs.existsSync(bundle)) throw new Error("no bundled app found; run `npm run build` first");
  return bundle;
}

function copyTree(from: string, to: string): void {
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true });
}

const shellQuote = (value: string): string => `'${value.replaceAll("'", "'\\''")}'`;

function shimScript(ctx: CommandContext): string {
  const p = ctx.paths;
  const defaults: Array<[string, string]> = [["SUPERBRAIN_HOME", p.home]];
  if (ctx.env.SUPERBRAIN_STORE) defaults.push(["SUPERBRAIN_STORE", p.store]);
  const lines = defaults.map(([name, value]) => `if [ -z "\${${name}:-}" ]; then ${name}=${shellQuote(value)}; export ${name}; fi`);
  return `#!/bin/sh\n${lines.join("\n")}\nexec node ${shellQuote(p.appFile)} "$@"\n`;
}

function installCore(ctx: CommandContext): void {
  const p = ctx.paths;
  const source = appSource();
  if (path.resolve(source) !== path.resolve(p.appFile)) {
    atomicWrite(p.appFile, fs.readFileSync(source), 0o644);
  }
  atomicWrite(path.join(p.appDir, "package.json"), `${JSON.stringify({ name: "superbrain", version: VERSION, type: "module" }, null, 2)}\n`);
  const content = contentDir(ctx.env);
  if (content && path.resolve(content) !== path.resolve(p.appDir, "content")) copyTree(content, path.join(p.appDir, "content"));
  else if (!content) ctx.err("superbrain install: warning: no packaged content found; adapters that need it will fail\n");
  atomicWrite(p.shim, shimScript(ctx), 0o755);
  fs.chmodSync(p.shim, 0o755);
  recordEntry(p, { harness: HARNESS_CORE, kind: "file", path: p.appFile });
  recordEntry(p, { harness: HARNESS_CORE, kind: "file", path: p.shim });
}

function orchestratorFile(p: Paths): string {
  return path.join(p.home, "instructions", "for-orchestrators.md");
}

function orchestratorCharterFile(p: Paths): string {
  return path.join(p.home, "instructions", "librarian-charter.md");
}

function installOrchestratorText(ctx: AdapterContext): string {
  const charterPath = orchestratorCharterFile(ctx.paths);
  const charter = fillPlaceholders(readCharter(ctx.env), ctx, { charterPath, howToCallLibrarian: howToCallWithoutSubagents(charterPath) });
  const file = orchestratorFile(ctx.paths);
  writeManagedFile(ctx, HARNESS_CORE, charterPath, charter);
  writeManagedFile(ctx, HARNESS_CORE, file, fillPlaceholders(readInstruction(ctx.env, "for-orchestrators"), ctx, { charterPath }));
  return file;
}

export interface InstallOptions {
  scope: Scope;
  dryRun: boolean;
}

async function installLocked(ctx: CommandContext, selected: Adapter[], opts: InstallOptions): Promise<number> {
  const adapterCtx: AdapterContext = {
    scope: opts.scope,
    paths: ctx.paths,
    userHome: ctx.paths.userHome,
    projectDir: ctx.cwd,
    env: ctx.env,
    dryRun: opts.dryRun,
    out: ctx.out,
    err: ctx.err,
  };
  if (opts.dryRun) {
    ctx.out(`would copy the app to ${ctx.paths.appFile}\nwould write the shim ${ctx.paths.shim}\nwould write the orchestrator text ${orchestratorFile(ctx.paths)}\n`);
    if (!readStoreConfig(ctx.paths)) ctx.out(`would create the store at ${ctx.paths.store}\n`);
    for (const a of selected) {
      const plan = a.plan(adapterCtx);
      ctx.out(`${a.id}:\n`);
      for (const f of plan.files) ctx.out(`  write ${f.path}\n`);
      for (const b of plan.blocks) ctx.out(`  insert marked block in ${b.path}\n`);
      for (const n of plan.notes) ctx.out(`  note: ${n}\n`);
    }
    return 0;
  }

  if (!readStoreConfig(ctx.paths)) {
    const code = await init.run({ ...ctx, values: {}, positionals: [] });
    if (code !== 0) return code;
  }
  installCore(ctx);
  ctx.out(`app installed at ${ctx.paths.appFile}\nshim at ${ctx.paths.shim}\n`);
  const orchestrator = installOrchestratorText({ ...adapterCtx, scope: "user" });
  ctx.out(`for an orchestrator of your own, paste ${orchestrator} into its instructions\n`);

  let code = 0;
  if (selected.length === 0) ctx.out("no supported harness detected; name one with --harness <name>, or use --harness generic for any other harness\n");
  for (const a of selected) {
    if (!a.implemented) {
      ctx.out(`${a.id}: not implemented yet\n`);
      code = Math.max(code, NOT_IMPLEMENTED);
      continue;
    }
    try {
      a.install(adapterCtx);
      ctx.out(`${a.id}: installed\n`);
    } catch (e) {
      ctx.err(`${a.id}: install failed: ${(e as Error).message}\n`);
      code = 1;
    }
  }
  return code;
}

export async function installWith(ctx: CommandContext, selected: Adapter[], opts: InstallOptions): Promise<number> {
  if (opts.dryRun) return installLocked(ctx, selected, opts);
  return withLockAsync(ctx.paths.installLock, () => installLocked(ctx, selected, opts), { timeoutMs: INSTALL_LOCK_WAIT_MS });
}

export const install: Command = {
  name: "install",
  summary: "install the app and wire it into a harness",
  usage: "superbrain install [--harness <name>|--all] [--scope user|project] [--dry-run]",
  options: { harness: { type: "string" }, all: { type: "boolean" }, scope: { type: "string" }, "dry-run": { type: "boolean" } },
  async run(ctx) {
    const stray = rejectStrayArguments(ctx, "install");
    if (stray !== 0) return stray;
    if (ctx.values.all === true && typeof ctx.values.harness === "string") {
      ctx.err("superbrain install: --all and --harness cannot be used together.\n");
      return 1;
    }
    const scope = (ctx.values.scope ?? "user") as string;
    if (scope !== "user" && scope !== "project") {
      ctx.err(`superbrain install: --scope must be user or project, got "${scope}".\n`);
      return 1;
    }
    let selected: Adapter[];
    if (typeof ctx.values.harness === "string") {
      const a = findAdapter(ctx.values.harness);
      if (!a) {
        ctx.err(`superbrain install: unknown harness "${ctx.values.harness}". Known: ${adapters.map((x) => x.id).join(", ")}.\n`);
        return 1;
      }
      selected = [a];
    } else {
      const probe = { userHome: ctx.paths.userHome, projectDir: ctx.cwd, env: ctx.env };
      selected = adapters.filter((a) => a.detect(probe));
      if (selected.length > 0) ctx.out(`detected: ${selected.map((a) => a.id).join(", ")}\n`);
    }
    return installWith(ctx, selected, { scope, dryRun: ctx.values["dry-run"] === true });
  },
};
