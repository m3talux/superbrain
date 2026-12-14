# Codex CLI

`superbrain install --harness codex` (add `--scope project` for a single repository). Codex is detected when `~/.codex`
or `./.codex` exists.

Codex does not start a subagent from its description in local releases, so this adapter has no Librarian subagent. The
host follows the job's skill itself, under the charter.

## What it installs

| What | User scope | Project scope |
|---|---|---|
| The five skills (`superbrain-recall`, `-capture`, `-curate`, `-close`, `-rollup`) | `~/.agents/skills/<name>/` | `<project>/.agents/skills/<name>/` |
| The driving contract, as a marked block (`<!-- superbrain:start -->` to `<!-- superbrain:end -->`) | `~/.codex/AGENTS.md` | `<project>/AGENTS.md` |
| The Librarian's charter, as a plain file | `<SuperBrain home>/librarian/charter.md` | the same file |

The block tells the host to do each job itself: read the charter, load the skill for the job, follow it. If
`AGENTS.override.md` already exists in the target folder, the block goes there instead, because Codex reads that file
first and would otherwise ignore `AGENTS.md`.

Nothing else in your `AGENTS.md` is touched, and `superbrain uninstall` removes only what was installed, deleting an
`AGENTS.md` only if the installer created it. Skills and the charter are managed files: an existing file with other
content is never overwritten.

## What it leaves out

- **Hooks.** Codex has a `SessionStart` event that can inject context (about 2,500 tokens) and reads
  `~/.codex/hooks.json`, but the research does not give the file's structure or the shape of the command's output, so
  no hook is written. Without one, the contract tells the host to run `superbrain digest`, `session open` and
  `weeding` itself at the start, and `superbrain finalise` after each job. Needed to add it: the exact JSON layout of
  `hooks.json` (how an event maps to a command, any matcher, the timeout key) and whether plain standard output or an
  `additionalContext` JSON envelope is injected. The digest alone can reach 9,200 characters, so a wrapper would also
  need to pass `--days` or trim to stay under the cap.
- **A TOML subagent** (`~/.codex/agents/`). The format is known, but Codex does not choose it from its description and
  nothing confirms that the host can be told to call it by name.
- **The write gate.** It needs a hook, so the store's checks run at `finalise` instead.
- **Custom slash commands** and **the `exec` model flag**: unresolved in the research.
- **Edits to `~/.codex/config.toml`.** Nothing here needs it.
