#!/bin/sh
# Runs the Chess Two site as a background service on this Mac (a launchd agent): it starts when you log in and
# restarts if it stops. The database stays in data/chess-two.db.
#   sh tools/mac-service.sh install [https]   install and start (add "https" once it is served through the tunnel)
#   sh tools/mac-service.sh uninstall         stop and remove the service
#   sh tools/mac-service.sh print [https]     show the service file without installing it
set -e
cd "$(dirname "$0")/.."
DIR="$(pwd)"
LABEL=com.chesstwo.site
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
NODE="$(command -v node)"
SECURE=0; [ "$2" = "https" ] && SECURE=1

plist(){
cat <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$DIR/server/index.js</string></array>
  <key>WorkingDirectory</key><string>$DIR</string>
  <key>EnvironmentVariables</key><dict>
    <key>PORT</key><string>3000</string>
    <key>DB_PATH</key><string>$DIR/data/chess-two.db</string>
    <key>SECURE_COOKIES</key><string>$SECURE</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$DIR/data/server.log</string>
  <key>StandardErrorPath</key><string>$DIR/data/server.log</string>
</dict>
</plist>
XML
}

case "$1" in
  print) plist ;;
  install)
    mkdir -p data "$HOME/Library/LaunchAgents"
    # stop a site started by hand (or by .foreman/after-merge) from this folder, so the port is free
    for p in $(pgrep -f "node server/index.js"); do lsof -a -d cwd -p "$p" 2>/dev/null | grep -q "$DIR\$" && kill "$p"; done
    launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
    plist > "$PLIST"
    plutil -lint "$PLIST" >/dev/null
    launchctl bootstrap "gui/$(id -u)" "$PLIST"
    sleep 2
    curl -fsS http://localhost:3000/api/health >/dev/null && echo "Chess Two is running as a service on http://localhost:3000"
    ;;
  uninstall)
    launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
    rm -f "$PLIST"
    echo "Service removed."
    ;;
  *) echo "Usage: sh tools/mac-service.sh install [https] | uninstall | print [https]"; exit 1 ;;
esac
