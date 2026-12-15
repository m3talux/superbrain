# Measuring SuperBrain on LongMemEval

[LongMemEval](https://github.com/xiaowu0162/LongMemEval) is a public benchmark of long-term memory for chat assistants. Each of its 500 questions comes with a long chat history, about 115,000 tokens in the S variant, and asks something that only the history can answer. This page describes the runner in `bench/` that puts SuperBrain through it, and how to read what it prints. It holds no results yet.

The runner is not part of the SuperBrain package. It is never bundled into `dist/` and never ships in the npm tarball.

## What is measured, and what is not

Measured: the shipped Librarian, working from its own instructions. Every instruction the model gets comes from `content/`, filled in as an install fills it, with the store and the tool pointed at a scratch store and at `dist/superbrain.mjs`. The runner adds one fixed, short line around each hand-over (the [wrappers](#the-wrappers) below) and nothing else. It gives no advice on how to remember or answer, names no question type and shows no example from the data. If the Librarian needs to keep more to score better, that is a change to `content/`, which ships to users.

The run, per question:

1. **Close.** Each session of the question's history is closed once: the model gets the charter, the close skill, the sessions README and the transcript with its date, and returns the files to write as JSON. The runner writes them with the real tool: `gate` on each file, then `finalise`. A file the gate refuses goes back to the model once with the tool's own message, as the Claude Code hook does, and is then dropped and counted. A session shared by several questions is closed once and reused. The note carries the session's date, not today's.
2. **Assemble.** A fresh store per question (`superbrain init` in a scratch home) is filled with that question's notes in date order, and `finalise` mints the ids and rebuilds the catalogue. Where two sessions would write the same name, the later one takes `-2`, as the sessions README says; a second daily for a day already written is dropped and counted.
3. **Recall.** The recall job as shipped: the model gets the charter, the recall skill and the catalogue, and works with two tools, one that reads a file in the store and one that runs the real `superbrain recall` command. Both are confined to the question's store. It hands back its lines or `nothing held`.
4. **Answer.** The step that stands for the user's own agent: the question, its date and the recall lines go to the same model, which answers in a sentence or two. On `nothing held` it says the information is not available.
5. **Judge.** The benchmark's own judge prompts, ported unchanged into `bench/judge-prompts.ts`, chosen by the official rule, on the official judge model with the official settings. The verdict is the official one: the reply, lower-cased, contains `yes`. Overall and per-type accuracy are the means the official script computes.

Two baselines use the same answering model and the same judge: **baseline-full**, the whole history in the reader's context in the benchmark's own format, and **baseline-none**, the same prompt with an empty history.

Not measured:

- A real harness. There is no Claude Code, no hook, no live session. The close is one request that returns files, not an agent with a shell; the real close job can do more (it runs `finalise` and reads its report), so this is a floor on that side.
- The keyword `recall` command alone, which `tests/recall-bench.test.ts` measures on an invented bench, and the Librarian on a real store, which [measuring-recall.md](measuring-recall.md) describes.
- LoCoMo and any other benchmark.
- Variance. A run is one sample at the model's default sampling settings; the runner sets no temperature on the Claude calls.

The figures are not comparable with another system's unless it used the same answering model and the same judge. Say the model, the judge, the sample and the commit whenever a figure is quoted. The table prints all four.

## Before you run

- Node 22.12 or later, a clone of this repository, `npm ci` and `npm run build`.
- An Anthropic key and an OpenAI key, in `ANTHROPIC_API_KEY` and `OPENAI_API_KEY`. The runner reads them from the environment and from nowhere else. It never logs them and never writes them to a results file or the cache, and it does not pass them to the tool it runs.
- Disk: the S data is 277 MB, plus the cache.

## The commands

Each command is its own run, so each spend is chosen separately. Everything after `--` goes to the runner.

```sh
npm run bench -- fetch                                  # download the data and check it
npm run bench -- superbrain --dry-run                   # count requests, project the cost, call nothing
npm run bench -- superbrain --limit 3 --max-usd 2       # a smoke test of every stage
npm run bench -- superbrain --limit 50 --max-usd 20     # a sample, spread evenly across the types
npm run bench -- superbrain --max-usd 50                # all 500 questions
npm run bench -- baseline-full --max-usd 50             # the whole history in context
npm run bench -- baseline-none --max-usd 5              # no memory
```

The options:

| option | meaning |
|---|---|
| `--variant s\|m\|oracle` | the dataset file; default `s` |
| `--model <id>` | the model that closes, recalls and answers; default `claude-haiku-5-5` |
| `--judge-model <id>` | default `gpt-4o-2024-08-06`, the official judge |
| `--limit <n>` | a sample of `n` questions, spread evenly across the six types, abstention questions in proportion within each type |
| `--seed <n>` | the sample's seed; default 1. The same seed gives the same sample |
| `--lanes <n>` | requests in flight at once; default 4. A 429 or a 5xx is retried with backoff |
| `--max-usd <x>` | the cap, below |
| `--dry-run` | no request, no key needed; prints requests and a projected cost |
| `--source <url or path>` | where `fetch` reads from; default the variant's published file |
| `--accept-counts` | run on a file whose per-type counts differ from the reported ones |
| `--reader-prompt direct\|cot` | the baselines' answer prompt; default `cot` |
| `--reader-max-tokens <n>` | output limit of answers and baselines; default 800 |
| `--ingest-max-tokens`, `--recall-max-tokens`, `--max-recall-turns` | output limit of a close, of one recall turn, and requests one recall may take |
| `--ingest-readmes <list>` | store READMEs given to a close; default `sessions` |
| `--cache-dir`, `--results-dir` | default `bench/.cache` and `bench/results` |

## The wrappers

These are all of the runner's own words in a prompt. They live in `bench/wrappers.ts`; a test fails if this page and that file differ. Each `<<name>>` is filled with the data it names.

The line that hands over a session to close:

```
Here is the transcript of a session with the id <<sessionId>>, dated <<isoDate>> (<<dateRaw>>). Do your close job for it and return the files to write as JSON: {"files": [{"path": "<path inside the store>", "content": "<the whole file>"}]}. A file under `.machine/topics/` is appended to the register of that name.

Transcript:

<<transcript>>
```

When the gate refuses a write, the tool's message is returned in this:

```
The gate refused these writes. Return them again, corrected, in the same JSON, and return only these files.

<<refusals>>
```

The line that hands over a recall brief, with the catalogue when it is at most 600 lines (the recall skill's own limit for reading it whole):

```
Here is a recall brief. Do your recall job and hand back your lines or `nothing held`.

Question: <<question>>

The catalogue, `.machine/index.md`, has <<lines>> lines and follows.

<<catalogue>>
```

And without the catalogue when it is longer, so the skill's route of running `recall` and reading catalogue lines applies:

```
Here is a recall brief. Do your recall job and hand back your lines or `nothing held`.

Question: <<question>>

The catalogue, `.machine/index.md`, has <<lines>> lines; it is not included.
```

The step that stands for the user's agent:

```
Question date: <<questionDate>>
Question: <<question>>

What the memory recall handed back:
<<lines>>

Answer the question in a sentence or two. If the recall handed back `nothing held`, say the information is not available.
```

The two tools of the recall job:

- `read_note`: Read a file in the store, by its path from the store's root. `from` and `to` give a range of lines, counted from 1.
- `run_recall`: Run the store's `recall` command with a wording, as `superbrain recall "<wording>" [--area <area>]`, and return what it prints.

The baselines use the benchmark's own reader prompt, ported in `bench/reader.ts` with its source.

## What a run costs, and the cap

Every response is priced from the usage fields the API returns, with the table in `bench/prices.ts` (each price has its source and date, and the higher tier above 100,000 prompt tokens is in it). The fixed instruction prefix, the charter and the skills, is sent with prompt caching, and cached tokens are counted at their own price.

`--max-usd` is checked before each request. The runner adds the cost so far, the worst-case cost of the requests in flight and the worst-case cost of the next one, and if the sum would pass the cap it sends nothing more. It lets the requests in flight finish, writes what it has, prints `The run stopped before passing the cap`, and exits normally. The cap is a ceiling on the run's whole cost: the cost of results taken from the cache counts too. Running the same command again with a higher cap continues from the cache. Each command has its own cap.

`--dry-run` projects from token estimates, using the downloaded data when it is there and the S variant's known sizes when it is not. Its assumptions are printed with it. On the S variant's known sizes, with no session shared between questions (an upper bound on closes), it projects about $29 for `superbrain` and about $38 for `baseline-full` on `claude-haiku-5-5`: a whole S history is over the 100,000-token line, so it is billed at five times the headline rate. `baseline-none` is under a dollar, and each judge pass about 55 cents. These are projections, not measurements: a smoke test with `--limit 3` shows the real cost per question before a bigger spend.

## The cache

Each stage's result is kept in `bench/.cache/`, which git ignores, under a hash of its inputs: the model, the wrapper text, the question or session, a hash of everything in `content/`, and a hash of the built tool. A stopped run continues where it stopped. A change to `content/`, to the tool or to a wrapper invalidates the closes and recalls and what follows them; the baselines depend only on the model, the reader prompt and the data, so they survive it. Delete the folder to start again. Scratch stores are rebuilt for every session and question and are not kept.

## The judge

The judge is `gpt-4o-2024-08-06`, called as the official script calls it: one user message, `n` 1, temperature 0, at most 10 tokens, and `yes` anywhere in the lower-cased reply is a correct answer. OpenAI has deprecated that snapshot, with shutdown on 14 January 2027. After that the official judge cannot be called, and a reproduction has to name a substitute with `--judge-model` and say so: its figures are then not the official scorer's. Judge before then.

## What was checked, and what is a setting

- **Per-type counts.** The reported counts of the S variant (70, 56, 30, 133, 133 and 78 over the six types, 500 in all, 30 abstention questions) come from the dataset's README and a third-party report of a run. `fetch` checks them against the file and stops on a difference; `--accept-counts` runs on what the file holds, and the table says the counts were not checked.
- **Item shape.** `fetch` checks every item: the fields, their types, the parallel lists, the roles of the turns, and the date format `YYYY/MM/DD (Day) HH:MM`, which the dataset's README does not state.
- **The reader.** The baseline prompts and the history format are assembled from the benchmark's generation script and are marked reported in `bench/reader.ts`; check them against `run_generation.py` before quoting a baseline. The output limit is a setting (`--reader-max-tokens`): the README gives 500, or 800 with chain-of-note, and one report says 800 applies to both.
- **The judge call** sends `max_tokens`, as the official script does. If the API refuses it for this model, the first judge request fails with its message.
- **Model ids and prices** were read on 15 December 2026; a model with no entry in `bench/prices.ts` is refused.

## Reading the table

`bench/results/<date>-<variant>-<model>.json` and a `.md` beside it hold, for each run: the commit, the content hash, both model ids, the sample size and seed, and the dataset's hash. A results file is committed only by a person; the runner never commits, and no data is ever committed.

- **Accuracy.** One row per run (`superbrain`, `baseline-full`, `baseline-none`), overall and per question type, as a percentage and a count. Overall is the mean over the judged questions. A sample spread evenly across the types does not weight them as the full 500 do, so compare per-type figures with a sample, and overall figures only on the full set.
- **Judged.** `judged of sampled`. Fewer judged than sampled means the cap stopped the run.
- **What happened to the memory.** Gate refusals on the first try, writes dropped after a second refusal, closes whose reply was not the JSON asked for, `nothing held` answers, and recalls that failed (hit the turn limit). Many refusals say the Librarian's notes are failing the schema, which is a content problem, not a recall one.
- **Spend.** Requests, tokens and dollars by stage: `ingest` for the closes, `recall`, `answer`, `judge`, `baseline-full` and `baseline-none`. Tokens count what each stage used, cache hits included, and dollars include results taken from the cache.

## Licences

The judge prompts and the reader format are ported from [LongMemEval](https://github.com/xiaowu0162/LongMemEval), MIT licence, Copyright (c) 2024 Di Wu. The source file, commit and licence notice are at the top of `bench/judge-prompts.ts` and `bench/reader.ts`. The dataset is MIT licensed too and is downloaded, never copied into this repository.
