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

const ID = "antigravity";

const AGENT_DESCRIPTION =
  "The Librarian keeps the user's SuperBrain memory store. Delegate to it for recall, capture, curate, close and rollup jobs; the request names the job and carries today's date and the session id.";

const HOW_TO_CALL =
  "Send the `librarian` subagent a brief naming the job, and in the background for a capture, a curate or a rollup where Antigravity allows it. Antigravity's planner picks a subagent from its description, so name the `librarian` agent in the brief.";

interface Layout {
  skills: string;
  agent: string;
  instruction: string;
}

function layout(ctx: Pick<AdapterContext, "scope" | "userHome" | "projectDir">): Layout {
  if (ctx.scope === "user") {
    const config = path.join(ctx.userHome, ".gemini", "config");
    return {
      skills: path.join(config, "skills"),
      agent: path.join(config, "agents", "librarian.md"),
      instruction: path.join(ctx.userHome, ".gemini", "AGENTS.md"),
    };
  }
  const agents = path.join(ctx.projectDir, ".agents");
  return {
    skills: path.join(agents, "skills"),
    agent: path.join(agents, "agents", "librarian.md"),
    instruction: path.join(ctx.projectDir, "AGENTS.md"),
  };
}

function build(ctx: AdapterContext) {
  const where = layout(ctx);
  const values = { charterPath: where.agent, howToCallLibrarian: HOW_TO_CALL };
  const agent = `---\ndescription: ${AGENT_DESCRIPTION}\n---\n${fillPlaceholders(readCharter(ctx.env), ctx, values)}`;
  const block = fillPlaceholders(readInstruction(ctx.env, "driving-contract"), ctx, values);
  return { where, values, agent, block };
}

export const antigravity: Adapter = {
  id: ID,
  name: "Antigravity",
  implemented: true,
  detect: ({ userHome, projectDir }) =>
    fs.existsSync(path.join(userHome, ".gemini")) || fs.existsSync(path.join(projectDir, ".agents", "agents")),
  plan(ctx): AdapterPlan {
    const { where, values, agent, block } = build(ctx);
    const files = [{ path: where.agent, content: agent }];
    for (const skill of readSkills(ctx.env)) {
      for (const f of skill.files) {
        files.push({ path: path.join(where.skills, skill.name, f.rel), content: fillPlaceholders(f.content, ctx, values) });
      }
    }
    return {
      files,
      blocks: [{ path: where.instruction, text: block }],
      notes: ["hooks are not installed: the hook file format is not documented precisely enough"],
    };
  },
  install(ctx) {
    const { where, values, agent, block } = build(ctx);
    writeManagedFile(ctx, ID, where.agent, agent);
    for (const skill of readSkills(ctx.env)) installSkillFolder(ctx, ID, skill.name, where.skills, values);
    writeManagedBlock(ctx, ID, where.instruction, block);
  },
  uninstall(ctx) {
    removeRecorded(ctx, ID);
  },
};
