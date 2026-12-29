'use strict';
const fs = require('fs');
const path = require('path');

const cfgPath = path.resolve(__dirname, '../set_config.json');
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const sortedSets = cfg.sets.slice().sort((a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : 0));

function per(d) {
  const day = String(d || '').slice(0, 10);
  for (const s of sortedSets) {
    if (day >= s.start) return s.code;
  }
  return 'alt';
}

module.exports = {
  cfg,
  SET: cfg.current,
  RELEASE_DATE: cfg.release_date,
  SETS: cfg.sets,
  FOLGE: cfg.folge,
  SELTEN_SETS: cfg.selten_sets,
  MODEL_SETS: cfg.model_sets,
  FILES: cfg.files,
  per,
};
