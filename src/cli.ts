import { parseArgs } from "node:util";
import { commands } from "./commands/index.js";
import type { Io, OptionValues } from "./commands/types.js";
import { resolvePaths } from "./core/paths.js";

function usage(): string {
  const width = Math.max(...commands.map((c) => c.name.length));
  const lines = commands.map((c) => `  ${c.name.padEnd(width)}  ${c.summary}`);
  return `superbrain: a plain-Markdown memory store and Librarian for coding agents\n\nCommands:\n${lines.join("\n")}\n\nRun \`superbrain <command> --help\` for a command's usage.\n`;
}

export async function run(argv: string[], io: Io): Promise<number> {
  const [name, ...rest] = argv;
  if (name === undefined || name === "--help" || name === "-h" || name === "help") {
    io.out(usage());
    return 0;
  }
  if (name === "--version" || name === "-v") return run(["version"], io);
  const command = commands.find((c) => c.name === name);
  if (!command) {
    io.err(`superbrain: unknown command "${name}".\n\n${usage()}`);
    return 1;
  }
  if (rest.includes("--help") || rest.includes("-h")) {
    io.out(`${command.usage}\n`);
    return 0;
  }
  try {
    const parsed = parseArgs({ args: rest, options: command.options, allowPositionals: true, strict: !command.lenient });
    return await command.run({
      ...io,
      paths: resolvePaths(io.env),
      values: parsed.values as OptionValues,
      positionals: parsed.positionals,
    });
  } catch (e) {
    io.err(`superbrain ${name}: ${(e as Error).message}\n`);
    return 1;
  }
}
