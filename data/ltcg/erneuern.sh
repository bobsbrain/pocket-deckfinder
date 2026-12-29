#!/bin/bash
# Rechnet neue Turniere in Eichung, Gegnerfeld, Rangliste und neue Decks ein (etwa zwei Minuten, mit neuen Listen länger).
#   python3 hol_neu.py            neue Turniere laden (vorher einmal roh/rohdaten_c1_c2.tar.xz entpacken)
#   ./erneuern.sh                 alles neu rechnen; W = Zahl der Prozessorkerne
#   cd ../../tool; node build_v2.js; node wirkung.js "$PWD/wirkung.json" 6; node build_v2.js      Tool bauen
set -eo pipefail; cd "$(dirname "$0")"; export OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=2 MODELL=6 SIMD=s910 SEL=sel; SETS="$(node -e "console.log(require('./set_cfg.js').SELTEN_SETS.join(' '))")"; FELD="$(node -e "console.log(require('./set_cfg.js').FILES.feld)")"; LISTEN="$(node -e "console.log(require('./set_cfg.js').FILES.listen)")"; D='{"beam":14,"depth":10,"smp":2,"maxN":1000,"ds":4,"ef":7,"nch":1,"mz":3}'
[ -d st ] && node export.js || echo "ohne Rohdaten: alle.json bleibt, wie sie ist"
SIMS=s910 SDS='[{"mon":0.035,"stage":0.015,"arch":0.05,"rest":0.045,"lw":1.0}]' python3 modell6.py | grep "^gewählt\|^fertig" | cut -c1-260
python3 seltenfit.py schreiben $SETS | tail -1; python3 seltenpkm.py schreiben $SETS | tail -1; python3 duelle.py
python3 bestand.py > /dev/null; python3 zahlen8.py | tail -1 | cut -c1-200; python3 bau.py > /dev/null; python3 zusatz.py > /dev/null; python3 vorwaerts.py | head -1 | cut -c1-240 || true; python3 serien.py alle > /dev/null; node feld.js | grep "decken\|ACHTUNG"; python3 szen7.py heute; node listen.js
[ -f umf_listen_neu.json ] || echo "{}" > umf_listen_neu.json
CFG="$D" LWF=v5d.json SEED=${SEED:-4711} W=${W:-4} SCHON=umf7_listen_plus.json node ../../sim/umfeld.js "$LISTEN" "$FELD" umf_listen_neu.json 8 | tail -1
python3 pool7.py umf7_listen_plus.json umf7_listen.json,umf_feld_d.json,umf_listen_neu.json
python3 rang.py umf7_listen_plus.json umf7_kand2.json > /dev/null; python3 szen7.py 7 | tail -2 | cut -c1-420; python3 rang.py umf7_listen_plus.json umf7_kand2.json > /dev/null; python3 auswahl.py 10 | sed -n 1,12p
