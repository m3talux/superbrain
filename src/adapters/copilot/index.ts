import fs from "node:fs";
import path from "node:path";
import {
  fillPlaceholders,
  installSkillFolder,
  readCharter,
  readInstruction,
  readSkills,
  removeRecorded,
  writeManagedBlock,
  writeManagedFile,
  type PlaceholderValues,
} from "../shared.js";
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";

const ID = "copilot";

const AGENT_DESCRIPTION =
  "The Librarian keeps the SuperBrain memory store. Use it to recall from memory, capture a decision, lesson or to-do, curate the store, close a session or write a rollup. Send it a brief that names the job, such as job:recall or job:capture.";

const HOW_TO_CALL =
  "Send the `librarian` agent a brief naming the job, and run it in the background for a capture, a curate or a rollup where Copilot allows it. In Copilot CLI, ask for the `librarian` custom agent by name (or start a session with `--agent librarian`); Copilot also picks it from its description.";

interface Layout {
  base: string;
  agentFile: string;
  skillsRoot: string;
  instructions: string;
}

function layout(ctx: AdapterContext): Layout {
  const base = ctx.scope === "user" ? path.join(ctx.userHome, ".copilot") : path.join(ctx.projectDir, ".github");
  return {
    base,
    agentFile: path.join(base, "agents", "librarian.agent.md"),
    skillsRoot: path.join(base, "skills"),
    instructions: path.join(base, "copilot-instructions.md"),
  };
}

function values(l: Layout): PlaceholderValues {
  return { charterPath: l.agentFile, howToCallLibrarian: HOW_TO_CALL };
}

function agentContent(ctx: AdapterContext, l: Layout): string {
  return `---\ndescription: ${JSON.stringify(AGENT_DESCRIPTION)}\n---\n\n${fillPlaceholders(readCharter(ctx.env), ctx, values(l))}`;
}

function contractText(ctx: AdapterContext, l: Layout): string {
  return fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, values(l));
}

export const copilot: Adapter = {
  id: ID,
  name: "GitHub Copilot",
  implemented: true,
  detect: (ctx) => fs.existsSync(path.join(ctx.userHome, ".copilot")) || fs.existsSync(path.join(ctx.projectDir, ".github")),
  plan(ctx): AdapterPlan {
    const l = layout(ctx);
    const files = [{ path: l.agentFile, content: agentContent(ctx, l) }];
    for (const skill of readSkills(ctx.env)) {
      for (const f of skill.files) {
        files.push({ path: path.join(l.skillsRoot, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, values(l)) });
      }
    }
    return {
      files,
      blocks: [{ path: l.instructions, text: contractText(ctx, l) }],
      notes: ["no hooks installed: the Copilot hook file format is not documented precisely enough to write"],
    };
  },
  install(ctx) {
    const l = layout(ctx);
    writeManagedFile(ctx, ID, l.agentFile, agentContent(ctx, l));
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, l.skillsRoot, values(l));
    writeManagedBlock(ctx, ID, l.instructions, contractText(ctx, l));
  },
  uninstall(ctx) {
    return removeRecorded(ctx, ID);
  },
};
