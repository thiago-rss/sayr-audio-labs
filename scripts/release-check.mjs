#!/usr/bin/env node
/**
 * release-check.mjs — Checklist Automatizado de Release Unificado (Sayr Audio Labs)
 * Executa em um único comando offline-first:
 *   1. Gate SSOT (catalogs-24tet.json + sayrpack.schema.json)
 *   2. Gate Web QA Suite (sintaxe, CSP estrita 7/7, higiene offline, paridade)
 *   3. Gate Universal .sayrpack (paridade 5-schema Web v1/v2/v3/oudpack <-> macOS 1.0 + anti-prototype-pollution)
 *   4. Gate Sync Core (paridade de módulos compartilhados sayr-core)
 *   5. Inventário de Release dos 9 repositórios (branch, dirty, commits à frente)
 *   6. (Opcional com --full) Bateria nativa macOS C++20 DSP + Swift (sayr-studio-macos/scripts/run-tests.sh)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inspectSayrpackEnvelope, buildCanonicalSayrpackEnvelope } from '../core/hub/sayrpackCodec.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORTAL_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_ROOT = path.resolve(PORTAL_ROOT, '..');
const fullMode = process.argv.includes('--full');
const ciMode = process.argv.includes('--ci');

const REPOS = [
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

let failed = 0;

function runStep(label, cmd, args, cwd = PORTAL_ROOT) {
  process.stdout.write(`\n▸ [Release Gate] ${label}...\n`);
  try {
    execFileSync(cmd, args, { cwd, stdio: 'inherit' });
    console.log(`  ✓ ${label}`);
    return true;
  } catch (err) {
    console.error(`  ✖ FALHA em ${label} (exit=${err?.status ?? 1})`);
    failed += 1;
    return false;
  }
}

console.log('===============================================================');
console.log(`  Sayr Audio Labs — Unified Release Check (${fullMode ? 'FULL' : (ciMode ? 'CI-STANDALONE' : 'STANDARD')})`);
console.log('===============================================================');

// Gate 1: SSOT
runStep('1/5 Verificação SSOT (Web · Tauri · macOS)', process.execPath, [path.join(__dirname, 'check-ssot.mjs')]);

// Gate 2: Web QA Suite (Syntax, Strict CSP 7/7, Offline Hygiene — local multi-repo)
if (!ciMode) {
  runStep('2/5 Suíte QA Web (Sintaxe, CSP Estrita, Higiene Offline)', process.execPath, [path.join(__dirname, 'qa-suite.mjs')]);
}

// Gate 3: Universal .sayrpack 5-Schema Cross-Platform Parity
process.stdout.write('\n▸ [Release Gate] 3/5 Paridade Universal .sayrpack (Web v1/v2/v3/oudpack <-> macOS 1.0)...\n');
try {
  const fixtures = [
    {
      name: 'Web sayrpack/v1',
      payload: buildCanonicalSayrpackEnvelope({
        app: 'App-Oud-Visualizer',
        kind: 'session',
        session: { entityId: 'maqam_bayati', rootQ: 4, a4Hz: 435, temperamentId: 'cairo', rhythmId: 'maqsum', bpm: 98 },
        meta: { title: 'Sessão Bayati Web' }
      }),
      expect: { schema: 'sayrpack/v1', entityId: 'bayati', rootQ: 4, a4Hz: 435, bpm: 98, studio: 'oud' }
    },
    {
      name: 'Web sayrpack/v2 Trail',
      payload: {
        schema: 'sayrpack/v2',
        app: 'sayr-audio-labs',
        kind: 'multi-studio-trail',
        session: { entityId: 'rast', rootQ: 0, a4Hz: 440, bpm: 100 },
        trail: { title: 'Trilha Rast', steps: [{ studio: 'fretlab', title: 'Passo 1' }] }
      },
      expect: { schema: 'sayrpack/v2', entityId: 'rast', rootQ: 0, a4Hz: 440, bpm: 100, studio: 'fretlab' }
    },
    {
      name: 'Web/Tauri flat sayrpack/v3',
      payload: {
        schema: 'sayrpack/v3',
        source: 'sayr-web',
        entityId: 'hijaz',
        rootQ: 4,
        bpm: 116,
        a4Hz: 432,
        iqaId: 'baladi',
        temperamentId: '24-TET'
      },
      expect: { schema: 'sayrpack/v3', entityId: 'hijaz', rootQ: 4, a4Hz: 432, bpm: 116, studio: 'oud' }
    },
    {
      name: 'Legacy oudpack/v1',
      payload: {
        schema: 'oudpack/v1',
        app: 'oud',
        session: { scaleId: 'nahawand', rootQ: 0, a4Hz: 440, bpm: 92 }
      },
      expect: { schema: 'oudpack/v1', entityId: 'nahawand', rootQ: 0, a4Hz: 440, bpm: 92, studio: 'oud' }
    },
    {
      name: 'macOS Native SayrPackBundle (sayrpack/1.0)',
      payload: {
        schemaVersion: 'sayrpack/1.0',
        originPlatform: 'macos-native',
        title: 'Estudo Rast macOS',
        project: {
          title: 'Estudo Rast macOS',
          maqamId: 'rast',
          rootQuarterTone: 0,
          a4Hz: 440.0,
          temperament: 'Cairo',
          timbre: 'oud',
          iqaId: 'maqsum',
          bpm: 104
        }
      },
      expect: { schema: 'sayrpack/1.0', entityId: 'rast', rootQ: 0, a4Hz: 440, bpm: 104, studio: 'oud' }
    }
  ];

  for (const fx of fixtures) {
    const res = inspectSayrpackEnvelope(fx.payload);
    if (!res.ok) throw new Error(`${fx.name}: inspect failed (${res.error})`);
    if (res.schema !== fx.expect.schema) throw new Error(`${fx.name}: schema mismatch (${res.schema})`);
    if (res.context.entityId !== fx.expect.entityId) throw new Error(`${fx.name}: entityId mismatch (${res.context.entityId})`);
    if (res.context.rootQ !== fx.expect.rootQ) throw new Error(`${fx.name}: rootQ mismatch (${res.context.rootQ})`);
    if (res.context.a4Hz !== fx.expect.a4Hz) throw new Error(`${fx.name}: a4Hz mismatch (${res.context.a4Hz})`);
    if (res.context.bpm !== fx.expect.bpm) throw new Error(`${fx.name}: bpm mismatch (${res.context.bpm})`);
    if (res.recommendedStudio !== fx.expect.studio) throw new Error(`${fx.name}: studio mismatch (${res.recommendedStudio})`);
  }

  // Negative security checks: invalid schema + prototype pollution stripping
  const bad = inspectSayrpackEnvelope({ schema: 'evil/9.9', session: { entityId: 'rast' } });
  if (bad.ok) throw new Error('Invalid schema was not rejected');
  const polluted = JSON.parse('{"schema":"sayrpack/v1","__proto__":{"polluted":true},"session":{"entityId":"rast"}}');
  const cleanRes = inspectSayrpackEnvelope(polluted);
  if (!cleanRes.ok || ({}).polluted === true) throw new Error('Prototype pollution check failed');

  console.log(`  ✓ 5/5 schemas .sayrpack validados (v1, v2, v3, oudpack/v1, macOS 1.0) + segurança anti-pollution`);
} catch (err) {
  console.error(`  ✖ FALHA na paridade .sayrpack: ${err.message}`);
  failed += 1;
}

// Gate 4: Sayr Core Sync Check (local multi-repo)
if (!ciMode) {
  runStep('4/5 Paridade sayr-core (sync-core --check)', process.execPath, [path.join(__dirname, 'sync-core.mjs'), '--check']);

  // Gate 5: 9-Repo Ecosystem Release Inventory
  process.stdout.write('\n▸ [Release Gate] 5/5 Inventário Git dos 9 repositórios...\n');
  for (const name of REPOS) {
    const dir = path.join(WORKSPACE_ROOT, name);
    if (!fs.existsSync(dir)) {
      console.log(`  [SKIP] ${name.padEnd(22)} (ausente localmente)`);
      continue;
    }
    const branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
    const shortSha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
    const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8' }).trim().split('\n').filter(Boolean).length;
    let ahead = '0';
    try {
      ahead = execFileSync('git', ['rev-list', '--count', '@{u}..HEAD'], { cwd: dir, encoding: 'utf8' }).trim();
    } catch {
      ahead = '?';
    }
    console.log(`  • ${name.padEnd(22)} ${branch}@${shortSha}  dirty=${dirty}  ahead=${ahead}`);
  }
}

// Optional Gate 6 (--full): macOS C++20 DSP + Swift Test Suite
if (fullMode) {
  const macTests = path.join(WORKSPACE_ROOT, 'sayr-studio-macos', 'scripts', 'run-tests.sh');
  if (fs.existsSync(macTests)) {
    runStep('6/6 Suíte Nativa macOS (C++20 DSP Golden + Swift)', 'bash', [macTests], path.join(WORKSPACE_ROOT, 'sayr-studio-macos'));
  }
}

console.log('\n===============================================================');
if (failed > 0) {
  console.error(`✖ Release Check FALHOU com ${failed} gate(s) reprovado(s).`);
  process.exit(1);
}
console.log('✅ Release Check Unificado 100% APROVADO.');
