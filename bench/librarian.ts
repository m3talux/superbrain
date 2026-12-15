import fs from "node:fs";
import path from "node:path";
import { fillPlaceholders, howToCallWithoutSubagents, neutralCharterPath, readCharter, readSkills } from "../src/adapters/shared.js";
import type { AdapterContext } from "../src/adapters/types.js";
import { resolvePaths } from "../src/core/paths.js";
import { sha256 } from "./cache.js";

export interface Instructions {
  charter: string;
  closeSkill: string;
  recallSkill: string;
  readme(folder: string): string;
}

export interface InstructionSpec {
  content: string;
  store: string;
  bin: string;
  home: string;
  folders: string[];
}

export function loadInstructions(spec: InstructionSpec): Instructions {
  const env = { ...process.env, SUPERBRAIN_CONTENT: spec.content, SUPERBRAIN_HOME: spec.home, SUPERBRAIN_STORE: spec.store, SUPERBRAIN_USER_HOME: path.join(spec.home, "user") };
  const paths = { ...resolvePaths(env), shim: spec.bin };
  const ctx: AdapterContext = { scope: "user", paths, userHome: paths.userHome, projectDir: paths.userHome, env, dryRun: true, out: () => {}, err: () => {} };
  const charterPath = neutralCharterPath(ctx);
  const fill = (text: string) => fillPlaceholders(text, ctx, { charterPath, howToCallLibrarian: howToCallWithoutSubagents(charterPath) });
  const skills = readSkills(env);
  const skill = (name: string): string => {
    const found = skills.find((s) => s.name === name)?.files.find((f) => f.rel === "SKILL.md");
    if (!found) throw new Error(`content/skills/${name}/SKILL.md is missing`);
    return fill(found.content);
  };
  const readmes = new Map(spec.folders.map((f) => [f, fill(fs.readFileSync(path.join(spec.content, "store", f, "README.md"), "utf8"))]));
  return {
    charter: fill(readCharter(env)),
    closeSkill: skill("superbrain-close"),
    recallSkill: skill("superbrain-recall"),
    readme(folder) {
      const text = readmes.get(folder);
      if (text === undefined) throw new Error(`the README of ${folder}/ was not loaded`);
      return text;
    },
  };
}

function walk(dir: string, rel: string, out: string[]): void {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) walk(dir, r, out);
    else if (e.isFile()) out.push(r);
  }
}

export function contentHash(dir: string): string {
  const files: string[] = [];
  walk(dir, "", files);
  return sha256(files.map((f) => `${f}\0${sha256(fs.readFileSync(path.join(dir, f)))}`).join("\n"));
}
