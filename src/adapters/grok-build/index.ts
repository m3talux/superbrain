import fs from "node:fs";
import path from "node:path";
import { recordEntry } from "../../core/manifest.js";
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";
import {
  fillPlaceholders,
  installSkillFolder,
  readCharter,
  readInstruction,
  readSkills,
  removeRecorded,
  writeManagedBlock,
  writeManagedFile,
} from "../shared.js";

const ID = "grok-build";
const CURSOR = ".cursor";
const GROK = ".grok";

const AGENT_DESCRIPTION =
  "The Librarian, the only author and curator of the SuperBrain memory store. Use it to recall from the store, capture decisions and facts into it, curate it, close a session and roll up a period. Send it a brief naming the job.";

const HOW_TO_CALL =
  "Delegate to the `librarian` subagent by name with a brief naming the job (for example, \"Use the librarian subagent: job:recall ...\"); its description is what routes the work to it.";

function configRoot(base: string): string {
  const cursor = fs.existsSync(path.join(base, CURSOR));
  const grok = fs.existsSync(path.join(base, GROK));
  return path.join(base, grok && !cursor ? GROK : CURSOR);
}

function baseDir(ctx: Pick<AdapterContext, "userHome" | "projectDir"> & { scope: AdapterContext["scope"] }): string {
  return ctx.scope === "user" ? ctx.userHome : ctx.projectDir;
}

function layout(ctx: AdapterContext) {
  const root = configRoot(baseDir(ctx));
  return {
    skillsRoot: path.join(root, "skills"),
    agentFile: path.join(root, "agents", "librarian.md"),
    instructionFile: ctx.scope === "project" ? path.join(ctx.projectDir, "AGENTS.md") : undefined,
  };
}

function agentContent(ctx: AdapterContext, agentFile: string): string {
  const charter = fillPlaceholders(readCharter(ctx.env), ctx, { charterPath: agentFile, howToCallLibrarian: HOW_TO_CALL });
  return `---\ndescription: ${AGENT_DESCRIPTION}\n---\n${charter}`;
}

function contract(ctx: AdapterContext, agentFile: string): string {
  return fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, { charterPath: agentFile, howToCallLibrarian: HOW_TO_CALL });
}

export const grokBuild: Adapter = {
  id: ID,
  name: "Grok Build (formerly Cursor)",
  implemented: true,
  detect: ({ userHome, projectDir }) =>
    [userHome, projectDir].some((base) => fs.existsSync(path.join(base, CURSOR)) || fs.existsSync(path.join(base, GROK))),
  plan(ctx): AdapterPlan {
    const { skillsRoot, agentFile, instructionFile } = layout(ctx);
    const files = [{ path: agentFile, content: agentContent(ctx, agentFile) }];
    for (const skill of readSkills(ctx.env)) {
      for (const f of skill.files) {
        files.push({ path: path.join(skillsRoot, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, { charterPath: agentFile, howToCallLibrarian: HOW_TO_CALL }) });
      }
    }
    const blocks = instructionFile ? [{ path: instructionFile, text: contract(ctx, agentFile) }] : [];
    const notes = instructionFile
      ? []
      : ["user scope: no user-level instruction file is documented for this harness, so the driving contract is installed only with --scope project"];
    return { files, blocks, notes };
  },
  install(ctx) {
    const { skillsRoot, agentFile, instructionFile } = layout(ctx);
    const values = { charterPath: agentFile, howToCallLibrarian: HOW_TO_CALL };
    if (!ctx.dryRun) {
      for (const dir of [path.dirname(path.dirname(agentFile)), path.dirname(agentFile), skillsRoot]) {
        if (!fs.existsSync(dir)) recordEntry(ctx.paths, { harness: ID, kind: "dir", path: dir });
      }
    }
    writeManagedFile(ctx, ID, agentFile, agentContent(ctx, agentFile));
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, skillsRoot, values);
    if (instructionFile) writeManagedBlock(ctx, ID, instructionFile, contract(ctx, agentFile));
  },
  uninstall(ctx) {
    removeRecorded(ctx, ID);
  },
};
