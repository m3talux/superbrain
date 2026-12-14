import fs from "node:fs";
import path from "node:path";
import {
  fillPlaceholders,
  howToCallWithoutSubagents,
  installSkillFolder,
  neutralCharterPath,
  readInstruction,
  readSkills,
  removeRecorded,
  skillFiles,
  writeManagedBlock,
} from "../shared.js";
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";

const ID = "codex";

interface Targets {
  skillsRoot: string;
  instructionFile: string;
  charterFile: string;
}

function targets(ctx: AdapterContext): Targets {
  const user = ctx.scope === "user";
  const instructionDir = user ? path.join(ctx.userHome, ".codex") : ctx.projectDir;
  const override = path.join(instructionDir, "AGENTS.override.md");
  return {
    skillsRoot: path.join(user ? ctx.userHome : ctx.projectDir, ".agents", "skills"),
    instructionFile: fs.existsSync(override) ? override : path.join(instructionDir, "AGENTS.md"),
    charterFile: neutralCharterPath(ctx),
  };
}

function values(t: Targets) {
  return { charterPath: t.charterFile, howToCallLibrarian: howToCallWithoutSubagents(t.charterFile) };
}

export const codex: Adapter = {
  id: ID,
  name: "Codex",
  implemented: true,
  detect: (ctx) => fs.existsSync(path.join(ctx.userHome, ".codex")) || fs.existsSync(path.join(ctx.projectDir, ".codex")),
  plan(ctx): AdapterPlan {
    const t = targets(ctx);
    const v = values(t);
    const files = skillFiles(ctx, t.skillsRoot, v);
    const block = fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, v);
    return {
      files,
      blocks: [{ path: t.instructionFile, text: block }],
      notes: ["no subagent and no hooks: the host follows the skill itself under the charter"],
    };
  },
  install(ctx) {
    const t = targets(ctx);
    const v = values(t);
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, t.skillsRoot, v);
    writeManagedBlock(ctx, ID, t.instructionFile, fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, v));
  },
  uninstall(ctx) {
    return removeRecorded(ctx, ID);
  },
};
