#!/usr/bin/env python3
"""Synchronisiert Sets, Booster-Packs und Karten aus flibustier/pokemon-tcg-pocket-database,
holt fehlende Kartendetails von Limitless Pocket und (sofern verfügbar) deutsche Texte von TCGdex.
Baut danach app/cards.json, app/texts.json und app/sets.json neu.

Aufruf:
  python3 tool/hol_karten.py [--report <pfad.md>] [--dry-run] [--self-test]
"""
import argparse
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
DATA_DIR = os.path.join(ROOT, 'data')
DE_DIR = os.path.join(ROOT, 'de')
FLIBUSTIER_BASE = 'https://raw.githubusercontent.com/flibustier/pokemon-tcg-pocket-database/main/dist/'
LIMITLESS_CARD = 'https://pocket.limitlesstcg.com/cards/{set}/{num}'
TCGDEX_CARD = 'https://api.tcgdex.net/v2/de/cards/{set}-{num:03d}'

SYM_TO_TYPE = {
    'G': 'Grass',
    'R': 'Fire',
    'W': 'Water',
    'L': 'Lightning',
    'P': 'Psychic',
    'F': 'Fighting',
    'D': 'Darkness',
    'M': 'Metal',
    'C': 'Colorless',
    'N': 'Dragon',
}
STAGE_MAP = {'Basic': 0, 'Stage 1': 1, 'Stage 2': 2}


def http_get(url, timeout=30, retries=3, delay=0.0):
    if delay > 0:
        time.sleep(delay)
    last_err = None
    for attempt in range(retries):
        req = urllib.request.Request(url, headers={'User-Agent': 'pocket-deckfinder-sync/1.0'})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read().decode('utf-8')
        except urllib.error.HTTPError as e:
            last_err = e
            if e.code == 404:
                raise
            time.sleep(2 ** (attempt + 1))
        except Exception as e:
            last_err = e
            time.sleep(2 ** (attempt + 1))
    raise last_err


def clean_html_text(fragment, joiner=' '):
    if not fragment:
        return ''
    s = re.sub(r'<br\s*/?>', joiner, fragment, flags=re.I)
    s = re.sub(r'<span[^>]*class="copy-only"[^>]*>(\[|\])</span>', r'\1', s)
    s = re.sub(r'<span[^>]*data-tooltip="[^"]*"[^>]*>([GRWLPFDMCN])</span>', r'\1', s)
    s = re.sub(r'<[^>]+>', '', s)
    s = html.unescape(s)
    lines = [re.sub(r'[ \t]+', ' ', line).strip() for line in s.splitlines()]
    text = joiner.join(line for line in lines if line)
    return re.sub(r' +', ' ', text).strip()


def extract_card_text_block(page_html):
    m = re.search(r'<div class="card-text">(.*?)<div class="card-text-section card-text-artist">', page_html, re.S)
    if not m:
        m = re.search(r'<div class="card-text">(.*?)</div>\s*</div>\s*</div>', page_html, re.S)
    if not m:
        raise ValueError('card-text block not found')
    return m.group(1)


def parse_limitless_card(page_html):
    block = extract_card_text_block(page_html)

    # Title section
    title_m = re.search(r'<p class="card-text-title">(.*?)</p>', block, re.S)
    if not title_m:
        raise ValueError('card-text-title not found')
    title_txt = clean_html_text(title_m.group(1))

    type_m = re.search(r'<p class="card-text-type">(.*?)</p>', block, re.S)
    if not type_m:
        raise ValueError('card-text-type not found')
    type_txt = clean_html_text(type_m.group(1))

    if type_txt.startswith('Trainer'):
        sub_m = re.search(r'Trainer\s*-\s*(.+)$', type_txt)
        sub = sub_m.group(1).strip() if sub_m else 'Item'
        if sub == 'Pokémon Tool':
            sub = 'Tool'
        # Body text is the second card-text-section
        secs = re.findall(r'<div class="card-text-section">(.*?)</div>', block, re.S)
        body = ''
        if len(secs) >= 2:
            body = clean_html_text(secs[1], joiner='')
        return {
            'kind': 'T',
            'sub': sub,
            'text': body,
        }

    # Pokémon
    # Title example: "Bellossom - Grass - 130 HP" or "Card Name - Grass / Psychic - 120 HP"
    t_parts = [p.strip() for p in title_txt.split(' - ')]
    hp_match = re.search(r'(\d+)\s*HP', t_parts[-1])
    hp = int(hp_match.group(1)) if hp_match else 0
    type_part = t_parts[-2] if len(t_parts) >= 3 else 'Colorless'
    types = [t.strip() for t in type_part.split('/')]
    ptype = types[0]
    sub2 = types[1] if len(types) > 1 else None
    card_name = ' - '.join(t_parts[:-2]).strip() if len(t_parts) >= 3 else t_parts[0]

    # Stage & evolves from
    stage = 0
    for label, val in STAGE_MAP.items():
        if re.search(r'\b' + re.escape(label) + r'\b', type_txt):
            stage = val
            break
    from_m = re.search(r'Evolves from\s+(.+)$', type_txt)
    from_ = from_m.group(1).strip() if from_m else None

    # Tags
    tags = []
    if re.search(r'\bUltra Beast\b', type_txt, re.I):
        tags.append('ultra_beasts')
    if re.search(r'\bAncient\b', type_txt, re.I):
        tags.append('ancient')
    if re.search(r'\bFuture\b', type_txt, re.I):
        tags.append('future')

    # Ability
    ability = None
    ab_m = re.search(r'<div class="card-text-ability">(.*?)</div>', block, re.S)
    if ab_m:
        ab_html = ab_m.group(1)
        ab_title_m = re.search(r'<p class="card-text-ability-info">(.*?)</p>', ab_html, re.S)
        ab_eff_m = re.search(r'<p class="card-text-ability-effect">(.*?)</p>', ab_html, re.S)
        ab_title = clean_html_text(ab_title_m.group(1)) if ab_title_m else ''
        ab_title = re.sub(r'^Ability:\s*', '', ab_title).strip()
        ab_eff = clean_html_text(ab_eff_m.group(1)) if ab_eff_m else ''
        if ab_title or ab_eff:
            ability = {'title': ab_title, 'effect': ab_eff}

    # Attacks
    attacks = []
    for atk_html in re.findall(r'<div class="card-text-attack">(.*?)</div>', block, re.S):
        info_m = re.search(r'<p class="card-text-attack-info">(.*?)</p>', atk_html, re.S)
        eff_m = re.search(r'<p class="card-text-attack-effect">(.*?)</p>', atk_html, re.S)
        cost = []
        atk_name = ''
        dmg = 0
        if info_m:
            info_html = info_m.group(1)
            sym_m = re.search(r'<span class="ptcg-symbol">(.*?)</span>', info_html, re.S)
            if sym_m:
                for ch in clean_html_text(sym_m.group(1)):
                    if ch in SYM_TO_TYPE:
                        cost.append(SYM_TO_TYPE[ch])
                rest = info_html[sym_m.end():]
            else:
                rest = info_html
            rest_txt = clean_html_text(rest)
            dmg_m = re.search(r'\s+(\d+)[+×x\-]?$', rest_txt)
            if dmg_m:
                dmg = int(dmg_m.group(1))
                atk_name = rest_txt[:dmg_m.start()].strip()
            else:
                atk_name = rest_txt.strip()
        eff_txt = clean_html_text(eff_m.group(1)) if eff_m else ''
        attacks.append({
            'cost': cost,
            'name': atk_name,
            'dmg': dmg,
            'text': eff_txt if eff_txt else None,
        })

    # Weakness & Retreat
    wrr_m = re.search(r'<p class="card-text-wrr">(.*?)</p>', block, re.S)
    weak = None
    retreat = 0
    if wrr_m:
        wrr_txt = clean_html_text(wrr_m.group(1))
        w_m = re.search(r'Weakness:\s*([A-Za-z]+)', wrr_txt)
        if w_m and w_m.group(1).lower() != 'none':
            weak = w_m.group(1)
        r_m = re.search(r'Retreat:\s*(\d+)', wrr_txt)
        if r_m:
            retreat = int(r_m.group(1))

    # Points
    is_mega = bool(re.search(r'card-text-mega-rule', block)) or (card_name.startswith('Mega ') and card_name.endswith(' ex'))
    pts = 3 if is_mega else (2 if card_name.endswith(' ex') else 1)

    return {
        'kind': 'P',
        'type': ptype,
        'stage': stage,
        'hp': hp,
        'from_': from_,
        'weak': weak,
        'retreat': retreat,
        'ability': ability,
        'attacks': attacks,
        'tags': tags if tags else None,
        'pts': pts,
        'sub2': sub2,
        'csub': ptype,
        'ctext': None,
        'cab': ability['effect'] if ability else None,
    }


def parse_q_from_image(img):
    parts = (img or '').split('_')
    if len(parts) < 3 or parts[0] not in ('cPK', 'cTR') or not parts[2].isdigit():
        return None
    base = int(parts[2])
    return base + (10_000_000 if parts[0] == 'cTR' else 0)


def fetch_tcgdex_de(set_code, number):
    tcgdex_set = set_code.replace('PROMO-', 'P-')
    url = TCGDEX_CARD.format(set=tcgdex_set, num=number)
    try:
        raw = http_get(url, timeout=8, retries=1)
        return json.loads(raw)
    except Exception:
        return None


def self_test():
    db = json.load(open(os.path.join(DATA_DIR, 'db.json'), encoding='utf8'))
    by_print = {(p[0], p[1]): e for e in db for p in e['prints']}
    cases = [('C2', 1), ('C2', 3), ('C2', 37), ('C2', 84), ('C2', 130), ('PROMO-C', 14)]
    failures = []
    for sc, num in cases:
        expected = by_print[(sc, num)]
        lt_set = sc.replace('PROMO-', 'P-')
        page = http_get(LIMITLESS_CARD.format(set=lt_set, num=num), delay=0.3)
        parsed = parse_limitless_card(page)
        fields = ('kind', 'sub', 'text') if expected['kind'] != 'P' else (
            'kind', 'type', 'stage', 'hp', 'from_', 'weak', 'retreat', 'pts', 'ability', 'attacks'
        )
        for f in fields:
            if parsed.get(f) != expected.get(f):
                failures.append(f'{sc}/{num} {f}: got {parsed.get(f)!r}, expected {expected.get(f)!r}')
    if failures:
        print('SELF-TEST FEHLER:\n' + '\n'.join(failures))
        return 1
    print(f'Self-Test OK ({len(cases)} Karten exakt abgeglichen)')
    return 0


def sync(report_path=None, dry_run=False):
    print('Lade aktuelle Kartendaten von flibustier...')
    up_sets = json.loads(http_get(FLIBUSTIER_BASE + 'sets.json'))
    up_cards = json.loads(http_get(FLIBUSTIER_BASE + 'cards.json'))
    up_de = json.loads(http_get(FLIBUSTIER_BASE + 'cards.de.json'))
    up_ja = json.loads(http_get(FLIBUSTIER_BASE + 'cards.ja.json'))

    de_by_sn = {(c['set'], int(c['number'])): c['name'] for c in up_de}
    ja_by_sn = {(c['set'], int(c['number'])): c['name'] for c in up_ja}
    rel_by_set = {}
    for grp in up_sets.values():
        for s in grp:
            rel_by_set[s['code']] = s.get('releaseDate', '')

    sets_path = os.path.join(DATA_DIR, 'sets.json')
    cards_path = os.path.join(DATA_DIR, 'cards.json')
    db_path = os.path.join(DATA_DIR, 'db.json')
    de_texts_path = os.path.join(DATA_DIR, 'de_texts.json')
    names_path = os.path.join(DE_DIR, 'names.json')
    cfg_path = os.path.join(DATA_DIR, 'set_config.json')

    old_sets = json.load(open(sets_path, encoding='utf8'))
    old_cards = json.load(open(cards_path, encoding='utf8'))
    db = json.load(open(db_path, encoding='utf8'))
    de_texts = json.load(open(de_texts_path, encoding='utf8'))
    names_de = json.load(open(names_path, encoding='utf8'))
    set_cfg = json.load(open(cfg_path, encoding='utf8'))

    known_set_codes = {s['code'] for grp in old_sets.values() for s in grp}
    new_sets = []
    for grp in up_sets.values():
        for s in grp:
            if s['code'] not in known_set_codes:
                new_sets.append(s)

    cfg_sets = {s['code'] for s in set_cfg['sets']} | set(set_cfg['folge'])
    cur_rel = set_cfg.get('release_date', '')
    unconfigured_sets = [
        s for grp in up_sets.values() for s in grp
        if s['code'] not in cfg_sets and not s['code'].startswith(('PROMO', 'SP')) and s.get('releaseDate', '') > cur_rel
    ]

    by_q = {e['q']: e for e in db}
    existing_sn = {(p[0], int(p[1])): e['q'] for e in db for p in e['prints']}

    # Group upstream cards by q
    grouped = {}
    skipped_no_q = []
    for c in up_cards:
        q = parse_q_from_image(c.get('image'))
        if q is None:
            skipped_no_q.append((c.get('set'), c.get('number'), c.get('name')))
            continue
        grouped.setdefault(q, []).append(c)

    new_prints = []
    new_entries = []
    missing_de_texts = []
    limitless_errors = []

    for q in sorted(grouped):
        prints_up = sorted(grouped[q], key=lambda x: (rel_by_set.get(x['set'], '9999'), int(x['number'])))
        if q in by_q:
            entry = by_q[q]
            have_sn = {(p[0], int(p[1])) for p in entry['prints']}
            for c in prints_up:
                sn = (c['set'], int(c['number']))
                if sn not in have_sn:
                    entry['prints'].append([c['set'], int(c['number']), c['rarity']])
                    have_sn.add(sn)
                    new_prints.append((q, entry['name'], c['set'], int(c['number']), c['rarity']))
            continue

        # Brand new unique card
        primary = prints_up[0]
        sc, num = primary['set'], int(primary['number'])
        lt_set = sc.replace('PROMO-', 'P-')
        try:
            page = http_get(LIMITLESS_CARD.format(set=lt_set, num=num), delay=0.6)
            parsed = parse_limitless_card(page)
        except Exception as e:
            limitless_errors.append(f'{sc}/{num} ({primary["name"]}): {e}')
            continue

        tcgdex = fetch_tcgdex_de(sc, num)
        de_name = (tcgdex.get('name') if tcgdex else None) or de_by_sn.get((sc, num)) or primary['name']
        ja_name = ja_by_sn.get((sc, num)) or primary['name']
        rel = rel_by_set.get(sc, '')

        entry = {
            'q': q,
            'name': primary['name'],
            'de': de_name,
            'ja': ja_name,
            'prints': [[c['set'], int(c['number']), c['rarity']] for c in prints_up],
            'rel': rel,
        }
        entry.update(parsed)

        # Register texts in data/de_texts.json & de/names.json
        if entry['kind'] == 'P':
            ab = entry.get('ability')
            if ab:
                t_en = ab.get('effect') or ''
                t_de = None
                ab_de_name = None
                if tcgdex and tcgdex.get('abilities'):
                    ab0 = tcgdex['abilities'][0]
                    t_de = ab0.get('effect')
                    ab_de_name = ab0.get('name')
                if ab.get('title') and ab['title'] not in names_de:
                    names_de[ab['title']] = ab_de_name or ab['title']
                if t_en and t_en not in de_texts:
                    de_texts[t_en] = t_de or t_en
                    if not t_de:
                        missing_de_texts.append((entry['name'], 'Ability', t_en))

            for idx, atk in enumerate(entry.get('attacks') or []):
                t_en = atk.get('text')
                t_de = None
                atk_de_name = None
                if tcgdex and tcgdex.get('attacks') and idx < len(tcgdex['attacks']):
                    ta = tcgdex['attacks'][idx]
                    t_de = ta.get('effect')
                    atk_de_name = ta.get('name')
                if atk.get('name') and atk['name'] not in names_de:
                    names_de[atk['name']] = atk_de_name or atk['name']
                if t_en and t_en not in de_texts:
                    de_texts[t_en] = t_de or t_en
                    if not t_de:
                        missing_de_texts.append((entry['name'], f"Attacke {atk['name']}", t_en))
        else:
            t_en = entry.get('text') or ''
            t_de = tcgdex.get('effect') if tcgdex else None
            if t_en and t_en not in de_texts:
                de_texts[t_en] = t_de or t_en
                if not t_de:
                    missing_de_texts.append((entry['name'], entry.get('sub', 'Trainer'), t_en))

        db.append(entry)
        by_q[q] = entry
        new_entries.append(entry)

    # Keep db sorted: Pokémon by q, then Trainers by q
    db.sort(key=lambda e: (0 if e['kind'] == 'P' else 1, e['q']))

    sets_changed = up_sets != old_sets
    cards_changed = up_cards != old_cards
    changed = sets_changed or cards_changed or bool(new_prints) or bool(new_entries)

    unknown_boosters = []
    if changed and not dry_run:
        json.dump(up_sets, open(sets_path, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
        json.dump(up_cards, open(cards_path, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
        json.dump(db, open(db_path, 'w', encoding='utf8'), ensure_ascii=False)
        json.dump(de_texts, open(de_texts_path, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
        json.dump(names_de, open(names_path, 'w', encoding='utf8'), ensure_ascii=False, indent=2)

        subprocess.run([sys.executable, os.path.join(ROOT, 'tool', 'build_cards.py')], check=True)
        env = dict(os.environ, ALLOW_UNKNOWN='1')
        res = subprocess.run(
            [sys.executable, '-I', os.path.join(DATA_DIR, 'booster.py'), cards_path],
            env=env, capture_output=True, text=True, check=True,
        )
        print(res.stdout.strip())
        for line in res.stdout.splitlines():
            if line.startswith('UNBEKANNTE_BOOSTER:'):
                unknown_boosters.append(line.split(':', 1)[1].strip())

    print(f'Ergebnis: {len(new_sets)} neue Sets, {len(new_entries)} neue Karten, {len(new_prints)} neue Drucke/Reprints')
    if limitless_errors:
        print('Limitless-Fehler:', limitless_errors)

    if report_path:
        lines = [
            '# Synchronisation: Karten, Sets & Packs',
            '',
            f'- **Neue Sets:** {len(new_sets)}',
            f'- **Neue einzigartige Karten:** {len(new_entries)}',
            f'- **Neue Drucke / Reprints bestehender Karten:** {len(new_prints)}',
            '',
        ]
        if unconfigured_sets:
            lines.append('## Set-Konfiguration prüfen (`data/set_config.json`)')
            lines.append('Folgende Haupt-/Mini-Sets sind noch nicht in `data/set_config.json` eingetragen:')
            for s in unconfigured_sets:
                nm = s['name'].get('de') or s['name'].get('en') if isinstance(s['name'], dict) else s['name']
                lines.append(f"- [ ] `{s['code']}` ({nm}, Release `{s.get('releaseDate', '?')}`) – bei Formatwechsel in `data/set_config.json` (`current`, `release_date`, `sets`, `folge`) sowie in `app/app.js` (`SEASON` / `KURZ`) prüfen")
            lines.append('')
        if unknown_boosters:
            lines.append('## Unbekannte Boosternamen (`data/booster.py`)')
            lines.append('Bitte deutsche Übersetzung in `NAME` in `data/booster.py` nachtragen:')
            for b in unknown_boosters:
                lines.append(f'- [ ] `{b}`')
            lines.append('')
        if new_entries:
            lines.append('## Neue Karten')
            for e in new_entries:
                p0 = e['prints'][0]
                kind = 'Pokémon' if e['kind'] == 'P' else e.get('sub', 'Trainer')
                lines.append(f"- `{e['q']}` **{e['de']}** (*{e['name']}*, {kind}, `{p0[0]} #{p0[1]}`)")
            lines.append('')
        if missing_de_texts:
            lines.append('## Fehlende deutsche Kartentexte (`data/de_texts.json`)')
            lines.append('TCGdex hatte noch keinen deutschen Text; vorerst wurde der englische Text eingetragen:')
            for cname, where, txt in missing_de_texts[:40]:
                lines.append(f'- [ ] **{cname}** ({where}): `{txt[:100]}`')
            lines.append('')
        if limitless_errors:
            lines.append('## Abruf-Fehler (Limitless)')
            for err in limitless_errors:
                lines.append(f'- [ ] {err}')
            lines.append('')
        if not changed and not unconfigured_sets:
            lines.append('Keine Änderungen gegenüber dem aktuellen Stand.')
        with open(report_path, 'w', encoding='utf8') as rf:
            rf.write('\n'.join(lines) + '\n')

    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--report', help='Markdown-Bericht schreiben')
    ap.add_argument('--dry-run', action='store_true', help='Nur prüfen, nichts schreiben')
    ap.add_argument('--self-test', action='store_true', help='Parser gegen bekannte Karten prüfen')
    args = ap.parse_args()
    if args.self_test:
        sys.exit(self_test())
    sys.exit(sync(report_path=args.report, dry_run=args.dry_run))


if __name__ == '__main__':
    main()
