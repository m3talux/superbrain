# decisions

## What this folder is for

One note per decision: what was decided, by whom and why, so a settled question is not argued again. The user's
rulings, and the choices the agent made on its own authority that will matter later.

## What does not belong here

A rule learned because something went wrong (`lessons/`); something still to be done (`todos/`); what was looked up
online (`research/`); the story of the session that reached it (`sessions/`); a plan or a brief.

## How a note is named

For what was decided, in a few plain words: lower-case whole words joined by hyphens, at most 60 characters before
`.md`. No date, id or issue number. If the name is taken, add the word that tells the two apart; failing that, `-2`.
For example `keep-one-store-for-all-areas.md`.

## The template

```
---
summary: <the decision in one line>
cues: [<up to five words or questions someone would search with that the title and summary lack>]
kind: decision
area: work
topics: [<main slug>, <other slug>]
topic_reason: <one line>
status: active
created: <date>
updated: <date>
session: <session id>
---
# <the decision, as one sentence>

## In short
<who decided, then what and why, in two or three sentences; a ruling of the user's opens "The user ruled at <time> on <date>">

## Why
<the reasons and their evidence>

## What we turned down
- <each option, with its reason>

## What it changes
<what is different from now on>

## The user's words
<quoted word for word with the time, where it is the user's ruling; otherwise leave the section out>
```

## The fields

- `id`: `m-<n>`, minted by `superbrain finalise`, never changed or reused.
- `summary`: the decision in one line, at most 200 characters.
- `cues`: up to five short phrases (80 characters at most each) that someone looking for this note would use and
  that its title and summary lack: other names for the thing, the symptoms of the problem, the question it answers.
  Written by every capture; added when a note without them is updated.
- `kind`: `decision`.
- `owner`: only when the store's config names one.
- `area`: whose life the decision serves.
- `topics`: from the area's register, main topic first. `topic_reason`: one line on why it fits.
- `status`: `active`, `superseded` (with `superseded_by`) or `archived` (with `archive_reason`).
- `created`, `updated`: ISO dates.
- `session`: the session that filed it. It never changes.
- `signed`: `true` only for a ruling the user formally signed; otherwise left out.
- `supersedes`, `superseded_by`: the path of the note it replaces, or that replaced it.
- `refs`: outside work items it came from (an issue, a pull request), where there are any.
- `people`: each named person party to it, where there are any.
- `linked`: eight hex characters shared with its twin note in another area, where it has one.

## Who writes it, and when

The Librarian, in a capture, the moment the decision is taken; the session's close catches one that was missed. A
decision is never edited in substance: a later decision supersedes it, and the old note's `status` and `superseded_by`
are set in the same job that files the new one.
