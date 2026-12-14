# Codex CLI

`superbrain install --harness codex` (add `--scope project` for a single repository). Codex is detected when `~/.codex`
or `./.codex` exists.

Codex can only call a subagent by being told its name in the prompt, so this adapter has no Librarian subagent. The
host follows the job's skill itself, under the charter.

## What it installs

| What | User scope | Project scope |
|---|---|---|
| The five skills (`superbrain-recall`, `-capture`, `-curate`, `-close`, `-rollup`) | `~/.agents/skills/<name>/` | `<project>/.agents/skills/<name>/` |
| The driving contract, as a marked block (`<!-- superbrain:start -->` to `<!-- superbrain:end -->`) | `~/.codex/AGENTS.md` | `<project>/AGENTS.md` |
| The Librarian's charter, as a plain file | `<SuperBrain home>/librarian/charter.md` | the same file |
| One session start entry, merged into the hooks file | `~/.codex/hooks.json` | `<project>/.codex/hooks.json` |
| The wrapper that entry runs, as a managed file | `<SuperBrain home>/hooks/codex-session-start.mjs` | the same file |

The block tells the host to do each job itself: read the charter, load the skill for the job, follow it. If
`AGENTS.override.md` already exists in the target folder, the block goes there instead, because Codex reads that file
first and would otherwise ignore `AGENTS.md`.

## The session start hook

Codex reads hooks from `hooks.json` as well as from `config.toml`. SuperBrain uses the JSON file so your TOML
configuration is never touched. The entry is a `SessionStart` group with the matcher `startup|resume` that runs
`node '<SuperBrain home>/hooks/codex-session-start.mjs'`. Your other hooks, in the same file and the same event, are
kept. Before it first changes a file of yours, SuperBrain keeps the original bytes (a copy under `<SuperBrain home>/backups`, listed in `installed.json`). Uninstall puts those bytes back exactly when the file is still as the installer left it, and deletes only a file the installer created. If you changed the file since, uninstall removes only SuperBrain's entries, leaves everything else, and says in one line that the file was edited since install and cleaned in place. If the file is not valid JSON, install changes nothing and says so; uninstall leaves the file and
the wrapper it points at, and warns. Codex only reads a project's `.codex/hooks.json` once
the project is trusted.

The wrapper runs `superbrain session open --id <session id>` with the id Codex passes in `session_id`, and answers with
the documented envelope (`hookSpecificOutput.additionalContext`). Codex caps injected context at about 2,500 tokens, so
the wrapper keeps the `session` line and any `unclosed session` lines, trims the digest's lines from the middle to fit
about 9,000 characters, keeps the last line (which carries `weeding due`), and adds one line saying it did. If anything fails, the wrapper exits 0 and prints one
line to standard error; Codex is never blocked.

Nothing else in your `AGENTS.md` is touched, and `superbrain uninstall` gives the file back exactly as it was
(including a missing final newline), deleting an `AGENTS.md` only if the installer created it. Skills and the charter are managed files: an existing file with other
content is never overwritten.

## What it leaves out

- **The write gate.** Codex gives a `PreToolUse` hook no file path and no content field: a file edit arrives as
  `apply_patch` with the patch text in `tool_input.command`. Without the path and the proposed content the gate cannot be
  run on a new note, so none is installed. The store's checks run at `finalise` instead.
- **A `finalise` hook.** `SubagentStop` would need a subagent to identify, and Codex has none here. The general `Stop`
  event fires after every turn and its output can steer the turn, so it is not used. The contract tells the host to run
  `superbrain finalise` after each job.
- **A TOML subagent** (`~/.codex/agents/`). Codex has no way to call a subagent except naming it in the prompt, and a
  subagent file needs `name`, `description` and `developer_instructions` and has no `tools` key, so the Librarian could
  not be restricted. The host follows the skill itself, under the charter.
- **Custom slash commands** and **the `exec` model flag**: unresolved in the research.
- **Edits to `~/.codex/config.toml`.** Nothing here needs it.

## Not yet confirmed by running Codex

These details come from Codex's documentation and have not been checked against a running Codex:

- that `hooks.json` entries run `node "<path>"` as written, and that `startup|resume` is the right matcher for a new or
  resumed session;
- that plain JSON on standard output with `hookSpecificOutput.additionalContext` is injected as developer context;
- that the 9,000-character trim keeps the injected text under the 2,500-token cap;
- that `AGENTS.override.md`, when present, is read in place of `AGENTS.md` in the same folder (the documentation says so).
