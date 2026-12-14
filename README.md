# SuperBrain

SuperBrain gives a coding agent a memory: a folder of plain Markdown notes, and a Librarian that is the only thing allowed to write to it. The agent asks the Librarian what it knows before answering. It hands over decisions and lessons as they form, and has the Librarian close the session. A small command-line tool does the mechanical work.

This is the `v1` branch, SuperBrain 1.0, version `1.0.0-alpha.0`. Branch `main` still holds SuperBrain 0.x.

## What it is not

- No database and no background process.
- No API key. The tool never calls a model; the Librarian runs on the agent already in use.
- No native dependency. The tool is one bundled file and needs Node 20 or later. Git is optional; when present, the store is a git repository and each finished Librarian job is committed.

## How far along is it?

Alpha. The code is tested by its own suite and by installs into temporary folders. No harness has yet been driven end to end by a real agent session. Each harness page lists what a real run still has to confirm.

## How to install

From a clone of this branch:

```sh
git clone --branch v1 https://github.com/m3talux/superbrain.git
cd superbrain
node dist/superbrain.mjs install --harness claude-code
```

- `--harness` takes `claude-code`, `copilot`, `codex`, `grok-build`, `antigravity`, `opencode` or `generic`. Without it, `install` uses every harness it detects and prints which. `--all` says the same thing outright (it never adds `generic`, which is chosen by name) and cannot be combined with `--harness`.
- The default is the user's home folders. `--scope project` installs into the current project instead.
- `--dry-run` lists every path without writing.

`install` copies the tool to `~/.superbrain/app/` with a shim at `~/.superbrain/bin/superbrain`, and creates the store at `~/.superbrain/brain` if there is none. To create it by hand, or somewhere else, run `superbrain init [--store <path>] [--areas a,b]`. `superbrain doctor` shows what is installed.

The shim remembers the home it was installed for (and a store set by `SUPERBRAIN_STORE`), so hooks that run it with a bare environment still use that store; a `SUPERBRAIN_HOME` or `SUPERBRAIN_STORE` set when it runs takes precedence. Installs and uninstalls take a lock, so two running at once wait for each other. Extra words after `install` or `uninstall` are refused: name a harness with `--harness`.

An `npx` form, `npx -y github:m3talux/superbrain#v1 install`, is untested and may not work yet. The package is not on npm; the `superbrain` there is an unrelated project.

## Which harnesses, and what does each get?

Every adapter installs the Librarian's five jobs (recall, capture, curate, close, rollup), each shipped as an Agent Skill. It also installs the charter and a short block telling the agent when to call the Librarian. Where there are no hooks, the block tells the agent to run those steps itself.

| Harness | What it gets |
|---|---|
| [Claude Code](docs/harnesses/claude-code.md) | A `superbrain-librarian` subagent and three hooks: session start, a check before a new note is written, and `finalise` when the Librarian finishes |
| [GitHub Copilot](docs/harnesses/copilot.md) | A `librarian` custom agent and a session-start hook |
| [Codex CLI](docs/harnesses/codex.md) | A session-start hook; no subagent, so the agent does each job itself |
| [OpenCode](docs/harnesses/opencode.md) | A `librarian` subagent and a plugin that loads the session-start text on the first turn |
| [Grok Build](docs/harnesses/grok-build.md) | A `librarian` subagent and a session-start hook; at user scope, no instruction block (the page says why) |
| [Antigravity](docs/harnesses/antigravity.md) | A `librarian` subagent and a session-start hook |
| [Any other](docs/harnesses/generic.md) | For a harness that reads `AGENTS.md` and a folder of Agent Skills, with no hooks and no subagent, installed by name only |

For a multi-agent orchestrator, paste the installed copy of the orchestrator section, `<SuperBrain home>/instructions/for-orchestrators.md` (`~/.superbrain/instructions/for-orchestrators.md` by default; `install` prints its path), into its instructions. It has this machine's paths filled in. The orchestrator decides when the store is read and written; the Librarian decides how.

## What happens after install?

Start a session in the harness. Where a hook runs, it opens the session and the agent is shown a short digest of recent notes. Elsewhere the agent runs `superbrain session open` itself.

From there the agent is meant to work without prompting:

- Before an answer that depends on anything from earlier sessions, it asks the Librarian to recall.
- When a decision, a hard-won lesson or a "remember this" appears, it has the Librarian capture it.
- Before the session ends, it has the Librarian close it.

Nobody else writes to the store. To correct a note, tell the agent.

## How does recall work?

The agent hands the question to the Librarian's recall job. The job restates the question, picks notes by meaning from the catalogue, reads them and hands back at most five lines, or `nothing held`.

`superbrain recall "<question>"` is a keyword pass with no model, for finding a note already known by name. On the repository's own bench, 40 invented notes and 40 questions worded differently from their notes, the answer is in the five lines returned for 36 of 40 with cues and 30 of 40 without. Cues are short phrases the Librarian adds to a note so a question in other words still finds it. That figure is for the keyword command only. The recall job itself has not been measured on this build. [docs/measuring-recall.md](docs/measuring-recall.md) gives the way to measure it.

## Coming from 0.x?

`superbrain migrate` reads a 0.x vault, which it never changes, and writes notes into the new store. It is a dry run until `--apply` is added. The 0.x plugin should be switched off in Claude Code first, or both sets of hooks run. See [docs/migrating-from-0.x.md](docs/migrating-from-0.x.md).

## How to remove it

```sh
superbrain uninstall --harness <name>
```

Add `--scope project` for a project install. It prints a `removed <path>` line for each thing it removes and never touches the store. With no `--harness`, it also removes the installed tool and its shim.

## Where to read next

- [docs/how-it-works.md](docs/how-it-works.md): what is on the machine, the five jobs, and what the agent does when.
- [CONTRIBUTING.md](CONTRIBUTING.md)

MIT licence; see [LICENSE](LICENSE).
