#!/bin/bash
# Bewertet alle neuen Decks und Comebacks mit der aktuellen Eichung und dem aktuellen Gegnerfeld neu (keine neuen Simulationen) und wählt nach wahl7.json aus -> gem.json, best7–10.json, best12.json und best14.json, neu2.json, tipp_modern.json
set -eo pipefail; cd "$(dirname "$0")"; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MODELL=6 SIMD=s910
KERNE=gem7/kerne_plus.json TOP=45 python3 gem7.py gem7/umf_pool.json > /dev/null; DIR_=loh KERNE=loh/kerne.json python3 gem7.py loh/umf.json > /dev/null
python3 pool7.py gross/umf_pool.json gross/umf.json,umf11b_d.json,umf12_d.json umf11b_b.json,umf12_b.json > /dev/null # alle Läufe beider KIs für diese Listen zusammenlegen
DIR_=gross KERNE=gross/kerne.json python3 gem7.py gross/umf_pool.json > /dev/null # früher sehr häufige Decks (über 420 Listen), die kernsim.py sonst überspringt
python3 - <<'PY'
import json
a=json.load(open('gem7/gem.json')); b=[o for o in json.load(open('loh/gem.json')) if o['k']=='Kern: Castform Sunny Form + Heatmor + Mega Blaziken ex']+json.load(open('gross/gem.json')); json.dump(a+b,open('gem.json','w')); print('gem.json:',len(a),'+',len(b),'Einträge')
PY
python3 tipp_real.py > /dev/null
python3 mutau.py # Mittel und Streuung der neuen Decks unter der aktuellen Eichung
G=gem7/umf_plus.json,umf7_neu.json,umf_gem2.json
python3 bewertung.py kand_best.json $G,umf_best_d.json umf7_neu_b.json,umf_best_b.json best7.json > /dev/null
python3 bewertung.py kand8.json $G,umf_best_d.json,umf8_d.json umf7_neu_b.json,umf_best_b.json,umf8_b.json best8.json > /dev/null
python3 bewertung.py kand9.json $G,umf_best_d.json,umf8_d.json,umf9_d.json umf7_neu_b.json,umf_best_b.json,umf8_b.json,umf9_b.json best9.json > /dev/null
python3 bewertung.py kand10.json umf10_d.json umf10_b.json best10.json > /dev/null
python3 bewertung.py kand12.json umf12_d.json umf12_b.json best12.json > /dev/null # Endlauf mit frischen Zufallszahlen, nicht für die Auswahl benutzt
python3 bewertung.py kand14.json $G,umf_best_d.json,umf8_d.json,umf9_d.json,umf11c_d.json,umf12_d.json,umf14_d.json umf7_neu_b.json,umf_best_b.json,umf8_b.json,umf9_b.json,umf11c_b.json,umf12_b.json,umf14_b.json best14.json > /dev/null # neun Fassungen um Hoopa und Mega Absol, alle Läufe zusammen
QUELLE=${QUELLE:-best14.json,best12.json,best10.json,best9.json,best8.json,best7.json} python3 endauswahl.py
