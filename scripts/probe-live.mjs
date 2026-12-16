#!/usr/bin/env node
// @ts-check
/**
 * probe-live.mjs — Auditoria HTTP pós-deploy (GitHub Pages) contra respostas != 200 e artefatos 0B nos 6 sites.
 */
const TARGETS = [
  { key: 'portal',    url: 'https://thiago-rss.github.io/sayr-audio-labs/',     files: ['', 'portal/js/portal.js', 'sw.js', 'manifest.json'] },
  { key: 'oud',       url: 'https://thiago-rss.github.io/app-oud-visualizer/',  files: ['', 'js/main.js', 'sw.js', 'manifest.json'] },
  { key: 'melograph', url: 'https://thiago-rss.github.io/app-sayr-melograph/',  files: ['', 'js/main.js', 'sw.js', 'manifest.json'] },
  { key: 'fretlab',   url: 'https://thiago-rss.github.io/app-sayr-fretlab/',    files: ['', 'js/main.js', 'sw.js', 'manifest.json'] },
  { key: 'microlab',  url: 'https://thiago-rss.github.io/app-sayr-microlab/',   files: ['', 'js/main.js', 'sw.js', 'manifest.json'] },
  { key: 'iqa',       url: 'https://thiago-rss.github.io/app-sayr-iqa/',        files: ['', 'js/main.js', 'sw.js', 'manifest.json'] }
];

console.log('=== Probe HTTP Pós-Deploy · Sayr Audio Labs (6 sites GitHub Pages · Anti-0B) ===');
let failures = 0;

for (const site of TARGETS) {
  const parts = [];
  for (const rel of site.files) {
    const target = site.url + rel + '?probe=' + Date.now();
    try {
      const res = await fetch(target, { signal: AbortSignal.timeout(10000) });
      const buf = await res.arrayBuffer();
      const ok = res.status === 200 && buf.byteLength > 0;
      if (!ok) failures += 1;
      parts.push((rel || 'index.html') + ':' + res.status + '(' + buf.byteLength + 'B)' + (ok ? '' : ' [FAIL]'));
    } catch (err) {
      failures += 1;
      parts.push((rel || 'index.html') + ':ERR(' + String(err?.message || err).slice(0, 32) + ') [FAIL]');
    }
  }
  console.log('  [' + site.key.padEnd(9) + '] ' + parts.join(' | '));
}

if (failures > 0) {
  console.error('\n❌ Probe pós-deploy detectou ' + failures + ' falha(s) HTTP ou arquivo(s) 0B!');
  process.exit(1);
}
console.log('\n✅ Probe pós-deploy: 6/6 sites saudáveis (HTTP 200 e 0 artefatos 0B).');
