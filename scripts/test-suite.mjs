#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HUB_DIR = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(HUB_DIR, 'core/manifest.json'), 'utf8'));

console.log('=== 1. Auditoria de Paridade sayr-core ===');
execFileSync(process.execPath, [path.join(HUB_DIR, 'scripts/sync-core.mjs'), '--check'], { stdio: 'inherit' });

console.log('\n=== 2. Validação de Sintaxe em sayr-core ===');
for (const mod of manifest.modules) {
  const full = path.join(HUB_DIR, mod.source);
  if (mod.source.endsWith('.css')) {
    const css = fs.readFileSync(full, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(["'])(?:\\.|(?!\1).)*\1/g, '');
    const opens = (css.match(/\{/g) || []).length;
    const closes = (css.match(/\}/g) || []).length;
    if (opens === 0 || opens !== closes) {
      throw new Error(`CSS inválido ou chaves desbalanceadas em ${mod.source} ({=${opens}, }=${closes})`);
    }
    console.log(`  ✓ ${mod.source} (CSS · ${opens} blocos)`);
  } else {
    execFileSync(process.execPath, ['--check', full], { stdio: 'inherit' });
    console.log(`  ✓ ${mod.source}`);
  }
}
execFileSync(process.execPath, ['--check', path.join(HUB_DIR, 'core/hub/studioRegistry.js')], { stdio: 'inherit' });
console.log('  ✓ core/hub/studioRegistry.js');

console.log('\n=== 2a. Malha de Interoperabilidade 5x5 + Portal (#s=...) ===');
execFileSync(process.execPath, [path.join(HUB_DIR, 'scripts/check-mesh-5x5.mjs')], { stdio: 'inherit' });

console.log('\n=== 2b. Stress QA de Audio, DSP Engine Nivel 1 & MIDI Thru/MTS ===');
execFileSync(process.execPath, [path.join(HUB_DIR, 'scripts/check-dsp-stress.mjs')], { stdio: 'inherit' });

console.log('\n=== 2c. Portal Vitrine (check-portal + smoke-portal) ===');
execFileSync(process.execPath, [path.join(HUB_DIR, 'scripts/check-portal.mjs')], { stdio: 'inherit' });
if (!process.argv.includes('--fast')) {
  execFileSync(process.execPath, [path.join(HUB_DIR, 'scripts/smoke-portal.mjs')], { stdio: 'inherit' });
}

const skipE2E = process.argv.includes('--fast');
for (const [repoKey, relDir] of Object.entries(manifest.repos)) {
  const dir = path.resolve(HUB_DIR, relDir);
  if (!fs.existsSync(dir)) continue;
  console.log(`\n=== 3. [${repoKey}] check.mjs${skipE2E ? '' : ' + smoke-browser.mjs'} ===`);
  execFileSync(process.execPath, ['scripts/check.mjs'], { cwd: dir, stdio: 'inherit' });
  if (!skipE2E && fs.existsSync(path.join(dir, 'scripts/smoke-browser.mjs'))) {
    execFileSync(process.execPath, ['scripts/smoke-browser.mjs'], { cwd: dir, stdio: 'inherit' });
  }
}

console.log('\n✅ Suíte Sayr Audio Labs validada 100% verde!');
