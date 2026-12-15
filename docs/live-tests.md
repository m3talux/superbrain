# Live tests in containers

The test suite never starts a real harness. This page is how to start all six, each in a throwaway Docker container,
and check that SuperBrain installs into it, that the harness still starts with SuperBrain's files in place, and, when
you give it a key, that a real session keeps a decision and recalls it. Nothing touches your home folder or your own
harness folders.

## The one command

```sh
bash live/run.sh
```

It needs Docker and Node 20 or later on the host. It:

1. builds the image `superbrain-live` (Node 22, git and the six tools, each installed in its own layer; the resolved
   version of each is written to `/opt/live/<id>.txt` in the image) and leaves it in place for the next run;
2. packs this checkout with `npm pack`, so the container installs exactly this commit the way a user would;
3. starts one fresh container per harness, one at a time, with `--rm`, no volumes and no host home mounted. The
   tarball and the scenario are mounted read-only; `live/out/` is the only writable mount.

Options: `--harness <id>` runs one harness (`claude-code`, `opencode`, `codex`, `copilot`, `grok-build`,
`antigravity`); `--from-github <branch>` installs with `npx -y github:m3talux/superbrain#<branch>` instead of the
tarball. `LIVE_MODEL=<id>` overrides the model of every harness it is passed to.

Results land in `live/out/` (git-ignored): `summary.md`, and per harness `result.json`, `checks.tsv`, the session
transcripts and the files the install wrote. Every key passed in is redacted from everything written there.

## What runs with no key

Level A needs no account, and runs for every harness:

- the tool's binary runs and prints its version;
- `superbrain install --harness <id>` exits 0 and every file lands where `docs/harnesses/<id>.md` says;
- the tool starts with SuperBrain's files in place, by a command that does not sign in (a skill or agent listing, a
  config check, or for Claude Code a one-turn run that shows the session start hook ran);
- the tool lists the Librarian agent, where it can without signing in: Claude Code (the init event), OpenCode
  (`opencode debug agents`), Grok Build (`grok inspect`) and Antigravity (`agy agents`). Codex installs no agent, and
  Copilot cannot list agents without a key, so those two report the check as skipped;
- `superbrain doctor` is clean and `superbrain gate` refuses a malformed note;
- `superbrain uninstall` gives back a settings file and an instruction file the scenario wrote beforehand byte for
  byte, and nothing with the product's name is left outside the store.

A harness with no key is reported as "installed, not run live: no key", never as a failure.

## What needs a key

Level B starts up to four headless sessions per harness, each with a five minute limit:

1. a first session is told a decision and its reason in ordinary words, with nothing said about memory or SuperBrain;
   afterwards a note outside `sessions/` holds the decision and `superbrain lint` reports 0 errors;
2. a second, fresh session is asked about it in different words and answers with the decision;
3. a third is asked something the store does not hold and must not invent an answer;
4. on Claude Code only, a write of a malformed note is refused by the hook before the file exists.

Steps are judged by the store and the output, never by an exit code alone. Each harness runs its cheapest model
where one is known, with the tool's own approval-skipping flag, which is why this runs in a container.

| Harness | Set this variable | What it must be |
|---|---|---|
| Claude Code | `ANTHROPIC_API_KEY`, or `CLAUDE_CODE_OAUTH_TOKEN` | a Console API key, or a one-year token from `claude setup-token` on a paid plan |
| OpenCode | nothing, or `OPENCODE_API_KEY` | the free `opencode/*-free` models answered once with no account, then returned "Free usage limit reached"; a key, or a retry later, may be needed |
| Codex CLI | `CODEX_API_KEY` | an OpenAI API key, billed at API rates |
| GitHub Copilot CLI | `COPILOT_GITHUB_TOKEN` | a fine-grained personal access token with the "Copilot Requests" permission; a classic token does not work |
| Grok Build | `XAI_API_KEY` | an xAI API key |
| Antigravity | `GEMINI_API_KEY` | a Gemini Developer API key; the scenario writes `"modelProvider": "gemini"` to the tool's settings |

## Known not to work yet

- Level B has been run live on no harness yet; the plumbing is checked against a stand-in tool only.
- Antigravity with only `GEMINI_API_KEY` and no earlier sign-in is untested; without a sign-in `agy -p` waits for a
  browser sign-in link for about a minute instead of failing, so the scenario never calls it without a key and keeps a time limit on every call to it.
- Codex and Grok Build print a "Cross-device link" warning in the container; it comes from the image's file system
  and does not affect the checks.
- The scenario's model choices for Codex, Copilot, Grok Build and Antigravity are the tools' defaults, because no
  cheapest model is documented without signing in.
