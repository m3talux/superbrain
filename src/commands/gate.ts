import fs from "node:fs";
import path from "node:path";
import { readStoreConfig } from "../core/paths.js";
import { loadRegisters } from "../core/topics.js";
import { validateNote } from "../core/schema.js";
import { isKindFolder } from "../core/store.js";
import type { Command } from "./types.js";

const REFUSED = 2;

export const gate: Command = {
  name: "gate",
  summary: "check a proposed write before it lands",
  usage: "superbrain gate --file <path>   (proposed content on stdin)",
  options: { file: { type: "string" } },
  async run(ctx) {
    try {
      const file = ctx.values.file;
      if (typeof file !== "string" || file === "") throw new Error("--file <path> was not given");
      const content = await ctx.stdin();
      const abs = path.resolve(ctx.cwd, file);
      const rel = path.relative(ctx.paths.store, abs).split(path.sep).join("/");
      if (rel.startsWith("..") || path.isAbsolute(rel)) return 0;
      const parts = rel.split("/");
      const name = parts[parts.length - 1];
      if (!isKindFolder(parts[0]) || !name.endsWith(".md") || name === "README.md") return 0;

      let exists = true;
      try {
        fs.lstatSync(abs);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
        exists = false;
      }
      if (exists) {
        ctx.err(`superbrain gate: refused. ${rel} is an existing note; edit it in place instead of writing the whole file again.\n`);
        return REFUSED;
      }
      const areas = readStoreConfig(ctx.paths)?.areas;
      const issues = validateNote({ rel, text: content, areas, registers: areas ? loadRegisters(ctx.paths, areas) : undefined, requireId: false });
      const errors = issues.filter((i) => i.level === "error");
      if (errors.length > 0) {
        ctx.err(`superbrain gate: refused. ${rel} is not a well-formed note:\n${errors.map((e) => `  - ${e.message}`).join("\n")}\n`);
        return REFUSED;
      }
      return 0;
    } catch (e) {
      ctx.err(`superbrain gate: WARNING: the check failed (${(e as Error).message}). Allowing the write; the store is not protected until this is fixed.\n`);
      return 0;
    }
  },
};
