#!/bin/bash
# Meldet feld.js in erneuern.sh „das Feld hat sich geändert“, fehlen den Ergebnisdateien die Partien gegen die neuen Gegner. Dieses Skript spielt genau die nach, für jede Datei, die bewerten.sh braucht,
# und lässt die Listen des Feldes selbst mit 80 Partien je Paarung gegeneinander antreten. Bei zwei neuen Gegnern dauert das etwa eine Viertelstunde. Danach ./erneuern.sh und ./bewerten.sh.
#   ./neue_gegner.sh zahl    nur zählen, was fehlt
set -eo pipefail; cd "$(dirname "$0")"; export W=${W:-4}; FELD="$(node -e "console.log(require('./set_cfg.js').FILES.feld)")"
node nachspielen.js "${1:-los}" umf12_d.json umf12_b.json umf14_d.json umf14_b.json gem7/umf_pool.json gross/umf.json umf11b_d.json umf11b_b.json loh/umf.json gem7/umf_plus.json umf7_neu.json umf7_neu_b.json umf_gem2.json umf_best_d.json umf_best_b.json umf8_d.json umf8_b.json umf9_d.json umf9_b.json umf10_d.json umf10_b.json umf11c_d.json umf11c_b.json umf7_kand2.json
[ "$1" = zahl ] || CFG='{"beam":14,"depth":10,"smp":2,"maxN":1000,"ds":4,"ef":7,"nch":1,"mz":3}' LWF=v5d.json SEED=${SEED:-7200} node ../../sim/umfeld.js "$FELD" "$FELD" umf_feld_d.json 80 | tail -1
