# SuperBrain

SuperBrain gives a coding agent a memory: a folder of plain Markdown notes, and a Librarian that is the only thing allowed to write to it. The agent asks the Librarian what it knows before answering. It hands over decisions and lessons as they form, and has the Librarian close the session.

This is the `v1` branch, SuperBrain 1.0, version `1.0.0-alpha.0`. Branch `main` still holds SuperBrain 0.x.

## What it is not

- No database and no background process.
- No API key. The tool never calls a model; the Librarian runs on the agent already in use.
- No native dependency. The tool is one bundled file and needs Node 20 or later. Git is optional.

## How far along is it?

Alpha. Claude Code has been run end to end in real sessions: capture without being asked, a malformed note refused, recall from a fresh session in other words, and the close. OpenCode has been run on a small free model: the plugin loaded, and capture and recall worked. GitHub Copilot, Codex CLI, Grok Build and Antigravity are built to each product's documented formats and have not been run with a real agent. Each harness page records what a real run confirmed and what it still has to confirm.

## How to install

Straight from GitHub, with `npx`:

```sh
npx -y github:m3talux/superbrain#v1 install
```

Or from a clone of this branch:

```sh
git clone --branch v1 https://github.com/m3talux/superbrain.git
cd superbrain
node dist/superbrain.mjs install --harness claude-code
```

- `--harness` takes `claude-code`, `copilot`, `codex`, `grok-build`, `antigravity`, `opencode` or `generic`. Without it, `install` uses every harness it detects and prints which.
- The default is the user's home folders. `--scope project` installs into the current project instead.
- `--dry-run` lists every path without writing.

`install` copies the tool to `~/.superbrain/app/` with a shim at `~/.superbrain/bin/superbrain`, and creates the store at `~/.superbrain/brain` if there is none.

Extra words after `install` or `uninstall` are refused: name a harness with `--harness`.

The package is not on npm; the `superbrain` there is an unrelated project.

## Which harnesses, and what does each get?

Every adapter installs the Librarian's five jobs (recall, capture, curate, close, rollup), each shipped as an Agent Skill. Where there are no hooks, the agent is told to run those steps itself.

| Harness | What it gets |
|---|---|
| [Claude Code](docs/harnesses/claude-code.md) | A `superbrain-librarian` subagent and three hooks: session start, a check before a new note is written, and `finalise` when the Librarian finishes |
| [GitHub Copilot](docs/harnesses/copilot.md) | A `librarian` custom agent and a session-start hook |
| [Codex CLI](docs/harnesses/codex.md) | A session-start hook; no subagent, so the agent does each job itself |
| [OpenCode](docs/harnesses/opencode.md) | A `librarian` subagent and a plugin that loads the session-start text on the first turn |
| [Grok Build](docs/harnesses/grok-build.md) | A `librarian` subagent and a session-start hook |
| [Antigravity](docs/harnesses/antigravity.md) | A `librarian` subagent and a session-start hook |
| [Any other](docs/harnesses/generic.md) | For a harness that reads `AGENTS.md` and Agent Skills; no hooks, no subagent, installed by name |

For a multi-agent orchestrator, paste the installed file `~/.superbrain/instructions/for-orchestrators.md`, which `install` writes with this machine's paths filled in, into its instructions. The orchestrator decides when the store is read and written; the Librarian decides how.

## What happens after install?

Start a session in the harness. Where a hook runs, it opens the session and the agent is shown a short digest of recent notes.

From there the agent is meant to work without prompting:

- Before an answer that depends on anything from earlier sessions, it asks the Librarian to recall.
- When a decision, a hard-won lesson or a "remember this" appears, it has the Librarian capture it.
- Before the session ends, it has the Librarian close it.

To correct a note, tell the agent.

## How does recall work?

The agent hands the question to the Librarian's recall job. The job restates the question, picks notes by meaning from the catalogue (every note's title, summary and cues), reads them and hands back at most five lines, or `nothing held`.

`superbrain recall "<question>"` is a keyword pass with no model. On the repository's own bench, 40 invented notes and 40 questions worded differently from their notes, the answer is in the five lines returned for 36 of 40 with cues and 30 of 40 without; `npm test -- tests/recall-bench.test.ts` prints them. Cues are short phrases the Librarian adds to a note so a question in other words still finds it. The recall job was measured once by hand on Claude Code with Sonnet on that bench store: 11 of 12 reworded questions were answered, meaning the right note was among the lines handed back, and 2 of 2 unanswerable ones returned `nothing held`. That is one small measurement on an earlier commit of this branch. [docs/measuring-recall.md](docs/measuring-recall.md#results-so-far) gives the way to measure it and the result.

## Coming from 0.x?

`superbrain migrate` reads a 0.x vault, which it never changes, and writes notes into the new store. It is a dry run until `--apply` is added. The 0.x plugin should be switched off in Claude Code first, or both sets of hooks run. See [docs/migrating-from-0.x.md](docs/migrating-from-0.x.md).

## How to remove it

```sh
superbrain uninstall --harness <name>
```

Add `--scope project` for a project install. It never touches the store. With no `--harness`, it also removes the installed tool and its shim.

## Where to read next

- [docs/how-it-works.md](docs/how-it-works.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)

MIT licence; see [LICENSE](LICENSE).
