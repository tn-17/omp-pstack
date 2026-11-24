#!/usr/bin/env bash
# Pulls the latest pstack from cursor/plugins into the upstream branch, merges it
# into main, and rebuilds and relinks the OMP tree.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CACHE="${PSTACK_UPSTREAM_CACHE:-$HOME/.cache/omp-pstack/cursor-plugins}"

if [ -n "$(git -C "$ROOT" status --porcelain)" ]; then
  echo "omp-pstack has uncommitted changes; commit or stash first" >&2
  exit 1
fi
if [ "$(git -C "$ROOT" branch --show-current)" != "main" ]; then
  echo "check out main first" >&2
  exit 1
fi

if [ -d "$CACHE/.git" ]; then
  git -C "$CACHE" fetch -q origin main && git -C "$CACHE" reset -q --hard origin/main
else
  mkdir -p "$(dirname "$CACHE")" && git clone -q https://github.com/cursor/plugins "$CACHE"
fi

SPLIT="$(git -C "$CACHE" subtree split -q --prefix=pstack)"
git -C "$ROOT" fetch -q "$CACHE" "$SPLIT"
if ! git -C "$ROOT" merge-base --is-ancestor upstream FETCH_HEAD; then
  echo "upstream history diverged; inspect manually" >&2
  exit 1
fi
git -C "$ROOT" update-ref refs/heads/upstream FETCH_HEAD

git -C "$ROOT" merge --no-edit upstream
node "$ROOT/omp/build.mjs" --link

echo "pstack $(jq -r .version "$ROOT/plugin.json") installed"
