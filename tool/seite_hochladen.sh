#!/bin/bash
# Baut die öffentliche Seite, prüft sie und legt sie auf den Zweig gh-pages. GitHub stellt sie von dort unter https://bobsbrain.github.io/pocket-deckfinder/ bereit.
# Aufruf: tool/seite_hochladen.sh ["Text für den Commit"]
set -e
cd "$(dirname "$0")"; W="$(git rev-parse --show-toplevel)"; Z="$(mktemp -d)/seite"
git -C "$W" fetch -q origin gh-pages:refs/remotes/origin/gh-pages 2>/dev/null || true
if git -C "$W" show-ref -q refs/remotes/origin/gh-pages; then git -C "$W" worktree add -q -f -B gh-pages "$Z" origin/gh-pages; else git -C "$W" worktree add -q -f --orphan -b gh-pages "$Z"; fi
trap 'git -C "$W" worktree remove --force "$Z"' EXIT
node seite_bauen.js "$Z"; node uiseite.js "$Z"
git -C "$Z" add -A
if git -C "$Z" diff --cached --quiet; then echo "Keine Änderung an der Seite"; exit 0; fi
git -C "$Z" commit -q -m "${1:-Seite aktualisiert}" -m "${NACHSATZ:-Gebaut aus $(git -C "$W" rev-parse --short HEAD)}"
for i in 1 2 3 4; do git -C "$Z" push -u origin gh-pages && exit 0; sleep $((2**i)); done; exit 1
