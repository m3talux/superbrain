# lessons

## What this folder is for

One note per rule learned the hard way, with the short story that taught it. It answers "have we been burned by this
before, and what do we do now?". A lesson's area is its subject's, not the area of the work where it was found.

## What does not belong here

A choice someone made (`decisions/`); a one-off correction that does not generalise (not filed at all); the full
incident (its session note holds it, and the lesson links there); the same rule a second time.

## How a note is named

For its rule, in a few plain words: lower-case whole words joined by hyphens, at most 60 characters before `.md`. No
date, id or issue number. If the name is taken, add the word that tells the two apart; failing that, `-2`. For example
`check-the-timezone-before-comparing-dates.md`.

## The template

```
---
summary: <the rule in one line>
cues: [<up to five words or questions someone would search with that the title and summary lack>]
kind: lesson
area: work
topics: [<main slug>]
topic_reason: <one line>
status: active
created: <date>
updated: <date>
session: <session id>
---
# <the rule>

## What happened
<two or three sentences, ending with a link to the session note that holds the story>

## The rule
<one or two sentences>

## When it applies
<the situations where the rule matters>

## Seen again
None yet.

Enforced in: <the path of the check, script or instruction that now enforces the rule, once one does>
```

`## Seen again` reads `None yet.` or `<n> times, last <date>.`, rewritten in place, never appended. Leave out the
`Enforced in:` line until something enforces the rule.

## The fields

- `id`: `m-<n>`, minted by `superbrain finalise`, never changed or reused.
- `summary`: the rule in one line, at most 200 characters.
- `cues`: up to five short phrases (80 characters at most each) that someone looking for this note would use and
  that its title and summary lack: other names for the thing, the symptoms of the problem, the question it answers.
  Written by every capture; added when a note without them is updated.
- `kind`: `lesson`.
- `owner`: only when the store's config names one.
- `area`: the area of the lesson's subject.
- `topics`: from the area's register, main topic first. `topic_reason`: one line on why it fits.
- `status`: `active`, `superseded` (with `superseded_by`) or `archived` (with `archive_reason`).
- `created`, `updated`: ISO dates.
- `session`: the session that filed it. It never changes.
- `supersedes`, `superseded_by`: the path of the lesson it replaces, or that replaced it.
- `refs`, `people`, `linked`: as in `decisions/`, where they apply.

## Who writes it, and when

The Librarian, in a capture, when the lesson forms, most often from a struggle overcome in a session; the session's
close catches one that was missed. A later capture that meets the same rule rewrites its Seen again line and files no
second note. A lesson with an enforcer stays active.
