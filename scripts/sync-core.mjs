#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HUB_DIR = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(HUB_DIR, 'core', 'manifest.json');

const args = new Set(process.argv.slice(2));
const applyMode = args.has('--apply');
const checkMode = args.has('--check') || !applyMode;

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);

let driftCount = 0;
let updatedCount = 0;
let verifiedCount = 0;

console.log(`=== Sayr Core ${applyMode ? 'Sync (--apply)' : 'Parity Check (--check)'} · v${manifest.version} ===`);

for (const mod of manifest.modules) {
  const srcFull = path.join(HUB_DIR, mod.source);
  if (!fs.existsSync(srcFull)) {
    console.error(`  [ERRO] Fonte ausente em sayr-core: ${mod.source}`);
    process.exit(1);
  }
  const srcBuf = fs.readFileSync(srcFull);
  const srcHash = sha256(srcBuf);

  for (const [repoKey, targetRel] of Object.entries(mod.targets)) {
    const repoDir = path.resolve(HUB_DIR, manifest.repos[repoKey]);
    if (!fs.existsSync(repoDir)) {
      console.log(`  [SKIP] Repo ausente localmente: ${repoKey} (${repoDir})`);
      continue;
    }
    const targetFull = path.join(repoDir, targetRel);
    const exists = fs.existsSync(targetFull);
    const targetHash = exists ? sha256(fs.readFileSync(targetFull)) : 'MISSING';

    if (targetHash === srcHash) {
      verifiedCount += 1;
      console.log(`  [OK] ${mod.id.padEnd(24)} -> ${repoKey}:${targetRel} (${srcHash})`);
      continue;
    }

    if (applyMode) {
      fs.mkdirSync(path.dirname(targetFull), { recursive: true });
      fs.writeFileSync(targetFull, srcBuf);
      updatedCount += 1;
      console.log(`  [SYNC] ${mod.id.padEnd(24)} -> ${repoKey}:${targetRel} (${targetHash} -> ${srcHash})`);
    } else {
      driftCount += 1;
      console.error(`  [DRIFT] ${mod.id.padEnd(24)} -> ${repoKey}:${targetRel} (core=${srcHash}, repo=${targetHash})`);
    }
  }
}

if (checkMode && driftCount > 0) {
  console.error(`\n❌ Encontrada divergência em ${driftCount} arquivo(s). Execute: npm run sync:core`);
  process.exit(1);
}

console.log(`\n✅ Sayr Core ${applyMode ? `sincronizado (${updatedCount} atualizados, ${verifiedCount} já alinhados)` : `100% em paridade (${verifiedCount} alvos verificados)`}!`);
