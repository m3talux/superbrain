import type { ParseArgsConfig } from "node:util";
import type { Paths } from "../core/paths.js";

export interface Io {
  env: NodeJS.ProcessEnv;
  cwd: string;
  stdin(waitMs?: number): Promise<string>;
  out(text: string): void;
  err(text: string): void;
}

export type OptionValues = Record<string, string | boolean | (string | boolean)[] | undefined>;

export interface CommandContext extends Io {
  paths: Paths;
  values: OptionValues;
  positionals: string[];
}

export interface Command {
  name: string;
  summary: string;
  usage: string;
  options: NonNullable<ParseArgsConfig["options"]>;
  lenient?: boolean;
  run(ctx: CommandContext): Promise<number> | number;
}

export const NOT_IMPLEMENTED = 2;
