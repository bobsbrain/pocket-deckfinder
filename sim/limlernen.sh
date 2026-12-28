#!/bin/bash
# KI für einen eingeschränkten Kartenpool nachtrainieren: Selbstspiel mit den Übungsdecks, danach lernen, vom Netz v5d aus.
#   ./limlernen.sh <Übungsdecks.json aus uebungsdecks.py> <Name des neuen Netzes, z. B. v5l> [Sekunden je Durchgang, 400] [Durchgänge, 2] [Epochen, 8] [Startnetz, v5d]
# Braucht numpy und jax (PYTHONPATH). Partien landen in data/t_<Name>/ und werden von Git nicht erfasst.
WURZEL="$(cd "$(dirname "$0")/.." && pwd)"; UEB="$(realpath "$1")"; NAME="$2"; SEK="${3:-400}"; DUR="${4:-2}"; EP="${5:-8}"; ST="${6:-v5d}"; cd "$WURZEL/sim"; D=../data/t_$NAME; mkdir -p $D; A=""
for z in $(seq 1 $DUR); do NB=0.15 EPS=0.1 DS=4 LAM=0.85 STYP=0.25 LISTEN="$UEB" node gen10.js $SEK $D/r$z ../data/$ST.json; A="$A,$D/r$z"; done; A="${A#,}"; echo "PARTIEN FERTIG $(date -u +%T)"
export XLA_FLAGS="--xla_cpu_multi_thread_eigen=true intra_op_parallelism_threads=2"; export LR="${LR:-1e-3}"
(TY=A taskset -c 0,1 python3 train5.py $A $D/$NAME 128 48 12 24 $EP ../data/$ST.json & TY=B taskset -c 2,3 python3 train5.py $A $D/$NAME 128 48 12 24 $EP ../data/$ST.json & wait)
node -e "const fs=require('fs'),p='$D/$NAME',o='../data/$NAME.json';fs.writeFileSync(o,JSON.stringify({v:4,A:JSON.parse(fs.readFileSync(p+'.A')),B:JSON.parse(fs.readFileSync(p+'.B'))}));console.log(o)"
node netzguete.js "$A" ../data/$ST.json ../data/$NAME.json; echo "LERNEN FERTIG $(date -u +%T)"
