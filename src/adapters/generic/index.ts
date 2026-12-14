import fs from "node:fs";
import path from "node:path";
import { recordEntry } from "../../core/manifest.js";
import {
  fillPlaceholders,
  howToCallWithoutSubagents,
  installSkillFolder,
  readCharter,
  readInstruction,
  readSkills,
  removeRecorded,
  writeManagedBlock,
  writeManagedFile,
} from "../shared.js";
import type { Adapter, AdapterContext, AdapterPlan, PlannedFile } from "../types.js";

const ID = "generic";

function layout(ctx: AdapterContext) {
  const charterPath = path.join(ctx.paths.home, "librarian", "charter.md");
  const root = ctx.scope === "project" ? ctx.projectDir : ctx.userHome;
  return {
    charterPath,
    skillsRoot: path.join(root, ".agents", "skills"),
    agentsFile: path.join(ctx.projectDir, "AGENTS.md"),
    contractFile: path.join(ctx.paths.home, "instructions", "driving-contract.md"),
    values: { charterPath, howToCallLibrarian: howToCallWithoutSubagents(charterPath) },
  };
}

function recordNewDirs(ctx: AdapterContext, file: string, stopAt: string): void {
  if (ctx.dryRun) return;
  const fresh: string[] = [];
  for (let d = path.dirname(file); d.length > stopAt.length && !fs.existsSync(d); d = path.dirname(d)) fresh.push(d);
  for (const d of fresh) recordEntry(ctx.paths, { harness: ID, kind: "dir", path: d });
}

function build(ctx: AdapterContext) {
  const l = layout(ctx);
  const contract = fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, l.values);
  const files: PlannedFile[] = [{ path: l.charterPath, content: fillPlaceholders(readCharter(ctx.env), ctx, l.values) }];
  for (const skill of readSkills(ctx.env)) {
    for (const f of skill.files) files.push({ path: path.join(l.skillsRoot, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, l.values) });
  }
  if (ctx.scope === "user") files.push({ path: l.contractFile, content: contract });
  return { l, contract, files };
}

function pasteLine(file: string): string {
  return `paste the text above into the instruction file your harness always loads (often AGENTS.md); it is also saved at ${file} so a harness can be pointed at it`;
}

export const generic: Adapter = {
  id: ID,
  name: "Generic AGENTS.md",
  implemented: true,
  detect: () => false,
  plan(ctx): AdapterPlan {
    const { l, contract, files } = build(ctx);
    if (ctx.scope === "project") return { files, blocks: [{ path: l.agentsFile, text: contract }], notes: [] };
    return { files, blocks: [], notes: [pasteLine(l.contractFile)] };
  },
  install(ctx) {
    const { l, contract } = build(ctx);
    recordNewDirs(ctx, l.charterPath, ctx.paths.home);
    recordNewDirs(ctx, path.join(l.skillsRoot, "x"), ctx.scope === "project" ? ctx.projectDir : ctx.userHome);
    writeManagedFile(ctx, ID, l.charterPath, fillPlaceholders(readCharter(ctx.env), ctx, l.values));
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, l.skillsRoot, l.values);
    if (ctx.scope === "project") {
      writeManagedBlock(ctx, ID, l.agentsFile, contract);
      return;
    }
    recordNewDirs(ctx, l.contractFile, ctx.paths.home);
    writeManagedFile(ctx, ID, l.contractFile, contract);
    if (!ctx.dryRun) process.stdout.write(`\n${contract.trimEnd()}\n\n${ID}: ${pasteLine(l.contractFile)}\n`);
  },
  uninstall(ctx) {
    removeRecorded(ctx, ID);
  },
};
