# people

## What this folder is for

One small card per person, so recall knows who someone is to the user, and that "my manager" means a named person. A
person who matters in two areas has two cards, one per area, each naming the other by its path alone.

## What does not belong here

Anything that happened with them (sessions, decisions and lessons name them under `people:`); a journal or a dated
entry; a contact detail from no stated source; anything copied from their card in the other area.

## How a note is named

The name the user calls them by, lower case: `<name>.md`, for example `dana.md`. Add the surname only when two people
share a name. A person with cards in two areas gets `-work` and `-personal`, for example `dana-work.md`.

## The template

```
---
summary: <who they are, in one line>
cues: [<up to five words or questions someone would search with that the title and summary lack>]
kind: person
area: work
status: active
created: <date>
updated: <date>
session: <session id>
---
# <their name>

## Who they are
<role, organisation and relation to the user, in one line>

## Current topics
<one line, with the projects they are part of>

## How they are
<one or two sentences>

## The user and them
<one or two sentences>

<the path of their card in the other area, alone, when there is one>
```

How a colleague treats the user goes on the personal card only; a work card holds the working relation in work terms.

## The fields

- `id`: `m-<n>`, minted by `superbrain finalise`, never changed or reused.
- `summary`: who they are, in one line, at most 200 characters.
- `cues`: up to five short phrases (80 characters at most each) that someone looking for this note would use and
  that its title and summary lack: other names for the thing, the symptoms of the problem, the question it answers.
  Written by every capture; added when a note without them is updated.
- `kind`: `person`.
- `owner`: only when the store's config names one.
- `area`: the area this card serves.
- `topics`: optional, their current topics from the area's register; with `topic_reason` when present.
- `status`: `active`.
- `created`, `updated`: ISO dates.
- `session`: the session that first wrote it. It never changes.
- `aliases`: other names the user uses for them ("my manager", a nickname).
- `emails`, `phones`, `country`: only from a stated source, replaced when they change.
- `linked`: eight hex characters shared with their card in the other area, where there is one.

## Who writes it, and when

The Librarian, in the capture whose note first names someone under `people:` and finds no card for them in that area.
It rewrites a line when something new is learned about them or their role or relation changes, and adds a topic the
card lacks. A card is never archived: it describes the present.
