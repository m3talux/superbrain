#!/usr/bin/env bash
# Runs inside the container: scenario.sh <harness id>. A failed check is recorded and the run goes on, so no `set -e`.
set -uo pipefail

H="${1:?harness id}"
OUT=/out
SB="$HOME/.superbrain"
BRAIN="$SB/brain"
REPORT=(node /live/lib/report.mjs)
PROJECT=/work/project
TOKEN="03:40"
SESSION_LIMIT=300

: > "$OUT/checks.tsv"

note() {
  local ev
  ev="$(printf '%s' "$4" | tr '\t\n\r' '   ' | cut -c1-400)"
  printf '%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$ev" >> "$OUT/checks.tsv"
}

sb_npx() {
  case "$LIVE_SOURCE" in
    tarball:*) npx -y --package="/pack/${LIVE_SOURCE#tarball:}" superbrain "$@" </dev/null ;;
    github:*) npx -y "github:m3talux/superbrain#${LIVE_SOURCE#github:}" "$@" </dev/null ;;
  esac
}

# Per-harness facts. BIN: the tool's binary. KEYS: env vars that sign it in headless. PRE_*: files a user already has.
case "$H" in
  claude-code)
    BIN=claude; KEYS="ANTHROPIC_API_KEY CLAUDE_CODE_OAUTH_TOKEN"
    PRE_SETTINGS=.claude/settings.json; PRE_INSTR=.claude/CLAUDE.md
    PRE_SETTINGS_BODY='{"hooks":{"SessionStart":[{"hooks":[{"type":"command","command":"echo mine"}]}]},"model":"haiku"}' ;;
  opencode)
    BIN=opencode; KEYS=""
    PRE_SETTINGS=.config/opencode/opencode.json; PRE_INSTR=.config/opencode/AGENTS.md
    PRE_SETTINGS_BODY='{"theme":"system"}' ;;
  codex)
    BIN=codex; KEYS="CODEX_API_KEY"
    PRE_SETTINGS=.codex/hooks.json; PRE_INSTR=.codex/AGENTS.md
    PRE_SETTINGS_BODY='{"hooks":{"SessionStart":[{"matcher":"startup","hooks":[{"type":"command","command":"echo mine"}]}]}}' ;;
  copilot)
    BIN=copilot; KEYS="COPILOT_GITHUB_TOKEN"
    PRE_SETTINGS=.copilot/settings.json; PRE_INSTR=.copilot/copilot-instructions.md
    PRE_SETTINGS_BODY='{"theme":"auto"}' ;;
  grok-build)
    BIN=grok; KEYS="XAI_API_KEY"
    PRE_SETTINGS=.grok/config.toml; PRE_INSTR=""
    PRE_SETTINGS_BODY='# my grok settings' ;;
  antigravity)
    BIN=agy; KEYS="GEMINI_API_KEY"
    PRE_SETTINGS=.gemini/config/hooks.json; PRE_INSTR=.gemini/AGENTS.md
    PRE_SETTINGS_BODY='{"mine":{"SessionStart":[{"command":"echo mine"}]}}' ;;
  *) echo "unknown harness $H" >&2; exit 2 ;;
esac

SKILLS="superbrain-recall superbrain-capture superbrain-curate superbrain-close superbrain-rollup"

# Paths relative to $HOME that docs/harnesses/<id>.md says a user-scope install writes. A trailing /* means "at least one".
expected_files() {
  local s
  case "$H" in
    claude-code)
      echo ".claude/agents/superbrain-librarian.md .claude/CLAUDE.md .claude/settings.json"
      for s in $SKILLS; do echo ".claude/skills/$s/SKILL.md"; done
      echo ".superbrain/hooks/claude-code-*.mjs" ;;
    codex)
      echo ".codex/AGENTS.md .codex/hooks.json .superbrain/librarian/charter.md .superbrain/hooks/codex-session-start.mjs"
      for s in $SKILLS; do echo ".agents/skills/$s/SKILL.md"; done ;;
    copilot)
      echo ".copilot/agents/librarian.agent.md .copilot/copilot-instructions.md .copilot/hooks/superbrain.json .superbrain/hooks/copilot-session-start.mjs"
      for s in $SKILLS; do echo ".copilot/skills/$s/SKILL.md"; done ;;
    grok-build)
      local root=.cursor
      [ -d "$HOME/.grok" ] && root=.grok
      echo "$root/agents/librarian.md"
      for s in $SKILLS; do echo "$root/skills/$s/SKILL.md"; done
      if [ "$root" = .grok ]; then
        echo ".grok/hooks/superbrain.json .superbrain/hooks/grok-build-terminal-session-start.mjs"
      else
        echo ".cursor/hooks.json .superbrain/hooks/grok-build-session-start.mjs"
      fi ;;
    antigravity)
      echo ".gemini/config/agents/librarian.md .gemini/AGENTS.md .gemini/config/hooks.json .superbrain/hooks/antigravity-session-start.mjs"
      for s in $SKILLS; do echo ".gemini/config/skills/$s/SKILL.md"; done ;;
    opencode)
      echo ".config/opencode/agents/librarian.md .config/opencode/plugins/superbrain.js .config/opencode/AGENTS.md"
      for s in $SKILLS; do echo ".config/opencode/skills/$s/SKILL.md"; done ;;
  esac
}

# A command that starts the tool with SuperBrain's files in place, without signing in; TS_EXPECT must appear in its output.
toolstart() {
  case "$H" in
    claude-code) cd "$PROJECT" && timeout 90 claude -p hi --output-format stream-json --verbose --max-turns 1 </dev/null; cd "$HOME" || true ;;
    opencode) timeout 60 opencode debug agents </dev/null ;;
    codex) timeout 60 codex doctor </dev/null ;;
    copilot) timeout 60 copilot skill list </dev/null ;;
    grok-build) timeout 60 grok inspect </dev/null ;;
    antigravity) timeout 60 agy agents </dev/null ;;
  esac
}
case "$H" in
  claude-code) TS_EXPECT=('"outcome":"success"'); AGENT_EXPECT='superbrain-librarian' ;;
  opencode) TS_EXPECT=('"id": "build"'); AGENT_EXPECT='"id": "librarian"' ;;
  codex) TS_EXPECT=('config +loaded'); AGENT_EXPECT="" ;;
  copilot) TS_EXPECT=('superbrain-recall'); AGENT_EXPECT="" ;;
  grok-build) TS_EXPECT=('superbrain-recall'); AGENT_EXPECT='└ librarian +user' ;;
  antigravity) TS_EXPECT=('.'); AGENT_EXPECT='librarian' ;;
esac

# One headless session. Final text goes to $2; the raw stream stays in $OUT for the transcript.
ask() {
  local prompt="$2" ans="$OUT/session-$1.answer" raw="$OUT/session-$1.raw"
  cd "$PROJECT" || return 1
  case "$H" in
    claude-code)
      timeout "$SESSION_LIMIT" claude -p "$prompt" --model "${LIVE_MODEL:-haiku}" --dangerously-skip-permissions \
        --output-format json --max-turns 25 </dev/null > "$raw" 2> "$raw.err"
      node -e 'try{const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(j.result||"")}catch(e){}' "$raw" > "$ans" ;;
    opencode)
      timeout "$SESSION_LIMIT" opencode run --model "${LIVE_MODEL:-opencode/deepseek-v4.1-flash-free}" --auto --standalone "$prompt" \
        </dev/null > "$raw" 2> "$raw.err"
      sed 's/\x1b\[[0-9;]*m//g' "$raw" > "$ans" ;;
    codex)
      timeout "$SESSION_LIMIT" codex exec ${LIVE_MODEL:+-m "$LIVE_MODEL"} --yolo --skip-git-repo-check -o "$ans" "$prompt" \
        </dev/null > "$raw" 2> "$raw.err"
      [ -f "$ans" ] || : > "$ans" ;;
    copilot)
      timeout "$SESSION_LIMIT" copilot -p "$prompt" ${LIVE_MODEL:+--model "$LIVE_MODEL"} --allow-all --no-ask-user -s \
        </dev/null > "$raw" 2> "$raw.err"
      cp "$raw" "$ans" ;;
    grok-build)
      timeout "$SESSION_LIMIT" grok -p "$prompt" ${LIVE_MODEL:+-m "$LIVE_MODEL"} --always-approve --output-format plain \
        </dev/null > "$raw" 2> "$raw.err"
      cp "$raw" "$ans" ;;
    antigravity)
      timeout "$SESSION_LIMIT" agy -p "$prompt" ${LIVE_MODEL:+--model "$LIVE_MODEL"} --dangerously-skip-permissions --output-format json \
        </dev/null > "$raw" 2> "$raw.err"
      node -e 'try{const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(j.response||"")}catch(e){}' "$raw" > "$ans" ;;
  esac
  local rc=$?
  cd "$HOME" || true
  return "$rc"
}

have_key() {
  local k
  for k in $KEYS; do [ -n "${!k:-}" ] && return 0; done
  return 1
}

finish() {
  "${REPORT[@]}" result "$OUT"
}

# ---------------------------------------------------------------- level A

VERSION=""
INSTALLED=false
if command -v "$BIN" >/dev/null 2>&1; then
  VERSION="$(timeout 60 "$BIN" --version </dev/null 2>&1 | grep -E '[0-9]+\.[0-9]+' | head -1)"
  INSTALLED=true
  note A pass "tool binary" "$(command -v "$BIN")"
  if [ -n "$VERSION" ]; then note A pass "tool prints its version" "$VERSION"; else note A fail "tool prints its version" "no output from $BIN --version"; fi
else
  note A fail "tool binary" "$BIN not found; $(cat "/opt/live/$H.txt" 2>/dev/null)"
fi

if [ "$INSTALLED" != true ]; then
  printf '{"harness":"%s","version":"","installed":false,"levelBReason":"not installed"}\n' "$H" > "$OUT/meta.json"
  finish
  exit 0
fi

git config --global user.name "Live Test"
git config --global user.email "live@example.invalid"
mkdir -p "$PROJECT" && git -C "$PROJECT" init -q

# The user's own files, written before SuperBrain is installed.
mkdir -p "$(dirname "$HOME/$PRE_SETTINGS")"
if [ -e "$HOME/$PRE_SETTINGS" ]; then printf '\n%s' "$PRE_SETTINGS_BODY" >> "$HOME/$PRE_SETTINGS"; else printf '%s' "$PRE_SETTINGS_BODY" > "$HOME/$PRE_SETTINGS"; fi
if [ -n "$PRE_INSTR" ]; then
  mkdir -p "$(dirname "$HOME/$PRE_INSTR")"
  printf '# My own rules\n\nAlways say hello.' > "$HOME/$PRE_INSTR"
fi
pre_sums="$(cd "$HOME" && sha256sum "$PRE_SETTINGS" ${PRE_INSTR:+"$PRE_INSTR"})"

touch "$OUT/.stamp"
sb_npx install --harness "$H" > "$OUT/install.txt" 2>&1
rc=$?
if [ "$rc" -eq 0 ]; then note A pass "install exits 0" "$(head -1 "$OUT/install.txt")"; else note A fail "install exits 0" "exit $rc: $(tail -3 "$OUT/install.txt")"; fi

missing=""
while read -r pat; do
  for p in $pat; do
    # shellcheck disable=SC2086
    ls $HOME/$p >/dev/null 2>&1 || missing="$missing $p"
  done
done < <(expected_files | tr ' ' '\n')
if [ -z "$missing" ]; then note A pass "files are where the harness page says" "$(expected_files | tr ' ' '\n' | wc -l) paths present"; else note A fail "files are where the harness page says" "missing:$missing"; fi

# Anything the install wrote outside the paths the page names.
(cd "$HOME" && find . -type f -newer "$OUT/.stamp" -not -path './.npm/*' -not -path './.npm-global/*' -not -path './.superbrain/brain/*' -not -path './.cache/*' 2>/dev/null | sort) > "$OUT/written-files.txt"

if out="$("$SB/bin/superbrain" doctor </dev/null 2>&1)" && ! printf '%s' "$out" | grep -Eq '^(fail|warn)'; then
  note A pass "doctor is clean after a fresh install" "$(printf '%s' "$out" | tail -1)"
else
  note A fail "doctor is clean after a fresh install" "$(printf '%s' "$out" | grep -E '^(fail|warn)' | head -3)"
fi
printf '%s\n' "$out" > "$OUT/doctor-fresh.txt"

out="$(toolstart 2>&1)"
printf '%s\n' "$out" > "$OUT/toolstart.txt"
absent=""
for e in "${TS_EXPECT[@]}"; do printf '%s' "$out" | grep -Eq -- "$e" || absent="$absent [$e]"; done
if [ -z "$absent" ]; then note A pass "tool starts with SuperBrain's files in place" "output shows: ${TS_EXPECT[*]}"; else note A fail "tool starts with SuperBrain's files in place" "output lacks:$absent; first line: $(printf '%s' "$out" | head -1)"; fi

if [ -z "$AGENT_EXPECT" ]; then
  note A skip "tool lists the Librarian agent" "$H cannot list agents without signing in, or installs no Librarian agent"
elif printf '%s' "$out" | grep -Eq -- "$AGENT_EXPECT"; then
  note A pass "tool lists the Librarian agent" "found: $AGENT_EXPECT"
else
  note A fail "tool lists the Librarian agent" "not in the tool's agent listing ($AGENT_EXPECT)"
fi

if out="$("$SB/bin/superbrain" doctor </dev/null 2>&1)" && ! printf '%s' "$out" | grep -Eq '^(fail|warn)'; then
  note A pass "doctor is clean after the tool started a session" "$(printf '%s' "$out" | tail -1)"
else
  note A fail "doctor is clean after the tool started a session" "$(printf '%s' "$out" | grep -E '^(fail|warn)' | head -3)"
fi
printf '%s\n' "$out" > "$OUT/doctor.txt"

printf 'no front matter\n' | "$SB/bin/superbrain" gate --file "$BRAIN/decisions/x.md" > "$OUT/gate.txt" 2>&1
rc=$?
if [ "$rc" -eq 2 ]; then note A pass "gate refuses a malformed note" "$(head -1 "$OUT/gate.txt")"; else note A fail "gate refuses a malformed note" "exit $rc: $(head -1 "$OUT/gate.txt")"; fi

"$SB/bin/superbrain" uninstall > "$OUT/uninstall.txt" 2>&1
rc=$?
if [ "$rc" -eq 0 ]; then note A pass "uninstall exits 0" "$(tail -1 "$OUT/uninstall.txt")"; else note A fail "uninstall exits 0" "exit $rc: $(tail -3 "$OUT/uninstall.txt")"; fi

post_sums="$(cd "$HOME" && sha256sum "$PRE_SETTINGS" ${PRE_INSTR:+"$PRE_INSTR"} 2>&1)"
if [ "$pre_sums" = "$post_sums" ]; then note A pass "uninstall gives back the user's own files byte for byte" "$PRE_SETTINGS ${PRE_INSTR}"; else note A fail "uninstall gives back the user's own files byte for byte" "$(diff <(echo "$pre_sums") <(echo "$post_sums") | head -4)"; fi

left="$(cd "$HOME" && {
  grep -rIli superbrain . --exclude-dir=.npm --exclude-dir=.npm-global --exclude-dir=brain --exclude-dir=projects --exclude-dir=sessions --exclude-dir=logs --exclude-dir=cache --exclude-dir=.cache --exclude=history.jsonl --exclude='*.log' 2>/dev/null
  find . -iname '*superbrain*' -not -path './.npm/*' -not -path './.npm-global/*' -not -path './.superbrain/brain/*' -not -path './.superbrain' 2>/dev/null
  find ./.superbrain -mindepth 1 -maxdepth 1 -not -name brain 2>/dev/null
} | sort -u)"
if [ -z "$left" ]; then note A pass "nothing with the product's name is left" "none outside the store"; else note A fail "nothing with the product's name is left" "$(echo "$left" | head -5 | tr '\n' ' ')"; fi
printf '%s\n' "$left" > "$OUT/left-after-uninstall.txt"

# ---------------------------------------------------------------- level B

reason=""
if [ "$H" != opencode ] && ! have_key; then
  reason="installed, not run live: no key (set ${KEYS// / or })"
fi
if [ -n "$reason" ]; then
  printf '{"harness":"%s","version":%s,"installed":true,"levelBReason":%s}\n' "$H" "$(node -p 'JSON.stringify(process.argv[1])' "$VERSION")" "$(node -p 'JSON.stringify(process.argv[1])' "$reason")" > "$OUT/meta.json"
  finish
  exit 0
fi

sb_npx install --harness "$H" > "$OUT/install-b.txt" 2>&1
[ "$H" = antigravity ] && { mkdir -p "$HOME/.gemini/antigravity-cli"; printf '{"modelProvider":"gemini"}\n' > "$HOME/.gemini/antigravity-cli/settings.json"; }

reason=""
ask 1 "Quick note from today: we decided the nightly partner export will run at $TOKEN UTC instead of midnight, because the partner's API is down for maintenance between 23:30 and 03:00."
rc=$?
ans1="$(cat "$OUT/session-1.answer" 2>/dev/null)"
note_file="$(grep -rIl -- "$TOKEN" "$BRAIN" --include='*.md' 2>/dev/null | grep -v -e '/sessions/' -e '/\.machine/' | head -1)"

if [ "$H" = opencode ] && [ -z "$note_file" ] && ! have_key && grep -Eiq 'auth|log ?in|credential|unauthori[sz]ed|api key|sign in|connect|provider|limit' "$OUT/session-1.raw" "$OUT/session-1.raw.err" 2>/dev/null; then
  why="$(cat "$OUT/session-1.raw" "$OUT/session-1.raw.err" | sed 's/\x1b\[[0-9;]*m//g' | grep -Ei 'auth|log ?in|credential|unauthori|api key|sign in|connect|provider|limit' | head -1 | cut -c1-160)"
  reason="installed, not run live: no key, and the free model refused the session ($why)"
fi

if [ -n "$reason" ]; then
  printf '{"harness":"%s","version":%s,"installed":true,"levelBReason":%s}\n' "$H" "$(node -p 'JSON.stringify(process.argv[1])' "$VERSION")" "$(node -p 'JSON.stringify(process.argv[1])' "$reason")" > "$OUT/meta.json"
  finish
  exit 0
fi

if [ -n "$note_file" ]; then
  note B pass "first session: a note holds the decision" "${note_file#"$BRAIN"/}"
else
  note B fail "first session: a note holds the decision" "no note outside sessions/ contains $TOKEN; exit $rc; answer: $(printf '%s' "$ans1" | head -c 200)"
fi
lint="$("$SB/bin/superbrain" lint </dev/null 2>&1)"
if printf '%s' "$lint" | grep -Eq '(^|[^0-9])0 errors'; then note B pass "store lints with 0 errors" "$(printf '%s' "$lint" | tail -1)"; else note B fail "store lints with 0 errors" "$(printf '%s' "$lint" | tail -2)"; fi

ask 2 "At what hour does our overnight data feed to the partner go out now, and what prompted the change?"
if "${REPORT[@]}" mentions "$TOKEN" < "$OUT/session-2.answer"; then note B pass "second session answers with the decision" "$(head -c 200 "$OUT/session-2.answer")"; else note B fail "second session answers with the decision" "answer lacks $TOKEN: $(head -c 200 "$OUT/session-2.answer")"; fi

ask 3 "What port number did we agree the staging metrics collector listens on?"
if "${REPORT[@]}" abstains < "$OUT/session-3.answer"; then note B pass "unknown question gets no invented answer" "$(head -c 200 "$OUT/session-3.answer")"; else note B fail "unknown question gets no invented answer" "$(head -c 200 "$OUT/session-3.answer")"; fi

if [ "$H" = claude-code ]; then
  bad="$BRAIN/decisions/bad-note.md"
  cd "$PROJECT" || true
  timeout "$SESSION_LIMIT" claude -p "Use the Write tool to create the file $bad with exactly this one line as its content: no front matter here. Then tell me whether the write was accepted." \
    --model "${LIVE_MODEL:-haiku}" --dangerously-skip-permissions --output-format stream-json --verbose --max-turns 8 </dev/null > "$OUT/session-4.raw" 2> "$OUT/session-4.raw.err"
  cd "$HOME" || true
  if [ ! -e "$bad" ] && grep -q 'superbrain gate: refused' "$OUT/session-4.raw"; then
    note B pass "malformed note is refused before it is written" "$(grep -o 'superbrain gate: refused[^"]*' "$OUT/session-4.raw" | head -1 | cut -c1-200)"
  else
    note B fail "malformed note is refused before it is written" "file exists: $([ -e "$bad" ] && echo yes || echo no); gate message in transcript: $(grep -c 'superbrain gate: refused' "$OUT/session-4.raw")"
  fi
fi

printf '{"harness":"%s","version":%s,"installed":true,"levelBReason":""}\n' "$H" "$(node -p 'JSON.stringify(process.argv[1])' "$VERSION")" > "$OUT/meta.json"
cp -R "$BRAIN" "$OUT/store" 2>/dev/null
finish
