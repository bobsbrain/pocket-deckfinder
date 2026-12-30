# Pocket Deckfinder

Findet starke Decks für Pokémon-Sammelkartenspiel-Pocket und erzeugt auf Knopfdruck den QR-Code fürs Spiel. Dahinter stecken ein eigener Kampfsimulator mit KI und die Ergebnisse von über 600 Turnieren auf Limitless.

**Direkt öffnen: https://bobsbrain.github.io/pocket-deckfinder/** – auf dem Handy über „Zum Startbildschirm hinzufügen“ auch als App und ohne Internet.

## Was es kann

- **Decks und neue Decks:** Meta-Decks aus aktuellen Turnieren, vergessene Decks und eigene Kombinationen, die noch niemand oder kaum jemand gespielt hat. Zu jedem gibt es die erwartete Siegquote, Spieltipps, das beste Startpokémon und den QR-Code.
- **Meta:** Rangliste für lange Siegesserien, für Beständigkeit, für Turniere und für den schnellsten Aufstieg in den Meisterball, eine Prognose für die nächste Woche, eine eigene Gegnermischung und ein Spieltagebuch.
- **Gegner erkennen:** Gesehene Pokémon antippen und erfahren, welches Deck der Gegner wahrscheinlich spielt und welche Karten noch kommen.
- **Analyse:** Fünf starke Kerne aus dem Simulator mit je drei Alternativen, dazu die erwartete Quote in echten Turnieren.
- **Finden:** Sucht im Browser nach neuen Listen, zum Beispiel rund um ein bestimmtes Pokémon.
- **Bauen:** Deck aus einem QR-Bild oder Code einlesen, testen, verbessern, fehlende Karten ersetzen und als Bild oder Link teilen.
- **Selbst spielen:** Partien gegen die KI mit Tipp und Siegchance. Danach zeigt eine Auswertung, welche Züge am meisten gekostet haben.
- **Sammlung:** Antippen, welche Karten fehlen, und sehen, welche Decks sofort baubar sind, welche fast fertig sind und welcher Booster sich lohnt.
- **Karten:** Alle Karten mit deutschen Texten, den Decks, in denen sie stecken, und den Boostern, aus denen sie kommen.

## Loslegen

Das Tool läuft komplett im Browser. So startest du es auf dem eigenen Rechner:

```bash
npm start          # oder: python3 -m http.server 8123 --directory app
```

Danach http://localhost:8123 öffnen.

Tests:

```bash
npm install        # holt Playwright und jsQR, nur für die Tests nötig
npx playwright install chromium   # einmalig, falls noch kein Browser für Playwright da ist
npm test           # Regeln, Kartentexte und QR-Codes, etwa eine Minute
npm run test:ui    # alle Oberflächentests, etwa fünf Minuten
```

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `app/` | Das Tool. `engine.js`, `trainers.js` und `play.js` sind Regelwerk und KI, `qr.js` schreibt die Deckcodes, `app.js` ist die Oberfläche. Die `.json`-Dateien erzeugt `tool/build_v2.js`. |
| `sim/` | Der Simulator für die Kommandozeile: Decks gegeneinander antreten lassen, Listen optimieren, Startpokémon vergleichen, KI trainieren. |
| `data/` | Kartendaten, KI-Gewichte (`v5d.json`, `v5b.json`) und die Suche nach neuen Kombinationen. |
| `data/ltcg/` | Turnierdaten und alles, was darauf aufbaut: Meta, Prognose, Eichung, Bewertung der Decks. |
| `tool/` | Bau der Tool-Daten, Decktexte, die öffentliche Seite (`seite/`, `seite_bauen.js`) und alle Tests. |

## Wichtige Befehle

Alle aus dem jeweils genannten Ordner starten.

| Zweck | Befehl |
| --- | --- |
| Decklisten gegen das heutige Turnierfeld testen | in `data/ltcg`: `node ../../sim/umfeld.js kand8.json feld_c2.json aus.json 40` |
| Ergebnisse in Siegquoten umrechnen | in `data/ltcg`: `python3 bewertung.py kand8.json umf8_d.json umf8_b.json best8.json` |
| Übersicht mit Turnierchancen | in `data/ltcg`: `python3 sicht.py best8.json` |
| Vergessene Decks aus Oktober 2025 bis April 2026 finden | in `data/ltcg`: `python3 hol_b1.py st_b1` (Rohdaten laden, dauert Stunden), dann `node vergessen.js st_b1 kandidaten.json` |
| Wurde eine Kombination schon gespielt? | in `data/ltcg`: `python3 belege.py "Hoopa ex + Mega Absol ex"` |
| Karte nachschlagen | in `data`: `python3 karten.py q 20640` |
| Daten des Tools neu bauen | in `tool`: `node build_v2.js` |
| Öffentliche Seite bauen, prüfen und hochladen | `tool/seite_hochladen.sh` |

Python braucht die Pakete aus `requirements.txt`. Der Simulator nutzt mit der Umgebungsvariable `W=4` vier Prozessorkerne.

## Neue Turniere einlesen

Das läuft täglich von selbst (`.github/workflows/update-tournaments.yml`). Von Hand macht `tool/update_tournaments.sh` alle Schritte in einem Lauf. Einzeln gehen sie so:

1. In `data/ltcg` einmal das Archiv `roh/rohdaten_c1_c2.tar.xz` entpacken (`tar -xJf roh/rohdaten_c1_c2.tar.xz`).
2. `python3 hol_neu.py` lädt alle Turniere nach, die noch fehlen. Es hält die Grenze von 50 Abfragen in 5 Minuten selbst ein.
3. `./erneuern.sh` rechnet sie in Eichung, Gegnerfeld, Rangliste und Wochenprognose ein. Neue Listen spielen dabei gegen das ganze Feld. Meldet es neue Gegner im Feld, spielt `./neue_gegner.sh` die fehlenden Partien nach.
4. `./bewerten.sh` bewertet die neuen Decks und die Comebacks mit dem frischen Stand.
5. In `tool`: `node build_v2.js`, `node wirkung.js "$PWD/wirkung.json" 6` und noch einmal `node build_v2.js`.

Die Schritte 3 und 4 dauern zusammen ein bis zwei Minuten und brauchen Python mit numpy und scipy (`requirements.txt`).

Für die Frage, ob eine Kombination schon einmal gespielt wurde, zählen auch die Turniere vor Set B3. `python3 hol_b1.py <Ordner>` lädt sie, `node zaehl_b1.js <Ordner>` schreibt daraus die Zählung `kerne_b1.json`.

## Nie gespielt, selten gespielt, Comeback

Das Tool zählt für jedes Deck, in wie vielen echten Turnierlisten seit Oktober 2025 seine Pokémon zusammen standen (`tool/build_v2.js`). Vorstufen zählen nicht mit.

| Gruppe | Bedeutung | Bereich im Tool |
| --- | --- | --- |
| Noch nie gespielt | in keiner Liste, auch nicht zusammen mit weiteren Pokémon | Neue Decks |
| Selten gespielt | in höchstens 100 Listen | Neue Decks |
| Comeback | früher öfter gespielt, heute kaum noch | Decks |

## Wie die Siegquoten entstehen

1. Der Simulator spielt jede Liste gegen die 30 häufigsten Turnierdecks. Eine KI sucht dabei jeden Zug nach der besten Folge von Aktionen, ein kleines neuronales Netz bewertet die Stellung.
2. Eine Eichung an rund 130.000 echten Partien rechnet die Simulatorwerte in echte Siegquoten um.
3. An 491 seltenen Turnierdecks, die nicht in der Eichung stecken, stimmt die Vorhersage im Mittel auf einen Punkt genau. Diesen Punkt zieht die Bewertung bei neuen Decks ab.

Grenzen: Siegquoten neuer Decks haben etwa ±1,6 Punkte Unsicherheit. Einige Karten ohne Einfluss auf das Brett (zum Beispiel Handlupe oder Rotom-Dex) tun im Simulator nichts. Das Einscannen der QR-Codes im Spiel ist hier nicht getestet, das Format ist aber von drei unabhängigen Projekten bestätigt.

## Deckcode im QR

Der QR-Code enthält Base64-Text aus diesen Bytes:

```
Anzahl Trainerkarten, je Karte 3 Byte (10.000.000 + Nummer)
Anzahl Pokémon, je Karte 3 Byte (Nummer)
Anzahl Energien, je Energie 1 Byte
```

Energien: 1 Pflanze, 2 Feuer, 3 Wasser, 4 Elektro, 5 Psycho, 6 Kampf, 7 Finsternis, 8 Metall. Die Nummern stehen in `app/cards.json` im Feld `q`. Nie 10 (Drache) schreiben: Damit stürzt das Spiel im Kampf ab.

## Quellen

Turnierdaten von [Limitless](https://play.limitlesstcg.com/decks?game=pocket), Kartendaten von [flibustier](https://github.com/flibustier/pokemon-tcg-pocket-database), Kartentexte von [TCGdex](https://github.com/tcgdex/cards-database). Lizenzen stehen in [LIZENZEN.md](LIZENZEN.md).

Inoffizielles Fanprojekt ohne Verbindung zu Nintendo, Creatures, GAME FREAK oder DeNA.
