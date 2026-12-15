#!/usr/bin/env bash
# Host side of the live container tests: build the image, pack this checkout, run one throwaway container per harness.
set -euo pipefail

HARNESSES=(claude-code opencode codex copilot grok-build antigravity)
IMAGE=superbrain-live
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(dirname "$HERE")"
OUT="$HERE/out"

only=""
branch=""
while [ $# -gt 0 ]; do
  case "$1" in
    --harness) only="${2:?--harness needs an id}"; shift 2 ;;
    --from-github) branch="${2:?--from-github needs a branch}"; shift 2 ;;
    -h|--help)
      echo "usage: live/run.sh [--harness <id>] [--from-github <branch>]"
      echo "ids: ${HARNESSES[*]}"
      exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

if [ -n "$only" ]; then
  found=""
  for h in "${HARNESSES[@]}"; do [ "$h" = "$only" ] && found=1; done
  [ -n "$found" ] || { echo "unknown harness: $only (one of: ${HARNESSES[*]})" >&2; exit 2; }
  HARNESSES=("$only")
fi

keys_for() {
  case "$1" in
    claude-code) echo "ANTHROPIC_API_KEY CLAUDE_CODE_OAUTH_TOKEN" ;;
    opencode) echo "OPENCODE_API_KEY" ;;
    codex) echo "CODEX_API_KEY" ;;
    copilot) echo "COPILOT_GITHUB_TOKEN" ;;
    grok-build) echo "XAI_API_KEY" ;;
    antigravity) echo "GEMINI_API_KEY" ;;
  esac
}

mkdir -p "$OUT"
chmod 777 "$OUT"

echo "building image $IMAGE"
nice -n 10 docker build -q -t "$IMAGE" -f "$HERE/Dockerfile" "$HERE" </dev/null >/dev/null

if [ -z "$branch" ]; then
  PACK="$(mktemp -d)"
  trap 'rm -rf "$PACK"' EXIT
  (cd "$ROOT" && npm pack --silent --ignore-scripts --pack-destination "$PACK" </dev/null >/dev/null)
  chmod 755 "$PACK"
  chmod 644 "$PACK"/*.tgz
  SOURCE="tarball:$(basename "$PACK"/*.tgz)"
else
  PACK="$(mktemp -d)"
  trap 'rm -rf "$PACK"' EXIT
  chmod 755 "$PACK"
  SOURCE="github:$branch"
fi

for h in "${HARNESSES[@]}"; do
  rm -rf "${OUT:?}/$h"
  mkdir -p "$OUT/$h"
  chmod 777 "$OUT/$h"

  env_args=(-e "LIVE_SOURCE=$SOURCE")
  names=()
  for k in $(keys_for "$h"); do
    if [ -n "${!k:-}" ]; then
      env_args+=(-e "$k")
      names+=("$k")
    fi
  done
  if [ -n "${LIVE_MODEL:-}" ]; then env_args+=(-e LIVE_MODEL); fi

  echo "running $h"
  nice -n 10 docker run --rm --name "superbrain-live-$h" \
    -v "$PACK:/pack:ro" -v "$HERE:/live:ro" -v "$OUT/$h:/out" \
    "${env_args[@]}" "$IMAGE" bash /live/scenario.sh "$h" </dev/null || echo "$h: container exited $?" >&2

  node "$HERE/lib/report.mjs" redact "$OUT/$h" ${names[@]+"${names[@]}"} || true
done

node "$HERE/lib/report.mjs" summary "$OUT"
cat "$OUT/summary.md"
