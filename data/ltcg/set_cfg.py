"""Zentrale Set-Konfiguration aus data/set_config.json."""
import json
import os

_CFG_PATH = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'set_config.json'))
with open(_CFG_PATH, encoding='utf8') as _f:
    CFG = json.load(_f)

_SORTED_SETS = sorted(CFG['sets'], key=lambda s: s['start'], reverse=True)

SET = CFG['current']
RELEASE_DATE = CFG['release_date']
SETS = CFG['sets']
FOLGE = CFG['folge']
SELTEN_SETS = CFG['selten_sets']
MODEL_SETS = CFG['model_sets']
FILES = CFG['files']


def per(d):
    day = str(d or '')[:10]
    for s in _SORTED_SETS:
        if day >= s['start']:
            return s['code']
    return 'alt'
