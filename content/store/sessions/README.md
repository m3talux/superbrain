# sessions

## What this folder is for

One note per session: what it set out to do, how it ended, and a one-line link to each decision, lesson, to-do and
piece of research it produced.

## What does not belong here

The text of a decision, lesson, to-do or research (each has its own folder and is linked from Written to memory); what
happened on the day as a whole (`daily/`).

## How a note is named

For what the session did, from its label: lower-case words joined by hyphens, cut at a hyphen to 60 characters at
most. No date, session id or issue number: those are in its fields. A later session under the same label gets `-2`,
then `-3`. For example `fix-the-upload-retry-loop.md`.

## The template

```
---
summary: <the session's label>
cues: [<optional: up to five phrases someone would search with>]
kind: session
area: work
topics: [<slug>]
topic_reason: <one line>
status: active
created: <date>
updated: <date>
session: <the session's full id>
outcome: open
---
# <the session's label>

## TLDR
<the result in two or three lines, at most 600 characters>

## Goal
<the user's opening ask in their own words, with its time; each later change of goal, with its time and who changed it>
<last line: the outcome and its evidence>

## Struggles
- <each thing that went wrong and how it was settled, or that it was not; link the lesson filed from it>

## Decided and rejected
- <each decision: its note's link and who made it; each option turned down>

## Accepted solution
<what was gone with, in plain words; none for an `ended unclosed` session>

## Owed
- <each question to the user, word for word, and each open question no later answer settled>

## For later
- <each to-do raised and not done: its note's link and a line>

## Refs
<identifiers of outside work items the session worked on (issues, pull requests), ids only>

## Written to memory
- <each note this session filed: its link and why>
```

Each `- ` line is one line of at most 200 characters outside its links. A section with nothing reads
`None in the conversation.`; one that could not be established reads `Not recorded: <why>.`; never a bare `None.`.

## The fields

- `id`: `m-<n>`, minted once, never changed or reused.
- `summary`: the session's label.
- `cues`: optional, as in `decisions/`; up to five phrases someone would search with to find this session.
- `kind`: `session`.
- `owner`: only when the store's config names one.
- `area`: one area, judged at the close on what the session did.
- `topics`, `topic_reason`: from the area's register, written at the close.
- `status`: `active`.
- `created`: the UTC date the session opened. `updated`: the date of its latest change.
- `session`: the session's full id. It never changes, and it is how the session's note is found.
- `outcome`: `open` until the close, then `met`, `partly met` or `not met`; `ended unclosed` for a session that ended
  without a close, set by the tool, never by a model. Never removed or emptied.
- `part`: each part of a project the session worked in, by its name in the project's Map. Written at the close.
- `refs`: the outside work items it worked on, where there are any.

## Who writes it, and when

`superbrain session open` opens the note when a session starts. The Librarian writes the rest at the close. When a later session opens, the tool itself closes every earlier session
still `open` as `ended unclosed`: it sets the outcome and `updated`, adds one line to the TLDR saying the session ended
without a close and nothing was recorded for it, and, for a note still titled `Untitled session`, takes the title of the
first note carrying its session id. It leaves alone a session opened less than twelve hours ago, since another may be
running beside it (the bound is `LIVE_WINDOW_HOURS` in `src/session/notes.ts`). Nothing is deleted. After its close, only a curate job may correct
it. A session note is never archived.
