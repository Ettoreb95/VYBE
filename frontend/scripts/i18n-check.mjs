import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');
const src = path.join(root, 'src');

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf-8'));

const LANGS = ['en', 'it', 'es', 'fr'];
const localesDir = path.join(src, 'locales');
const locales = Object.fromEntries(
  LANGS.map((code) => [code, readJson(path.join(localesDir, `${code}.json`))]),
);

const getValueAtPath = (obj, key) => {
  const parts = String(key || '').split('.').filter(Boolean);
  let cur = obj;
  for (const p of parts) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = cur[p];
  }
  return cur;
};

const isTestPath = (fullPath) => {
  const norm = String(fullPath);
  if (norm.includes(`${path.sep}__tests__${path.sep}`)) return true;
  if (norm.includes(`${path.sep}tests${path.sep}`)) return true;
  if (/\.(test|spec)\.[jt]sx?$/.test(norm)) return true;
  return false;
};

const splitTopLevelArgs = (s) => {
  const out = [];
  let cur = '';
  let inString = null;
  let escape = false;
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (inString) {
      cur += ch;
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === '\\') {
        escape = true;
        continue;
      }
      if (ch === inString) {
        inString = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inString = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') paren += 1;
    else if (ch === ')') paren = Math.max(0, paren - 1);
    else if (ch === '{') brace += 1;
    else if (ch === '}') brace = Math.max(0, brace - 1);
    else if (ch === '[') bracket += 1;
    else if (ch === ']') bracket = Math.max(0, bracket - 1);

    if (ch === ',' && paren === 0 && brace === 0 && bracket === 0) {
      out.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
};

const extractKeysFromCode = (dir) => {
  const keys = new Map();
  const entries = fs.readdirSync(dir);
  for (const entry of entries) {
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      if (
        entry === 'node_modules' ||
        entry === 'dist' ||
        entry === 'coverage' ||
        entry === '__tests__' ||
        entry === 'tests'
      )
        continue;
      extractKeysFromCode(full).forEach((v, k) => {
        keys.set(k, { hasFallback: keys.get(k)?.hasFallback || v.hasFallback });
      });
      continue;
    }
    if (
      !entry.endsWith('.js') &&
      !entry.endsWith('.jsx') &&
      !entry.endsWith('.ts') &&
      !entry.endsWith('.tsx')
    )
      continue;
    if (full.includes(`${path.sep}locales${path.sep}`)) continue;
    if (isTestPath(full)) continue;

    const content = fs.readFileSync(full, 'utf-8');
    const regex = /\bt\s*\(/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      const start = match.index + match[0].length;
      let i = start;
      let depth = 1;
      let inString = null;
      let escape = false;
      for (; i < content.length; i += 1) {
        const ch = content[i];
        if (inString) {
          if (escape) {
            escape = false;
            continue;
          }
          if (ch === '\\') {
            escape = true;
            continue;
          }
          if (ch === inString) inString = null;
          continue;
        }
        if (ch === '"' || ch === "'" || ch === '`') {
          inString = ch;
          continue;
        }
        if (ch === '(') depth += 1;
        else if (ch === ')') {
          depth -= 1;
          if (depth === 0) break;
        }
      }
      if (depth !== 0) continue;
      const argsStr = content.slice(start, i);
      const args = splitTopLevelArgs(argsStr);
      const first = args[0] || '';
      const mKey = first.match(/^\s*['"]([a-zA-Z0-9_.-]+)['"]\s*$/);
      if (!mKey) continue;
      const k = mKey[1];
      if (!k || k.endsWith('.')) continue;

      const second = args[1] || '';
      const third = args[2] || '';
      const hasFallback =
        /^\s*['"]/.test(second) ||
        /^\s*['"]/.test(third) ||
        keys.get(k)?.hasFallback === true;
      keys.set(k, { hasFallback });
    }
  }
  return keys;
};

const used = extractKeysFromCode(src);
const usedKeys = Array.from(used.keys()).sort();

const isPresentTranslation = (v) => {
  if (typeof v === 'string') return true;
  if (v && typeof v === 'object') return true;
  return false;
};

const reports = LANGS.map((code) => {
  const missingRequired = [];
  const missingWithFallback = [];
  for (const k of usedKeys) {
    const v = getValueAtPath(locales[code], k);
    if (isPresentTranslation(v)) continue;
    if (used.get(k)?.hasFallback) missingWithFallback.push(k);
    else missingRequired.push(k);
  }
  return { code, missingRequired, missingWithFallback };
});

let hasBlockingIssues = false;
for (const r of reports) {
  if (r.missingRequired.length) hasBlockingIssues = true;
}

for (const r of reports) {
  process.stdout.write(`\n[${r.code}]\n`);
  if (!r.missingRequired.length) {
    process.stdout.write('OK: nessuna chiave mancante (senza fallback) basata sulle chiamate t("...") in src/.\n');
  } else {
    process.stdout.write(`Missing required (${r.missingRequired.length}):\n`);
    for (const k of r.missingRequired) process.stdout.write(`- ${k}\n`);
  }
  if (r.missingWithFallback.length) {
    process.stdout.write(`Missing (has fallback) (${r.missingWithFallback.length}):\n`);
    for (const k of r.missingWithFallback) process.stdout.write(`- ${k}\n`);
  }
}

if (hasBlockingIssues) {
  process.exit(1);
}
