# Claude Code

`superbrain install --harness claude-code` installs into Claude Code's own folders, with no plugin or orchestrator
needed. Add `--scope project` to install into the current project instead of the user's home. Without `--harness`,
`install` picks this adapter when `~/.claude` or `./.claude` exists.

## What is installed

| What | User scope | Project scope |
|---|---|---|
| Librarian subagent | `~/.claude/agents/superbrain-librarian.md` | `<project>/.claude/agents/superbrain-librarian.md` |
| Five skills (`superbrain-recall`, `-capture`, `-curate`, `-close`, `-rollup`) | `~/.claude/skills/<name>/` | `<project>/.claude/skills/<name>/` |
| Driving contract, as a marked block | `~/.claude/CLAUDE.md` | `<project>/CLAUDE.md` |
| Hooks, merged into | `~/.claude/settings.json` | `<project>/.claude/settings.json` |
| Hook scripts (both scopes) | `<SuperBrain home>/hooks/claude-code-*.mjs` | same |

### The subagent

`superbrain-librarian` carries the Librarian's charter. Its description tells Claude Code to hand it memory work
proactively, and the driving contract tells the main session to call it by name with the job tag and the job's skill.
Its tools are `Read, Grep, Glob, Write, Edit, Bash`. Claude Code's `tools` field names whole tools, so shell use cannot
be limited to the SuperBrain shim there. `Bash` is granted because the Librarian runs `superbrain recall`, `finalise`
and `session close-check`; the agent's first line tells it to run nothing but the shim.

### The hooks

Each hook is a small script under `<SuperBrain home>/hooks/`, called by absolute path. Any failure inside a script
exits 0 and prints one line, so SuperBrain can never block Claude Code.

- `SessionStart`: runs `superbrain session open --id <session id>` and returns its output as context (capped at 10,000
  characters, the limit Claude Code documents; only the digest's lines are dropped, from the end; the session line, the `closed as ended unclosed` line and a final `weeding due` line stay).
- `PreToolUse` on `Write`: runs `superbrain gate --file <path>` with the proposed content on standard input. Exit code 2
  refuses the write. Edits of existing notes are not routed through the gate.
- `SubagentStop` for `superbrain-librarian`: runs `superbrain finalise`. When it succeeds the hook says nothing to the model.
  When it reports errors the Librarian must fix, the hook returns the report as context, once for the same report in the
  same session (a small record, `claude-code-finalise-seen.json`, sits beside the scripts and is removed on uninstall), so
  the Librarian's reply cannot trigger the hook again and again.

The merge parses `settings.json`, adds only these entries, and keeps everything else. A second install adds nothing.
Before it first changes a file of yours, SuperBrain keeps the original bytes (a copy under `<SuperBrain home>/backups`, listed in `installed.json`). Uninstall puts those bytes back exactly when the file is still as the installer left it, and deletes only a file the installer created. If you changed the file since, uninstall removes only SuperBrain's entries, leaves everything else, and says in one line that the file was edited since install and cleaned in place. Uninstall also reaches a project's `settings.json` when run from another folder. If the file is not valid
JSON, install changes nothing and says so; uninstall leaves it and the hook scripts it points at where they are, and
prints a warning naming the file and the entries still in it.

## 0.x warning

If the SuperBrain 0.x plugin (`superbrain@m3talux`) is enabled in the scope's `settings.json` or `settings.local.json`,
install prints a warning: its hooks and these would both run. The check is exported as `legacyPluginEnabled` from
`src/adapters/claude-code/index.ts` for `doctor`.

## What it leaves out

- A Claude Code plugin or marketplace package. The plan installs through the CLI first.
- Commands (`.claude/commands`), MCP servers and output styles.
- Hooks for `UserPromptSubmit`, `PreCompact` and `SessionEnd`.

## Facts to confirm against a live Claude Code

The adapter was written from the documented events (SessionStart, PreToolUse, SubagentStop, `additionalContext`, a
10,000 character cap) and agent locations. Real Claude Code 2.1.347 sessions have since confirmed some details that
came from outside that research: the `settings.json` shape (`hooks.<Event>[].{matcher, hooks:[{type:"command", command}]}`),
the hook input fields `tool_input.file_path` and `tool_input.content`, the `Write` tool name, and the
`hookSpecificOutput` reply shape for `SessionStart`. In those sessions the session-start text reached the model, and a
`Write` of a note with no front matter was refused before the file existed. These details still need a live check:
the hook input fields `session_id` and `agent_type`, matching a `SubagentStop` hook by agent name, and the
`hookSpecificOutput` reply shape of the `SubagentStop` hook when `finalise` reports errors.
