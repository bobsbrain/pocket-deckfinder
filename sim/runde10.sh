#!/bin/bash
WURZEL="$(cd "$(dirname "$0")/.." && pwd)"
# Runde 10: Selbstspiel mit v5b und wechselnden Spielstilen (4 x 480 s), dann neue Netze v5c (H 64) und v5d (H 128) aus allen Daten
cd "$WURZEL"/sim; D=../data/t5
for x in g h i j; do NB=0.15 EPS=0.1 DS=4 LAM=0.85 STYP=0.4 node gen10.js 480 $D/$x ../data/v5b.json; done
echo "PARTIEN FERTIG $(date -u +%T)"
