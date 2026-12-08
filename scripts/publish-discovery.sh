#!/usr/bin/env bash
# Run from a disposable, clean Actions checkout. Regenerate on the latest
# default branch if a human or another workflow advances it before we push.
set -euo pipefail

branch=${DISCOVERY_BRANCH:?Set DISCOVERY_BRANCH to the default branch}
git check-ref-format --branch "$branch" >/dev/null
test -z "$(git status --porcelain)" || {
  echo "Discovery publishing requires a clean checkout." >&2
  exit 1
}
ref="refs/heads/$branch"
fetch_tip() { git fetch --no-tags origin "$ref"; }

git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'

fetch_tip
for attempt in 1 2 3; do
  base=$(git rev-parse FETCH_HEAD)
  git checkout --detach "$base"
  node scripts/discover.mjs
  git add -- discovery/
  if git diff --cached --quiet; then
    echo "No new candidates."
    exit 0
  fi
  git commit -m 'chore: update daily discovery report'
  candidate=$(git rev-parse HEAD)
  # Never force-push; unattended discovery must not overwrite any ref update.
  if git push origin "HEAD:$ref"; then
    exit 0
  fi
  fetch_tip
  tip=$(git rev-parse FETCH_HEAD)
  if git merge-base --is-ancestor "$candidate" "$tip"; then
    echo "The discovery commit is already on the default branch."
    exit 0
  fi
  if [[ "$base" == "$tip" ]] || ! git merge-base --is-ancestor "$base" "$tip"; then
    echo "Push failed without a forward update to the default branch." >&2
    exit 1
  fi
  echo "Default branch advanced during discovery (attempt $attempt/3)."
done

echo 'Could not publish discovery after three concurrent updates.' >&2
exit 1
