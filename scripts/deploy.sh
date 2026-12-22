#!/usr/bin/env bash
# Publish: smoke, then push main. GitHub Pages builds VeigaPunk.github.io from main (legacy
# branch build, no Actions deploy). Re-running with nothing new is a no-op.
set -euo pipefail
cd "$(dirname "$0")/.."
branch="$(git rev-parse --abbrev-ref HEAD)"
if [[ "$branch" != "main" ]]; then
  echo "Refusing deploy from branch '$branch' (need main)." >&2
  exit 1
fi
if [[ -n "$(git status --porcelain)" ]]; then
  echo "Refusing deploy: uncommitted changes would be smoke-tested but not published." >&2
  exit 1
fi
./scripts/smoke.sh

# origin is the live repo in a plain clone; older clones also carry it as pages-user.
live=0
for remote in origin pages-user; do
  url=$(git remote get-url --push "$remote" 2>/dev/null) || continue
  git push "$remote" main
  echo "OK  $remote/main == $(git rev-parse --short HEAD)"
  shopt -s nocasematch
  [[ "$url" =~ VeigaPunk\.github\.io(\.git)?/?$ ]] && live=1
  shopt -u nocasematch
done
if [[ "$live" -eq 0 ]]; then
  echo "Live repo not pushed; add: git remote add pages-user git@github.com:VeigaPunk/VeigaPunk.github.io.git" >&2
  exit 1
fi
echo "Pushed. Once Pages has built, verify with: SMOKE_LIVE=1 ./scripts/smoke.sh"
