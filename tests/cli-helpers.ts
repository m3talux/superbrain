import { run } from "../src/cli.js";
import type { CommandContext } from "../src/commands/types.js";
import { resolvePaths } from "../src/core/paths.js";
import type { Sandbox } from "./helpers.js";

export interface Result {
  code: number;
  out: string;
  err: string;
}

export async function cli(sb: Sandbox, argv: string[], opts: { stdin?: string; cwd?: string; env?: NodeJS.ProcessEnv } = {}): Promise<Result> {
  let out = "";
  let err = "";
  const code = await run(argv, {
    env: { ...sb.env, ...opts.env },
    cwd: opts.cwd ?? sb.root,
    stdin: async () => opts.stdin ?? "",
    out: (s) => (out += s),
    err: (s) => (err += s),
  });
  return { code, out, err };
}

export function commandContext(sb: Sandbox): CommandContext & { buf: { out: string; err: string } } {
  const buf = { out: "", err: "" };
  return {
    env: sb.env,
    cwd: sb.root,
    stdin: async () => "",
    out: (s) => (buf.out += s),
    err: (s) => (buf.err += s),
    paths: resolvePaths(sb.env),
    values: {},
    positionals: [],
    buf,
  };
}
