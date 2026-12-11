#!/usr/bin/env bash
# serve_web2.sh — manage the g4f Studio Next.js app (the Awwwards-skill rebuild).
#
# Listens on port 3000 (the only port the sandbox preview gateway forwards).
# Proxies /v1/* to the g4f API at http://127.0.0.1:8080/v1 (set G4F_API_BASE to
# override). The browser only ever calls relative URLs — no CORS, no localhost
# mismatch.
#
# Usage:
#   bash scripts/serve_web2.sh start     # build + start production server
#   bash scripts/serve_web2.sh stop
#   bash scripts/serve_web2.sh restart
#   bash scripts/serve_web2.sh status
#   bash scripts/serve_web2.sh logs
#
# Env:
#   PORT (default 3000)        — port to listen on
#   G4F_API_BASE (default http://127.0.0.1:8080/v1) — g4f API base URL

set -e

PROJECT_DIR="/home/z/my-project/web2"
PID_FILE="/home/z/my-project/scripts/web2.pid"
LOG_FILE="/home/z/my-project/scripts/web2.log"
PORT="${PORT:-3000}"

# Stop any process holding the port (the preview gateway only forwards 3000;
# never move to another port — stop the holder and start this one).
stop_port_holder() {
  local pid
  pid=$(ss -tnlp 2>/dev/null | grep ":$PORT " | grep -oP 'pid=\K[0-9]+' | head -1)
  if [ -n "$pid" ] && [ "$pid" != "$$" ]; then
    echo "Port $PORT held by pid $pid — stopping it."
    kill "$pid" 2>/dev/null || true
    sleep 1
  fi
}

case "${1:-status}" in
  start)
    if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "Already running (pid $(cat "$PID_FILE")) on port $PORT"
      exit 0
    fi
    stop_port_holder
    # Production build (one-time, or after edits)
    if [ ! -d "$PROJECT_DIR/.next" ] || [ "$FORCE_BUILD" = "1" ]; then
      echo "Building production bundle…"
      (cd "$PROJECT_DIR" && npm run build) > "$LOG_FILE.build" 2>&1
    fi
    # Start the production server, detached so it survives the shell exiting.
    setsid nohup npm run start --prefix "$PROJECT_DIR" -- -p "$PORT" -H 0.0.0.0 \
      > "$LOG_FILE" 2>&1 < /dev/null &
    echo $! > "$PID_FILE"
    sleep 4
    if ss -tnlp 2>/dev/null | grep -q ":$PORT "; then
      echo "Started g4f Studio (Next.js prod) on 0.0.0.0:$PORT (pid $(cat $PID_FILE))"
      echo "  log: $LOG_FILE"
    else
      echo "Failed to start — check $LOG_FILE"
      tail -20 "$LOG_FILE"
      exit 1
    fi
    ;;
  stop)
    if [ -f "$PID_FILE" ]; then
      PID=$(cat "$PID_FILE")
      if kill -0 "$PID" 2>/dev/null; then
        kill "$PID" && echo "Stopped (pid $PID)"
      fi
      rm -f "$PID_FILE"
    else
      echo "Not running"
    fi
    ;;
  restart)
    bash "$0" stop || true
    sleep 1
    FORCE_BUILD=1 bash "$0" start
    ;;
  status)
    if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "RUNNING (pid $(cat "$PID_FILE")) on port $PORT"
    else
      echo "STOPPED"
    fi
    ;;
  logs)
    tail -n 50 "$LOG_FILE" 2>/dev/null || echo "(no log)"
    ;;
  *)
    echo "Usage: $0 {start|stop|restart|status|logs}"
    exit 1
    ;;
esac
