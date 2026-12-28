#!/bin/bash
WURZEL="$(cd "$(dirname "$0")/.." && pwd)"
# Alle Prüfungen der Seite. Hält meine eigene Hintergrundsuche (PID in $1, optional) an, solange die Browsertests laufen, und setzt sie danach fort.
cd "$WURZEL"/tool; L=tlog; P=$1
for f in $L/*.log; do [ -e "$f" ] && : > "$f"; done
[ -n "$P" ] && kill -STOP $P 2>/dev/null
lauf(){ n=$1; shift; timeout 280 "$@" > $L/$n.log 2>&1; echo $? > $L/$n.code; }
# Runde 1: kurze Tests ohne Simulation nebeneinander
lauf uidecks node uidecks.js & lauf qrtest node qrtest.js & lauf qrtest2 node qrtest2.js & lauf textpruef python3 textpruef.py & lauf werte python3 werte_check.py & lauf habtest node habtest.js 4 & lauf pooltest node pooltest.js & wait
lauf uijump node uijump.js & lauf uikonst node uikonst.js & lauf uinz node uinz.js & lauf uiimport node uiimport.js & lauf uikonter node uikonter.js & lauf uirocket node uirocket.js & lauf uikarten node uikarten.js & lauf uilog node uilog.js & lauf uiturnier node uiturnier.js & lauf uikraft node uikraft.js & lauf uineu node uineu.js & lauf uistart node uistart.js & lauf uigegner node uigegner.js 15 & lauf uiteilen node uiteilen.js & lauf uibooster node uibooster.js & lauf uisammlung node uisammlung.js & lauf uiaufstieg node uiaufstieg.js & lauf uilimit node uilimit.js & wait
# Runde 2: Tests mit Simulation
lauf uibuild node uibuild.js & lauf uifind node uifind.js & lauf uihab node uihab.js & wait
lauf uimix node uimix.js & wait
lauf uilimfind node uilimfind.js & wait
lauf uiueblich node uiueblich.js entei-charizard hydreigon-mega-absol $UEB & lauf check python3 check_eich6.py & wait
lauf uifilm node uifilm.js & lauf uifilm2 node uifilm2.js & lauf filmtest node filmtest.js 40 & wait
lauf uispiel node uispiel.js 2 & lauf uiserie node uiserie.js & lauf spielzufall node spieltest.js 80 zufall 40 & lauf spieltipp node spieltest.js 60 tipp 20 & wait
lauf ausw node auswtest.js 24 & lauf ausw2 node auswtest.js 24 .15 2 & wait
# Runde 3: jeder Vorschlag im Finder läuft an
for i in 0 1; do lauf uipairs$i node uipairs.js $i 2 & done; wait
[ -n "$P" ] && kill -CONT $P 2>/dev/null
for f in uidecks qrtest qrtest2 textpruef werte habtest pooltest uihab uimix uikarten uilog uiturnier uikraft uineu uistart uigegner uiteilen uibooster uisammlung uiaufstieg uilimit uilimfind uijump uikonst uinz uiimport uikonter uirocket uibuild uifind uiueblich check uifilm uifilm2 filmtest uispiel uiserie spielzufall spieltipp ausw ausw2; do echo "== $f (Code $(cat $L/$f.code)): $(tail -n ${Z:-2} $L/$f.log | cut -c1-400 | tr '\n' ' ')"; done
echo "== uipairs: $(cat $L/uipairs?.log | grep -c läuft) Kerne laufen an, auffällig: $(cat $L/uipairs?.log | grep -v läuft | cut -c1-160 | tr '\n' ';')"
echo "== Texte: $(grep "^??" $L/textpruef.log | tr '\n' ';')"
echo "TESTS FERTIG $(date -u +%T)"
