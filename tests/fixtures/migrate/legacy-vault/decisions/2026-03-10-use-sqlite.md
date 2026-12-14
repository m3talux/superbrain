---
type: decision
status: active
project: garden-planner
---
# 2026-03-10: Use SQLite for the planner

We chose SQLite over Postgres because the planner has one user and one file is easier to back up. See [[projects/garden-planner]] and [[lessons/back-up-before-migrating|the backup lesson]].
