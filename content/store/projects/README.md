# projects

## What this folder is for

One note per project, saying what the project is and what it is made of. A project is anything the user names and works
on as one piece, in their life or their work, whether it ends or runs on: a house move, filing taxes, an app. It
becomes a project only when the user says so. The note is the project's memory, not its documentation.

## What does not belong here

Anything that happened: a session, decision, lesson, to-do or research note goes in its own folder, with the project's
topic in `topics` and the part in `part`. A note for a part: a part is one line of the Map, and gets a note of its own
only when the user names it a project in its own right. Documentation: a repository's guide, its stack, a plan, a
reference sheet (the project's own files hold them). Any working file: it stays where it lives, and the Map names its
place.

## How a note is named

The project's topic as the register spells it: lower case, hyphens, whole words, at most 60 characters before `.md`.
For example `kitchen-renovation.md`.

## The template

```
---
summary: <what the project is, in one line>
cues: [<up to five words or questions someone would search with that the title and summary lack>]
kind: project
area: personal
topics: [<the project's own topic>]
topic_reason: <one line>
status: active
created: <date>
updated: <date>
session: <session id>
project_dir: <where its files live>
---
# <the project's name>

## What it is
<one paragraph of at most 600 characters: what the project is, for whom, with whom, what it is made of>

## Map
- <part-name> (<kind>): <what it is>. `<where>`
```

- What it is: when the project ends, its last sentence says when.
- Map: one line per part, at most 30 lines of at most 200 characters. The part name is lower case with hyphens and is
  what other notes' `part` field names. The kind is a code base, a website, a folder, a file or a project. Where is a
  path inside the project's folder, an address, or the link to a part's own note.
- Present tense only, and no dated headings: the note says what the project is now.

## The fields

- `id`: `m-<n>`, minted by `superbrain finalise`, never changed or reused.
- `summary`, `kind: project`, `owner` (only when the config names one), `area`.
- `cues`: up to five short phrases (80 characters at most each) that someone looking for this note would use and
  that its title and summary lack: other names for the thing, the symptoms of the problem, the question it answers.
  Written by every capture; added when a note without them is updated.
- `topics`: the project's own topic, alone. `topic_reason`: one line.
- `status`: `active`. A finished project stays active: it is still true that it was.
- `created`, `updated`, `session`.
- `project_dir`: where the project's files live, when they live in one place.
- `aliases`: other names the user gives the project, only where the user gives one.

No `refs` and no `people`: those live on the notes that carry the project's topic.

## Who writes it, and when

The Librarian, in the curate job that applies the user's word that this is a project: the register entry, this note,
and the topic on each person card the user names. After that no capture or close writes to it. It changes only on the
user's word that what it is changed, that it gained or lost a part, that a part became a project (its Map line then
links the new note), or that it ended.
