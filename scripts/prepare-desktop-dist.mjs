#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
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

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

let copiedCount = 0;

function copyRecursive(src, dst) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry === '.DS_Store' || entry.startsWith('.')) continue;
      copyRecursive(path.join(src, entry), path.join(dst, entry));
    }
    return;
  }
  fs.copyFileSync(src, dst);
  copiedCount += 1;
}

for (const rel of STATIC_ENTRIES) {
  const src = path.join(ROOT, rel);
  if (!fs.existsSync(src)) continue;
  copyRecursive(src, path.join(DIST, rel));
}

console.log(`✓ Sayr Desktop dist preparado em desktop-tauri/dist (${copiedCount} arquivos estáticos limpos, sem .git/target).`);
