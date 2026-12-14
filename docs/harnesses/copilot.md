# GitHub Copilot

`superbrain install --harness copilot` teaches the Copilot CLI and the Copilot coding agent to use a SuperBrain store.
It installs into Copilot's own documented folders, never into `.claude/`.

## What it installs

| What | User scope (`--scope user`) | Project scope (`--scope project`) |
|---|---|---|
| The Librarian, as a custom agent | `~/.copilot/agents/librarian.agent.md` | `.github/agents/librarian.agent.md` |
| The five skills (`superbrain-recall`, `-capture`, `-curate`, `-close`, `-rollup`) | `~/.copilot/skills/<skill>/` | `.github/skills/<skill>/` |
| The driving contract, as a marked block | `~/.copilot/copilot-instructions.md` | `.github/copilot-instructions.md` |
| The session start hook file | `~/.copilot/hooks/superbrain.json` | `.github/hooks/superbrain.json` |
| The hook's wrapper script | `<SuperBrain home>/hooks/copilot-session-start.mjs` | the same |

- The agent file is the Librarian's charter under a two-key header (`name: librarian` and `description`). It sets no
  `tools` or `model`, so Copilot's defaults apply (all tools), because the Librarian must create and edit notes and the
  documentation does not say which tool names cover creating a file.
- The contract block sits between `<!-- superbrain:start -->` and `<!-- superbrain:end -->`. Your own text in the file
  is left alone. If the file did not exist, uninstall removes it; otherwise uninstall gives it back byte for byte, or, if you edited
  it since, removes only the block.
- The contract tells the host to send the `librarian` agent a brief naming the job. In Copilot CLI you select it with
  `/agent`, ask for it by name ("Use the librarian agent to ..."), or start a session with
  `copilot --agent librarian --prompt "..."`.
- Detection: the harness counts as present when `~/.copilot` exists (user) or the project has a `.github` folder.
  Because many projects have `.github` for other reasons, name the harness with `--harness copilot` when you want it.

`superbrain uninstall --harness copilot` removes exactly these files and the block. The store is never touched.

## The session start hook

The hook file is a managed file of its own (Copilot reads every `*.json` in its hooks folder), so no file of yours is
edited. It declares one `sessionStart` command, `node '<SuperBrain home>/hooks/copilot-session-start.mjs'`, under both
`bash` and `powershell`, with a 30 second timeout. The wrapper reads the session start payload from standard input,
runs `superbrain session open --id <sessionId>`, and prints `{"additionalContext": "<its output>"}` on standard
output, which is how Copilot hands session start context to the model. If the output would pass Copilot's 10 MiB hook
output limit, whole digest lines are dropped from the end (the session line, the `closed as ended unclosed` line and a final `weeding due` line stay) and one line says so. On any failure (the shim missing, a non-zero
exit, input that is not JSON) the wrapper prints one line on standard error and exits 0, so Copilot is never blocked.

The adapter uses the camelCase event family throughout: the event is `sessionStart` and the payload field is
`sessionId`. Copilot also accepts PascalCase event names with a different, snake_case payload; none is used here.

**Project scope also reaches the cloud agent.** Copilot's CLI and its cloud coding agent both read
`.github/hooks/*.json`, so a project-scope install also affects the cloud agent's runs in that repository. The cloud
agent runs the `bash` command only, on a machine that has no SuperBrain home, so the wrapper finds no shim there,
prints one line and exits 0: the hook does nothing in the cloud. The agent file and skills in `.github/` are likewise
visible to it.

## What it leaves out

- **The pre-write gate.** Copilot's `preToolUse` payload carries `toolName` and `toolArgs`, but the documentation names
  no file-writing tool and no file path or content field inside `toolArgs`. Without both, a gate on whole new files in
  the store cannot be written without guessing. Copilot's own pages also disagree on whether exit code 2 refuses a tool
  call, so the refusal form would need confirming too. To add it: the tool name Copilot uses for creating a file and
  the keys of its arguments that hold the path and the content.
- **The Librarian finalise hook.** `subagentStop` exists, but no payload for it is documented, so a hook cannot tell
  that the Librarian finished. The general `agentStop` event fires after every turn of every session, and `finalise`
  commits the store, which could capture a half-written note while a background Librarian job runs, so it is not used.
  The contract tells the host to run `superbrain finalise` itself. To add it: the `subagentStop` payload field that
  names the agent.
- **Custom slash commands.** Copilot's custom-command format is not established, so none is installed.
- **MCP.** SuperBrain has no MCP server.

## Details a run of the real Copilot must confirm

The hook file and wrapper follow Copilot's documentation as read; none was run against Copilot itself. To confirm:
that `sessionStart` accepts a file with only `bash`/`powershell`/`cwd`/`timeoutSec` as written, that `additionalContext`
reaches the model, that the `cwd` of `.` suits a repository hooks file, and that `name` and `description` alone are
accepted in the agent file's header.

## Overlap with Claude Code

Copilot also reads some Claude Code paths: `.claude/agents/`, `CLAUDE.md`, and `.claude/` skills (via `/add-dir`).
SuperBrain writes none of those for Copilot, so installing both harnesses gives each its own files. What is shared is
the store itself, and both read a `CLAUDE.md`/`AGENTS.md` if present. If you install for both, the Librarian agent
exists twice (`.claude/agents/librarian.md` and `.copilot/agents/librarian.agent.md`) and Copilot may see both; they
carry the same charter, and the contract block in each harness's own instruction file is separate.
