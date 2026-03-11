import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const srcRoot = path.join(projectRoot, 'src');

const stringProps = new Set([
  'username',
  'title',
  'content',
  'label',
  'name',
  'className',
  'mediaUrl',
  'mediaType',
]);
const numberProps = new Set(['count', 'score', 'index']);
const booleanProps = new Set([
  'isOpen',
  'isSelected',
  'isFollowing',
  'disabled',
  'loading',
  'checked',
]);
const arrayProps = new Set([
  'posts',
  'users',
  'replies',
  'options',
  'comments',
  'likedPosts',
]);
const objectProps = new Set([
  'post',
  'user',
  'comment',
  'thread',
  'poll',
  'link',
  'profileUser',
]);

function classifyPropType(prop) {
  if (prop === 'children') return 'PropTypes.node';
  if (prop.startsWith('on') && prop.length > 2 && /[A-Z_]/.test(prop[2])) {
    return 'PropTypes.func';
  }
  if (stringProps.has(prop)) return 'PropTypes.string';
  if (numberProps.has(prop)) return 'PropTypes.number';
  if (booleanProps.has(prop)) return 'PropTypes.bool';
  if (arrayProps.has(prop)) return 'PropTypes.array';
  if (objectProps.has(prop)) return 'PropTypes.object';
  return 'PropTypes.any';
}

function runESLintForFiles() {
  const result = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['eslint', 'src', '--format=compact'],
    { cwd: projectRoot, encoding: 'utf8' }
  );
  const output = (result.stdout || '') + (result.stderr || '');
  const files = new Set();
  for (const line of output.split(/\r?\n/)) {
    if (!line) continue;
    if (line.includes('prop-types')) {
      // compact format starts with "path:line:col: message (ruleId)"
      const firstColon = line.indexOf(':');
      if (firstColon > 0) {
        const file = line.slice(0, firstColon).trim();
        if (file.startsWith('src/')) {
          files.add(path.join(projectRoot, file));
        } else if (path.isAbsolute(file)) {
          files.add(file);
        }
      }
    }
  }
  return Array.from(files);
}

function ensurePropTypesImport(code) {
  if (code.includes("from 'prop-types'") || code.includes('from "prop-types"')) {
    return code;
  }
  const importLines = [];
  const lines = code.split('\n');
  let lastImportIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*import\s.+from\s+['"].+['"];?\s*$/.test(lines[i])) {
      lastImportIdx = i;
    } else if (lines[i].trim().length > 0 && lastImportIdx >= 0) {
      // stop at first non-import after we've seen imports
      // to avoid scanning entire file unnecessarily
      break;
    }
  }
  const importStmt = "import PropTypes from 'prop-types';";
  if (lastImportIdx >= 0) {
    lines.splice(lastImportIdx + 1, 0, importStmt);
    return lines.join('\n');
  }
  return importStmt + '\n' + code;
}

function findComponentDefs(code) {
  const defs = [];
  // function declarations
  const funcDeclRe = /(?:^|\n)\s*(?:export\s+default\s+)?function\s+([A-Z][A-Za-z0-9_]*)\s*\(([^)]*)\)/g;
  // const Component = (...) => ...
  const arrowRe =
    /(?:^|\n)\s*(?:export\s+)?(?:const|let|var)\s+([A-Z][A-Za-z0-9_]*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>/g;
  // const Component = props => ...
  const arrowNoParensRe =
    /(?:^|\n)\s*(?:export\s+)?(?:const|let|var)\s+([A-Z][A-Za-z0-9_]*)\s*=\s*(?:async\s*)?([A-Za-z_][A-Za-z0-9_]*)\s*=>/g;

  let m;
  while ((m = funcDeclRe.exec(code))) {
    defs.push({ name: m[1], params: m[2] || '' });
  }
  while ((m = arrowRe.exec(code))) {
    defs.push({ name: m[1], params: m[2] || '' });
  }
  while ((m = arrowNoParensRe.exec(code))) {
    defs.push({ name: m[1], params: m[2] || '' });
  }
  return defs;
}

function parseDestructuredProps(paramStr) {
  const props = new Set();
  const m = paramStr.match(/\{([^}]*)\}/);
  if (!m) return props;
  const inner = m[1];
  inner
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((item) => {
      // strip default values and aliases: prop = x, prop: alias, ...rest
      if (item.startsWith('...')) return;
      const name = item.split(/[:=]/)[0].trim();
      if (name) props.add(name);
    });
  return props;
}

function extractPropsFromBody(code, paramName) {
  const props = new Set();
  if (!paramName) return props;
  if (paramName.includes('{')) {
    // destructured
    for (const p of parseDestructuredProps(paramName)) props.add(p);
    return props;
  }
  // identifier: scan for `${paramName}.xxx`
  const re = new RegExp(`${paramName}\\.(\\w+)`, 'g');
  let m;
  while ((m = re.exec(code))) {
    props.add(m[1]);
  }
  return props;
}

function buildPropTypesBlock(componentName, propNames) {
  if (propNames.size === 0) return '';
  const entries = [];
  // ensure stable order
  const sorted = Array.from(propNames).sort((a, b) => a.localeCompare(b));
  for (const prop of sorted) {
    const ptype = classifyPropType(prop);
    entries.push(`  ${prop}: ${ptype},`);
  }
  return `\n${componentName}.propTypes = {\n${entries.join('\n')}\n};\n`;
}

function applyPropTypesToFile(filePath) {
  let code = fs.readFileSync(filePath, 'utf8');
  let modified = false;

  // quick skip if file already has propTypes and no 'prop-types' import missing
  // but we still need to ensure import exists when propTypes are present
  const componentDefs = findComponentDefs(code);
  if (componentDefs.length === 0) return false;

  // Ensure import
  const beforeImport = code;
  code = ensurePropTypesImport(code);
  if (code !== beforeImport) modified = true;

  // For each component, compute used props
  let appendBlocks = '';
  for (const def of componentDefs) {
    if (code.includes(`${def.name}.propTypes`)) continue;
    const props = extractPropsFromBody(code, def.params.trim());
    if (props.size === 0) continue;
    appendBlocks += buildPropTypesBlock(def.name, props);
  }

  if (appendBlocks) {
    code = code.trimEnd() + '\n' + appendBlocks;
    modified = true;
  }

  if (modified) {
    fs.writeFileSync(filePath, code, 'utf8');
  }
  return modified;
}

function main() {
  const files = runESLintForFiles();
  if (files.length === 0) {
    console.log('No files with react/prop-types warnings found.');
    return;
  }
  let changed = 0;
  for (const file of files) {
    // guard: ensure file is under src and not tests
    if (!file.startsWith(srcRoot)) continue;
    if (file.includes('/tests/')) continue;
    try {
      const did = applyPropTypesToFile(file);
      if (did) changed++;
      console.log(`${did ? 'UPDATED' : 'SKIPPED'}: ${path.relative(projectRoot, file)}`);
    } catch (e) {
      console.error(`ERROR on ${file}:`, e.message);
    }
  }
  console.log(`Done. Files updated: ${changed}/${files.length}`);
}

main();

