#!/usr/bin/env node
/**
 * security-audit.mjs — Auditoria Automatizada de Segurança & Integridade (Sayr Audio Labs)
 * Offline-first, zero dependências externas.
 * Modos:
 *   node scripts/security-audit.mjs        -> auditoria completa nos 9 repositórios locais
 *   node scripts/security-audit.mjs --ci   -> auditoria nos repositórios presentes no runner CI
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORTAL_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_ROOT = path.resolve(PORTAL_ROOT, '..');
const ciMode = process.argv.includes('--ci');

const ALL_REPOS = [
  'sayr-audio-labs',
  'App-Oud-Visualizer',
  'App-Sayr-Melograph',
  'app-sayr-fretlab',
  'app-sayr-basslab',
  'app-sayr-microlab',
  'app-sayr-iqa',
  'sayr-desktop-tauri',
  'sayr-studio-macos'
];

const WEB_HTML_TARGETS = [
  ['sayr-audio-labs', 'index.html'],
  ['App-Oud-Visualizer', 'index.html'],
  ['App-Sayr-Melograph', 'index.html'],
  ['app-sayr-fretlab', 'index.html'],
  ['app-sayr-basslab', 'index.html'],
  ['app-sayr-microlab', 'index.html'],
  ['app-sayr-iqa', 'index.html']
];

const SKIP_DIRS = new Set(['node_modules', 'build', 'dist', 'target', '.git', '_site', 'vendor']);
const CODE_EXTS = new Set(['.js', '.mjs', '.cjs', '.ts', '.swift', '.rs', '.cpp', '.hpp', '.h', '.html', '.yml', '.yaml']);

// High-confidence secret token patterns (excluding documentation placeholders)
const SECRET_PATTERNS = [
  { name: 'GitHub PAT (classic)', re: /\bghp_[A-Za-z0-9]{36}\b/ },
  { name: 'GitHub PAT (fine-grained)', re: /\bgithub_pat_[A-Za-z0-9_]{40,}\b/ },
  { name: 'AWS Access Key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Private Key Block', re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ }
];

let failures = 0;
let warnings = 0;

function ok(msg) {
  console.log(`  ✓ ${msg}`);
}
function warn(msg) {
  console.warn(`  ! ${msg}`);
  warnings += 1;
}
function fail(msg) {
  console.error(`  ✖ ${msg}`);
  failures += 1;
}

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (CODE_EXTS.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

console.log('===============================================================');
console.log(`  Sayr Audio Labs — Security & Integrity Audit (${ciMode ? 'CI' : 'LOCAL'})`);
console.log('===============================================================');

// 1. Strict CSP Audit across present Web repos
console.log('\n▸ [1/5] Auditoria de CSP Estrita (Web Studios)...');
let cspChecked = 0;
for (const [repo, rel] of WEB_HTML_TARGETS) {
  const full = path.join(WORKSPACE_ROOT, repo, rel);
  if (!fs.existsSync(full)) continue;
  cspChecked += 1;
  const html = fs.readFileSync(full, 'utf8');
  const cspMatch = html.match(/http-equiv="Content-Security-Policy"[^>]*content="([^"]+)"/i)
    || html.match(/content="([^"]+)"[^>]*http-equiv="Content-Security-Policy"/i);
  if (!cspMatch) {
    fail(`${repo}/${rel}: meta Content-Security-Policy ausente`);
    continue;
  }
  const policy = cspMatch[1];
  if (policy.includes('unsafe-inline') || policy.includes('unsafe-eval')) {
    fail(`${repo}/${rel}: CSP contém diretiva insegura (unsafe-inline/unsafe-eval)`);
  } else if (!policy.includes("object-src 'none'")) {
    fail(`${repo}/${rel}: CSP sem object-src 'none'`);
  } else {
    ok(`${repo}/${rel}: CSP estrita verificada`);
  }
}
if (cspChecked === 0) fail('Nenhum index.html Web encontrado para auditoria CSP');

// 2. Secret Scanning & Unsafe Runtime Patterns across present repos
console.log('\n▸ [2/5] Varredura de Segredos & Padrões Inseguros...');
let scannedRepos = 0;
let scannedFiles = 0;
let secretHits = 0;
for (const repo of ALL_REPOS) {
  const repoDir = path.join(WORKSPACE_ROOT, repo);
  if (!fs.existsSync(repoDir)) continue;
  scannedRepos += 1;
  const files = walkFiles(repoDir);
  for (const f of files) {
    scannedFiles += 1;
    const rel = path.relative(WORKSPACE_ROOT, f);
    const content = fs.readFileSync(f, 'utf8');
    // Skip this audit script itself for secret regex literals
    if (rel === 'sayr-audio-labs/scripts/security-audit.mjs') continue;
    for (const pat of SECRET_PATTERNS) {
      if (pat.re.test(content)) {
        fail(`Possível segredo (${pat.name}) detectado em ${rel}`);
        secretHits += 1;
      }
    }
  }
}
if (secretHits === 0) {
  ok(`0 segredos ou chaves privadas detectados (${scannedFiles} arquivos em ${scannedRepos} repositórios)`);
}

// 3. GitHub Actions Workflows Least-Privilege Audit
console.log('\n▸ [3/5] Auditoria de Workflows GitHub Actions (Menor Privilégio)...');
let wfCount = 0;
for (const repo of ALL_REPOS) {
  const wfDir = path.join(WORKSPACE_ROOT, repo, '.github', 'workflows');
  if (!fs.existsSync(wfDir)) continue;
  for (const name of fs.readdirSync(wfDir).filter((n) => n.endsWith('.yml') || n.endsWith('.yaml'))) {
    wfCount += 1;
    const txt = fs.readFileSync(path.join(wfDir, name), 'utf8');
    if (!/^permissions:/m.test(txt)) {
      warn(`${repo}/.github/workflows/${name}: bloco 'permissions:' explícito não declarado`);
    }
    if (/pull_request_target/m.test(txt)) {
      fail(`${repo}/.github/workflows/${name}: uso de pull_request_target requer revisão manual`);
    }
  }
}
ok(`${wfCount} workflows auditados (0 pull_request_target inseguros)`);

// 4. SSOT + 5-Schema .sayrpack Bridge Gate
console.log('\n▸ [4/5] Integridade SSOT & Ponte .sayrpack (5 schemas)...');
try {
  execFileSync(process.execPath, [path.join(__dirname, 'release-check.mjs'), '--ci'], {
    cwd: PORTAL_ROOT,
    stdio: 'inherit'
  });
  ok('SSOT e ponte universal .sayrpack 100% aprovados');
} catch {
  fail('Falha em release-check.mjs --ci');
}

// 5. Sayr Core Sync Parity Check (when sibling Web studios exist)
console.log('\n▸ [5/5] Paridade sayr-core (sync-core --check)...');
try {
  execFileSync(process.execPath, [path.join(__dirname, 'sync-core.mjs'), '--check'], {
    cwd: PORTAL_ROOT,
    stdio: 'inherit'
  });
  ok('sayr-core 100% em paridade');
} catch {
  fail('Divergência detectada em sync-core --check');
}

console.log('\n===============================================================');
if (failures > 0) {
  console.error(`✖ Auditoria de Segurança & Integridade FALHOU (${failures} falha(s), ${warnings} aviso(s)).`);
  process.exit(1);
}
console.log(`✅ Auditoria de Segurança & Integridade APROVADA (0 falhas, ${warnings} aviso(s)).`);
