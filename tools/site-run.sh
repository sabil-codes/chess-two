#!/bin/sh
# launchd runs this to start the site (see tools/mac-service.sh). It takes only the chat key from the factory's
# key file, so simulated players talk through the local models instead of canned lines, then starts the server.
# The key is never printed. Other settings in that file stay out of the site.
cd "$(dirname "$0")/.." || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
F="${CHESS_TWO_KEY_FILE:-$HOME/.config/foreman/env}"
if [ -z "$CHESS_TWO_CHAT_KEY" ] && [ -f "$F" ]; then
  KEY=$( set -a; . "$F" >/dev/null 2>&1; printf '%s' "${CHESS_TWO_CHAT_KEY:-$LITELLM_MASTER_KEY}" )
  [ -n "$KEY" ] && export CHESS_TWO_CHAT_KEY="$KEY"
  unset KEY
fi
# Sign-in settings (Google's keys and so on; HOSTING.md, "Signing in with Google") come from a file outside this folder,
# so they can never be committed. Only these names are taken from it.
S="${CHESS_TWO_SETTINGS:-$HOME/.config/chess-two/env}"
if [ -f "$S" ]; then
  for V in SITE_URL GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET PASSWORD_SIGNUP PHONE_SIGNIN PHONE_KEY PHONE_PREFIXES PHONE_DAILY_LIMIT TWILIO_API_KEY TWILIO_API_SECRET TWILIO_VERIFY_SERVICE; do
    X=$( . "$S" >/dev/null 2>&1; eval "printf '%s' \"\${$V}\"" )
    [ -n "$X" ] && export "$V=$X"
  done
  unset V X
fi
[ -n "$CHESS_TWO_CHAT_KEY" ] && echo "$(date '+%F %T') site starting, chat key loaded" || echo "$(date '+%F %T') site starting, NO chat key (canned chat lines)"
exec "${NODE_BIN:-node}" server/index.js
