#!/bin/sh
# Runs the Squareless Chess site, and its public link, as background services on this Mac (launchd agents): they start
# when you log in and restart if they stop. The database stays in data/chess-two.db.
#   sh tools/mac-service.sh install [https]   install (or refresh) and start both; "https" makes log-in cookies HTTPS-only
#   sh tools/mac-service.sh restart           restart the site (the public link keeps running)
#   sh tools/mac-service.sh status            is the site up, is the link up
#   sh tools/mac-service.sh uninstall         stop and remove both
#   sh tools/mac-service.sh print [https]     show the site's service file without installing it
# The site starts through tools/site-run.sh, which loads the chat key from ~/.config/foreman/env.
# The public link is a service only when ~/.cloudflared/chess-two.yml exists (sh tools/beta-link.sh setup DOMAIN).
set -e
cd "$(dirname "$0")/.."
DIR="$(pwd)"
U="gui/$(id -u)"
LABEL=com.chesstwo.site
TLABEL=com.chesstwo.tunnel
AGENTS="$HOME/Library/LaunchAgents"
PLIST="$AGENTS/$LABEL.plist"
TPLIST="$AGENTS/$TLABEL.plist"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
NODE="$(command -v node || true)"
CF="$(command -v cloudflared || true)"
TCONF="$HOME/.cloudflared/chess-two.yml"
SECURE=0; [ "$2" = "https" ] && SECURE=1

site_plist(){
cat <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>/bin/sh</string><string>$DIR/tools/site-run.sh</string></array>
  <key>WorkingDirectory</key><string>$DIR</string>
  <key>EnvironmentVariables</key><dict>
    <key>PORT</key><string>3000</string>
    <key>DB_PATH</key><string>$DIR/data/chess-two.db</string>
    <key>SECURE_COOKIES</key><string>$SECURE</string>
    <key>NODE_BIN</key><string>$NODE</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>5</integer>
  <key>StandardOutPath</key><string>$DIR/data/server.log</string>
  <key>StandardErrorPath</key><string>$DIR/data/server.log</string>
</dict>
</plist>
XML
}

tunnel_plist(){
cat <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$TLABEL</string>
  <key>ProgramArguments</key><array><string>$CF</string><string>tunnel</string><string>--no-autoupdate</string><string>--config</string><string>$TCONF</string><string>run</string><string>chess-two</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>$DIR/data/tunnel.log</string>
  <key>StandardErrorPath</key><string>$DIR/data/tunnel.log</string>
</dict>
</plist>
XML
}

loaded(){ launchctl print "$U/$1" >/dev/null 2>&1; }

# (re)load one agent; launchd sometimes needs a moment after bootout before bootstrap works
load(){ # label plist
  launchctl bootout "$U/$1" 2>/dev/null || true
  i=0; while loaded "$1" && [ $i -lt 20 ]; do sleep 0.5; i=$((i+1)); done
  i=0; until launchctl bootstrap "$U" "$2" 2>/dev/null; do
    i=$((i+1)); [ $i -ge 10 ] && { echo "Could not start $1 (launchctl bootstrap failed)"; return 1; }; sleep 1
  done
}

site_up(){ curl -fsS -m 3 http://localhost:3000/api/health >/dev/null 2>&1; }
wait_site(){ i=0; until site_up; do i=$((i+1)); [ $i -ge 30 ] && return 1; sleep 1; done; }
domain(){ [ -f "$TCONF" ] && sed -n 's/^  - hostname: //p' "$TCONF" | head -1; }

install_site(){
  [ -n "$NODE" ] || { echo "node not found"; exit 1; }
  mkdir -p data "$AGENTS"
  # stop a site started by hand (or by an old .foreman/after-merge) from this folder, so the port is free
  for p in $(pgrep -f "server/index.js" || true); do lsof -a -d cwd -p "$p" 2>/dev/null | grep -q "$DIR\$" && kill "$p" || true; done
  site_plist > "$PLIST.tmp"; plutil -lint "$PLIST.tmp" >/dev/null; mv "$PLIST.tmp" "$PLIST"
  load "$LABEL" "$PLIST"
  if wait_site; then echo "Site: running on http://localhost:3000 ($(tail -50 data/server.log | grep -o 'site starting, [^(]*' | tail -1 | sed 's/site starting, //'))"
  else echo "Site: did NOT come up. Last log lines:"; tail -15 data/server.log; return 1; fi
}

install_tunnel(){
  if [ ! -f "$TCONF" ] || [ -z "$CF" ]; then echo "Public link: not set up (no $TCONF or no cloudflared), skipped"; return 0; fi
  # a link started by tools/beta-link.sh start runs outside launchd: stop it so only the service runs
  if [ -f data/tunnel.pid ] && kill -0 "$(cat data/tunnel.pid)" 2>/dev/null; then kill "$(cat data/tunnel.pid)" || true; fi
  rm -f data/tunnel.pid
  tunnel_plist > "$TPLIST.tmp"; plutil -lint "$TPLIST.tmp" >/dev/null; mv "$TPLIST.tmp" "$TPLIST"
  load "$TLABEL" "$TPLIST"
  check_public
}

check_public(){
  D="$(domain)"; [ -n "$D" ] || return 0
  i=0; until curl -fsS -m 8 "https://$D/api/health" >/dev/null 2>&1; do
    i=$((i+1)); [ $i -ge 30 ] && { echo "Public link: https://$D is NOT answering yet (see data/tunnel.log)"; return 1; }; sleep 2
  done
  echo "Public link: https://$D is up"
}

case "$1" in
  print) site_plist ;;
  install) install_site; install_tunnel ;;
  restart)
    if loaded "$LABEL"; then launchctl kickstart -k "$U/$LABEL"; sleep 1; wait_site && echo "Site: restarted" || { echo "Site: did NOT come back. Last log lines:"; tail -15 data/server.log; exit 1; }
    else install_site; fi
    if loaded "$TLABEL"; then check_public; elif [ -f "$TCONF" ]; then install_tunnel; fi
    ;;
  status)
    site_up && echo "Site: up on http://localhost:3000" || echo "Site: DOWN"
    if loaded "$TLABEL"; then check_public; else echo "Public link service: not installed"; fi
    ;;
  uninstall)
    launchctl bootout "$U/$LABEL" 2>/dev/null || true; rm -f "$PLIST"
    launchctl bootout "$U/$TLABEL" 2>/dev/null || true; rm -f "$TPLIST"
    echo "Services removed."
    ;;
  *) echo "Usage: sh tools/mac-service.sh install [https] | restart | status | uninstall | print [https]"; exit 1 ;;
esac
