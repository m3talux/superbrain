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
} from "../shared.js";
import type { Adapter, AdapterContext, AdapterPlan } from "../types.js";

const ID = "opencode";

const DESCRIPTION =
  "The Librarian: keeps the user's long-term memory store. Call it by name to recall from the store, capture what a session learned, curate, close a session or roll up. It alone writes in the store.";

const HOW_TO_CALL =
  "Call the `librarian` subagent by name (do not wait for it to be chosen from its description) and give it a brief naming the job, such as `job:capture`, with today's date and the session id. Do not work in the store yourself.";

interface Places {
  agentFile: string;
  skillsRoot: string;
  instructionFile: string;
}

function places(ctx: AdapterContext): Places {
  if (ctx.scope === "user") {
    const base = path.join(ctx.userHome, ".config", "opencode");
    return { agentFile: path.join(base, "agents", "librarian.md"), skillsRoot: path.join(base, "skills"), instructionFile: path.join(base, "AGENTS.md") };
  }
  return {
    agentFile: path.join(ctx.projectDir, ".opencode", "agents", "librarian.md"),
    skillsRoot: path.join(ctx.projectDir, ".agents", "skills"),
    instructionFile: path.join(ctx.projectDir, "AGENTS.md"),
  };
}

function agentContent(ctx: AdapterContext): string {
  const header = `---\ndescription: ${DESCRIPTION}\nmode: subagent\n---\n`;
  return header + fillPlaceholders(readCharter(ctx.env), ctx);
}

function contractText(ctx: AdapterContext, p: Places): string {
  const filled = readInstruction(ctx.env, "driving-contract").replaceAll("{{HOW_TO_CALL_LIBRARIAN}}", HOW_TO_CALL);
  return fillPlaceholders(filled, ctx, { charterPath: p.agentFile }).replace(/\n+$/, "");
}

function skillFiles(ctx: AdapterContext, p: Places): { path: string; content: string }[] {
  const out: { path: string; content: string }[] = [];
  for (const skill of readSkills(ctx.env)) {
    for (const f of skill.files) {
      out.push({ path: path.join(p.skillsRoot, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, { charterPath: p.agentFile }) });
    }
  }
  return out;
}

export const opencode: Adapter = {
  id: ID,
  name: "OpenCode",
  implemented: true,
  detect: (ctx) => fs.existsSync(path.join(ctx.userHome, ".config", "opencode")) || fs.existsSync(path.join(ctx.projectDir, ".opencode")),
  plan(ctx): AdapterPlan {
    const p = places(ctx);
    return {
      files: [{ path: p.agentFile, content: agentContent(ctx) }, ...skillFiles(ctx, p)],
      blocks: [{ path: p.instructionFile, text: contractText(ctx, p) }],
      notes: ["no OpenCode hooks installed; the driving contract tells the host when to run session open and finalise"],
    };
  },
  install(ctx) {
    const p = places(ctx);
    writeManagedFile(ctx, ID, p.agentFile, agentContent(ctx));
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, p.skillsRoot, { charterPath: p.agentFile });
    writeManagedBlock(ctx, ID, p.instructionFile, contractText(ctx, p));
  },
  uninstall(ctx) {
    removeRecorded(ctx, ID);
  },
};
