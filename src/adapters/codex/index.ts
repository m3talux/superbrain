import fs from "node:fs";
import path from "node:path";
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
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";

const ID = "codex";
const SKILL_NAMES = ["superbrain-capture", "superbrain-close", "superbrain-curate", "superbrain-recall", "superbrain-rollup"];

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
    charterFile: path.join(ctx.paths.home, "librarian", "charter.md"),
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
    const files = [{ path: t.charterFile, content: fillPlaceholders(readCharter(ctx.env), ctx, v) }];
    for (const skill of readSkills(ctx.env).filter((s) => SKILL_NAMES.includes(s.name))) {
      for (const f of skill.files) files.push({ path: path.join(t.skillsRoot, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, v) });
    }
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
    writeManagedFile(ctx, ID, t.charterFile, fillPlaceholders(readCharter(ctx.env), ctx, v));
    for (const name of SKILL_NAMES) installSkillFolder(ctx, ID, name, t.skillsRoot, v);
    writeManagedBlock(ctx, ID, t.instructionFile, fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, v));
  },
  uninstall(ctx) {
    removeRecorded(ctx, ID);
  },
};
