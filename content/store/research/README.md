# research

## What this folder is for

One note for each question searched or read on the internet: the question, what was found, and everywhere we looked,
so nobody researches the same thing twice. Before research goes out, ask recall whether it was done already.

## What does not belong here

Reading done on this machine: the user's own files, or a project's own repository and documents (no note at all). A
decision taken on the findings (`decisions/`). A rule learned (`lessons/`). A second note on a question already here.

## How a note is named

For its question, in a few plain words: lower-case whole words joined by hyphens, at most 60 characters before `.md`.
No date or id. For example `which-queue-library-handles-retries-best.md`.

## The template

```
---
summary: <the question and its answer, in one line>
cues: [<up to five words or questions someone would search with that the title and summary lack>]
kind: research
area: work
topics: [<its project's topic, else a general one>]
topic_reason: <one line>
status: active
created: <date>
updated: <date>
session: <session id>
confidence: reported
---
# <the question, in plain words>

## Answer
<what was found, in two or three lines>

## Findings
- <one line each, every one with its source: a link or a file path>

## Where we looked
- <every page visited, repository and file checked, document read and search term used, one line each saying what
  it gave; a dead end is marked `dead end`>

## Not established
<what the research could not settle, or `Nothing.`>
```

When nothing consulted was listed, `## Where we looked` holds the one line
`Not recorded: nothing consulted was listed.`

A second run on a question already here is a dated addition to this note, never a second note: each line it adds to
Findings, Where we looked and Not established opens with its date, and the Answer and `confidence` are rewritten to
cover every run.

## The fields

- `id`: `m-<n>`, minted by `superbrain finalise`, never changed or reused.
- `summary`: the question and its answer in one line, at most 200 characters.
- `cues`: up to five short phrases (80 characters at most each) that someone looking for this note would use and
  that its title and summary lack: other names for the thing, the symptoms of the problem, the question it answers.
  Written by every capture; added when a note without them is updated.
- `kind`: `research`.
- `owner`: only when the store's config names one.
- `area`: whose life the question serves.
- `topics`: from the area's register, its project's topic first, else a general topic. `topic_reason`: one line.
- `status`: `active`, `superseded` (with `superseded_by`) or `archived` (with `archive_reason`).
- `created`, `updated`: ISO dates.
- `session`: the session that filed it. It never changes.
- `confidence`: `confirmed`, `reported` or `unresolved`, how sure the Answer is. For several questions, the lowest:
  unresolved below reported below confirmed.
- `refs`, `people`: where they apply.

## Who writes it, and when

The Librarian, in a capture, each time web research comes back, from its list of everything consulted; the session's
close files one that was missed.
