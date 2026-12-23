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
chmod 700 data data/backups 2>/dev/null   # accounts live in here: nobody else on this Mac may read it
LOG="$DIR/data/deploy.log"
TS=$(date +%Y%m%d-%H%M%S)
echo "==== deploy $TS ${1:-(current branch)}" >> "$LOG"
say(){ echo "$*"; echo "$*" >> "$LOG"; }
die(){ say "DEPLOY STOPPED: $*"; say "The running site was not touched. Details: data/deploy.log"; exit 1; }

CUR=${DEPLOY_CUR-$(git symbolic-ref -q --short HEAD || true)}
PREV=${DEPLOY_PREV:-$(git rev-parse HEAD)} || die "this folder is not a git checkout"
BRANCH="${1:-$CUR}"
[ -n "$BRANCH" ] || die "no branch given and none checked out"
case "$BRANCH" in -*|*..*|*' '*) die "bad branch name: $BRANCH";; esac

# 1. back up the database (skipped when this script restarted itself after an update, see step 3)
# (sqlite's own backup is safe while the site runs)
if [ -z "$DEPLOY_REEXEC" ]; then
DB=data/chess-two.db
if [ -f "$DB" ]; then
  B="data/backups/chess-two-$TS.db"
  sqlite3 "$DB" ".backup '$B'" >> "$LOG" 2>&1 || die "database backup failed"
  [ -s "$B" ] || die "database backup is empty"
  chmod 600 "$B"
  say "Backup: $B ($(du -h "$B" | cut -f1 | tr -d ' '))"
else
  say "Backup: no database yet, nothing to back up"
fi
fi

# 2. the folder must have no edits to tracked files (data/ is not tracked)
DIRTY=$(git status --porcelain --untracked-files=no)
[ -z "$DIRTY" ] || die "these files have uncommitted edits, commit or stash them first:
$DIRTY"

# 3. fetch and fast-forward (a branch that exists only on this Mac, e.g. a factory release, is used as it is)
ONGH=1; git fetch -q origin "$BRANCH" >> "$LOG" 2>&1 || ONGH=0
if [ $ONGH = 0 ]; then git show-ref -q --verify "refs/heads/$BRANCH" || die "could not fetch $BRANCH from GitHub"; say "Note: $BRANCH is not on GitHub, using this Mac's copy"; fi
back(){
  if [ -n "$CUR" ]; then git checkout -q "$CUR" >> "$LOG" 2>&1; git merge -q --ff-only "$PREV" >> "$LOG" 2>&1
    [ "$(git rev-parse HEAD)" = "$PREV" ] || git checkout -q -B "$CUR" "$PREV" >> "$LOG" 2>&1
  else git checkout -q --detach "$PREV" >> "$LOG" 2>&1; fi
  npm install --no-audit --no-fund >> "$LOG" 2>&1
}
if git show-ref -q --verify "refs/heads/$BRANCH"; then
  git checkout -q "$BRANCH" >> "$LOG" 2>&1 || die "could not switch to $BRANCH (see data/deploy.log)"
  if [ $ONGH = 1 ]; then git merge -q --ff-only "origin/$BRANCH" >> "$LOG" 2>&1 || { back; die "$BRANCH on this Mac and on GitHub have both moved on, so it can't fast-forward; merge them by hand"; }; fi
else
  git checkout -q -b "$BRANCH" --track "origin/$BRANCH" >> "$LOG" 2>&1 || die "could not check out $BRANCH (see data/deploy.log)"
fi
# a release made on this Mac (foreman release --deploy) hands over its merged commit
if [ -n "$DEPLOY_COMMIT" ]; then git merge -q --ff-only "$DEPLOY_COMMIT" >> "$LOG" 2>&1 || { back; die "could not move $BRANCH to $DEPLOY_COMMIT"; }; fi
# this script may itself have changed: run the new copy from here (the shell reads a script as it goes)
if [ -z "$DEPLOY_REEXEC" ] && ! git diff --quiet "$PREV" HEAD -- tools/deploy.sh tools/mac-service.sh; then
  DEPLOY_REEXEC=1 DEPLOY_PREV="$PREV" DEPLOY_CUR="$CUR" DEPLOY_COMMIT= exec sh tools/deploy.sh "$BRANCH"
fi
NEW=$(git rev-parse --short HEAD)
say "Code: $BRANCH at $NEW ($(git log -1 --format=%s | cut -c1-70))"

# 4. install and test
npm install --no-audit --no-fund >> "$LOG" 2>&1 || { back; die "npm install failed"; }
say "Tests: running (takes a few minutes)..."
TLOG=data/deploy-tests.log
npm test > "$TLOG" 2>&1; RC=$?
cat "$TLOG" >> "$LOG"
# node --test prints "# pass N" (TAP) or "ℹ pass N" (the spec reporter, the default on newer Node): count both
PASS=$(grep -Eo '^(# |ℹ )pass [0-9]+' "$TLOG" | awk '{s+=$NF} END{print s+0}')
FAIL=$(grep -Eo '^(# |ℹ )fail [0-9]+' "$TLOG" | awk '{s+=$NF} END{print s+0}')
BFAIL=$(grep -c '^FAIL' "$TLOG")   # failed browser and engine checks (tools/check.mjs prints FAIL lines)
if [ $RC -ne 0 ]; then
  grep -E '^not ok|^✖|^FAIL|^(# |ℹ )fail' "$TLOG" | tail -8
  back; die "tests failed ($FAIL failing unit tests, $BFAIL failing browser checks), went back to $(git rev-parse --short HEAD)"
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
