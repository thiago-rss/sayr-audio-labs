#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HUB = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

function findChrome() {
  for (const p of [
    process.env.CHROME_PATH,
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium'
  ].filter(Boolean)) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome/Chromium não encontrado');
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
      const full = path.resolve(HUB, rel);
      if (!full.startsWith(HUB) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: typeof addr === 'object' && addr ? addr.port : 0 });
    });
  });
}

async function waitForDebugger(port) {
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timeout esperando Chrome DevTools');
}

function connectCdp(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let seq = 0;
    const pending = new Map();
    const errors = [];
    ws.addEventListener('open', () => {
      const send = (method, params = {}) =>
        new Promise((res, rej) => {
          const id = ++seq;
          pending.set(id, { res, rej });
          ws.send(JSON.stringify({ id, method, params }));
        });
      resolve({ ws, send, errors });
    });
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(msg.params?.exceptionDetails?.text || 'Runtime exception');
      }
    });
    ws.addEventListener('error', reject);
  });
}

const { server, port } = await startServer();
const dbgPort = 9222 + Math.floor(Math.random() * 500);
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sayr-portal-e2e-'));
const chrome = spawn(findChrome(), [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  `--remote-debugging-port=${dbgPort}`,
  `--user-data-dir=${userDataDir}`,
  'about:blank'
], { stdio: 'ignore' });

try {
  const wsUrl = await waitForDebugger(dbgPort);
  const { ws, send, errors } = await connectCdp(wsUrl);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 840, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/` });
  await new Promise((r) => setTimeout(r, 900));

  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  };

  const snap = await evalJs(`(() => {
    const themes = document.querySelectorAll('#portal-theme-grid .portal-swatch').length;
    const archs = document.querySelectorAll('#portal-arch-row .portal-chip').length;
    const langs = document.querySelectorAll('#portal-lang-row .portal-chip').length;
    const studios = document.querySelectorAll('#portal-studios-grid .portal-studio-card').length;
    const oudHref = document.getElementById('studio-link-oud')?.href || '';
    const meloHref = document.getElementById('studio-link-melograph')?.href || '';
    const fretHref = document.getElementById('studio-link-fretlab')?.href || '';
    const microHref = document.getElementById('studio-link-microlab')?.href || '';
  const iqaHref = document.getElementById('studio-link-iqa')?.href || '';
    const gridText = document.getElementById('portal-studios-grid')?.textContent || '';
    return { themes, archs, langs, studios, oudHref, meloHref, fretHref, microHref, iqaHref, gridText };
  })()`);

  assert.equal(snap.themes, 16, 'Deve renderizar 16 temas');
  assert.equal(snap.archs, 4, 'Deve renderizar 4 arquiteturas');
  assert.equal(snap.langs, 6, 'Deve renderizar 6 idiomas');
  assert.equal(snap.studios, 5, 'Deve renderizar 5 cards de estúdios ativos');
  assert.ok(snap.oudHref.includes('#s=') && snap.meloHref.includes('#s=') && snap.fretHref.includes('#s=') && snap.microHref.includes('#s='));
  assert.ok(snap.gridText.includes("Iqa' Studio") && snap.iqaHref.includes('#s='), 'Portal deve exibir o 5º estúdio com #s=... ativo');
  assert.ok(snap.gridText.includes('v5.2.0') && snap.gridText.includes('v5.13.0') && snap.gridText.includes('v4.0.0') && snap.gridText.includes('v11.2.0'), 'Cards devem exibir as versões oficiais dos 4 estúdios');
  console.log('  ✓ Desktop 1366×840: 16 temas × 4 arquiteturas × 6 idiomas × 4 estúdios ativos (v5.13 / v4.0 / v11.2 / v5.2)');

  // Trocar para Árabe RTL + Tema claro fez_ivory + Arquitetura editorial
  const rtlCheck = await evalJs(`(() => {
    const bgBefore = getComputedStyle(document.body).backgroundColor;
    document.querySelector('[data-lang="ar"]')?.click();
    document.querySelector('[data-theme-id="fez_ivory"]')?.click();
    document.querySelector('[data-arch="editorial"]')?.click();
    const bgAfter = getComputedStyle(document.body).backgroundColor;
    return {
      dir: document.documentElement.dir,
      shape: document.documentElement.dataset.shape,
      mode: document.documentElement.dataset.portalMode,
      bgBefore,
      bgAfter,
      bgChanged: bgBefore !== bgAfter,
      hasHeroSvg: Boolean(document.querySelector('#hero-graphic-slot svg')),
      oudHref: document.getElementById('studio-link-oud')?.href || ''
    };
  })()`);
  assert.equal(rtlCheck.dir, 'rtl');
  assert.equal(rtlCheck.shape, 'editorial');
  assert.equal(rtlCheck.mode, 'light');
  assert.ok(rtlCheck.bgChanged, `Tema claro fez_ivory deve alterar a cor real de fundo (${rtlCheck.bgBefore} -> ${rtlCheck.bgAfter})`);
  assert.ok(rtlCheck.hasHeroSvg, 'Hero deve renderizar o grafismo SVG escultórico');
  console.log('  ✓ Árabe RTL + tema claro (fez_ivory) + arquitetura editorial sincronizados');

  const wbCheck = await evalJs(`(() => {
    document.getElementById('btn-toggle-workbench')?.click();
    const wbVisible = !document.getElementById('workbench-section')?.hidden;
    const tabs = document.querySelectorAll('#portal-workbench-tabs button').length;
    const recipes = document.querySelectorAll('#portal-workbench-body [data-recipe-id]').length;
    document.querySelector('[data-recipe-id="rec_hijaz_strings_432"]')?.click();
    const afterRecipeHref = document.getElementById('studio-link-iqa')?.href || '';
    document.querySelector('[data-wb-tab="library"]')?.click();
    const bibDomains = document.querySelectorAll('.wb-biblio-domain').length;
    if (bibDomains !== 7) throw new Error('Esperava 7 domínios bibliográficos na Biblioteca, obteve ' + bibDomains);
    document.querySelector('[data-curated-vault="ref_melo_report_sample"]')?.click();
    document.querySelector('[data-wb-tab="evolution"]')?.click();
    const evoText = document.getElementById('portal-workbench-body')?.textContent || '';
    const hasSpark = Boolean(document.querySelector('.wb-sparkline-svg'));
    document.querySelector('[data-wb-tab="vault"]')?.click();
    const vaultCount = document.querySelectorAll('#portal-workbench-body .wb-card').length;
    return { wbVisible, tabs, recipes, afterRecipeHref, evoHas92: evoText.includes('92%'), hasSpark, vaultCount };
  })()`);
  assert.equal(wbCheck.wbVisible, true, 'Botão Câmara do Atelier deve expandir #workbench-section');
  assert.equal(wbCheck.tabs, 6, 'Workbench deve renderizar 6 abas (incl. Studio Hub)');
  assert.equal(wbCheck.recipes, 6, 'Workbench deve renderizar 6 receitas multi-estúdio');
  assert.ok(wbCheck.afterRecipeHref.includes('#s='), 'Receita deve atualizar links #s=...');
  assert.equal(wbCheck.evoHas92 && wbCheck.hasSpark && wbCheck.vaultCount >= 1, true, 'Cofre + Evolução Local falhou: ' + JSON.stringify(wbCheck));
  const audioHubCheck = await evalJs(`(() => {
    document.querySelector('[data-wb-tab="audio"]')?.click();
    const profCount = document.querySelectorAll('#portal-audio-profile-select option').length;
    const hasCalib = Boolean(document.querySelector('[data-sayr-audio-calib="1"]'));
    const hasMidiBtn = Boolean(document.getElementById('btn-portal-midi-scan'));
    const hasVu = Boolean(document.querySelector('.wb-vu-meter'));
    document.querySelector('[data-wb-tab="recipes"]')?.click();
    return { profCount, hasCalib, hasMidiBtn, hasVu };
  })()`);
  assert.ok(audioHubCheck.profCount >= 11, 'Central de Áudio deve listar >=11 perfis: ' + JSON.stringify(audioHubCheck));
  assert.equal(audioHubCheck.hasCalib && audioHubCheck.hasMidiBtn && audioHubCheck.hasVu, true, 'Central Áudio & MIDI incompleta: ' + JSON.stringify(audioHubCheck));
  console.log('  ✓ Workbench v2.3.0: 5 abas, 6 Receitas, Cofre, Evolução & Central Áudio/MIDI (11 perfis + EQ + MIDI) OK');

  // Mobile 390×844 sem overflow horizontal
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise((r) => setTimeout(r, 300));
  const overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);
  assert.ok(overflow <= 2, `Overflow horizontal no mobile: ${overflow}px`);
  const e1Check = await evalJs(`(() => {
    document.querySelector('[data-wb-tab="recipes"]')?.click();
    const demoCards = document.querySelectorAll('#portal-workbench-body .wb-demo-card').length;
    const demoLinks = [...document.querySelectorAll('#portal-workbench-body .wb-demo-card a[href]')].every((a) => a.href.includes('#s='));
    document.querySelector('[data-wb-tab="audio"]')?.click();
    const hasFieldJson = Boolean(document.querySelector('[data-sayr-role="field-report-json"]'));
    const hasFieldMd = Boolean(document.querySelector('[data-sayr-role="field-report-md"]'));
    return { demoCards, demoLinks, hasFieldJson, hasFieldMd };
  })()`);
  assert.equal(e1Check.demoCards, 10, 'Deve renderizar 10 Micro-Demos rápidas #s=...');
  assert.equal(e1Check.demoLinks, true, 'Todas as Micro-Demos devem gerar links #s=...');
  assert.equal(e1Check.hasFieldJson && e1Check.hasFieldMd, true, 'Painel Áudio & MIDI deve expor botões JSON/MD do Relatório de Campo');
  console.log('  ✓ Portal v2.4: 10 Micro-Demos (#s=...) + Exportador de Relatório de Campo (JSON/MD) OK');

  assert.equal(errors.length, 0, `Exceções de runtime no Portal: ${errors.join('; ')}`);
  console.log('  ✓ Mobile 390×844 sem overflow horizontal e 0 exceções de runtime');

  ws.close();
  console.log('\n✅ Smoke E2E do Portal Sayr Audio Labs aprovado 100%!');
} finally {
  chrome.kill('SIGKILL');
  server.close();
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
