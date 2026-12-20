#!/usr/bin/env node
/**
 * qa-suite.mjs — Gate Unificado de QA, Paridade e Segurança Offline-First da Suíte Sayr Audio Labs
 * Executa:
 *  1. check:core (sincronia SSOT sayr-core)
 *  2. check:portal (integridade do Portal)
 *  3. Testes de integridade de todos os 6 estúdios web locais (quando presentes)
 *  4. Gate Zero External CDN (fonts.googleapis.com, fonts.gstatic.com, jsdelivr, unpkg, cdnjs)
 *     em todos os 7 repositórios web + tauri.conf.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORTAL_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_ROOT = path.resolve(PORTAL_ROOT, '..');

const WEB_STUDIOS = [
  { name: 'App-Oud-Visualizer', scripts: ['test:integrity'] },
  { name: 'app-sayr-fretlab', scripts: ['test:integrity'] },
  { name: 'app-sayr-basslab', scripts: ['test:integrity', 'check', 'test'] },
  { name: 'App-Sayr-Melograph', scripts: ['test:integrity', 'test'] },
  { name: 'app-sayr-iqa', scripts: ['test:integrity', 'check', 'test'] },
  { name: 'app-sayr-microlab', scripts: ['test:integrity', 'test'] }
];

const CDN_PATTERNS = [
  /fonts\.googleapis\.com/i,
  /fonts\.gstatic\.com/i,
  /cdn\.jsdelivr\.net/i,
  /unpkg\.com/i,
  /cdnjs\.cloudflare\.com/i
];

const SCAN_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json']);
const IGNORE_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'target', 'coverage', '.playwright-cli', 'scripts', 'tests']);

let failures = 0;

function runStep(label, cmd, args, cwd) {
  process.stdout.write(`\n▸ [QA] ${label}...\n`);
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: process.env });
  if (res.status !== 0) {
    console.error(`✖ FALHOU: ${label} (exit ${res.status})`);
    failures += 1;
    return false;
  }
  console.log(`✓ OK: ${label}`);
  return true;
}

function scanForExternalCDNs(dirPath, repoName, hits) {
  if (!fs.existsSync(dirPath)) return;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      scanForExternalCDNs(full, repoName, hits);
    } else if (entry.isFile() && SCAN_EXTS.has(path.extname(entry.name).toLowerCase())) {
      if (entry.name === 'qa-suite.mjs') continue;
      const content = fs.readFileSync(full, 'utf8');
      for (const rx of CDN_PATTERNS) {
        if (rx.test(content)) {
          hits.push(`${repoName}/${path.relative(path.join(WORKSPACE_ROOT, repoName), full)} -> ${rx}`);
        }
      }
    }
  }
}

// 1. Core, SSOT & Portal checks
runStep('sayr-audio-labs · check:core', 'npm', ['run', 'check:core'], PORTAL_ROOT);
runStep('sayr-audio-labs · check:ssot', 'npm', ['run', 'check:ssot'], PORTAL_ROOT);
runStep('sayr-audio-labs · check:portal', 'npm', ['run', 'check:portal'], PORTAL_ROOT);

// 2. Integrity tests across all 6 web studios
for (const studio of WEB_STUDIOS) {
  const studioDir = path.join(WORKSPACE_ROOT, studio.name);
  const pkgPath = path.join(studioDir, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    console.log(`⊘ Pulando ${studio.name} (não encontrado em ${studioDir})`);
    continue;
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const scriptName = studio.scripts.find((s) => pkg.scripts && pkg.scripts[s]);
  if (!scriptName) {
    console.log(`⊘ ${studio.name}: sem script de integridade definido`);
    continue;
  }
  runStep(`${studio.name} · npm run ${scriptName}`, 'npm', ['run', scriptName], studioDir);
}

// 3. Zero External CDN Gate across 7 web repos + Tauri config
process.stdout.write('\n▸ [QA] Gate Zero External CDN (7 repos web + Tauri)...\n');
const cdnHits = [];
for (const repo of ['sayr-audio-labs', ...WEB_STUDIOS.map((s) => s.name)]) {
  scanForExternalCDNs(path.join(WORKSPACE_ROOT, repo), repo, cdnHits);
}
const tauriConf = path.join(WORKSPACE_ROOT, 'sayr-desktop-tauri', 'src-tauri', 'tauri.conf.json');
if (fs.existsSync(tauriConf)) {
  const txt = fs.readFileSync(tauriConf, 'utf8');
  for (const rx of CDN_PATTERNS) {
    if (rx.test(txt)) cdnHits.push(`sayr-desktop-tauri/src-tauri/tauri.conf.json -> ${rx}`);
  }
}

if (cdnHits.length > 0) {
  console.error('✖ FALHOU: Referências a CDN externa detectadas:');
  for (const h of cdnHits) console.error('  -', h);
  failures += 1;
} else {
  console.log('✓ OK: Zero External CDN confirmado em todos os repositórios.');
}


// 4. Zero DOM XSS Sinks Gate across all 7 web repos
process.stdout.write('\n▸ [QA] Gate Zero DOM XSS Sinks (innerHTML/document.write/eval em 7 repos web)...\n');
const DOM_SINK_PATTERNS = [
  { name: 'innerHTML', rx: /\.innerHTML\b/ },
  { name: 'outerHTML', rx: /\.outerHTML\b/ },
  { name: 'insertAdjacentHTML', rx: /\.insertAdjacentHTML\b/ },
  { name: 'document.write', rx: /document\.write\b/ },
  { name: 'eval(', rx: /\beval\s*\(/ },
  { name: 'new Function(', rx: /\bnew\s+Function\s*\(/ }
];
const sinkHits = [];
function scanForDomSinks(dirPath, repoName) {
  if (!fs.existsSync(dirPath)) return;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      scanForDomSinks(full, repoName);
    } else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.mjs'))) {
      if (entry.name === 'qa-suite.mjs') continue;
      const content = fs.readFileSync(full, 'utf8');
      for (const { name, rx } of DOM_SINK_PATTERNS) {
        if (rx.test(content)) {
          sinkHits.push(`${repoName}/${path.relative(path.join(WORKSPACE_ROOT, repoName), full)} -> ${name}`);
        }
      }
    }
  }
}
for (const repo of ['sayr-audio-labs', ...WEB_STUDIOS.map((s) => s.name)]) {
  scanForDomSinks(path.join(WORKSPACE_ROOT, repo), repo);
}
if (sinkHits.length > 0) {
  console.error('✖ FALHOU: Sinks DOM/XSS proibidos detectados:');
  for (const h of sinkHits) console.error('  -', h);
  failures += 1;
} else {
  console.log('✓ OK: Zero DOM XSS Sinks confirmado em todos os 7 repositórios web.');
}

// 5. Strict CSP Gate (Zero 'unsafe-inline', zero inline <style>, zero style="..." in HTML across 7 web repos)
process.stdout.write("\n▸ [QA] Gate Strict CSP 7/7 (zero 'unsafe-inline' e zero inline styles em HTML)...\n");
const cspHits = [];
for (const repo of ['sayr-audio-labs', ...WEB_STUDIOS.map((s) => s.name)]) {
  const repoDir = path.join(WORKSPACE_ROOT, repo);
  if (!fs.existsSync(repoDir)) continue;
  for (const entry of fs.readdirSync(repoDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    const full = path.join(repoDir, entry.name);
    const html = fs.readFileSync(full, 'utf8');
    if (/'unsafe-inline'/i.test(html)) {
      cspHits.push(`${repo}/${entry.name} -> contém 'unsafe-inline'`);
    }
    if (/<style[\s>]/i.test(html)) {
      cspHits.push(`${repo}/${entry.name} -> contém tag <style> inline`);
    }
    if (/\sstyle\s*=\s*["']/i.test(html)) {
      cspHits.push(`${repo}/${entry.name} -> contém atributo style="..." inline`);
    }
  }
}
if (cspHits.length > 0) {
  console.error('✖ FALHOU: Violações de Strict CSP detectadas:');
  for (const h of cspHits) console.error('  -', h);
  failures += 1;
} else {
  console.log("✓ OK: Strict CSP 7/7 confirmado (zero 'unsafe-inline', zero <style>, zero style=).");
}

if (failures > 0) {
  console.error(`\n✖ QA Suite finalizada com ${failures} falha(s).`);
  process.exit(1);
}
console.log('\n✓ QA Suite Unificada Sayr Audio Labs: 100% APROVADA.');
