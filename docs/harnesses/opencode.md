# OpenCode

`superbrain install opencode` teaches OpenCode to use a SuperBrain store. The adapter is detected when
`~/.config/opencode` (user scope) or `.opencode` in the project (project scope) exists.

## What it installs

| | user scope | project scope |
|---|---|---|
| Librarian agent | `~/.config/opencode/agents/librarian.md` | `.opencode/agents/librarian.md` |
| Five skills (`superbrain-recall`, `-capture`, `-curate`, `-close`, `-rollup`) | `~/.config/opencode/skills/<name>/` | `.agents/skills/<name>/` |
| Driving contract, as a marked block | `~/.config/opencode/AGENTS.md` | `AGENTS.md` in the project |

- The agent file has the front matter `description` and `mode: subagent`, followed by the Librarian's charter. The
  skills name that file as the charter's location in user scope. In project scope the skills sit in `.agents/skills`,
  which other harnesses read too, so they name the shared charter at `<SuperBrain home>/librarian/charter.md`.
- The driving contract tells the host agent to call the `librarian` subagent by name and to give it a brief naming
  the job. It does not rely on OpenCode choosing the agent from its description, since OpenCode's documentation does
  not say whether the primary agent delegates unprompted.
- Everything is recorded in `~/.superbrain/installed.json`. `superbrain uninstall opencode` removes the files and the
  marked block, and deletes an `AGENTS.md` only if the installer created it. A file you wrote at one of these paths is
  never overwritten.

## What it leaves out

- **Hooks.** OpenCode's hooks are plugin code, and its documentation as read lists no session-start hook and does not
  give the exact event signatures or the user-level plugin folder. Rather than write a plugin that might not load,
  there is none. The driving contract tells the host to run `superbrain session open` at the start of a session and
  `superbrain finalise` after a Librarian job, and there is no write gate for notes. To add hooks, the adapter needs
  the plugin file format, the exact event names for session start and for tool execution (with the shape of their
  arguments), and the user-level plugin path.
- **Tool limits on the agent.** The documentation names a permissions setting on agents but not its exact keys, so
  the Librarian runs with OpenCode's defaults. Its charter confines it to the store.
- **MCP, commands, and the `instructions` config.** None are needed.

## Overlap with Claude Code paths

OpenCode also reads `~/.claude/skills`, `.claude/skills`, `CLAUDE.md` and `~/.claude/CLAUDE.md`. The adapter writes
only to OpenCode's own paths above. If you also install the Claude Code adapter, OpenCode may see the skills and the
driving contract twice (once from each harness's files). That is harmless, since the two copies say the same thing,
but if OpenCode finds both an `AGENTS.md` and a `CLAUDE.md` it prefers `AGENTS.md`.
