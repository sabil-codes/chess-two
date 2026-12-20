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
[ -n "$CHESS_TWO_CHAT_KEY" ] && echo "$(date '+%F %T') site starting, chat key loaded" || echo "$(date '+%F %T') site starting, NO chat key (canned chat lines)"
exec "${NODE_BIN:-node}" server/index.js
