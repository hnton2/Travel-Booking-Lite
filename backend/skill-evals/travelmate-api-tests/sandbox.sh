#!/usr/bin/env bash
# Makes a throwaway copy of backend/ for one eval run.
# Usage: sandbox.sh <dest> <case-name> <with_skill|without_skill|old_skill>
# old_skill takes the skill and test/ from $OLD_REF, to compare a new version with the last one.
set -euo pipefail

DEST=$1 CASE=$2 CONFIG=$3
BACKEND=$(cd "$(dirname "$0")/../.." && pwd)
SKILL=travelmate-api-tests

rm -rf "$DEST" && mkdir -p "$DEST"
# Secrets other than the local key, build output and the evals themselves stay out:
# the agent must not see the graders.
rsync -a "$BACKEND/" "$DEST/" \
  --exclude node_modules --exclude dist --exclude .wrangler --exclude '*.tsbuildinfo' \
  --include .env.example --exclude ".env*" --exclude 'triage/runs' \
  --exclude skill-evals --exclude "/.claude/skills/$SKILL"
ln -s "$BACKEND/node_modules" "$DEST/node_modules"

# Always the local stack, whatever backend/.env points at: e2e tests write and delete rows.
LOCAL_KEY=$(cd "$BACKEND" && npx supabase status -o env 2>/dev/null | sed -nE 's/^SECRET_KEY="?([^"]*)"?$/\1/p')
[ -n "$LOCAL_KEY" ] || { echo "local Supabase is not running: npm run db:start" >&2; exit 1; }
printf "SUPABASE_URL=http://127.0.0.1:54321\nSUPABASE_SECRET_KEY=%s\nCORS_ORIGINS=http://localhost:5173,http://localhost:3001\n" "$LOCAL_KEY" > "$DEST/.env"

if [ "$CONFIG" = with_skill ]; then
  rsync -a "$BACKEND/.claude/skills/$SKILL/" "$DEST/.claude/skills/$SKILL/" --exclude evals
elif [ "$CONFIG" = old_skill ]; then
  : "${OLD_REF:?set OLD_REF to the commit that has the old skill}"
  rm -rf "$DEST/test"
  git -C "$BACKEND/.." archive "$OLD_REF" "backend/.claude/skills/$SKILL" backend/test | tar -x -C "$DEST" --strip-components=1
  rm -rf "$DEST/.claude/skills/$SKILL/evals"
fi

case "$CASE" in
  bookings-spec-from-contract) rm "$DEST/test/bookings.e2e-spec.ts" ;;
  hotels-spec-from-contract) rm "$DEST/test/hotels.e2e-spec.ts" ;;
  endpoint-not-in-contract) ;;
  cancel-bug-mismatch)
    rm "$DEST/test/bookings.e2e-spec.ts"
    # The bug: a second cancel answers 200 instead of 409 BOOKING_ALREADY_CANCELLED.
    perl -0pi -e 's/const booking = await this\.findOne\(id\);\s*throw new AppException\(\s*HttpStatus\.CONFLICT,\s*.BOOKING_ALREADY_CANCELLED.,[^;]*;/return this.findOne(id);/s' \
      "$DEST/src/bookings/bookings.service.ts"
    grep -q 'return this.findOne(id);' "$DEST/src/bookings/bookings.service.ts" || { echo "bug not injected" >&2; exit 1; }
    ;;
  trigger) ;;
  *) echo "unknown case $CASE" >&2; exit 1 ;;
esac

# A baseline commit, so grading can diff what the agent changed.
git -C "$DEST" init -q && git -C "$DEST" add -A && git -C "$DEST" -c user.name=eval -c user.email=eval@example.com commit -qm baseline
