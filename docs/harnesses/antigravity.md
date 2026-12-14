# Antigravity

`superbrain install --harness antigravity` wires SuperBrain into Google Antigravity (the `agy` command line). The
adapter writes plain files into the folders Antigravity reads. It does not run `agy` and does not use
`agy plugin install` or `agy plugin import`.

## Coming from Gemini CLI

Antigravity replaced Gemini CLI for individual users in June 2026. If you used Gemini CLI, the user-level folder is the
familiar `~/.gemini/`, and `GEMINI.md` is still read as an instruction file. SuperBrain writes its block to `AGENTS.md`
beside it, which Antigravity reads as well; your `GEMINI.md` is not touched.

## What it installs

| Item | User scope (`--scope user`, the default) | Project scope (`--scope project`) |
|---|---|---|
| The five skills (`superbrain-recall`, `-capture`, `-curate`, `-close`, `-rollup`) | `~/.gemini/config/skills/<skill>/` | `<project>/.agents/skills/<skill>/` |
| The Librarian, as a subagent (the charter under a `description` header) | `~/.gemini/config/agents/librarian.md` | `<project>/.agents/agents/librarian.md` |
| The driving contract, as a marked block | `~/.gemini/AGENTS.md` | `<project>/AGENTS.md` |

Antigravity's planner picks a subagent by its `description`, so the contract tells the host to name the `librarian`
agent in the brief for a job. The block sits between `<!-- superbrain:start -->` and `<!-- superbrain:end -->`; the
rest of the file is left as it was. `superbrain uninstall --harness antigravity` removes the files and the block, and
deletes an instruction file only if the installer created it.

`detect` is true when `~/.gemini/` exists, or when `<project>/.agents/agents/` exists.

## What it leaves out

- **Hooks.** Antigravity has SessionStart, PreToolUse and Stop events, with `injectSteps` on session start, in
  `.agents/hooks.json` and `~/.gemini/config/hooks.json`. The documentation read gives the event names and file
  locations but not the JSON layout of an entry, the exact keys, how an exit code or output is read, or what the hook
  receives. Without them the digest at session start, the pre-write gate and the finalise step are not wired; the
  contract's own fallback applies and the host runs `session open`, `digest` and `weeding` itself. To add them the
  adapter needs a documented example of a `hooks.json` entry that runs a command, with the shape of its input and
  output.
- **Agent file keys beyond `description`.** Documented are `description`, `tools` and `model` (`inherit`, `flash`,
  `pro`). The agent file carries only `description`, with the name taken from the file name; whether a `name` key is
  required or honoured is not stated. If it is, the file needs one line added.
- **Commands, MCP and plugins.** There is no command folder, SuperBrain needs no MCP server, and the plugin installer
  is not used.
- **A model setting.** The model flag for headless runs is unresolved, and the agent inherits the host's model.
