# weekly

## What this folder is for

One note per ISO week (Monday to Sunday, UTC), saying in a few sentences per day what each area's daily says. It is a
way into the dailies for anyone looking back over weeks.

## What does not belong here

Any claim its dailies do not make; a direct link to a session, decision or lesson (the daily links those); a week not
yet finished.

## How a note is named

`<ISO year>-W<week>.md`, the week two digits: `2026-W03.md`. The ISO year can differ from the calendar year in the
first and last days of a year.

## The template

```
---
summary: <one line over all its entries>
kind: weekly
area: [personal, work]
status: active
created: <date>
updated: <date>
---
# Week <n> of <year>, <first day> to <last day>

## Personal
- [[daily/<YYYY-MM-DD>]]: <two or three sentences on what that daily's Personal section says>

## Work
- [[daily/<YYYY-MM-DD>]]: <two or three sentences on what that daily's Work section says>
```

One `## <Area>` section for each area a daily of the week holds, in the order the store's config lists the areas.
Under each, one entry per daily holding that area, in day order.

## The fields

- `id`: `m-<n>`, minted by `superbrain finalise`, never changed or reused.
- `summary`: one line over all its entries.
- `kind`: `weekly`.
- `owner`: only when the store's config names one.
- `area`: a list of the areas of its sections, in the order they open.
- `status`: `active`.
- `created`, `updated`: ISO dates.

No `topics`, no `cues` and no `session`: a week belongs to no one session.

## Who writes it, and when

The Librarian, in the rollup job, after the week ends. A rewrite adds the entries of days it lacks and rewrites the
entries of days whose daily changed since; it may reword an entry and never drops one. A weekly note is never archived.
