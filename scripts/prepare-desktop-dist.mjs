#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WORKSPACE_PARENT = path.resolve(ROOT, '..');
const DIST = path.join(ROOT, 'desktop-tauri', 'dist');

const STATIC_ENTRIES = [
  'index.html',
  'studio.html',
  'manifest.json',
  'sw.js',
  'assets',
  'core',
  'portal'
];

const SIBLING_STUDIOS = [
  { id: 'oud', dir: 'App-Oud-Visualizer' },
  { id: 'fretlab', dir: 'app-sayr-fretlab' },
  { id: 'microlab', dir: 'app-sayr-microlab' },
  { id: 'melograph', dir: 'App-Sayr-Melograph' },
  { id: 'iqa', dir: 'app-sayr-iqa' }
];

const EXCLUDED_DIRS = new Set([
  '.git',
  '.github',
  'node_modules',
  'scripts',
  'docs',
  'tests',
  'test-results',
  'playwright-report',
  'desktop-tauri',
  'target'
]);

const EXCLUDED_FILES = new Set([
  '.DS_Store',
  '.gitignore',
  '.nojekyll',
  'package.json',
  'package-lock.json',
  'playwright.config.js',
  'playwright.config.mjs'
]);

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

let copiedCount = 0;

function copyRecursive(src, dst, filterMode = false) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry === '.DS_Store' || entry.startsWith('.')) continue;
      if (filterMode && EXCLUDED_DIRS.has(entry)) continue;
      copyRecursive(path.join(src, entry), path.join(dst, entry), filterMode);
    }
    return;
  }
  const base = path.basename(src);
  if (filterMode && (EXCLUDED_FILES.has(base) || base.endsWith('.md'))) return;
  fs.copyFileSync(src, dst);
  copiedCount += 1;
}

for (const rel of STATIC_ENTRIES) {
  const src = path.join(ROOT, rel);
  if (!fs.existsSync(src)) continue;
  copyRecursive(src, path.join(DIST, rel), false);
}

const bundledStudios = [];
const studiosDstRoot = path.join(DIST, 'studios');
fs.mkdirSync(studiosDstRoot, { recursive: true });

for (const st of SIBLING_STUDIOS) {
  const srcDir = path.join(WORKSPACE_PARENT, st.dir);
  if (!fs.existsSync(path.join(srcDir, 'index.html'))) continue;
  copyRecursive(srcDir, path.join(studiosDstRoot, st.id), true);
  bundledStudios.push(st.id);
}

fs.writeFileSync(
  path.join(studiosDstRoot, 'manifest.json'),
  JSON.stringify({
    version: '2.23.0',
    bundled: bundledStudios,
    offlineReady: bundledStudios.length === SIBLING_STUDIOS.length
  }, null, 2)
);

console.log(
  `✓ Sayr Desktop dist preparado em desktop-tauri/dist (${copiedCount} arquivos estáticos limpos · ${bundledStudios.length}/5 estúdios offline embutidos: ${bundledStudios.join(', ') || 'nenhum'}).`
);
