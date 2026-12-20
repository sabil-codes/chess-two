#!/bin/sh
# Puts the site on this Mac on the internet through Cloudflare, and takes it off again.
#   sh tools/beta-link.sh setup example.com   once, after `cloudflared tunnel login`: a fixed link at https://example.com
#   sh tools/beta-link.sh start               turn the public link on (prints it)
#   sh tools/beta-link.sh stop                turn it off (the site keeps running on this Mac)
#   sh tools/beta-link.sh status              is it on, and what is the link
# Without setup, start uses a free quick tunnel: a random https://….trycloudflare.com link that changes every time.
cd "$(dirname "$0")/.." || exit 1
mkdir -p data
PIDF=data/tunnel.pid LOG=data/tunnel.log NAME=chess-two
CONF="$HOME/.cloudflared/$NAME.yml"
service(){ launchctl print "gui/$(id -u)/com.chesstwo.tunnel" >/dev/null 2>&1; }   # installed by tools/mac-service.sh
running(){ service || { [ -f "$PIDF" ] && kill -0 "$(cat "$PIDF")" 2>/dev/null; }; }
domain(){ [ -f "$CONF" ] && sed -n 's/^  - hostname: //p' "$CONF" | head -1; }
link(){ if [ -n "$(domain)" ]; then echo "https://$(domain)"; else grep -ao 'https://[a-z0-9-]*\.trycloudflare\.com' "$LOG" 2>/dev/null | tail -1; fi; }
command -v cloudflared >/dev/null || { echo "Install Cloudflare's tool first: brew install cloudflared"; exit 1; }
case "$1" in
  setup)
    D="$2"
    [ -n "$D" ] || { echo "Usage: sh tools/beta-link.sh setup yourdomain.com"; exit 1; }
    [ -f "$HOME/.cloudflared/cert.pem" ] || { echo "First run: cloudflared tunnel login   (it opens Cloudflare in your browser; pick $D)"; exit 1; }
    ID=$(cloudflared tunnel list -o json 2>/dev/null | python3 -c "import json,sys; t=[x for x in (json.load(sys.stdin) or []) if x['name']=='$NAME']; print(t[0]['id'] if t else '')")
    if [ -z "$ID" ]; then cloudflared tunnel create "$NAME" || exit 1
      ID=$(cloudflared tunnel list -o json | python3 -c "import json,sys; print([x for x in json.load(sys.stdin) if x['name']=='$NAME'][0]['id'])"); fi
    cloudflared tunnel route dns --overwrite-dns "$NAME" "$D" || exit 1
    cloudflared tunnel route dns --overwrite-dns "$NAME" "www.$D" || true
    cat > "$CONF" <<YML
tunnel: $ID
credentials-file: $HOME/.cloudflared/$ID.json
ingress:
  - hostname: $D
    service: http://localhost:3000
  - hostname: www.$D
    service: http://localhost:3000
  - service: http_status:404
YML
    cloudflared tunnel --config "$CONF" ingress validate || exit 1
    echo "Set up. Turn it on with: sh tools/beta-link.sh start"
    ;;
  start)
    if running; then echo "Already on: $(link)"; exit 0; fi
    curl -fsS http://localhost:3000/api/health >/dev/null || { echo "The site isn't running on this Mac (http://localhost:3000). Start it first."; exit 1; }
    : > "$LOG"
    if [ -n "$(domain)" ]; then nohup cloudflared tunnel --no-autoupdate --config "$CONF" run "$NAME" > "$LOG" 2>&1 &
    else nohup cloudflared tunnel --no-autoupdate --url http://localhost:3000 > "$LOG" 2>&1 &
    fi
    echo $! > "$PIDF"
    i=0; while [ $i -lt 40 ] && ! grep -q "Registered tunnel connection" "$LOG"; do sleep 1; i=$((i+1)); done
    if grep -q "Registered tunnel connection" "$LOG" && [ -n "$(link)" ]; then echo "Squareless Chess is online at: $(link)"; else echo "The tunnel didn't start. See $LOG"; exit 1; fi
    ;;
  stop)
    if service; then echo "The public link runs as a service: sh tools/mac-service.sh uninstall removes it (and the site service)."; exit 1; fi
    if running; then kill "$(cat "$PIDF")"; rm -f "$PIDF"; echo "The public link is off. The site still runs on this Mac."; else rm -f "$PIDF"; echo "The public link was already off."; fi
    ;;
  status)
    if running; then echo "On: $(link)"; else echo "Off"; fi
    ;;
  *) echo "Usage: sh tools/beta-link.sh setup yourdomain.com | start | stop | status"; exit 1 ;;
esac
