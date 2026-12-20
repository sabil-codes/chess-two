#!/bin/sh
# One command to put a branch on the live site on this Mac:
#   sh tools/deploy.sh BRANCH          e.g. sh tools/deploy.sh claude/v4.1-release
#   sh tools/deploy.sh                 redeploy the branch that is checked out now (pulls its newest commits)
# Steps: back up the database, check the folder is clean, fetch and fast-forward to origin/BRANCH, npm install,
# npm test (the full run, no short timeout). If anything fails it goes back to the code it had and leaves the
# running site alone. If the tests pass it restarts the site service (installing it the first time, see
# tools/mac-service.sh), makes sure the public link runs, and checks both answer.
# Full output goes to data/deploy.log; the screen gets a short summary. No secrets are printed.
cd "$(dirname "$0")/.." || exit 1
DIR="$(pwd)"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
mkdir -p data/backups
LOG="$DIR/data/deploy.log"
TS=$(date +%Y%m%d-%H%M%S)
echo "==== deploy $TS ${1:-(current branch)}" >> "$LOG"
say(){ echo "$*"; echo "$*" >> "$LOG"; }
die(){ say "DEPLOY STOPPED: $*"; say "The running site was not touched. Details: data/deploy.log"; exit 1; }

CUR=$(git symbolic-ref -q --short HEAD || true)
PREV=$(git rev-parse HEAD) || die "this folder is not a git checkout"
BRANCH="${1:-$CUR}"
[ -n "$BRANCH" ] || die "no branch given and none checked out"
case "$BRANCH" in -*|*..*|*' '*) die "bad branch name: $BRANCH";; esac

# 1. back up the database (sqlite's own backup is safe while the site runs)
DB=data/chess-two.db
if [ -f "$DB" ]; then
  B="data/backups/chess-two-$TS.db"
  sqlite3 "$DB" ".backup '$B'" >> "$LOG" 2>&1 || die "database backup failed"
  [ -s "$B" ] || die "database backup is empty"
  say "Backup: $B ($(du -h "$B" | cut -f1 | tr -d ' '))"
else
  say "Backup: no database yet, nothing to back up"
fi

# 2. the folder must have no edits to tracked files (data/ is not tracked)
DIRTY=$(git status --porcelain --untracked-files=no)
[ -z "$DIRTY" ] || die "these files have uncommitted edits, commit or stash them first:
$DIRTY"

# 3. fetch and fast-forward
git fetch -q origin "$BRANCH" >> "$LOG" 2>&1 || die "could not fetch $BRANCH from GitHub"
back(){
  if [ -n "$CUR" ]; then git checkout -q "$CUR" >> "$LOG" 2>&1; git merge -q --ff-only "$PREV" >> "$LOG" 2>&1
    [ "$(git rev-parse HEAD)" = "$PREV" ] || git checkout -q -B "$CUR" "$PREV" >> "$LOG" 2>&1
  else git checkout -q --detach "$PREV" >> "$LOG" 2>&1; fi
  npm install --no-audit --no-fund >> "$LOG" 2>&1
}
if git show-ref -q --verify "refs/heads/$BRANCH"; then
  git checkout -q "$BRANCH" >> "$LOG" 2>&1 || die "could not switch to $BRANCH (see data/deploy.log)"
  git merge -q --ff-only "origin/$BRANCH" >> "$LOG" 2>&1 || { back; die "$BRANCH on this Mac has commits GitHub doesn't, so it can't fast-forward"; }
else
  git checkout -q -b "$BRANCH" --track "origin/$BRANCH" >> "$LOG" 2>&1 || die "could not check out $BRANCH (see data/deploy.log)"
fi
NEW=$(git rev-parse --short HEAD)
say "Code: $BRANCH at $NEW ($(git log -1 --format=%s | cut -c1-70))"

# 4. install and test
npm install --no-audit --no-fund >> "$LOG" 2>&1 || { back; die "npm install failed"; }
say "Tests: running (takes a few minutes)..."
TLOG=data/deploy-tests.log
npm test > "$TLOG" 2>&1; RC=$?
cat "$TLOG" >> "$LOG"
PASS=$(grep -Eo '^# pass [0-9]+' "$TLOG" | awk '{s+=$3} END{print s+0}')
FAIL=$(grep -Eo '^# fail [0-9]+' "$TLOG" | awk '{s+=$3} END{print s+0}')
if [ $RC -ne 0 ]; then
  grep -E '^not ok|^FAIL|^# fail' "$TLOG" | tail -8
  back; die "tests failed ($FAIL failing tests counted), went back to $(git rev-parse --short HEAD)"
fi
say "Tests: all passed ($PASS unit tests, browser checks $(grep -q 'WARN: no Chrome' "$TLOG" && echo SKIPPED-no-Chrome || echo ok))"

# 5. restart the site and make sure the public link runs
if launchctl print "gui/$(id -u)/com.chesstwo.site" >/dev/null 2>&1 && \
   launchctl print "gui/$(id -u)/com.chesstwo.site" | grep -q site-run.sh; then
  STEP=restart
else
  STEP=install
fi
sh tools/mac-service.sh $STEP > data/deploy-service.log 2>&1 < /dev/null; RC=$?
cat data/deploy-service.log; cat data/deploy-service.log >> "$LOG"
[ $RC -eq 0 ] || { say "DEPLOY PROBLEM: the new code is checked out and tested, but the site or link did not answer. See data/server.log and data/tunnel.log"; exit 1; }
say "DEPLOY DONE: $BRANCH at $NEW is live."
