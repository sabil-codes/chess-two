#!/bin/sh
# A free public link to the site on this Mac, through a Cloudflare quick tunnel (no account or domain needed).
# The link works while the tunnel runs, and changes each time it starts.
#   sh tools/beta-link.sh start    start it and print the link
#   sh tools/beta-link.sh stop     take the site off the internet (it keeps running on this Mac)
#   sh tools/beta-link.sh status   is it on, and what is the link
cd "$(dirname "$0")/.." || exit 1
mkdir -p data
PIDF=data/tunnel.pid LOG=data/tunnel.log
running(){ [ -f "$PIDF" ] && kill -0 "$(cat "$PIDF")" 2>/dev/null; }
link(){ grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$LOG" 2>/dev/null | tail -1; }
case "$1" in
  start)
    if running; then echo "Already on: $(link)"; exit 0; fi
    command -v cloudflared >/dev/null || { echo "Install it first: brew install cloudflared"; exit 1; }
    curl -fsS http://localhost:3000/api/health >/dev/null || { echo "The site isn't running on this Mac (http://localhost:3000). Start it first."; exit 1; }
    : > "$LOG"
    nohup cloudflared tunnel --no-autoupdate --url http://localhost:3000 > "$LOG" 2>&1 &
    echo $! > "$PIDF"
    i=0; while [ $i -lt 40 ] && [ -z "$(link)" ]; do sleep 1; i=$((i+1)); done
    if [ -n "$(link)" ]; then echo "Chess Two is online at: $(link)"; else echo "The tunnel didn't start. See $LOG"; exit 1; fi
    ;;
  stop)
    if running; then kill "$(cat "$PIDF")"; rm -f "$PIDF"; echo "The public link is off. The site still runs on this Mac."; else rm -f "$PIDF"; echo "The public link was already off."; fi
    ;;
  status)
    if running; then echo "On: $(link)"; else echo "Off"; fi
    ;;
  *) echo "Usage: sh tools/beta-link.sh start | stop | status"; exit 1 ;;
esac
