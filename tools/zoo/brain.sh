#!/bin/sh
# The zoo animals' small language model on this Mac, and their ears (speech to words). Run by hand, never by the deploy; the site is complete without it.
#   sh tools/zoo/brain.sh setup      both: find the program, get its model once (about half a GB each), start it with the Mac, try it, print a sample
#   sh tools/zoo/brain.sh ears       only the ears
#   sh tools/zoo/brain.sh status     is it on, is it answering
#   sh tools/zoo/brain.sh judge      many questions, and how many answers were good enough (a few minutes)
#   sh tools/zoo/brain.sh off        stop it; the animals go back to their written lines. The model file stays
# Setup may be run again at any time. It uses Ollama when it is installed, through a service of its own that listens on this
# Mac only (127.0.0.1:11435), so an Ollama that is already in use is not touched. Without Ollama it uses the model behind the
# site's own chat (127.0.0.1:4000) if that answers. It installs no program by itself: it says what to install.
# The model is Qwen3 0.6B (Apache 2.0). ZOO_MODEL=name picks another from Ollama's list.
# The ears are whisper.cpp's server (brew install whisper-cpp) with OpenAI's open Whisper model small.en, on 127.0.0.1:11437. Nobody's
# recording is written down: the service's output goes nowhere. Without the ears, the page uses the browser's own, or typing.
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
EPORT="${ZOO_EARS_PORT:-11437}"
ELABEL=com.chesstwo.zoo-ears
EPLIST="$AGENTS/$ELABEL.plist"
ECONF="${ZOO_EARS_FILE:-$DIR/data/zoo-ears.json}"
EURL="http://127.0.0.1:$EPORT"
EMODEL="$DIR/data/zoo-models/ggml-small.en.bin"
EFROM="https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.en.bin"
ESHA=db8a495a91d927739e50b3fc1cc4c6b8f6c2d022

stop(){ echo "STOPPED: $*"; exit 1; }
case "$MODEL" in *[!A-Za-z0-9._:/-]*|"") stop "that model name has odd letters in it";; esac
case "$PORT$EPORT" in *[!0-9]*|"") stop "that port is not a number";; esac
up(){ curl -sS -m 3 -o /dev/null "$1" 2>/dev/null; }
loaded(){ launchctl print "$U/$1" >/dev/null 2>&1; }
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

start(){ # label, service file (its new version is beside it, .tmp), address, the setting that picks another port
  plutil -lint "$2.tmp" >/dev/null || stop "the service file came out wrong"
  if loaded "$1" && cmp -s "$2.tmp" "$2" && up "$3"; then rm -f "$2.tmp"; return 0; fi
  if ! loaded "$1" && up "$3"; then rm -f "$2.tmp"; stop "something else is using ${3#http://}. Run it again with $4 in front"; fi
  mv "$2.tmp" "$2"; launchctl bootout "$U/$1" 2>/dev/null
  i=0; while loaded "$1" && [ $i -lt 20 ]; do sleep 0.5; i=$((i+1)); done
  i=0; until launchctl bootstrap "$U" "$2" 2>/dev/null; do i=$((i+1)); [ $i -ge 10 ] && return 1; sleep 1; done
  i=0; until up "$3"; do i=$((i+1)); [ $i -ge 40 ] && return 1; sleep 1; done
}

mind(){
  command -v node >/dev/null || stop "node was not found"
  mkdir -p data; O="$(ollama_at)"
  if [ -n "$O" ]; then
    echo "Using Ollama: $O"
    mkdir -p "$AGENTS"; plist "$O" > "$PLIST.tmp"; start "$LABEL" "$PLIST" "$URL" ZOO_BRAIN_PORT=11439 || { tail -5 "$LOG" 2>/dev/null; stop "Ollama did not start"; }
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
}

eplist(){
cat <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$ELABEL</string>
  <key>ProgramArguments</key><array><string>$1</string><string>--host</string><string>127.0.0.1</string><string>--port</string><string>$EPORT</string><string>-m</string><string>$EMODEL</string><string>-l</string><string>en</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>/dev/null</string>
  <key>StandardErrorPath</key><string>/dev/null</string>
</dict>
</plist>
XML
}
esha(){ shasum "$1" 2>/dev/null | cut -d' ' -f1; }
ears(){
  command -v node >/dev/null || stop "node was not found"
  W="$(command -v whisper-server)" || stop "the ears need one program. Install it with:  brew install whisper-cpp   and run this again"
  echo "Using whisper.cpp: $W"; mkdir -p "$DIR/data/zoo-models" "$AGENTS"
  if [ "$(esha "$EMODEL")" != "$ESHA" ]; then
    echo "Getting the speech model small.en (once)..."
    curl -fsSL --retry 3 -o "$EMODEL.part" "$EFROM" || { rm -f "$EMODEL.part"; stop "the speech model could not be downloaded"; }
    [ "$(esha "$EMODEL.part")" = "$ESHA" ] || { rm -f "$EMODEL.part"; stop "the speech model that arrived is not the one expected, so it was thrown away"; }
    mv "$EMODEL.part" "$EMODEL"
  fi
  eplist "$W" > "$EPLIST.tmp"; start "$ELABEL" "$EPLIST" "$EURL" ZOO_EARS_PORT=11438 || stop "the ears did not start"
  # the Mac says something itself, and the ears have to understand it
  C="$(mktemp -d)"; printf '{"on": true, "url": "%s"}\n' "$EURL" > "$ECONF.try"; chmod 600 "$ECONF.try"
  say -o "$C/a.wav" --file-format=WAVE --data-format=LEI16@16000 "Hello little otter. How are you today?" && node tools/zoo/brain-try.mjs "$ECONF.try" hear "$C/a.wav"; R=$?; rm -rf "$C"
  [ $R -eq 0 ] || { rm -f "$ECONF.try"; stop "the ears run, but did not understand the test sentence"; }
  mv "$ECONF.try" "$ECONF"; echo "They listen on this Mac only, keep nothing, and start by themselves when you log in."
}
setup(){
  echo "== What the animals say"; ( mind ); M=$?; echo; echo "== What the animals hear"; ( ears ); H=$?; echo
  [ $M -eq 0 ] && echo "ZOO BRAIN READY." || echo "ZOO BRAIN NOT SET UP: the animals use their written lines, which is fine."
  [ $H -eq 0 ] && echo "ZOO EARS READY." || echo "ZOO EARS NOT SET UP: the browser's own listening is used where there is one, and typing always works."
  [ $M -eq 0 ] || [ $H -eq 0 ] && echo "The site picks up what is ready by itself within a few seconds."; [ $M -eq 0 ] && [ $H -eq 0 ]
}

case "$1" in
  setup) setup ;;
  ears) ears ;;
  status)
    if [ -f "$ECONF" ]; then up "$EURL" && echo "Ears: on." || echo "Ears: set up, but not answering."; else echo "Ears: off."; fi
    [ -f "$CONF" ] || { echo "Off: the animals use their written lines."; exit 0; }
    key; if node tools/zoo/brain-try.mjs "$CONF" ping; then echo "On."; else echo "Set up, but not answering: the animals use their written lines until it does."; exit 1; fi ;;
  judge) [ -f "$CONF" ] || stop "it is not set up yet"; key; node tools/zoo/brain-try.mjs "$CONF" judge "${2:-1}" ;;
  off)
    rm -f "$CONF" "$ECONF"; launchctl bootout "$U/$LABEL" 2>/dev/null; launchctl bootout "$U/$ELABEL" 2>/dev/null; rm -f "$PLIST" "$EPLIST"
    echo "Off, both. The animals use their written lines. The downloaded models stay (Ollama's own folder, and data/zoo-models)." ;;
  *) echo "Usage: sh tools/zoo/brain.sh setup | ears | status | judge | off"; exit 1 ;;
esac
