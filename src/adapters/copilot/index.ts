import fs from "node:fs";
import path from "node:path";
import {
  fillPlaceholders,
  installSkillFolder,
  planKeeps,
  readCharter,
  readInstruction,
  readSkills,
  removeRecorded,
  writeManagedBlock,
  writeManagedFile,
  type PlaceholderValues,
} from "../shared.js";
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";
import { hookConfig, hookScript, HOOK_FILE } from "./hooks.js";

const ID = "copilot";

const AGENT_DESCRIPTION =
  "The Librarian keeps the SuperBrain memory store. Use it to recall from memory, capture a decision, lesson or to-do, curate the store, close a session or write a rollup. Send it a brief that names the job, such as job:recall or job:capture.";

const HOW_TO_CALL =
  "Send the `librarian` agent a brief naming the job, and run it in the background for a capture, a curate or a rollup where Copilot allows it. In Copilot CLI, select the agent with `/agent`, ask for it by name (\"Use the librarian agent to run job:capture ...\"), or start a session with `copilot --agent librarian --prompt \"...\"`.";

interface Layout {
  base: string;
  agentFile: string;
  skillsRoot: string;
  instructions: string;
  hookFile: string;
  hooksDir: string;
  script: string;
}

function layout(ctx: AdapterContext): Layout {
  const base = ctx.scope === "user" ? path.join(ctx.userHome, ".copilot") : path.join(ctx.projectDir, ".github");
  return {
    base,
    agentFile: path.join(base, "agents", "librarian.agent.md"),
    skillsRoot: path.join(base, "skills"),
    instructions: path.join(base, "copilot-instructions.md"),
    hookFile: path.join(base, "hooks", HOOK_FILE),
    hooksDir: path.join(ctx.paths.home, "hooks"),
    script: path.join(ctx.paths.home, "hooks", `${ID}-session-start.mjs`),
  };
}

function values(l: Layout): PlaceholderValues {
  return { charterPath: l.agentFile, howToCallLibrarian: HOW_TO_CALL };
}

function agentContent(ctx: AdapterContext, l: Layout): string {
  return `---\nname: librarian\ndescription: ${JSON.stringify(AGENT_DESCRIPTION)}\n---\n\n${fillPlaceholders(readCharter(ctx.env), ctx, values(l))}`;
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
    files.push({ path: l.script, content: hookScript("session-start", ctx.paths.shim) }, { path: l.hookFile, content: hookConfig(l.script) });
    const blocks = [{ path: l.instructions, text: contractText(ctx, l) }];
    files.push(...planKeeps(ctx, blocks, []));
    return {
      files,
      blocks,
      notes: [
        `session start hook written to ${l.hookFile}`,
        "pre-write gate and Librarian finalise hooks not installed: Copilot documents no file path or content field for a pre-tool hook, and no payload that names a finished subagent",
      ],
    };
  },
  install(ctx) {
    const l = layout(ctx);
    writeManagedFile(ctx, ID, l.agentFile, agentContent(ctx, l));
    writeManagedFile(ctx, ID, l.script, hookScript("session-start", ctx.paths.shim));
    writeManagedFile(ctx, ID, l.hookFile, hookConfig(l.script));
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, l.skillsRoot, values(l));
    writeManagedBlock(ctx, ID, l.instructions, contractText(ctx, l));
  },
  uninstall(ctx) {
    return removeRecorded(ctx, ID);
  },
};
