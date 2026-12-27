#!/bin/bash
WURZEL="$(cd "$(dirname "$0")/.." && pwd)"
# nach Runde 10: zwei Netze lernen (H 64 und H 128), vergleichen, Übereinstimmung mit echten C1-Partien messen
cd "$WURZEL"/sim; D=../data/t5; until grep -q "PARTIEN FERTIG" ../data/runde10.log; do sleep 3; done
export XLA_FLAGS="--xla_cpu_multi_thread_eigen=true intra_op_parallelism_threads=2"; A=$D/c,$D/d,$D/e,$D/f,$D/g,$D/h,$D/i,$D/j
lern(){ (TY=A taskset -c 0,1 python3 train4.py $A $D/$1 $2 $3 $4 $5 $6 & TY=B taskset -c 2,3 python3 train4.py $A $D/$1 $2 $3 $4 $5 $6 & wait); node -e "const fs=require('fs'),p='$D/$1',o='../data/$1.json';fs.writeFileSync(o,JSON.stringify({v:4,A:JSON.parse(fs.readFileSync(p+'.A')),B:JSON.parse(fs.readFileSync(p+'.B'))}));console.log(o)"; }
lern v5c 64 32 8 12 10; echo "NETZ v5c FERTIG $(date -u +%T)"
lern v5d 128 48 12 24 10; echo "NETZ v5d FERTIG $(date -u +%T)"
node netzguete.js $D/e,$D/f ../data/v5b.json,../data/v5c.json,../data/v5d.json 2>&1 | tail -8
node ab3.js '{"nch":1,"net":"v5b.json"}' '{"nch":1,"net":"v5c.json"}' 60
node ab3.js '{"nch":1,"net":"v5c.json"}' '{"nch":1,"net":"v5d.json"}' 60
cd ../data/ltcg; B='{"beam":8,"depth":10,"smp":2,"maxN":500,"ds":4,"ef":7,"nch":1}'
for n in v5c v5d; do mkdir -p s10$n; CFG=$B LWF=$n.json node ../../sim/simpaare.js s8/C1_kn.json s8/C1_paare720.json s10$n/C1_sim.json | tail -1; done
python3 vgl8.py C1:s8/C1_sim.json,s9a/C1_sim.json,s9/C1_sim.json,s10v5c/C1_sim.json,s10v5d/C1_sim.json | grep "^C1"
echo "RUNDE10B FERTIG $(date -u +%T)"
