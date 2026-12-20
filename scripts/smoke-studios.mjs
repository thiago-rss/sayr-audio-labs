#!/usr/bin/env node
/**
 * smoke-studios.mjs — Smoke Test E2E Multi-Estudio Deterministico (sayr-core v2.18.0)
 * Reutiliza uma unica instancia Chrome Headless CDP com retry/backoff para validar:
 *   - Portal Vitrine (index.html) e Multi-Estudio (studio.html)
 *   - Todos os 6 estudios standalone (Oud, Melograph, FretLab, MicroLab, Iqa', BassLab)
 *   - Deep-links (#s=...), 0 excecoes de runtime, 0 overflow mobile (390x844)
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildStudioDeepLinkHash } from '../core/hub/sayrUrlCodec.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HUB = path.resolve(__dirname, '..');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(HUB, 'core/manifest.json'), 'utf8'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wasm': 'application/wasm'
};

function findChrome() {
  for (const p of [
    process.env.CHROME_PATH,
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean)) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome/Chromium nao encontrado');
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
      const full = path.resolve(rootDir, rel);
      if (!full.startsWith(rootDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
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

async function waitForDebugger(port, getExitState, getStderr) {
  for (let i = 0; i < 150; i += 1) {
    const exited = getExitState();
    if (exited) throw new Error(`Chrome encerrou (code=${exited.code}): ${getStderr().slice(-400)}`);
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (r.ok) {
        const list = await r.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timeout aguardando DevTools em 127.0.0.1:${port}`);
}

async function launchChromeWithRetry(maxAttempts = 3) {
  const chromeBin = findChrome();
  let lastErr = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const dbgPort = await getFreePort();
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sayr-studios-e2e-'));
    let stderr = '';
    let exited = null;
    const chrome = spawn(chromeBin, [
      '--headless=new',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--disable-extensions',
      '--no-first-run',
      '--mute-audio',
      '--remote-debugging-address=127.0.0.1',
      `--remote-debugging-port=${dbgPort}`,
      '--remote-allow-origins=*',
      `--user-data-dir=${userDataDir}`,
      'about:blank'
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    chrome.stderr?.on('data', (c) => { stderr = (stderr + String(c)).slice(-1500); });
    chrome.on('exit', (code, signal) => { exited = { code, signal }; });
    try {
      const wsUrl = await waitForDebugger(dbgPort, () => exited, () => stderr);
      return { chrome, userDataDir, wsUrl };
    } catch (err) {
      lastErr = err;
      try { chrome.kill('SIGKILL'); } catch {}
      try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
      if (attempt < maxAttempts) await new Promise((r) => setTimeout(r, 600 * attempt));
    }
  }
  throw lastErr;
}

function connectCdp(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let seq = 0;
    const pending = new Map();
    const errors = [];
    ws.addEventListener('open', () => {
      const send = (method, params = {}) => new Promise((res, rej) => {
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

const sessionPayload = {
  entityId: 'rast',
  rootQ: 0,
  a4Hz: 440,
  themeId: 'baghdad_night',
  archId: 'fluid',
  lang: 'pt'
};

const { chrome, userDataDir, wsUrl } = await launchChromeWithRetry(3);
const servers = [];

try {
  const { ws, send, errors } = await connectCdp(wsUrl);
  await send('Page.enable');
  await send('Runtime.enable');

  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  };

  // 1. Validate Portal (index.html) and Multi-Studio (studio.html)
  const portalSrv = await startStaticServer(HUB);
  servers.push(portalSrv.server);

  for (const pagePath of ['index.html', 'studio.html']) {
    const errBefore = errors.length;
    await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 840, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `http://127.0.0.1:${portalSrv.port}/${pagePath}` });
    await new Promise((r) => setTimeout(r, 700));
    const snap = await evalJs(`({
      title: document.title,
      bodyLen: (document.body?.textContent || '').trim().length
    })`);
    assert.ok(snap.bodyLen > 40, `[portal/${pagePath}] Pagina nao renderizou conteudo`);

    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await new Promise((r) => setTimeout(r, 250));
    const overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);
    assert.ok(overflow <= 4, `[portal/${pagePath}] Overflow horizontal mobile: ${overflow}px`);

    const pageErrs = errors.slice(errBefore);
    assert.equal(pageErrs.length, 0, `[portal/${pagePath}] Excecoes de runtime: ${pageErrs.join('; ')}`);
    console.log(`  OK [portal/${pagePath}] carregado · 0 erros · mobile overflow=${overflow}px`);
  }

  // 2. Validate all 6 standalone studios
  let testedStudios = 0;
  for (const [repoKey, relDir] of Object.entries(MANIFEST.repos)) {
    const dir = path.resolve(HUB, relDir);
    if (!fs.existsSync(dir)) continue;
    const { server, port } = await startStaticServer(dir);
    servers.push(server);

    const errBefore = errors.length;
    await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 840, deviceScaleFactor: 1, mobile: false });
    const h = buildStudioDeepLinkHash(repoKey, sessionPayload);
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/${h}` });
    await new Promise((r) => setTimeout(r, 900));

    const desktopSnap = await evalJs(`(() => {
      const hasTerm = Boolean(document.querySelector('.sayr-term'));
      let popOpened = false;
      if (hasTerm) {
        document.querySelector('.sayr-term')?.click();
        const pop = document.getElementById('sayr-term-popover');
        popOpened = Boolean(pop && !pop.hidden);
        pop?.querySelector('.sayr-term-pop-close')?.click();
      }
      return {
        title: document.title,
        hasTerm,
        popOpened,
        bodyLen: (document.body?.textContent || '').trim().length
      };
    })()`);

    assert.ok(desktopSnap.bodyLen > 40, `[${repoKey}] Pagina nao renderizou conteudo`);
    if (desktopSnap.hasTerm) {
      assert.equal(desktopSnap.popOpened, true, `[${repoKey}] Popover .sayr-term nao abriu ao clicar`);
    }

    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await new Promise((r) => setTimeout(r, 250));
    const overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);
    assert.ok(overflow <= 4, `[${repoKey}] Overflow horizontal mobile: ${overflow}px`);

    const studioErrs = errors.slice(errBefore);
    assert.equal(studioErrs.length, 0, `[${repoKey}] Excecoes de runtime: ${studioErrs.join('; ')}`);
    testedStudios += 1;
    console.log(`  OK [${repoKey}] #s=... carregado · 0 erros · mobile overflow=${overflow}px${desktopSnap.hasTerm ? ' · .sayr-term OK' : ''}`);
  }

  ws.close();
  console.log(`\nSmoke E2E Multi-Estudio (Portal + studio.html + ${testedStudios} apps + #s=... + Mobile) aprovado 100%.`);
} finally {
  servers.forEach((s) => { try { s.close(); } catch {} });
  chrome.kill('SIGKILL');
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
