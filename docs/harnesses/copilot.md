# GitHub Copilot

`superbrain install --harness copilot` teaches the Copilot CLI and the Copilot coding agent to use a SuperBrain store.
It installs into Copilot's own documented folders, never into `.claude/`.

## What it installs

| What | User scope (`--scope user`) | Project scope (`--scope project`) |
|---|---|---|
| The Librarian, as a custom agent | `~/.copilot/agents/librarian.agent.md` | `.github/agents/librarian.agent.md` |
| The five skills (`superbrain-recall`, `-capture`, `-curate`, `-close`, `-rollup`) | `~/.copilot/skills/<skill>/` | `.github/skills/<skill>/` |
| The driving contract, as a marked block | `~/.copilot/copilot-instructions.md` | `.github/copilot-instructions.md` |

- The agent file is the Librarian's charter under a one-line header (`description`). It sets no `tools` or `model`, so
  Copilot's defaults apply.
- The contract block sits between `<!-- superbrain:start -->` and `<!-- superbrain:end -->`. Your own text in the file
  is left alone. If the file did not exist, uninstall removes it; otherwise uninstall removes only the block.
- The contract tells the host to send the `librarian` agent a brief naming the job. In Copilot CLI the host can ask for
  it by name, or you can start a session with `--agent librarian`; Copilot also chooses agents by their description.
- Detection: the harness counts as present when `~/.copilot` exists (user) or the project has a `.github` folder.
  Because many projects have `.github` for other reasons, name the harness with `--harness copilot` when you want it.

`superbrain uninstall --harness copilot` removes exactly these files and the block. The store is never touched.

## What it leaves out

- **Hooks.** Copilot has session start, pre-tool and agent-stop hook events, which SuperBrain would use to print the
  digest at session start, gate new notes and run `finalise`. The documentation read for this adapter names the events
  and the folders (`.github/hooks/*.json`, `~/.copilot/hooks/`) but not the exact JSON schema of a hook file or how a
  hook's output reaches the model, so none is written. Without hooks the contract tells the host to run
  `superbrain session open`, `weeding` and `finalise` itself.
  To add them, the facts needed are: the exact file name and top-level keys of a hook file, the key that holds the
  command, how stdin is delivered, and the output shape for `additionalContext` on `sessionStart`.
- **Custom slash commands.** Copilot's custom-command format is not established, so none is installed.
- **MCP.** SuperBrain has no MCP server.

## Overlap with Claude Code

Copilot also reads some Claude Code paths: `.claude/agents/`, `CLAUDE.md`, and `.claude/` skills (via `/add-dir`).
SuperBrain writes none of those for Copilot, so installing both harnesses gives each its own files. What is shared is
the store itself, and both read a `CLAUDE.md`/`AGENTS.md` if present. If you install for both, the Librarian agent
exists twice (`.claude/agents/librarian.md` and `.copilot/agents/librarian.agent.md`) and Copilot may see both; they
carry the same charter, and the contract block in each harness's own instruction file is separate.
