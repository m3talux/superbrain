# SuperBrain: repository rules

This branch is SuperBrain 1.0: a plain-Markdown memory store, a Librarian agent that keeps it, and a small CLI that
installs both into any coding-agent harness. It has no database, no daemon, no MCP server and no native dependency.
Version 1 (a Claude Code plugin) lives on `main`; this branch replaces its engine entirely.

## Layout

```
content/              the words that ship: Librarian charter, skills, store READMEs, driving contract
src/cli.ts            argument parsing and dispatch (src/main.ts is the bundle entry)
src/commands/         one file per CLI command, all registered in index.ts
src/core/             paths and config, front matter, schema, topic registers, ids, catalogue, locks, manifest
src/adapters/         one folder per harness, plus shared.ts (helpers) and types.ts (the interface)
scripts/build.mjs     the esbuild bundler
dist/superbrain.mjs   the bundled CLI, committed
docs/adapters.md      how to write an adapter
tests/                vitest; every test works in a temporary directory
```

## Non-negotiables

- **The gate must stay green:** `npm run typecheck`, `npm run build`, `npm test`, `npm run release:check`.
- **`dist/` is committed.** The CLI is one bundled file with no install-time dependencies, so users and harness
  installers can run it from a clone. After any change under `src/` or `content/` that the bundle depends on, run
  `npm run build` and commit `dist/superbrain.mjs` in the same change, or `release:check` fails.
- **No runtime dependencies.** Libraries are `devDependencies` and get bundled in. Nothing native.
- **Node 22.12 or later.**
- **Tests never touch the real home.** Set `SUPERBRAIN_HOME` and `SUPERBRAIN_USER_HOME` to a temporary directory
  (`tests/helpers.ts`). No test reads or writes `~/.superbrain` or a real harness's configuration.
- **Test-first.** Write the failing test, see it fail, then implement. Never delete or skip a test to go green.
- **The store is never destroyed.** `init` leaves existing files alone, `uninstall` never touches the store, `gate`
  refuses to overwrite a note and fails open on its own errors, and the 0.x plugin's files in `~/.superbrain` are never written,
  moved or deleted.
- **Command-line surface:** `init`, `install`, `uninstall`, `doctor`, `lint`, `gate`, `finalise`, `index`, `recall`,
  `digest`, `session`, `weeding`, `migrate`, `version`. Each command is one file exporting a `Command`.

## Public-facing content

- Describe the product as it is, not the order it was built.
- Nothing in this repository names its author's private systems, people, employers or internal tooling.
- Comments only for a reason that cannot be read from the code.

## Workflow

- Branch from `v1`; open a pull request; CI must be green before merge.
- Commit messages: lower-case conventional prefix (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`).

See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/adapters.md](docs/adapters.md).
