import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper to flatten object keys
const flattenKeys = (obj, prefix = '') => {
  return Object.keys(obj).reduce((acc, k) => {
    const pre = prefix.length ? prefix + '.' : '';
    if (typeof obj[k] === 'object' && obj[k] !== null && !Array.isArray(obj[k])) {
      Object.assign(acc, flattenKeys(obj[k], pre + k));
    } else {
      acc[pre + k] = obj[k];
    }
    return acc;
  }, {});
};

const baselinePath = path.resolve(__dirname, '../src/locales/en.json');
const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf-8'));
const definedKeys = new Set(Object.keys(flattenKeys(baseline)));

// Regex to find t('key') or t("key")
const regex = /t\(['"]([a-zA-Z0-9_.]+)['"]/g;

const scanDir = (dir) => {
  const files = fs.readdirSync(dir);
  let missing = new Set();
  
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory()) {
      if (file === 'node_modules' || file === 'dist') continue;
      const subMissing = scanDir(fullPath);
      subMissing.forEach(k => missing.add(k));
    } else if (file.endsWith('.jsx') || file.endsWith('.js')) {
      // Skip locales files
      if (fullPath.includes('/locales/')) continue;
      
      const content = fs.readFileSync(fullPath, 'utf-8');
      let match;
      while ((match = regex.exec(content)) !== null) {
        const key = match[1];
        
        // Skip if key seems to be dynamic (e.g. ends with .)
        if (key.endsWith('.')) continue;

        if (!definedKeys.has(key)) {
             // Check if key_plural exists
             if (!definedKeys.has(key + '_plural') && !definedKeys.has(key + '_zero')) {
                 missing.add(`${key} (found in ${path.relative(path.join(__dirname, '..'), fullPath)})`);
             }
        }
      }
    }
  }
  return missing;
};

console.log('Scanning for missing i18n keys...');
try {
    const srcDir = path.resolve(__dirname, '../src');
    const missingKeys = scanDir(srcDir);

    if (missingKeys.size > 0) {
      console.log('Found potentially missing keys:');
      missingKeys.forEach(k => console.log(`- ${k}`));
      // Don't exit with error, just report
    } else {
      console.log('No missing keys found (based on regex scan).');
    }
} catch (error) {
    console.error('Error scanning files:', error);
}
