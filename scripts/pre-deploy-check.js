#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadEnvFiles, validateEnv } = require('./validate-env.js');

const REPO_ROOT = path.resolve(__dirname, '..');
const BACKEND_DIR = path.join(REPO_ROOT, 'backend');
const FRONTEND_DIR = path.join(REPO_ROOT, 'frontend');

const COLORS = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
};

const DEFAULT_PHASES = [
  'env',
  'migrations',
  'code-scan',
  'audit',
  'artifacts',
  'coverage',
];

const ARTIFACT_MAX_AGE_HOURS = Number(process.env.ARTIFACT_MAX_AGE_HOURS || 24);
const COVERAGE_MINIMUM = Number(process.env.MIN_COVERAGE_PERCENT || 50);

let passCount = 0;
let failCount = 0;
let warnCount = 0;

function color(value, tone) {
  return `${COLORS[tone]}${value}${COLORS.reset}`;
}

function info(message) {
  console.log(`${color('[INFO]', 'blue')} ${message}`);
}

function pass(message) {
  passCount += 1;
  console.log(`${color('[PASS]', 'green')} ${message}`);
}

function fail(message) {
  failCount += 1;
  console.error(`${color('[FAIL]', 'red')} ${message}`);
}

function warn(message) {
  warnCount += 1;
  console.warn(`${color('[WARN]', 'yellow')} ${message}`);
}

function parseArgs(argv) {
  const selected = new Set(DEFAULT_PHASES);

  for (const arg of argv) {
    if (arg.startsWith('--skip=')) {
      for (const item of arg.slice('--skip='.length).split(',')) {
        selected.delete(item.trim());
      }
      continue;
    }

    if (arg.startsWith('--only=')) {
      selected.clear();
      for (const item of arg.slice('--only='.length).split(',')) {
        const trimmed = item.trim();
        if (trimmed) selected.add(trimmed);
      }
      continue;
    }
  }

  return Array.from(selected);
}

function runCommand(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd || REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, ...(options.env || {}) },
    shell: options.shell || false,
  });

  return {
    status: result.status == null ? 1 : result.status,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
    error: result.error || null,
  };
}

function runShellCommand(command, cwd = REPO_ROOT) {
  return runCommand('/bin/sh', ['-lc', command], { cwd });
}

function pathExists(targetPath) {
  try {
    fs.accessSync(targetPath);
    return true;
  } catch {
    return false;
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function walkFiles(rootDir, options = {}) {
  const files = [];
  const ignoreDirNames = new Set(options.ignoreDirNames || []);
  const ignoreFile = options.ignoreFile || (() => false);

  function visit(currentPath) {
    const stat = fs.statSync(currentPath);
    if (stat.isDirectory()) {
      if (ignoreDirNames.has(path.basename(currentPath))) return;
      for (const entry of fs.readdirSync(currentPath)) {
        visit(path.join(currentPath, entry));
      }
      return;
    }

    if (!ignoreFile(currentPath)) files.push(currentPath);
  }

  visit(rootDir);
  return files;
}

function newestMtimeMs(targetPath) {
  let newest = 0;

  const visit = (currentPath) => {
    const stat = fs.statSync(currentPath);
    newest = Math.max(newest, stat.mtimeMs);
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(currentPath)) {
        visit(path.join(currentPath, entry));
      }
    }
  };

  visit(targetPath);
  return newest;
}

function parseLcovCoverage(lcovPath) {
  const content = fs.readFileSync(lcovPath, 'utf8');
  let linesFound = 0;
  let linesHit = 0;

  for (const line of content.split(/\r?\n/)) {
    if (line.startsWith('LF:')) linesFound += Number(line.slice(3));
    if (line.startsWith('LH:')) linesHit += Number(line.slice(3));
  }

  const percent = linesFound > 0 ? (linesHit / linesFound) * 100 : 0;
  return { linesFound, linesHit, percent };
}

function ensureEnvVariables() {
  const mergedEnv = loadEnvFiles({ ...process.env });
  validateEnv(mergedEnv, { loadFromFiles: false });
  pass('All required environment variables are present');
}

function checkMigrations() {
  const explicitCheckCommand = String(process.env.DEPLOY_MIGRATION_CHECK_COMMAND || '').trim();
  if (explicitCheckCommand) {
    const result = runShellCommand(explicitCheckCommand);
    if (result.status !== 0) {
      throw new Error(
        `Migration check command failed:\n${result.stdout}${result.stderr}`.trim(),
      );
    }
    pass(`Migration status command passed: ${explicitCheckCommand}`);
    return;
  }

  const structuredMigrationDirs = [
    path.join(REPO_ROOT, 'supabase', 'migrations'),
    path.join(REPO_ROOT, 'backend', 'migrations'),
    path.join(REPO_ROOT, 'frontend', 'migrations'),
    path.join(REPO_ROOT, 'prisma', 'migrations'),
  ].filter(pathExists);

  if (structuredMigrationDirs.length > 0) {
    throw new Error(
      `Migration directories detected (${structuredMigrationDirs.join(', ')}) but DEPLOY_MIGRATION_CHECK_COMMAND is not configured`,
    );
  }

  const backendPackageJson = readJson(path.join(BACKEND_DIR, 'package.json'));
  const migrateScripts = Object.keys(backendPackageJson.scripts || {}).filter((name) =>
    /^migrate(:|$)/.test(name),
  );

  if (migrateScripts.length > 0) {
    warn(
      `Legacy migration scripts detected (${migrateScripts.join(', ')}). No status command is available, so deploy.sh should execute them explicitly`,
    );
  } else {
    pass('No structured migration system detected, so no pending migrations are expected by convention');
  }
}

function scanProductionCode() {
  const targets = [
    path.join(BACKEND_DIR, 'app.js'),
    path.join(BACKEND_DIR, 'server.js'),
    path.join(BACKEND_DIR, 'index.js'),
    path.join(BACKEND_DIR, 'controllers'),
    path.join(BACKEND_DIR, 'middlewares'),
    path.join(BACKEND_DIR, 'models'),
    path.join(BACKEND_DIR, 'repositories'),
    path.join(BACKEND_DIR, 'routes'),
    path.join(BACKEND_DIR, 'services'),
    path.join(BACKEND_DIR, 'socket'),
    path.join(BACKEND_DIR, 'utils'),
    path.join(BACKEND_DIR, 'workers'),
    path.join(FRONTEND_DIR, 'src'),
  ].filter(pathExists);

  const findings = [];
  const matcher = /\bTODO\b|\bFIXME\b|console\.log\s*\(/;

  for (const target of targets) {
    const files = fs.statSync(target).isDirectory()
      ? walkFiles(target, {
          ignoreDirNames: new Set([
            'node_modules',
            'coverage',
            'dist',
            'build',
            '__tests__',
            '__mocks__',
          ]),
          ignoreFile: (filePath) =>
            /\.(test|spec)\.[jt]sx?$/.test(filePath) ||
            /\/Dev\//.test(filePath) ||
            /\/stories\//.test(filePath),
        })
      : [target];

    for (const filePath of files) {
      if (!/\.[cm]?[jt]sx?$/.test(filePath) && !filePath.endsWith('.jsx')) continue;
      const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
      lines.forEach((line, index) => {
        if (matcher.test(line)) {
          findings.push(`${path.relative(REPO_ROOT, filePath)}:${index + 1}: ${line.trim()}`);
        }
      });
    }
  }

  if (findings.length > 0) {
    throw new Error(`Production code contains blocked markers:\n${findings.join('\n')}`);
  }

  pass('No TODO, FIXME, or console.log statements were found in production code');
}

function runAuditForDirectory(label, cwd) {
  const result = runCommand('npm', ['audit', '--omit=dev', '--json'], { cwd });
  const payload = `${result.stdout}${result.stderr}`.trim();

  if (!payload) {
    throw new Error(`${label}: npm audit returned no JSON output`);
  }

  let parsed;
  try {
    parsed = JSON.parse(payload);
  } catch {
    throw new Error(`${label}: unable to parse npm audit JSON\n${payload}`);
  }

  const critical =
    Number(parsed.metadata?.vulnerabilities?.critical || 0) +
    Number(parsed.vulnerabilities?.critical || 0);

  if (critical > 0) {
    throw new Error(`${label}: found ${critical} critical vulnerability(ies)`);
  }

  pass(`${label}: no critical runtime vulnerabilities found`);
}

function checkDependenciesAudit() {
  runAuditForDirectory('backend', BACKEND_DIR);
  runAuditForDirectory('frontend', FRONTEND_DIR);
}

function checkArtifacts() {
  const configured = String(process.env.BUILD_ARTIFACT_PATHS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => path.resolve(REPO_ROOT, value));

  const defaults = [
    path.join(FRONTEND_DIR, 'dist'),
    path.join(BACKEND_DIR, 'dist'),
    path.join(REPO_ROOT, 'dist'),
    path.join(REPO_ROOT, 'build'),
  ].filter(pathExists);

  const targets = configured.length > 0 ? configured : defaults;
  if (targets.length === 0) {
    throw new Error(
      'No build artifacts found. Configure BUILD_ARTIFACT_PATHS or run the build before this check',
    );
  }

  const now = Date.now();
  const maxAgeMs = ARTIFACT_MAX_AGE_HOURS * 60 * 60 * 1000;

  for (const artifactPath of targets) {
    if (!pathExists(artifactPath)) {
      throw new Error(`Missing build artifact: ${path.relative(REPO_ROOT, artifactPath)}`);
    }

    const newest = newestMtimeMs(artifactPath);
    const ageMs = now - newest;
    if (ageMs > maxAgeMs) {
      throw new Error(
        `${path.relative(REPO_ROOT, artifactPath)} is older than ${ARTIFACT_MAX_AGE_HOURS}h`,
      );
    }
  }

  pass(
    `Build artifacts exist and are recent enough (${targets
      .map((item) => path.relative(REPO_ROOT, item))
      .join(', ')})`,
  );
}

function ensureCoverageReport(label, cwd, commandArgs, lcovPath) {
  if (!pathExists(lcovPath) || process.env.PREDEPLOY_FORCE_COVERAGE === 'true') {
    info(`${label}: generating fresh coverage report`);
    const result = runCommand('npm', commandArgs, { cwd });
    if (result.status !== 0) {
      throw new Error(`${label}: coverage command failed\n${result.stdout}${result.stderr}`.trim());
    }
  }

  if (!pathExists(lcovPath)) {
    throw new Error(`${label}: missing coverage file ${path.relative(REPO_ROOT, lcovPath)}`);
  }

  return parseLcovCoverage(lcovPath);
}

function checkCoverage() {
  const backendCoverage = ensureCoverageReport(
    'backend',
    BACKEND_DIR,
    ['run', 'test:coverage'],
    path.join(BACKEND_DIR, 'coverage', 'lcov.info'),
  );

  const frontendCoverage = ensureCoverageReport(
    'frontend',
    FRONTEND_DIR,
    ['run', 'test:coverage'],
    path.join(FRONTEND_DIR, 'coverage', 'lcov.info'),
  );

  const totalLinesFound = backendCoverage.linesFound + frontendCoverage.linesFound;
  const totalLinesHit = backendCoverage.linesHit + frontendCoverage.linesHit;
  const totalPercent = totalLinesFound > 0 ? (totalLinesHit / totalLinesFound) * 100 : 0;

  if (totalPercent < COVERAGE_MINIMUM) {
    throw new Error(
      `Combined test coverage is ${totalPercent.toFixed(2)}%, below required ${COVERAGE_MINIMUM}%`,
    );
  }

  pass(
    `Coverage meets threshold (${totalPercent.toFixed(2)}% total, backend ${backendCoverage.percent.toFixed(2)}%, frontend ${frontendCoverage.percent.toFixed(2)}%)`,
  );
}

const CHECKS = {
  env: ensureEnvVariables,
  migrations: checkMigrations,
  'code-scan': scanProductionCode,
  audit: checkDependenciesAudit,
  artifacts: checkArtifacts,
  coverage: checkCoverage,
};

function main() {
  const phases = parseArgs(process.argv.slice(2));
  if (phases.length === 0) {
    console.error('No checks selected');
    process.exit(1);
  }

  info(`Running pre-deploy validation in ${REPO_ROOT}`);
  info(`Selected checks: ${phases.join(', ')}`);

  for (const phase of phases) {
    const check = CHECKS[phase];
    if (!check) {
      fail(`Unknown check: ${phase}`);
      continue;
    }

    try {
      check();
    } catch (error) {
      fail(`${phase}: ${error.message || String(error)}`);
    }
  }

  console.log('');
  if (failCount > 0) {
    console.error(
      color(
        `Pre-deploy validation failed: ${failCount} failed, ${passCount} passed, ${warnCount} warnings`,
        'red',
      ),
    );
    process.exit(1);
  }

  console.log(
    color(
      `Pre-deploy validation passed: ${passCount} passed, ${warnCount} warnings`,
      'green',
    ),
  );
}

main();
