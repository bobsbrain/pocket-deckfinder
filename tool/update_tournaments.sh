#!/bin/bash
# Automatischer Durchlauf für neue Turnierdaten:
#   1. Rohdaten entpacken, hol_neu.py ausführen, Archiv aktualisieren
#   2. erneuern.sh (+ ggf. neue_gegner.sh und erneuern.sh), bewerten.sh
#   3. analyse_echt.py (Decks der Seite #analyse gegen das heutige Feld), build_v2.js, start.js, wirkung.js, build_v2.js
#   4. werte_check.py, textpruef.py, kurztest.sh (+ optional seite_bauen.js & uiseite.js)
#
# Optionen:
#   --fetch-only          Nur hol_neu.py ausführen und NEW_COUNT=<n> ausgeben
#   --skip-fetch          hol_neu.py überspringen (z. B. nach vorherigem --fetch-only)
#   --build-site <ordner> Öffentliche Seite in <ordner> bauen und mit uiseite.js prüfen
#   --fallback-out <json> JSON-Datei für automatisch erzeugte Fallback-Decktexte
set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
LTCG="$ROOT/data/ltcg"
TOOL="$ROOT/tool"

FETCH_ONLY=0
SKIP_FETCH=0
BUILD_SITE=""
FALLBACK_OUT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --fetch-only) FETCH_ONLY=1; shift ;;
    --skip-fetch) SKIP_FETCH=1; shift ;;
    --build-site) BUILD_SITE="$2"; shift 2 ;;
    --fallback-out) FALLBACK_OUT="$2"; shift 2 ;;
    *) echo "Unbekannte Option: $1" >&2; exit 2 ;;
  esac
done

export W="${W:-4}"
ROH_ARCHIV="$(node -e "console.log(require('$LTCG/set_cfg.js').FILES.roh_archiv)")"

cd "$LTCG"
if [ -f "$ROH_ARCHIV" ] && { [ ! -d st ] || [ ! -d pa ]; }; then
  echo "Entpacke $ROH_ARCHIV..."
  tar -xJf "$ROH_ARCHIV"
fi

NEW_COUNT=0
if [ "$SKIP_FETCH" -eq 0 ]; then
  BEFORE=$(node -e "console.log(JSON.parse(require('fs').readFileSync('tournaments.json','utf8')).length)")
  python3 hol_neu.py
  AFTER=$(node -e "console.log(JSON.parse(require('fs').readFileSync('tournaments.json','utf8')).length)")
  NEW_COUNT=$((AFTER - BEFORE))
  echo "NEW_COUNT=$NEW_COUNT"
  if [ "$FETCH_ONLY" -eq 1 ]; then
    exit 0
  fi
  if [ "$NEW_COUNT" -le 0 ] && [ "${FORCE:-0}" != "1" ]; then
    echo "Keine neuen Turniere."
    exit 0
  fi
fi

if [ -d st ] && [ -d pa ]; then
  echo "Aktualisiere $ROH_ARCHIV..."
  mkdir -p "$(dirname "$ROH_ARCHIV")"
  tar -cJf "${ROH_ARCHIV}.tmp" st pa
  mv "${ROH_ARCHIV}.tmp" "$ROH_ARCHIV"
fi

TMP_LOG=$(mktemp)
trap 'rm -f "$TMP_LOG"' EXIT

echo "Starte erneuern.sh..."
./erneuern.sh 2>&1 | tee "$TMP_LOG"

NEED_GEGNER=0
if grep -q "ACHTUNG, das Feld hat sich geändert" "$TMP_LOG"; then
  NEED_GEGNER=1
elif ! bash neue_gegner.sh zahl | tail -n 1 | grep -q "^0 Partien "; then
  NEED_GEGNER=1
fi

if [ "$NEED_GEGNER" -eq 1 ]; then
  echo "Gegnerfeld geändert oder Partien fehlen -> starte neue_gegner.sh..."
  ./neue_gegner.sh
  echo "Starte erneuern.sh erneut..."
  ./erneuern.sh
fi

echo "Starte bewerten.sh..."
./bewerten.sh

echo "Prüfe die Decks der Analyse-Seite gegen das echte Turnierfeld..."
python3 analyse_echt.py

cd "$TOOL"
FALLBACK_OUT="$FALLBACK_OUT" node build_v2.js
W="$W" node ../sim/start.js "$TOOL/start.json" 4000
W="$W" node wirkung.js "$TOOL/wirkung.json" 6
FALLBACK_OUT="$FALLBACK_OUT" node build_v2.js

echo "Prüfe Werte, Texte und Basistests..."
python3 werte_check.py
python3 textpruef.py
bash kurztest.sh

if [ -n "$BUILD_SITE" ]; then
  echo "Baue und prüfe öffentliche Seite in $BUILD_SITE..."
  node seite_bauen.js "$BUILD_SITE"
  node uiseite.js "$BUILD_SITE"
fi

echo "Turnier-Update erfolgreich abgeschlossen."
