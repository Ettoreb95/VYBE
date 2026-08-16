import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const localesDir = './frontend/src/locales';
const baseline = JSON.parse(readFileSync(join(localesDir, 'en.json'), 'utf8'));

const flatten = (obj, prefix = '') => {
  return Object.entries(obj).reduce((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      return { ...acc, ...flatten(v, key) };
    }
    return { ...acc, [key]: v };
  }, {});
};

const baselineFlat = flatten(baseline);
const files = readdirSync(localesDir).filter(
  (f) => f.endsWith('.json') && f !== 'en.json',
);

for (const file of files) {
  const lang = JSON.parse(readFileSync(join(localesDir, file), 'utf8'));
  const langFlat = flatten(lang);
  const missing = Object.keys(baselineFlat).filter((k) => !(k in langFlat));
  if (missing.length) {
    console.log(`\n[${file}] Missing ${missing.length} keys:`);
    missing.forEach((k) => console.log(`  - ${k}: "${baselineFlat[k]}"`));
  } else {
    console.log(`[${file}] ✓ Complete`);
  }
}

