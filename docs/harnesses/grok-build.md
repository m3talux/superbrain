# Grok Build (formerly Cursor)

Adapter id `grok-build`. Cursor's documentation now redirects to Grok Build's, and the product reads both the older
`.cursor/` paths and the newer `.grok/` ones. The date of the rename rests on a secondary news report, so the adapter
treats both names as the same harness.

## Detection

`detect()` is true when a `.cursor` or a `.grok` folder exists in the user's home folder or in the project folder.

## Which folder is used

Each scope picks one configuration folder, `<root>`, in the base folder of that scope (the user's home folder for
`--scope user`, the project folder for `--scope project`):

| what exists in the base folder | `<root>` | why |
|---|---|---|
| only `.grok` | `.grok` | the user has moved to the newer layout, and the terminal agent reads `.grok/skills` and `.grok/agents` |
| only `.cursor` | `.cursor` | the older layout, which the documentation says the product still reads |
| both | `.cursor` | the skills folder `.cursor/skills` is listed as read by the editor agent and the terminal agent alike, so one path serves both |
| neither (`--harness grok-build` named explicitly) | `.cursor` | same reason as above |

The documentation also lists `.agents/skills` and `.claude/skills` as read folders. The adapter does not use them,
because other harnesses install there and a shared folder would be written by two adapters.

## What it installs

| file | scope | content |
|---|---|---|
| `<root>/agents/librarian.md` | user and project | the Librarian as a subagent: Markdown with front matter holding a `description` (which drives delegation), then the charter |
| `<root>/skills/superbrain-{capture,close,curate,recall,rollup}/` | user and project | the five Agent Skills, every file of each skill folder |
| a marked block in `AGENTS.md` at the project root | project only | the driving contract, with the host told to request the `librarian` subagent with `/librarian` in its prompt |
| `<SuperBrain home>/hooks/grok-build-session-start.mjs` | when `<root>` is `.cursor` | the Agents Window session-start wrapper, a managed file |
| a `sessionStart` entry merged into `<root>/hooks.json` | when `<root>` is `.cursor` | the Agents Window hook, merged into the user's own file |
| `<SuperBrain home>/hooks/grok-build-terminal-session-start.mjs` | when `<root>` is `.grok` | the terminal agent session-start wrapper, a managed file |
| `.grok/hooks/superbrain.json` | when `<root>` is `.grok` | the terminal agent hook file, written whole by SuperBrain |

The agent file carries `name: librarian` and a `description` in its front matter. The name is required: Grok Build's
terminal agent lists an agent from `.grok/agents` only when the front matter has a `name`, and ignores the file name (checked
with `grok inspect` on Grok Build 2.0.21). There is no `tools` key (a subagent inherits the parent's tools), and the other optional keys (`model`,
`readonly`) are left unset so the Librarian can write to the store and uses the user's model. A named subagent is
called by putting `/librarian` in the prompt.

## Hooks

The product has two surfaces with hook formats that do not run on each other's files, so each scope installs the hook
for the one surface that reads `<root>`: `.cursor` means the Agents Window, `.grok` means the terminal agent. Nothing
for one surface is written into the other's folder. With both folders present `<root>` is `.cursor`, so only the
Agents Window hook is installed.

Both wrappers run `superbrain session open --id <the harness's session id>` and send its standard output to the model
as context. The output is capped at 10000 characters: whole digest lines are trimmed from the end (the session line, the `closed as ended unclosed` line and a final `weeding due` line stay),
and one line says how many were dropped. If SuperBrain fails, the wrapper exits 0 and prints one line on standard error; a hook never blocks the
harness. The hook command is `node '<SuperBrain home>/hooks/<wrapper>.mjs'`, as in the other adapters, and child processes get a closed standard input.

**Agents Window** (`.cursor/hooks.json`, snake_case): the entry is `{ "command": "..." }` under `hooks.sessionStart`,
merged into the user's file (a new file gets `"version": 1`). The wrapper reads `session_id` from standard input and
prints `{ "additional_context": "<digest>" }`. Install twice adds one entry. Before it first changes a file of yours, SuperBrain keeps the original bytes (a copy under `<SuperBrain home>/backups`, listed in `installed.json`). Uninstall puts those bytes back exactly when the file is still as the installer left it, and deletes only a file the installer created. If you changed the file since, uninstall removes only SuperBrain's entries, leaves everything else, and says in one line that the file was edited since install and cleaned in place. A `hooks.json` that cannot be parsed stops the install with nothing
changed; at uninstall it is left with the wrapper it points at, and a warning names it.

**Terminal agent** (`.grok/hooks/superbrain.json`): a `SessionStart` hook in the Claude-style shape
(`hooks.SessionStart[].hooks[]` with `type`, `command`, `timeout`). The wrapper reads `sessionId` and prints the digest
as plain text. Whether a session-start hook's output reaches the model on the terminal agent is unconfirmed: the
documentation says the output of passive events is ignored and does not say session start is an exception. If it does
not reach the model, the driving contract's fallback applies (the host runs `session open` itself).

## Rests on documentation, not yet confirmed by running the harness

- The Agents Window `sessionStart` entry shape and `additional_context` output come from the documentation's own
  example and field list; that the hook runs as fire-and-forget and the context still lands in the conversation is as
  documented, not observed.
- The terminal agent reads `sessionId` (camelCase) from standard input; the documentation gives no example input, only
  a description of the fields. If the field is absent the wrapper opens the session without an id.
- The terminal hook's `timeout: 30` assumes seconds, as in the page's example (`10`); a hook entry without a `matcher`
  is assumed to match every session start.
- The terminal agent's reading of subagent front matter in `.grok/agents` is not documented.

Uninstall removes exactly the files, the marked block and the empty folders the adapter created. A file the user wrote
is never overwritten: a `librarian.md` that SuperBrain did not write stops the install with an error.

## What it leaves out, and the fact needed to add it

- **The driving contract at user scope.** The documentation gives `AGENTS.md` "in any directory" and `.grok/rules` or
  `.cursor/rules/*.mdc` for rules, but no always-loaded user-level instruction file. Needed: the path of the file the
  product loads in every session for a user, and, if it is a rules file, its front matter (for the `.mdc` format, the
  key that makes a rule always apply). `install --dry-run` prints a note about this.
- **The pre-write gate.** Neither surface gives a write hook the file path and the content. The Agents Window
  `preToolUse` input has `tool_name`, `tool_input` with only a command and working directory shown, and no path or
  content field; the terminal agent's `toolInput` is not documented at all. Needed: the `preToolUse` input for a
  write tool carrying the target path and the content.
- **The Librarian finalise hook.** The Agents Window has `subagentStop` with a `subagent_type` field, but the
  documentation shows no configuration example for it and does not say what `subagent_type` holds for a custom
  subagent. The terminal agent has `SubagentStop` with no documented input. Needed: one `subagentStop` entry and its
  input for a custom subagent named `librarian`. Until then the driving contract tells the host to run
  `superbrain finalise` itself.
- **Custom slash commands.** The standalone command format is unresolved in the documentation; the plugin `commands/`
  form needs a plugin install, which has no documented command-line install either. Left out.
- **MCP.** SuperBrain has no MCP server in this release.
