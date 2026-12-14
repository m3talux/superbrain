# todos

## What this folder is for

One small note per thing to be done, so a to-do raised in a session is kept instead of forgotten.

## What does not belong here

A plan, a discussion or a log of progress; something the session already did (not filed); any other kind of note.

## How a note is named

For what is to be done, in a few plain words: lower-case whole words joined by hyphens, at most 60 characters before
`.md`. No date or id: `raised` holds the date. If the name is taken, add the word that tells the two apart; failing
that, `-2`. For example `rotate-the-staging-keys.md`.

## The template

```
---
summary: <what is to be done, in one line>
cues: [<up to five words or questions someone would search with that the title and summary lack>]
kind: todo
area: work
topics: [<one slug>]
topic_reason: <one line>
status: active
created: <date>
updated: <date>
session: <session id>
raised: <date>
state: open
---
# <what is to be done, as a short instruction>

<one or two lines: what it is for, and a link to where it arose, with the reason on the same line>
```

## The fields

- `id`: `m-<n>`, minted by `superbrain finalise`, never changed or reused.
- `summary`: what is to be done, in one line, at most 200 characters.
- `cues`: up to five short phrases (80 characters at most each) that someone looking for this note would use and
  that its title and summary lack: other names for the thing, the symptoms of the problem, the question it answers.
  Written by every capture; added when a note without them is updated.
- `kind`: `todo`.
- `owner`: only when the store's config names one.
- `area`: whose life the to-do serves.
- `topics`: exactly one, from the area's register: its project's topic or a general one. `topic_reason`: one line.
- `status`: `active`.
- `created`, `updated`: ISO dates.
- `session`: the session that filed it. It never changes.
- `raised`: the date it arose.
- `state`: `open`, `done` or `dropped`.
- `due`: only when someone stated a date.
- `part`: for a part of a project, the part's name in the project's Map.
- `refs`: outside work items it came from, where there are any.

## Who writes it, and when

The Librarian, in the capture where the to-do arises, or at the session's close from its For later list. After that
only `state` changes, to `done` or `dropped`. A to-do is never deleted.
