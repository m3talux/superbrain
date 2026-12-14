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
| The Librarian, as a subagent (the charter under a `name` and `description` header) | `~/.gemini/config/agents/librarian.md` | `<project>/.agents/agents/librarian.md` |
| The driving contract, as a marked block | `~/.gemini/AGENTS.md` | `<project>/AGENTS.md` |
| Hook entries, as a `superbrain` group | `~/.gemini/config/hooks.json` | `<project>/.agents/hooks.json` |
| Hook scripts (managed) | `<SuperBrain home>/hooks/antigravity-session-start.mjs` and `antigravity-hooks-files.json` (the list of hook files merged into) | same |

Antigravity's planner picks a subagent by its `description`, and the host spawns it with the `invoke_subagent` tool, so
the contract tells the host to call `librarian` that way and to name it in the brief. The block sits between `<!-- superbrain:start -->` and `<!-- superbrain:end -->`; the
rest of the file is left as it was. `superbrain uninstall --harness antigravity` removes the files and the block, gives an
instruction file back exactly as it was, and deletes it only if the installer created it.

`detect` is true when `~/.gemini/` exists, or when `<project>/.agents/agents/` exists.

## Hooks

The hooks file is owned by you: SuperBrain parses it, adds one top-level group called `superbrain`, and keeps every
other group as it was. If the file cannot be parsed, install changes nothing and says so. A command of your own added to the `superbrain`
group stays. Before it first changes a file of yours, SuperBrain keeps the original bytes (a copy under `<SuperBrain home>/backups`, listed in `installed.json`). Uninstall puts those bytes back exactly when the file is still as the installer left it, and deletes only a file the installer created. If you changed the file since, uninstall removes only SuperBrain's entries, leaves everything else, and says in one line that the file was edited since install and cleaned in place. If the file cannot be parsed at uninstall, it is left as it is with the wrapper it points at,
and a warning names the file and the entries still in it. Each entry runs a Node script under the SuperBrain home by absolute path. On any error a script exits 0 and
prints one line to standard error, so SuperBrain never blocks Antigravity.

- **Session start** (`SessionStart`). Runs `superbrain session open --id <conversationId>` and returns its output as
  `{"injectSteps": [{"systemMessage": {"systemMessage": "..."}}]}`, the envelope in Antigravity's example. The
  documentation states no size cap, so the output is held to 10,000 characters by dropping whole digest lines from the end
  (the session line, the `closed as ended unclosed` line and a final `weeding due` line stay) and adding one line saying how many were trimmed.

## What it leaves out

- **The finalise hook.** Antigravity has no event for a subagent finishing, only `Stop`, which fires when the execution
  loop ends. `finalise` commits the store, and a `Stop` after every turn could commit a note the Librarian is still
  writing in the background, so it is not hooked. The driving contract's own line (run `finalise` when the Librarian
  reports it is done) is the mechanism. To add the hook the adapter needs an event that names the Librarian finishing.
- **The pre-write gate.** Antigravity refuses a tool call when a `PreToolUse` hook exits 0 and prints a JSON
  decision (`allow`, `deny` or `ask`); a non-zero exit is logged and ignored. The documentation read shows an `ask`
  example but no `deny` example, and its `PreToolUse` input example is a `run_command` call, so the field holding a
  write's path and content is given in prose only (`write_file` takes `Path` and `Content`). Without a documented
  `deny` block and a documented input for `write_file` the gate is not built; the Librarian runs `superbrain gate`
  itself before writing, as the contract says. To add it the adapter needs a verbatim `deny` output and a verbatim
  `PreToolUse` input for a `write_file` call. Only a `write_file` of a new file under the store could ever go through
  it; `edit_file` never would.
- **Agent file keys beyond `name` and `description`.** The two required keys are written. `tools` is a list of exact
  tool names and a misspelled name may hang the subagent; the documentation read names only `read_file`, `run_command`
  and `send_message` in an example, plus `write_file` and `edit_file` in the hooks page, so the list is not written and
  the default applies (the page gives `[]`). If the Librarian turns out to be given no tools, a documented list of the
  names for reading, searching, writing and running a command is the fact needed. `model` is left to inherit.
- **Commands, MCP and plugins.** There is no command folder, SuperBrain needs no MCP server, and the plugin installer
  is not used.
- **A model setting.** The model flag for headless runs is unresolved, and the agent inherits the host's model.

## To confirm against the real harness

Everything above rests on Antigravity's documentation as read on 2026-12-14, not on a run of `agy`.

- That the flat entry `{"type": "command", "command": ...}` directly under `SessionStart` is accepted (the
  page's own `SessionStart` example has that shape).
- That `injectSteps` with a `systemMessage` is read from a `SessionStart` hook, and what happens past some size.
- That an agent file with `name` and `description` only is discovered, and which tools it then has.
- That hooks in `<project>/.agents/hooks.json` and `~/.gemini/config/hooks.json` are both read at once.
