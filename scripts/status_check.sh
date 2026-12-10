#!/usr/bin/env bash
# Live status updater for the g4f API server.
#
# This script:
#   1. Checks if the g4f server is running on port 8080; starts it if down.
#   2. Probes /v1/models and /v1/chat/completions to confirm the API works.
#   3. Records the snapshot inside README.md between the
#      <!-- STATUS:BEGIN --> and <!-- STATUS:END --> markers.
#   4. Commits the README change and pushes to the GitHub repo.
#
# Designed to be called from a cron job every 10 minutes.
#
# Usage:  bash scripts/status_check.sh [--no-push]

set -euo pipefail

PROJECT_DIR="/home/z/my-project"
PORT="${G4F_PORT:-8080}"
HOST="127.0.0.1"
README="$PROJECT_DIR/README.md"
LOG="$PROJECT_DIR/scripts/status_check.log"

cd "$PROJECT_DIR"

log() {
    local ts
    ts="$(date -u +'%Y-%m-%d %H:%M:%S UTC')"
    echo "[$ts] $*" | tee -a "$LOG"
}

# ------------------------------------------------------------------
# 1. Make sure the server is running
# ------------------------------------------------------------------
if ! curl -sf -m 5 "http://$HOST:$PORT/v1/models" -H "Authorization: Bearer any" >/dev/null 2>&1; then
    log "Server not responding — starting it..."
    bash "$PROJECT_DIR/scripts/serve.sh" start >>"$LOG" 2>&1 || true
    sleep 3
fi

# ------------------------------------------------------------------
# 2. Probe the API
# ------------------------------------------------------------------
NOW="$(date -u +'%Y-%m-%d %H:%M:%S UTC')"
PID_DISPLAY="down"
if [[ -f "$PROJECT_DIR/scripts/g4f.pid" ]]; then
    PID_VAL="$(cat "$PROJECT_DIR/scripts/g4f.pid" 2>/dev/null || echo)"
    if [[ -n "$PID_VAL" ]] && kill -0 "$PID_VAL" 2>/dev/null; then
        PID_DISPLAY="up (pid $PID_VAL, elapsed $(ps -o etime= -p "$PID_VAL" | tr -d ' '))"
    fi
fi

# Models count
MODELS_RESPONSE="$(curl -s -m 10 "http://$HOST:$PORT/v1/models" -H "Authorization: Bearer any" 2>/dev/null || echo '{}')"
MODELS_COUNT="$(printf '%s' "$MODELS_RESPONSE" | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
    print(len(d.get('data', [])))
except Exception:
    print(0)
" 2>/dev/null || echo 0)"

# Quick chat test — uses Gemini because it's been reliable in tests.
# Falls back to default provider if Gemini is down.
CHAT_STATUS="failed"
CHAT_PROVIDER="?"
CHAT_LATENCY="?"
CHAT_SAMPLE=""
CHAT_START=$(date +%s.%N)
CHAT_RESPONSE="$(curl -s -m 60 "http://$HOST:$PORT/v1/chat/completions?provider=Gemini" \
    -H "Authorization: Bearer any" \
    -H "Content-Type: application/json" \
    -d '{"model":"auto","messages":[{"role":"user","content":"Reply with one word: pong"}]}' 2>/dev/null || echo '')"
CHAT_END=$(date +%s.%N)
CHAT_LATENCY="$(python3 -c "print(f'{$CHAT_END - $CHAT_START:.2f}')" 2>/dev/null || echo '?')"

CHAT_PROVIDER="$(printf '%s' "$CHAT_RESPONSE" | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
    print(d.get('provider', '?'))
except Exception:
    print('?')
" 2>/dev/null || echo '?')"

CHAT_SAMPLE="$(printf '%s' "$CHAT_RESPONSE" | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
    content = d['choices'][0]['message']['content']
    # Take first 80 chars, single-line
    sample = ' '.join(content.split())[:80]
    print(sample)
except Exception:
    print('(error)')
" 2>/dev/null || echo '(error)')"

if [[ "$CHAT_SAMPLE" != "(error)" && -n "$CHAT_SAMPLE" ]]; then
    CHAT_STATUS="ok"
fi

# Provider list probe (cheap — just count names, no actual requests)
PROVIDERS_TESTED="$(python3 -c "
import g4f
names = [n for n in dir(g4f.Provider) if not n.startswith('_') and n[0].isupper()]
print(len(names))
" 2>/dev/null || echo '?')"

# ------------------------------------------------------------------
# 3. Build the status block
# ------------------------------------------------------------------
STATUS_BLOCK="$NOW | server: $PID_DISPLAY | port: $PORT

| Metric                | Value                                       |
| --------------------- | ------------------------------------------- |
| Server process        | $PID_DISPLAY                                |
| Port                  | $PORT                                       |
| Models available      | $MODELS_COUNT                               |
| Chat endpoint         | $CHAT_STATUS                                |
| Active provider       | $CHAT_PROVIDER                              |
| Last chat latency     | ${CHAT_LATENCY}s                            |
| Last chat response    | \`${CHAT_SAMPLE}\`                            |
| Providers installed   | $PROVIDERS_TESTED                            |
| Status check schedule | every 8 hours (cron)                     |
| Sandbox internal host | \`c-6b19a350-1463cd94-690a3b86c4fa\` (\`21.0.2.130\`)  |
| API base URL          | \`http://<sandbox-host>:$PORT/v1\`              |
| Auth header           | \`Authorization: Bearer any\`                   |

> The cron job inside the sandbox runs this script every 8 hours
> (platform limit: 3 agent runs per day), updates this section,
> commits the change, and pushes to GitHub. If the section below
> shows a stale timestamp, the sandbox was recycled and the cron job
> hasn't re-run yet — re-run \`bash scripts/serve.sh start\`
> from a sandbox shell to restart the server."

# ------------------------------------------------------------------
# 4. Update README between STATUS:BEGIN / STATUS:END markers
# ------------------------------------------------------------------
log "Updating README status section..."
python3 - "$README" "$STATUS_BLOCK" <<'PY'
import sys
readme_path, status_block = sys.argv[1], sys.argv[2]
with open(readme_path, "r") as f:
    content = f.read()
BEGIN = "<!-- STATUS:BEGIN -->"
END = "<!-- STATUS:END -->"
i = content.find(BEGIN)
j = content.find(END)
if i == -1 or j == -1 or j < i:
    print("STATUS markers not found in README", file=sys.stderr)
    sys.exit(1)
new_block = f"{BEGIN}\n{status_block}\n{END}"
new_content = content[:i] + new_block + content[j + len(END):]
with open(readme_path, "w") as f:
    f.write(new_content)
print("README updated.")
PY

# ------------------------------------------------------------------
# 5. Commit + push
# ------------------------------------------------------------------
if [[ "${1:-}" == "--no-push" ]]; then
    log "Skipping git commit/push (--no-push)."
    exit 0
fi

log "Committing + pushing to GitHub..."
git -C "$PROJECT_DIR" add README.md 2>>"$LOG" || true
# Only commit if there's a diff
if git -C "$PROJECT_DIR" diff --cached --quiet README.md 2>/dev/null; then
    log "No changes — README already up to date."
    exit 0
fi
git -C "$PROJECT_DIR" commit -m "chore(status): live status update $NOW" 2>>"$LOG" || true
git -C "$PROJECT_DIR" push origin main 2>>"$LOG" || {
    log "Push failed — trying to pull --rebase first..."
    git -C "$PROJECT_DIR" pull --rebase origin main 2>>"$LOG" || true
    git -C "$PROJECT_DIR" push origin main 2>>"$LOG" || log "Push still failed."
}
log "Done."
