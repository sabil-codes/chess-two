#!/bin/sh
# The zoo animals' small language model on this Mac. Run by hand, never by the deploy; the site is complete without it.
#   sh tools/zoo/brain.sh setup      find a model program, get the model once (about half a GB), start it with the Mac, try it, print a sample
#   sh tools/zoo/brain.sh status     is it on, is it answering
#   sh tools/zoo/brain.sh judge      many questions, and how many answers were good enough (a few minutes)
#   sh tools/zoo/brain.sh off        stop it; the animals go back to their written lines. The model file stays
# Setup may be run again at any time. It uses Ollama when it is installed, through a service of its own that listens on this
# Mac only (127.0.0.1:11435), so an Ollama that is already in use is not touched. Without Ollama it uses the model behind the
# site's own chat (127.0.0.1:4000) if that answers. It installs no program by itself: it says what to install.
# The model is Qwen3 0.6B (Apache 2.0). ZOO_MODEL=name picks another from Ollama's list.
cd "$(dirname "$0")/../.." || exit 1
DIR="$(pwd)"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
MODEL="${ZOO_MODEL:-qwen3:0.6b}"
PORT="${ZOO_BRAIN_PORT:-11435}"
GATE="${ZOO_GATEWAY:-http://127.0.0.1:4000}"
LABEL=com.chesstwo.zoo-brain
U="gui/$(id -u)"
AGENTS="$HOME/Library/LaunchAgents"
PLIST="$AGENTS/$LABEL.plist"
CONF="${ZOO_BRAIN_FILE:-$DIR/data/zoo-brain.json}"
URL="http://127.0.0.1:$PORT"
LOG="$DIR/data/zoo-brain.log"

stop(){ echo "STOPPED: $*"; echo "Nothing about the site has changed. The animals use their written lines."; exit 1; }
case "$MODEL" in *[!A-Za-z0-9._:/-]*|"") stop "that model name has odd letters in it";; esac
case "$PORT" in *[!0-9]*|"") stop "that port is not a number";; esac
up(){ curl -fsS -m 3 "$URL/api/version" >/dev/null 2>&1; }
loaded(){ launchctl print "$U/$LABEL" >/dev/null 2>&1; }
ollama_at(){ command -v ollama 2>/dev/null && return; for f in /Applications/Ollama.app/Contents/Resources/ollama "$HOME/Applications/Ollama.app/Contents/Resources/ollama"; do [ -x "$f" ] && { echo "$f"; return; }; done; return 1; }

plist(){
cat <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>$1</string><string>serve</string></array>
  <key>EnvironmentVariables</key><dict>
    <key>OLLAMA_HOST</key><string>127.0.0.1:$PORT</string>
    <key>OLLAMA_NO_CLOUD</key><string>1</string>
    <key>OLLAMA_NOPRUNE</key><string>1</string>
    <key>OLLAMA_NUM_PARALLEL</key><string>1</string>
    <key>OLLAMA_MAX_LOADED_MODELS</key><string>1</string>
    <key>OLLAMA_KEEP_ALIVE</key><string>-1</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>/dev/null</string>
  <key>StandardErrorPath</key><string>$LOG</string>
</dict>
</plist>
XML
}
# the settings the site reads (server/zoo-brain.js). Written beside the real one and tried first, then moved into place
settings(){ printf '{"on": true, "kind": "%s", "url": "%s", "model": "%s"}\n' "$1" "$2" "$3" > "$CONF.try"; chmod 600 "$CONF.try"; }
keep(){ mv "$CONF.try" "$CONF"; }
try(){ node tools/zoo/brain-try.mjs "$CONF.try" ping; }
# the chat key goes from the site's own key file to the test by the environment, and is never printed
key(){ F="${CHESS_TWO_KEY_FILE:-$HOME/.config/foreman/env}"; [ -z "$CHESS_TWO_CHAT_KEY" ] && [ -f "$F" ] && CHESS_TWO_CHAT_KEY=$( set -a; . "$F" >/dev/null 2>&1; printf '%s' "${CHESS_TWO_CHAT_KEY:-$LITELLM_MASTER_KEY}" ); export CHESS_TWO_CHAT_KEY; }

start_own(){ # path of ollama
  mkdir -p "$AGENTS"; plist "$1" > "$PLIST.tmp"; plutil -lint "$PLIST.tmp" >/dev/null || stop "the service file came out wrong"
  if loaded && cmp -s "$PLIST.tmp" "$PLIST" && up; then rm -f "$PLIST.tmp"; return 0; fi
  if ! loaded && curl -sS -m 2 -o /dev/null "$URL" 2>/dev/null; then rm -f "$PLIST.tmp"; stop "something else is using port $PORT. Run it again with ZOO_BRAIN_PORT=11436 in front"; fi
  mv "$PLIST.tmp" "$PLIST"; launchctl bootout "$U/$LABEL" 2>/dev/null
  i=0; while loaded && [ $i -lt 20 ]; do sleep 0.5; i=$((i+1)); done
  i=0; until launchctl bootstrap "$U" "$PLIST" 2>/dev/null; do i=$((i+1)); [ $i -ge 10 ] && return 1; sleep 1; done
  i=0; until up; do i=$((i+1)); [ $i -ge 30 ] && return 1; sleep 1; done
}

setup(){
  command -v node >/dev/null || stop "node was not found"
  mkdir -p data; O="$(ollama_at)"
  if [ -n "$O" ]; then
    echo "Using Ollama: $O"
    start_own "$O" || { tail -5 "$LOG" 2>/dev/null; stop "Ollama did not start"; }
    if ! OLLAMA_HOST="127.0.0.1:$PORT" "$O" show "$MODEL" >/dev/null 2>&1; then
      echo "Getting the model $MODEL (once)..."
      OLLAMA_HOST="127.0.0.1:$PORT" "$O" pull "$MODEL" > data/zoo-brain-pull.log 2>&1 || { tail -c 300 data/zoo-brain-pull.log; stop "the model could not be downloaded"; }
    fi
    settings ollama "$URL" "$MODEL"
    try || { tail -5 "$LOG" 2>/dev/null; rm -f "$CONF.try"; stop "Ollama is running, but the model gave no usable answer. An old Ollama can be the reason: update it, then run this again"; }
    keep; echo "It listens on this Mac only and starts by itself when you log in."
  else
    key; settings openai "$GATE" "${CHESS_TWO_CHAT_MODEL:-local-critic}"
    if curl -sS -m 3 -o /dev/null "$GATE" 2>/dev/null && try; then keep; echo "Using the model behind the site's own chat ($GATE). It starts whenever that does."
    else rm -f "$CONF.try"; stop "no model program was found on this Mac. Install Ollama with:  brew install ollama   and run this again"; fi
  fi
  echo; echo "What ten animals say:"; node tools/zoo/brain-try.mjs "$CONF" sample || stop "the sample did not run"
  echo; echo "ZOO BRAIN READY. The site picks it up by itself within a few seconds."
}

case "$1" in
  setup) setup ;;
  status)
    [ -f "$CONF" ] || { echo "Off: the animals use their written lines."; exit 0; }
    key; if node tools/zoo/brain-try.mjs "$CONF" ping; then echo "On."; else echo "Set up, but not answering: the animals use their written lines until it does."; exit 1; fi ;;
  judge) [ -f "$CONF" ] || stop "it is not set up yet"; key; node tools/zoo/brain-try.mjs "$CONF" judge "${2:-1}" ;;
  off)
    rm -f "$CONF"; launchctl bootout "$U/$LABEL" 2>/dev/null; rm -f "$PLIST"; echo "Off. The animals use their written lines. The downloaded model stays where Ollama keeps it." ;;
  *) echo "Usage: sh tools/zoo/brain.sh setup | status | judge | off"; exit 1 ;;
esac
