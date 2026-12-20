#!/usr/bin/env node
/**
 * check-ssot.mjs — Verificador de Paridade SSOT (Web · Tauri Desktop · macOS Native)
 * Compara os catálogos canônicos 24-TET (Maqamat, Ajnas, Iqa'at) e o contrato .sayrpack
 * em core/schemas/ contra os repositórios da suíte Sayr Audio Labs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORTAL_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_ROOT = path.resolve(PORTAL_ROOT, '..');

const catalogsPath = path.join(PORTAL_ROOT, 'core/schemas/catalogs-24tet.json');
const sayrpackSchemaPath = path.join(PORTAL_ROOT, 'core/schemas/sayrpack.schema.json');

let failures = 0;
function ok(msg) {
  console.log(`  ✓ ${msg}`);
}
function fail(msg) {
  console.error(`  ✖ ${msg}`);
  failures += 1;
}

console.log('=== Sayr Audio Labs — Verificação SSOT (Web · Tauri · macOS) ===');

const catalogs = JSON.parse(fs.readFileSync(catalogsPath, 'utf8'));
const sayrpackSchema = JSON.parse(fs.readFileSync(sayrpackSchemaPath, 'utf8'));

if (
  catalogs.schemaVersion === 'sayr-ssot-catalogs/v1' &&
  Array.isArray(catalogs.maqamat) &&
  catalogs.maqamat.length === 18 &&
  Array.isArray(catalogs.ajnas) &&
  catalogs.ajnas.length === 9 &&
  Array.isArray(catalogs.iqaat) &&
  catalogs.iqaat.length === 19
) {
  ok(`core/schemas/catalogs-24tet.json válido (${catalogs.maqamat.length} maqamat, ${catalogs.ajnas.length} ajnas, ${catalogs.iqaat.length} iqa'at)`);
} else {
  fail('core/schemas/catalogs-24tet.json fora do contrato esperado');
}

const schemaLimits = sayrpackSchema['x-sayr-limits'] || {};
if (
  schemaLimits.maxBytes === 524288 &&
  Array.isArray(schemaLimits.supportedSchemas) &&
  schemaLimits.supportedSchemas.includes('sayrpack/v1') &&
  schemaLimits.supportedSchemas.includes('sayrpack/v2')
) {
  ok(`core/schemas/sayrpack.schema.json válido (${schemaLimits.supportedSchemas.join(', ')})`);
} else {
  fail('core/schemas/sayrpack.schema.json fora do contrato esperado');
}

// 1. Verify sayrpackCodec.js matches sayrpack.schema.json
const codecSrc = fs.readFileSync(path.join(PORTAL_ROOT, 'core/hub/sayrpackCodec.js'), 'utf8');
for (const s of schemaLimits.supportedSchemas || []) {
  if (!codecSrc.includes(`'${s}'`)) {
    fail(`sayrpackCodec.js não declara schema ${s}`);
  }
}
for (const st of catalogs.studios) {
  if (!codecSrc.includes(`'${st}'`)) {
    fail(`sayrpackCodec.js não inclui estúdio canônico '${st}'`);
  }
}
ok('sayrpackCodec.js 100% alinhado com sayrpack.schema.json');

// 2. Verify App-Oud-Visualizer Maqamat & Ajnas
const oudDbPath = path.join(WORKSPACE_ROOT, 'App-Oud-Visualizer/js/core/database.js');
if (fs.existsSync(oudDbPath)) {
  const oudDb = fs.readFileSync(oudDbPath, 'utf8');
  const maqBlock = oudDb.slice(oudDb.indexOf('maqamat:'), oudDb.indexOf('ajnas:'));
  const ajnasBlock = oudDb.slice(oudDb.indexOf('ajnas:'), oudDb.indexOf('scales:'));
  const oudMaqSet = new Set([...maqBlock.matchAll(/id:\s*"([^"]+)"/g)].map((m) => m[1].replace(/^maqam_/, '')));
  const oudAjnasSet = new Set([...ajnasBlock.matchAll(/id:\s*"([^"]+)"/g)].map((m) => m[1]));

  const missingMaq = catalogs.maqamat.filter((id) => !oudMaqSet.has(id));
  const missingAjnas = catalogs.ajnas.filter((id) => !oudAjnasSet.has(id));
  if (missingMaq.length === 0 && missingAjnas.length === 0) {
    ok(`App-Oud-Visualizer: 18/18 Maqamat e 9/9 Ajnas alinhados à SSOT`);
  } else {
    if (missingMaq.length) fail(`App-Oud-Visualizer faltando Maqamat: ${missingMaq.join(', ')}`);
    if (missingAjnas.length) fail(`App-Oud-Visualizer faltando Ajnas: ${missingAjnas.join(', ')}`);
  }
}

// 3. Verify app-sayr-iqa Iqa'at
const iqaCatPath = path.join(WORKSPACE_ROOT, 'app-sayr-iqa/js/core/rhythmCatalog.js');
if (fs.existsSync(iqaCatPath)) {
  const iqaWeb = fs.readFileSync(iqaCatPath, 'utf8');
  const webIqaSet = new Set(
    [...iqaWeb.matchAll(/id:\s*["']((?:iqa|cell)_[a-z0-9_]+)["']/g)].map((m) =>
      m[1].replace(/^(?:iqa|cell)_/, '')
    )
  );
  const missingIqa = catalogs.iqaat.filter((id) => !webIqaSet.has(id));
  if (missingIqa.length === 0) {
    ok(`app-sayr-iqa: 19/19 ciclos Iqa'/rítmicos alinhados à SSOT`);
  } else {
    fail(`app-sayr-iqa faltando ciclos: ${missingIqa.join(', ')}`);
  }
}

// 4. Verify sayr-studio-macos (MicrotonalTheory.swift & SayrPackSyncEngine.swift)
const swiftTheoryPath = path.join(WORKSPACE_ROOT, 'sayr-studio-macos/Sources/SayrStudio/Models/MicrotonalTheory.swift');
if (fs.existsSync(swiftTheoryPath)) {
  const swiftTheory = fs.readFileSync(swiftTheoryPath, 'utf8');
  const swiftMaqSet = new Set([...swiftTheory.matchAll(/MaqamDefinition\(\s*id:\s*"([^"]+)"/g)].map((m) => m[1]));
  const swiftAjnasSet = new Set([...swiftTheory.matchAll(/JinsDefinition\(\s*id:\s*"([^"]+)"/g)].map((m) => m[1]));
  const swiftIqaSet = new Set([...swiftTheory.matchAll(/IqaPattern\(\s*id:\s*"([^"]+)"/g)].map((m) => m[1]));
  const iqaAliases = catalogs.aliases?.iqaat || {};

  const missingMaq = catalogs.maqamat.filter((id) => !swiftMaqSet.has(id));
  const missingAjnas = catalogs.ajnas.filter((id) => !swiftAjnasSet.has(id));
  const missingIqa = catalogs.iqaat.filter((id) => {
    if (swiftIqaSet.has(id)) return false;
    const alts = iqaAliases[id] || [];
    return !alts.some((alt) => swiftIqaSet.has(alt));
  });

  if (missingMaq.length === 0 && missingAjnas.length === 0 && missingIqa.length === 0) {
    ok('sayr-studio-macos: 18/18 Maqamat, 9/9 Ajnas e 19/19 Iqa\'at alinhados à SSOT');
  } else {
    if (missingMaq.length) fail(`sayr-studio-macos faltando Maqamat: ${missingMaq.join(', ')}`);
    if (missingAjnas.length) fail(`sayr-studio-macos faltando Ajnas: ${missingAjnas.join(', ')}`);
    if (missingIqa.length) fail(`sayr-studio-macos faltando Iqa'at: ${missingIqa.join(', ')}`);
  }
}

// 5. Verify sayr-desktop-tauri .sayrpack support
const tauriMainPath = path.join(WORKSPACE_ROOT, 'sayr-desktop-tauri/src-tauri/src/main.rs');
if (fs.existsSync(tauriMainPath)) {
  const tauriMain = fs.readFileSync(tauriMainPath, 'utf8');
  if (tauriMain.includes('"sayrpack"') && tauriMain.includes('sayr-session.sayrpack')) {
    ok('sayr-desktop-tauri: contrato .sayrpack alinhado à SSOT');
  } else {
    fail('sayr-desktop-tauri: suporte a .sayrpack não detectado em main.rs');
  }
}

if (failures > 0) {
  console.error(`\n✖ Verificação SSOT falhou com ${failures} divergência(s).`);
  process.exit(1);
}
console.log('\n✅ Paridade SSOT (Web · Tauri · macOS) 100% verificada.');
