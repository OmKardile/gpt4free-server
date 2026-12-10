#!/usr/bin/env bash
# g4f API server — process manager for the sandbox.
#
# Usage:
#   ./serve.sh start    # boot g4f on 0.0.0.0:8080 in the background
#   ./serve.sh stop     # kill the running server
#   ./serve.sh restart  # stop + start
#   ./serve.sh status   # show pid + last log lines + /v1/models probe
#   ./serve.sh logs     # tail -f the log file
#   ./serve.sh test     # curl the chat endpoint with a tiny prompt
#
# All artefacts live under /home/z/my-project/ so they survive
# sandbox recycles. The process itself does not (see notes in README).

set -euo pipefail

PROJECT_DIR="/home/z/my-project"
PORT="${G4F_PORT:-8080}"
HOST="${G4F_HOST:-0.0.0.0}"
# Default to DuckDuckGo for chat (free, no auth, reliable in our tests)
# so the API server works out of the box. Override per-request with
# ?provider=Name on the URL, or globally with G4F_PROVIDER env var.
# Set G4F_PROVIDER="" to use g4f's auto router (tries many providers,
# often hits rate-limited ones).
PROVIDER="${G4F_PROVIDER:-DuckDuckGo}"
PID_FILE="$PROJECT_DIR/scripts/g4f.pid"
LOG_FILE="$PROJECT_DIR/scripts/g4f.log"
ERR_FILE="$PROJECT_DIR/scripts/g4f.err"

cd "$PROJECT_DIR"

is_running() {
    [[ -f "$PID_FILE" ]] || return 1
    local pid
    pid="$(cat "$PID_FILE")"
    [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null
}

cmd_start() {
    if is_running; then
        echo "Already running (pid $(cat "$PID_FILE")). Use '$0 restart' to reload."
        return 0
    fi
    echo "Starting g4f API server on ${HOST}:${PORT} ..."
    echo "  default provider: ${PROVIDER:-<auto>}"
    # nohup + disown so it survives this shell exiting. We boot uvicorn
    # in-process and set AppConfig.provider so the chat endpoint routes
    # to the chosen provider by default. The user can still override
    # per-request with ?provider=Name.
    G4F_PROVIDER="$PROVIDER" nohup python3 -c "
import os, uvicorn
from g4f.api import create_app, AppConfig
AppConfig.load_from_env()
print('AppConfig.provider =', AppConfig.provider)
uvicorn.run(create_app(), host='${HOST}', port=${PORT}, log_level='info')
" >"$LOG_FILE" 2>"$ERR_FILE" &
    local pid=$!
    echo "$pid" > "$PID_FILE"
    disown "$pid" 2>/dev/null || true
    echo "Started (pid $pid). Logs: $LOG_FILE"
    # Wait for the server to come up.
    echo -n "Waiting for /v1/models ..."
    for i in $(seq 1 30); do
        if curl -sf -m 2 "http://127.0.0.1:${PORT}/v1/models" \
                -H "Authorization: Bearer any" >/dev/null 2>&1; then
            echo " OK (after ${i}s)"
            return 0
        fi
        sleep 1
        echo -n "."
    done
    echo " TIMEOUT"
    echo "Last log lines:"
    tail -n 20 "$LOG_FILE" || true
    echo "--- stderr ---"
    tail -n 20 "$ERR_FILE" || true
    return 1
}

cmd_stop() {
    if ! is_running; then
        echo "Not running."
        rm -f "$PID_FILE"
        return 0
    fi
    local pid
    pid="$(cat "$PID_FILE")"
    echo "Stopping pid $pid ..."
    kill "$pid" 2>/dev/null || true
    for i in $(seq 1 10); do
        kill -0 "$pid" 2>/dev/null || break
        sleep 1
    done
    if kill -0 "$pid" 2>/dev/null; then
        echo "Force-killing ..."
        kill -9 "$pid" 2>/dev/null || true
    fi
    rm -f "$PID_FILE"
    echo "Stopped."
}

cmd_status() {
    if is_running; then
        local pid
        pid="$(cat "$PID_FILE")"
        echo "RUNNING  pid=$pid  port=$PORT"
        echo "--- last log lines ---"
        tail -n 10 "$LOG_FILE" 2>/dev/null || true
        echo "--- /v1/models probe ---"
        if curl -sf -m 5 "http://127.0.0.1:${PORT}/v1/models" \
                -H "Authorization: Bearer any" 2>/dev/null \
                | python3 -c "import sys,json;d=json.load(sys.stdin);print(f'{len(d[\"data\"])} models available');print(', '.join(m['id'] for m in d['data'][:10]))" 2>/dev/null; then
            :
        else
            echo "no response (still booting?)"
        fi
    else
        echo "STOPPED"
        [[ -f "$LOG_FILE" ]] && echo "Last log lines:" && tail -n 10 "$LOG_FILE"
    fi
}

cmd_logs() {
    [[ -f "$LOG_FILE" ]] || { echo "No log file yet."; exit 1; }
    tail -n 50 -f "$LOG_FILE"
}

cmd_test() {
    echo "POST /v1/chat/completions  (model=auto)"
    curl -s -m 90 "http://127.0.0.1:${PORT}/v1/chat/completions" \
        -H "Authorization: Bearer any" \
        -H "Content-Type: application/json" \
        -d '{"model":"auto","messages":[{"role":"user","content":"Reply in exactly 5 words: what is gpt4free?"}]}' \
        | python3 -m json.tool 2>/dev/null \
        || echo "Request failed."
}

case "${1:-}" in
    start)   cmd_start ;;
    stop)    cmd_stop ;;
    restart) cmd_stop; cmd_start ;;
    status)  cmd_status ;;
    logs)    cmd_logs ;;
    test)    cmd_test ;;
    *)
        echo "Usage: $0 {start|stop|restart|status|logs|test}"
        echo "Env: G4F_PORT (default 8080), G4F_HOST (default 0.0.0.0)"
        exit 2
        ;;
esac
