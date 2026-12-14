---
id: m-3
summary: "Flags live in a checked-in YAML file read at boot; no paid flag service."
cues: ["toggle a feature without deploying", "turn features on and off for users", "launchdarkly"]
kind: decision
area: work
topics: [tooling]
topic_reason: its subject
status: active
created: 2026-09-22
updated: 2026-09-22
session: s-103
---
# Keep feature flags in a config file

## In short
Flags live in a checked-in YAML file read at boot; no paid flag service.

## Why
It was the simplest option that fitted.

## What we turned down
- Doing nothing, which left the problem in place.

## What it changes
The new way applies from now on.
