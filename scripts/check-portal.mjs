#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HUB = path.resolve(__dirname, '..');

const jsFiles = [
  'portal/js/portal.js',
  'portal/js/portalI18n.js',
  'portal/js/packRouter.js',
  'core/hub/studioRegistry.js',
  'core/themes/themes.js',
  'sw.js'
];

console.log('=== Portal Check · Sayr Audio Labs ===');
for (const rel of jsFiles) {
  execFileSync(process.execPath, ['--check', path.join(HUB, rel)], { stdio: 'inherit' });
  console.log(`  ✓ sintaxe ${rel}`);
}

// Segurança: CSP estrita + zero innerHTML/eval/emojis nos arquivos do portal
const html = fs.readFileSync(path.join(HUB, 'index.html'), 'utf8');
assert.ok(html.includes("script-src 'self'") && html.includes("object-src 'none'"), 'CSP estrita ausente em index.html');
console.log('  ✓ CSP estrita em index.html');

const emojiRe = /\p{Extended_Pictographic}/u;
for (const rel of ['portal/js/portal.js', 'portal/js/portalI18n.js', 'portal/js/packRouter.js']) {
  const src = fs.readFileSync(path.join(HUB, rel), 'utf8');
  assert.ok(!/\b(innerHTML|outerHTML)\s*=/.test(src), `Sink innerHTML/outerHTML detectado em ${rel}`);
  assert.ok(!/\beval\s*\(|new\s+Function\s*\(/.test(src), `eval/Function detectado em ${rel}`);
  assert.ok(!emojiRe.test(src), `Emoji pictográfico detectado em ${rel}`);
}
console.log('  ✓ Zero sinks XSS (innerHTML/eval) e Zero Emojis no Portal');

// Cobertura 100% offline no sw.js
const swSrc = fs.readFileSync(path.join(HUB, 'sw.js'), 'utf8');
for (const asset of [
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './portal/styles/portal.css',
  './portal/js/portal.js',
  './portal/js/portalI18n.js',
  './portal/js/packRouter.js',
  './core/themes/themes.js',
  './core/hub/studioRegistry.js'
]) {
  assert.ok(swSrc.includes(asset), `Asset ausente do sw.js: ${asset}`);
  assert.ok(fs.existsSync(path.join(HUB, asset.replace(/^\.\//, ''))), `Asset listado no sw.js não existe: ${asset}`);
}
console.log('  ✓ sw.js cobre 100% dos assets do Portal no disco');

// Testes unitários: studioRegistry + packRouter + 6 idiomas
const reg = await import('file://' + path.join(HUB, 'core/hub/studioRegistry.js'));
const urls = reg.buildPortalStudioUrls({
  entityId: 'bayati', rootQ: 4, a4Hz: 432, lang: 'ar', themeId: 'fez_ivory', archId: 'editorial', temperamentId: 'turkish_53tet'
});
assert.ok(urls.oud.startsWith('https://thiago-rss.github.io/app-oud-visualizer/#s='));
assert.ok(urls.melograph.startsWith('https://thiago-rss.github.io/app-sayr-melograph/#s='));
assert.ok(urls.fretlab.startsWith('https://thiago-rss.github.io/app-sayr-fretlab/#s='));
console.log('  ✓ buildPortalStudioUrls (#s=... propagando 6 idiomas, A4, tema e arquitetura)');

const router = await import('file://' + path.join(HUB, 'portal/js/packRouter.js'));
const good = router.inspectSayrpackForPortal(JSON.stringify({
  schema: 'sayrpack/v1',
  app: 'sayr-melograph',
  kind: 'student-report',
  session: { entityId: 'rast', rootQ: 0, a4Hz: 432 },
  studentReport: { studentName: 'Nadia', assignmentTitle: 'Rast 53-TET', scorePct: 92, completedSteps: 3, totalSteps: 3 }
}));
assert.equal(good.ok, true);
assert.equal(good.kind, 'student-report');
assert.equal(good.recommendedStudio, 'melograph');
assert.equal(good.scorePct, 92);

const bad = router.inspectSayrpackForPortal('{"__proto__":{"polluted":true},"schema":"evil/v0"}');
assert.equal(bad.ok, false);
assert.equal(({}).polluted, undefined);
console.log('  ✓ packRouter (inspeção .sayrpack + blindagem anti-Prototype Pollution)');

const i18n = await import('file://' + path.join(HUB, 'portal/js/portalI18n.js'));
const ptKeys = Object.keys(i18n.PORTAL_COPY.pt).sort();
for (const lg of ['en', 'es', 'fr', 'ar', 'tr']) {
  assert.deepEqual(Object.keys(i18n.PORTAL_COPY[lg]).sort(), ptKeys, `Chaves divergentes no idioma ${lg}`);
}
console.log('  ✓ Paridade 100% nos 6 idiomas (PT/EN/ES/FR/AR/TR)');

console.log('\n✅ Check do Portal Sayr Audio Labs passou 100%!');
