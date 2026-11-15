#!/bin/zsh
cd "$(dirname "$0")" || exit 1
set -e
echo 'Building web app…'
npm run build:web
echo 'Building calendar…'
npm run build:calendar
echo 'Starting all services…'
npm start > /tmp/viola-workspace.log 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
for i in {1..180}; do
  if curl -fsS http://127.0.0.1:3000/ >/dev/null; then break; fi
  if ! kill -0 "$server_pid" 2>/dev/null; then cat /tmp/viola-workspace.log; exit 1; fi
  sleep 1
done
if ! curl -fsS http://127.0.0.1:3000/ >/dev/null; then cat /tmp/viola-workspace.log; echo 'Workspace did not start in 180 seconds.'; exit 1; fi
ip=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)
if [[ -n "$ip" ]]; then url="http://$ip:3000/"; else url='http://localhost:3000/'; fi
echo "Opening $url"
open "$url"
echo 'Viola services running. Stop them with Ctrl+C in the service process; logs: /tmp/viola-workspace.log'
wait "$server_pid"
