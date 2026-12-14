import path from "node:path";
import {
  fillPlaceholders,
  howToCallWithoutSubagents,
  installSkillFolder,
  neutralCharterPath,
  planKeeps,
  readInstruction,
  readSkills,
  removeRecorded,
  skillFiles,
  writeManagedBlock,
  writeManagedFile,
} from "../shared.js";
import type { Adapter, AdapterContext, AdapterPlan, PlannedFile } from "../types.js";

const ID = "generic";

function layout(ctx: AdapterContext) {
  const charterPath = neutralCharterPath(ctx);
  const root = ctx.scope === "project" ? ctx.projectDir : ctx.userHome;
  return {
    charterPath,
    skillsRoot: path.join(root, ".agents", "skills"),
    agentsFile: path.join(ctx.projectDir, "AGENTS.md"),
    contractFile: path.join(ctx.paths.home, "instructions", "driving-contract.md"),
    values: { charterPath, howToCallLibrarian: howToCallWithoutSubagents(charterPath) },
  };
}

function build(ctx: AdapterContext) {
  const l = layout(ctx);
  const contract = fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, l.values);
  const files: PlannedFile[] = skillFiles(ctx, l.skillsRoot, l.values);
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
    if (ctx.scope === "project") {
      const blocks = [{ path: l.agentsFile, text: contract }];
      return { files: [...files, ...planKeeps(ctx, blocks, [])], blocks, notes: [] };
    }
    return { files, blocks: [], notes: [pasteLine(l.contractFile)] };
  },
  install(ctx) {
    const { l, contract } = build(ctx);
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, l.skillsRoot, l.values);
    if (ctx.scope === "project") {
      writeManagedBlock(ctx, ID, l.agentsFile, contract);
      return;
    }
    writeManagedFile(ctx, ID, l.contractFile, contract);
    if (!ctx.dryRun) ctx.out(`\n${contract.trimEnd()}\n\n${ID}: ${pasteLine(l.contractFile)}\n`);
  },
  uninstall(ctx) {
    return removeRecorded(ctx, ID);
  },
};
