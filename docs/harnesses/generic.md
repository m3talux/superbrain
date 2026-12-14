# Generic adapter

For any harness SuperBrain has no adapter of its own for (Windsurf, Cline, Goose, Amp, Aider and whatever comes next).
It assumes only two conventions that many harnesses honour: an `AGENTS.md` instruction file and a folder of Agent
Skills. It is chosen by name and never picked up by `--all`, because writing an `AGENTS.md` into a project nobody
named is not wanted:

```
superbrain install --harness generic --scope project   # run inside the project
superbrain install --harness generic --scope user
```

## What it installs

| | project scope | user scope |
|---|---|---|
| Driving contract | a marked block in `<project>/AGENTS.md` (created if absent) | printed, and saved as `<SuperBrain home>/instructions/driving-contract.md` |
| Skills (the five jobs) | `<project>/.agents/skills/superbrain-*/` | `~/.agents/skills/superbrain-*/` |
| Charter | `<SuperBrain home>/librarian/charter.md` | the same file |

`<SuperBrain home>` is `~/.superbrain` unless `SUPERBRAIN_HOME` says otherwise. `--dry-run` lists every path without
writing. `superbrain uninstall --harness generic` (run it from the project directory to clear a project install) removes exactly what was installed, in both scopes; an `AGENTS.md` that existed before
is restored byte for byte, and one the installer created is deleted.

### Why `.agents/skills`

Of the skills folders the harness documentation names, `.agents/skills` (and `~/.agents/skills`) is the one read by
the most harnesses: Codex, Antigravity, OpenCode and Grok Build all read it, and so does the `npx skills` installer.
`.claude/skills` is read by Claude Code, OpenCode and Grok Build; the only harness it adds is Claude Code, which has an
adapter of its own, and writing the same skills there from two adapters would collide. So this adapter writes
`.agents/skills` only.

Codex, OpenCode (project scope) and Antigravity (project scope) write the same folder. That is safe: skills there
always point at the one charter file under `<SuperBrain home>/librarian/`, so every adapter writes identical files, and
the files stay until the last of these harnesses is uninstalled.

## Using it with a harness that reads other names

If your harness reads a differently named instruction file, or a differently named skills folder:

1. Install in user scope: `superbrain install --harness generic --scope user`. It prints the driving contract and saves
   it at `<SuperBrain home>/instructions/driving-contract.md`.
2. Copy that text into the instruction file your harness always loads (for example `.windsurfrules`,
   `.clinerules` or `CONVENTIONS.md`), or point the harness at the saved file if it can include a file by path.
3. Point the harness at a skills folder that holds the five `superbrain-*` folders, by copying them or symlinking from
   `~/.agents/skills`. A harness that reads no skills can still work: the contract tells the agent to read the charter
   and follow the job's skill, so paste or attach the skill files you need.
4. Start a new session and ask the agent to run the session start steps in the contract.

## What you lose without hooks and a subagent

This adapter installs no hooks and no subagent, because it cannot know the harness's formats.

- No session start digest is injected. The contract tells the agent to run `superbrain digest`, `session open` and
  `weeding` itself at the start of a session; it may forget, where a hook would not.
- No write gate. Nothing refuses a bad write into the store before it lands. `superbrain finalise` still checks every
  note after a job, and the contract tells the agent to run it after each one.
- No separate Librarian. The host agent reads the charter and follows each job's skill itself, then goes back to your
  work. Memory jobs therefore run in your conversation's context and cannot run in the background.

If your harness has hooks or subagents, a native adapter, or your own hook calling `superbrain session open`,
`superbrain gate --file <path>` and `superbrain finalise`, restores these.
