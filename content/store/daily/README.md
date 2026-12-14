# daily

## What this folder is for

One note per day, with one line for each session that closed that day. A daily is a way into the session notes, not a
place where facts live.

## What does not belong here

A decision, lesson, to-do or piece of research (each has its own folder and is linked from its session note); a link to
anything but a session note; any heading but the title, the area sections and Sessions; a week or month in summary
(`weekly/`, `monthly/`).

## How a note is named

The day it covers, in UTC: `<YYYY-MM-DD>.md`, for example `2026-03-14.md`. This is the one folder whose names carry a
date, because the date is what a daily is about. There is one daily a day, whatever the areas.

## The template

```
---
summary: <one line over every entry of the day so far>
kind: daily
area: [work]
status: active
created: <date>
updated: <date>
---
# <YYYY-MM-DD>

## Work
<one line on that area's day, at most 200 characters>

### Sessions
- [[sessions/<name>]], <outcome>, work: <what it did>
```

- One `## <Area>` section for each area that had a session that day (the area's name, first letter capitalised), in
  the order the store's config lists the areas.
- Each section opens with one line on that area's day, at most 200 characters, rewritten at each close.
- Under it, `### Sessions`: one line a session, in the order they closed, at most 200 characters outside the link, and
  nothing below it.

## The fields

- `id`: `m-<n>`, minted by `superbrain finalise`, never changed or reused.
- `summary`: one line over every entry of the day so far, rewritten at each close.
- `kind`: `daily`.
- `owner`: only when the store's config names one.
- `area`: a list of the areas of its sections, in the order they open: `[personal, work]`.
- `status`: `active`.
- `created`, `updated`: ISO dates.

A daily carries no `topics`, no `cues` and no `session`: a day belongs to no one session.

## Who writes it, and when

The Librarian, at each session's close: it adds that session's line under its area and rewrites the area's opening
line and the `summary`. It never edits another session's line. A capture never touches a daily. A daily is never
archived.
