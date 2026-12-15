# OpenCode

`superbrain install opencode` teaches OpenCode to use a SuperBrain store. The adapter is detected when
`~/.config/opencode` (user scope) or `.opencode` in the project (project scope) exists.

## What it installs

| | user scope | project scope |
|---|---|---|
| Librarian agent | `~/.config/opencode/agents/librarian.md` | `.opencode/agents/librarian.md` |
| Plugin | `~/.config/opencode/plugins/superbrain.js` | `.opencode/plugins/superbrain.js` |
| Five skills (`superbrain-recall`, `-capture`, `-curate`, `-close`, `-rollup`) | `~/.config/opencode/skills/<name>/` | `.agents/skills/<name>/` |
| Driving contract, as a marked block | `~/.config/opencode/AGENTS.md` | `AGENTS.md` in the project |

- The agent file has the front matter `description` and `mode: subagent`, followed by the Librarian's charter. The
  skills name that file as the charter's location in user scope. In project scope the skills sit in `.agents/skills`,
  which other harnesses read too, so they name the shared charter at `<SuperBrain home>/librarian/charter.md`.
- The driving contract tells the host agent to call the Librarian by prompting for it, in the form the OpenCode
  documentation shows ("Use the librarian subagent to run job:capture ..."), with a brief naming the job. It does not
  rely on OpenCode choosing the agent from its description, since the documentation says only that the model uses the
  description to choose.
- Everything is recorded in `~/.superbrain/installed.json`. `superbrain uninstall --harness opencode` removes the files and the
  marked block, and deletes an `AGENTS.md` only if the installer created it. A file you wrote at one of these paths is
  never overwritten. Plugins of your own in the same folder are left alone. An `AGENTS.md` that existed is given back
  exactly as it was. The plugin's `setup` cannot reject: if anything in it fails, it prints one line and registers
  nothing.

## The plugin

OpenCode hooks are plugin code, not a settings entry. `superbrain.js` is one managed file in the plugin folder
(plugins there load automatically), written in the shape of the documentation's minimal example
(`export default Plugin.define({ id, async setup(ctx) { ... } })`), with the shim's absolute path inside it. It does
one thing:

- **Session start.** When OpenCode loads the plugin, `setup` runs `<shim> session open` once, with its standard input
  closed, and keeps the output. It registers a `context` session hook that adds the output to the system prompt on the
  first model turn and then does nothing, so the digest is not paid for on every turn. The output is capped at 10,000
  characters: whole digest lines are dropped from the end (the session line, the `closed as ended unclosed` line and a final `weeding due` line stay) and one line says how many. If `session open` fails, the plugin logs
  one line to stderr and registers nothing; it never throws into OpenCode.

The plugin passes no `--id`: the plugin documentation does not show a session id at load time, so `session open` makes
its own. Because `setup` runs when the plugin loads, the digest goes to the first turn of the OpenCode process, not to
each new session opened later in the same process.

## What it leaves out

- **Pre-write gate.** `ctx.tool.hook("execute.before", ...)` gives the tool name and its input, but the documentation
  shows no example naming the file-path or content fields of the write tool's input, and no example of refusing a
  call. To add it, the adapter needs those field names and the documented way to veto a call.
- **Finalise hook.** No documented event identifies the Librarian subagent finishing. `session.idle` is in the event
  list but its payload is not documented, and it fires after every turn. The driving contract tells the host to run
  `superbrain finalise` after a Librarian job instead.
- **Session id and a per-session start.** No documentation page shows a plugin subscribing to `session.created`, or
  the fields of any event.
- **Tool limits on the agent.** The agent example shows `permissions` as an ordered list of `action`, `resource` and
  `effect`, with only the actions `edit` and `shell` and resource `"*"` in it. Names for the read and search actions,
  and what `resource` matches for `shell` (so a limit to the shim could be written), are not shown, so the Librarian
  runs with OpenCode's defaults. Its charter confines it to the store. There is no `tools` key in the documented
  format, and none is written.
- **MCP, commands, and the `instructions` config.** None are needed.

## Not yet confirmed by running OpenCode

Real runs of OpenCode 2.3.0 on a small free model have confirmed three of the points below:

- that a plain `.js` file in the plugin folder loads, and that `@opencode/plugin` resolves for it: the plugin loaded
  with no error;
- that the `context` hook's `event.system.push({ type: "text", text })` reaches the model: the model quoted the
  session-start line and digest the plugin added;
- that a subagent prompted as "Use the librarian subagent ..." is launched, and that the `.opencode/agents` file's
  `mode: subagent` is enough with no `permissions`: the `librarian` subagent captured a decision and, in a fresh run,
  recalled it.

The rest rests on the documentation pages read on 2026-12-14, not on a run of OpenCode:

- that `setup` runs once at load;
- that one `context` call per turn is what happens (the documentation says it runs for the agent loop, including
  tool-driven continuations);
- that the older `export const X = async () => ({ ... })` plugin form is not needed.

## Overlap with Claude Code paths

OpenCode also reads `~/.claude/skills`, `.claude/skills`, `CLAUDE.md` and `~/.claude/CLAUDE.md`. The adapter writes
only to OpenCode's own paths above. If you also install the Claude Code adapter, OpenCode may see the skills and the
driving contract twice (once from each harness's files). That is harmless, since the two copies say the same thing,
but if OpenCode finds both an `AGENTS.md` and a `CLAUDE.md` it prefers `AGENTS.md`.
