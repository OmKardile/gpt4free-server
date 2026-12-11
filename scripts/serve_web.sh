#!/usr/bin/env bash
# serve_web.sh — minimal static-file server for the g4f Studio web SPA.
#
# Usage:
#   bash scripts/serve_web.sh start   # launch on port 3000 (override PORT env)
#   bash scripts/serve_web.sh stop
#   bash scripts/serve_web.sh restart
#   bash scripts/serve_web.sh status
#   bash scripts/serve_web.sh logs
#
# The SPA talks to the g4f API on http://localhost:8080/v1 by default
# (see web/js/api.js). Users can override the base URL in the Settings panel.

set -e

WEB_DIR="/home/z/my-project/web"
PID_FILE="/home/z/my-project/scripts/web.pid"
LOG_FILE="/home/z/my-project/scripts/web.log"
ERR_FILE="/home/z/my-project/scripts/web.err"
PORT="${PORT:-3000}"

case "${1:-status}" in
  start)
    if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "Already running (pid $(cat "$PID_FILE")) on port $PORT"
      exit 0
    fi
    cd "$WEB_DIR"
    nohup python3 -m http.server "$PORT" --bind 0.0.0.0 \
      > "$LOG_FILE" 2> "$ERR_FILE" &
    echo $! > "$PID_FILE"
    echo "Started web SPA on 0.0.0.0:$PORT (pid $(cat $PID_FILE))"
    echo "Serving from: $WEB_DIR"
    echo "Logs: $LOG_FILE / $ERR_FILE"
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
    bash "$0" start
    ;;
  status)
    if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "RUNNING (pid $(cat $PID_FILE)) on port $PORT"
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
