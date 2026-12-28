#!/bin/bash
# Schnelle Prüfung ohne Browser: Karteneffekte, QR-Codes, Werte und Texte der Decks, Finder, Selbstspiel. Ergebnis 0 = alles in Ordnung
cd "$(dirname "$0")"; F=0; T=$(mktemp -d)
lauf(){ n=$1; shift; ( "$@" > "$T/$n" 2>&1; echo $? > "$T/$n.code" ) & }
lauf effekt_neu node ../sim/effekt_neu_test.js; lauf effekt_meta node ../sim/effekt_meta_test.js; lauf effekt_c2 node ../sim/effekt_c2_test.js; lauf effekt_lim node ../sim/effekt_lim_test.js; lauf qrcodes node qrtest.js; wait
lauf qrformen node qrtest2.js; lauf angebot node pooltest.js; lauf werte python3 werte_check.py; lauf finder node habtest.js 2; lauf selbstspiel node spieltest.js 20 zufall 5; wait
for n in effekt_neu effekt_meta effekt_c2 effekt_lim qrcodes qrformen angebot werte finder selbstspiel; do c=$(cat "$T/$n.code"); z=$(tail -n 1 "$T/$n" | cut -c1-160); [ "$c" = 0 ] || F=1; case "$n $z" in effekt_*"falsch 0"*|effekt_*", 0 falsch"*) ;; effekt_*) F=1;; esac; echo "$n (Code $c): $z"; done
rm -r "$T"; [ $F = 0 ] && echo "Alles in Ordnung" || echo "FEHLER, siehe oben"; exit $F
