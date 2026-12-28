#!/bin/bash
# Limitierter Kampf, breite Suche in einem Rutsch (etwa 50 Minuten): Listen der erwarteten neuen Gegner abstimmen, Feld bauen, Kombinationen suchen.
#   ./limkette.sh [Netz, v5m.json]   Zwischenstände in data/t_lim/ (nicht in Git): listen.json, such.json (Funde), keys.json (alle gespielten Kombinationen), topf.json (Übungsdecks)
#   KURZ=1 rechnet nur eine winzige Probe in data/t_lim/probe/, ohne neue.json und feld.json anzufassen
WURZEL="$(cd "$(dirname "$0")/.." && pwd)"; L="$WURZEL/data/ltcg/lim"; T="$WURZEL/data/t_lim"; export LWF="${1:-v5m.json}" W="${W:-4}"; cd "$WURZEL/sim"
export EPC='{"beam":8,"depth":10,"smp":2,"maxN":500,"ds":4,"ef":7,"nch":1,"mz":3}'
if [ -n "$KURZ" ]; then T="$T/probe"; mkdir -p "$T"; SEED=41 RO='{"rounds":1,"lists":4,"per":4,"finals":1,"p1":2,"p2":2}' node limlisten.js $L/pool.json $L/feld_start.json $L/kerne_neu.json $T/listen.json 0 1 || exit 1
  SEED=1 N0=60 R=1 N=30 G=1 END=10x4 KEYS=$T/keys.json TOPF=$T/topf.json node limsuche.js $L/pool.json $L/feld_start.json $T/such.json || exit 1; echo "PROBE FERTIG"; exit 0; fi
mkdir -p "$T"; SEED=41 RO='{"rounds":3,"lists":30,"per":16,"finals":4,"p1":8,"p2":16}' node limlisten.js $L/pool.json $L/feld_start.json $L/kerne_neu.json $T/listen.json || { echo "Abbruch Listen"; exit 1; }
python3 $L/neue_bau.py $T/listen.json || { echo "Abbruch neue.json"; exit 1; }
python3 $L/feldbau.py $L/neue.json || { echo "Abbruch Feld"; exit 1; }
SEED="${SEED:-8102}" N0=9000 R=4 N=2500 G=4 END=600x24,150x96 KEYS=$T/keys.json TOPF=$T/topf.json node limsuche.js $L/pool.json $L/feld.json $T/such.json || { echo "Abbruch Suche"; exit 1; }
echo "KETTE FERTIG $(date -u +%T)"
