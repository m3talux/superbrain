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
  skillFiles,
  writeManagedBlock,
  writeManagedFile,
} from "../shared.js";
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";
import { pluginSource } from "./plugin.js";

const ID = "opencode";

const DESCRIPTION =
  "The Librarian keeps the user's long-term memory store. Call it by name to recall from the store, capture what a session learned, curate, close a session or roll up. It alone writes in the store.";

const HOW_TO_CALL =
  "Call the Librarian by prompting for it, in the form \"Use the librarian subagent to run job:capture ...\", and give it a brief naming the job (`job:recall`, `job:capture`, `job:curate`, `job:close` or `job:rollup`), with today's date and the session id. Do not wait for it to be chosen from its description. Do not work in the store yourself.";

interface Places {
  agentFile: string;
  pluginFile: string;
  skillsRoot: string;
  instructionFile: string;
}

function places(ctx: AdapterContext): Places {
  if (ctx.scope === "user") {
    const base = path.join(ctx.userHome, ".config", "opencode");
    return { agentFile: path.join(base, "agents", "librarian.md"), pluginFile: path.join(base, "plugins", "superbrain.js"), skillsRoot: path.join(base, "skills"), instructionFile: path.join(base, "AGENTS.md") };
  }
  return {
    agentFile: path.join(ctx.projectDir, ".opencode", "agents", "librarian.md"),
    pluginFile: path.join(ctx.projectDir, ".opencode", "plugins", "superbrain.js"),
    skillsRoot: path.join(ctx.projectDir, ".agents", "skills"),
    instructionFile: path.join(ctx.projectDir, "AGENTS.md"),
  };
}

function agentContent(ctx: AdapterContext): string {
  const header = `---\ndescription: ${DESCRIPTION}\nmode: subagent\n---\n`;
  return header + fillPlaceholders(readCharter(ctx.env), ctx);
}

function contractText(ctx: AdapterContext, p: Places): string {
  const filled = readInstruction(ctx.env, "driving-contract").replaceAll("{{HOW_TO_CALL_LIBRARIAN}}", () => HOW_TO_CALL);
  return fillPlaceholders(filled, ctx, { charterPath: p.agentFile }).replace(/\n+$/, "");
}

export const opencode: Adapter = {
  id: ID,
  name: "OpenCode",
  implemented: true,
  detect: (ctx) => fs.existsSync(path.join(ctx.userHome, ".config", "opencode")) || fs.existsSync(path.join(ctx.projectDir, ".opencode")),
  plan(ctx): AdapterPlan {
    const p = places(ctx);
    const blocks = [{ path: p.instructionFile, text: contractText(ctx, p) }];
    return {
      files: [
        { path: p.agentFile, content: agentContent(ctx) },
        { path: p.pluginFile, content: pluginSource(ctx.paths.shim) },
        ...skillFiles(ctx, p.skillsRoot, { charterPath: p.agentFile }),
        ...planKeeps(ctx, blocks, []),
      ],
      blocks,
      notes: [
        `plugin ${p.pluginFile} runs session open when OpenCode loads it and adds the output to the model's context on the first turn only`,
        "no pre-write gate (the plugin documentation does not show a write tool's input fields) and no finalise hook (no event identifies the Librarian finishing); the driving contract tells the host to run finalise",
      ],
    };
  },
  install(ctx) {
    const p = places(ctx);
    writeManagedFile(ctx, ID, p.agentFile, agentContent(ctx));
    writeManagedFile(ctx, ID, p.pluginFile, pluginSource(ctx.paths.shim));
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, p.skillsRoot, { charterPath: p.agentFile });
    writeManagedBlock(ctx, ID, p.instructionFile, contractText(ctx, p));
  },
  uninstall(ctx) {
    return removeRecorded(ctx, ID);
  },
};
