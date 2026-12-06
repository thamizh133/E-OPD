#!/bin/sh
set -e

NGINX_PORT="${PORT:-80}"
sed -i "s/__NGINX_PORT__/${NGINX_PORT}/g" /etc/nginx/conf.d/default.conf

node /app/backend/server.js &
BACKEND_PID=$!

nginx -g "daemon off;" &
NGINX_PID=$!

trap 'kill -TERM "$BACKEND_PID" "$NGINX_PID" 2>/dev/null || true' INT TERM

while kill -0 "$BACKEND_PID" 2>/dev/null && kill -0 "$NGINX_PID" 2>/dev/null; do
  sleep 1
done

kill -TERM "$BACKEND_PID" "$NGINX_PID" 2>/dev/null || true
wait "$BACKEND_PID" 2>/dev/null || true
wait "$NGINX_PID" 2>/dev/null || true
exit 1
