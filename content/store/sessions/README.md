# sessions

## What this folder is for

One note per session: what it set out to do, how it ended, the facts stated in it, and a one-line link to each
decision, lesson, to-do and piece of research it produced.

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
summary: <the session's label; at the close, followed by the subjects of its facts>
cues: [<up to five phrases someone would search with, from the subjects of its facts>]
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

## Facts
- <date> ("<the words as said>"), <who stated it>: <the fact>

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

## Facts

Every fact stated in the session that someone could later ask about: who someone is, what the user has, likes, prefers
or plans, what happened and when, what the agent told the user, and every change of mind. It lets a later question in
other words, such as "when did I say I was moving?", find its answer. One fact a line, in the form
`- <date> ("<the words as said>"), <who stated it>: <the fact>`:

- `<date>`: the date the fact is about, as `YYYY-MM-DD`, or `YYYY-MM` or `YYYY` when only the month or year is known.
  A relative date ("last Tuesday", "in two weeks") is worked out from the session's date. A fact with no date of its
  own takes the session's date, the day it was stated.
- `("<the words as said>")`: the words the date was worked out from, only when it was worked out; otherwise left out.
- `<who stated it>`: `the user`, `the agent` or a person's name. Left out only when one person speaks in the whole
  session.
- `<the fact>`: one sentence that stands on its own. It names its subject (the user, Dana, the user's car), never
  "he", "she", "it" or "they", so a reader who sees only this line understands it. No commentary, no account of how
  the conversation went, no pleasantries.
- A fact that replaces an earlier one (a new job, a moved date, a different tool) ends with
  `Replaces: <the earlier fact, with its date>.`, and a link to the note that holds it when that is another note.
  The earlier line is never edited or removed.
- A decision or lesson is its own note, linked from Decided and rejected or Written to memory, and is not repeated
  here.
- The section has no length limit: a long session keeps every fact. `superbrain lint` checks the form of each line.

For a session on 2026-03-14:

```
- 2026-03-14, the user: The user is moving from Berlin to Lisbon.
- 2026-03-10 ("last Tuesday"), the user: Dana, the user's sister, started a job as a nurse in Porto.
- 2026-05-02 ("the first Saturday in May"), the user: The user's move to Lisbon is set for 2026-05-02. Replaces: the move on 2026-04-18 in [[sessions/first-look-at-flats-in-lisbon]].
- 2026-03-14, the agent: The agent recommended the Alfama district of Lisbon to the user for a quiet flat.
- 2026-03-14, the user: The user switched from Vim to Zed as a code editor.
```

## The fields

- `id`: `m-<n>`, minted once, never changed or reused.
- `summary`: the session's label. At the close, when Facts holds lines, the label followed by `; facts on ` and
  the subjects of its facts, most likely to be asked about first, at most 200 characters in all, with no colon.
- `cues`: as in `decisions/`; up to five phrases someone would search with to find this session. At the close, they
  name the subjects of its facts that the summary has no room for, in other words than the title's.
- `kind`: `session`.
- `owner`: only when the store's config names one.
- `area`: one area, judged at the close on what the session did.
- `topics`, `topic_reason`: from the area's register, written at the close.
- `status`: `active`.
- `created`: the UTC date the session opened. `updated`: the date of its latest change. For a past session closed
  from its transcript, both are the session's date.
- `session`: the session's full id. It never changes, and it is how the session's note is found.
- `outcome`: `open` until the close, then `met`, `partly met` or `not met`; `ended unclosed` for a session that ended
  without a close, set by the tool, never by a model. Never removed or emptied.
- `part`: each part of a project the session worked in, by its name in the project's Map. Written at the close.
- `refs`: the outside work items it worked on, where there are any.

## Who writes it, and when

`superbrain session open` opens the note when a session starts. The Librarian writes the rest at the close. When a later session opens, the tool itself closes every earlier session
still `open` as `ended unclosed`: it sets the outcome and `updated`, adds one line to the TLDR saying the session ended
without a close and nothing was recorded for it, drops its Facts section while it is empty, and, for a note still titled `Untitled session`, takes the title of the
first note carrying its session id. It leaves alone a session opened less than twelve hours ago, since another may be
running beside it (the bound is `LIVE_WINDOW_HOURS` in `src/session/notes.ts`). Nothing is deleted. After its close, only a curate job may correct
it. A session note is never archived.
