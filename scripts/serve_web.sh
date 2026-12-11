#!/usr/bin/env bash
# serve_web.sh — launch the g4f Studio web SPA on port 3000.
#
# The server is a small Python script (scripts/serve_web.py) that:
#   1. Serves the static SPA from /home/z/my-project/web/
#   2. Proxies /v1/* requests to the g4f API at http://127.0.0.1:8080/v1/*
#
# The proxy means the SPA can use a RELATIVE base URL (/v1) so it works
# from any origin — localhost:3000 in the sandbox, or a public preview URL.
#
# Usage:
#   bash scripts/serve_web.sh start     # launch on port 3000 (override PORT env)
#   bash scripts/serve_web.sh stop
#   bash scripts/serve_web.sh restart
#   bash scripts/serve_web.sh status
#   bash scripts/serve_web.sh logs
#
# Env:
#   PORT (default 3000)     — port to listen on
#   BIND (default 0.0.0.0)  — bind address
#   API (default http://127.0.0.1:8080/v1) — g4f API base URL to proxy to

set -e

SCRIPT_DIR="/home/z/my-project/scripts"
WEB_DIR="/home/z/my-project/web"
PID_FILE="$SCRIPT_DIR/web.pid"
LOG_FILE="$SCRIPT_DIR/web.log"
ERR_FILE="$SCRIPT_DIR/web.err"
PORT="${PORT:-3000}"
BIND="${BIND:-0.0.0.0}"
API="${API:-http://127.0.0.1:8080/v1}"

case "${1:-status}" in
  start)
    if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "Already running (pid $(cat "$PID_FILE")) on port $PORT"
      exit 0
    fi
    nohup python3 "$SCRIPT_DIR/serve_web.py" \
      --port "$PORT" --bind "$BIND" --api "$API" --web "$WEB_DIR" \
      > "$LOG_FILE" 2> "$ERR_FILE" &
    echo $! > "$PID_FILE"
    echo "Started g4f Studio on $BIND:$PORT (pid $(cat $PID_FILE))"
    echo "  web root : $WEB_DIR"
    echo "  api proxy: $API"
    echo "  logs    : $LOG_FILE / $ERR_FILE"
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
    bash "$0" start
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
