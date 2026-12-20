#!/usr/bin/env node
/**
 * install-hooks.mjs — Instalador Idempotente de Git Hooks (pre-push) para a suíte Sayr Audio Labs
 * Uso:
 *   node scripts/install-hooks.mjs --install    (instala hook pre-push nos repositórios locais)
 *   node scripts/install-hooks.mjs --status     (verifica status dos hooks nos 9 repositórios)
 *   node scripts/install-hooks.mjs --uninstall  (remove apenas hooks gerenciados pelo Sayr)
 *
 * Para pular em emergências: SAYR_SKIP_HOOK=1 git push
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORTAL_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_ROOT = path.resolve(PORTAL_ROOT, '..');
const MARKER = '# SAYR-MANAGED-PRE-PUSH-HOOK-V1';

const args = new Set(process.argv.slice(2));
const mode = args.has('--uninstall') ? 'uninstall' : (args.has('--status') ? 'status' : 'install');

const REPO_CHECKS = {
  'sayr-audio-labs': 'node scripts/release-check.mjs --ci && node scripts/sync-core.mjs --check',
  'App-Oud-Visualizer': 'node scripts/check.mjs',
  'App-Sayr-Melograph': 'node scripts/check.mjs',
  'app-sayr-fretlab': 'node scripts/check.mjs',
  'app-sayr-basslab': 'node scripts/check.mjs',
  'app-sayr-microlab': 'node scripts/check.mjs',
  'app-sayr-iqa': 'node scripts/check.mjs',
  'sayr-desktop-tauri': 'if command -v cargo >/dev/null 2>&1; then cargo test --locked --manifest-path src-tauri/Cargo.toml; else echo "[Sayr Hook] cargo ausente localmente — verificação Rust delegada ao CI."; fi',
  'sayr-studio-macos': 'bash scripts/run-tests.sh'
};

function buildHookScript(repoName, checkCmd) {
  return `#!/usr/bin/env bash
${MARKER}
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

if [ "\${SAYR_SKIP_HOOK:-0}" = "1" ]; then
  echo "[Sayr pre-push] Pulando verificação em ${repoName} (SAYR_SKIP_HOOK=1)."
  exit 0
fi

echo "==> [Sayr pre-push] Verificando integridade de ${repoName}..."
${checkCmd}
echo "✓ [Sayr pre-push] ${repoName} aprovado para push."
`;
}

console.log(`=== Sayr Git Hooks (${mode.toUpperCase()}) ===`);

for (const [repo, cmd] of Object.entries(REPO_CHECKS)) {
  const repoDir = path.join(WORKSPACE_ROOT, repo);
  const hooksDir = path.join(repoDir, '.git', 'hooks');
  const hookPath = path.join(hooksDir, 'pre-push');

  if (!fs.existsSync(hooksDir)) {
    console.log(`  [SKIP] ${repo.padEnd(22)} (repositório ausente localmente)`);
    continue;
  }

  const exists = fs.existsSync(hookPath);
  const current = exists ? fs.readFileSync(hookPath, 'utf8') : '';
  const isManaged = current.includes(MARKER);

  if (mode === 'status') {
    const label = !exists ? 'ausente' : (isManaged ? 'ativo (Sayr v1)' : 'custom (não gerenciado)');
    console.log(`  • ${repo.padEnd(22)} pre-push: ${label}`);
    continue;
  }

  if (mode === 'uninstall') {
    if (exists && isManaged) {
      fs.unlinkSync(hookPath);
      console.log(`  [REMOVED] ${repo.padEnd(22)} pre-push removido`);
    } else {
      console.log(`  [KEEP]    ${repo.padEnd(22)} nada a remover`);
    }
    continue;
  }

  if (exists && !isManaged) {
    console.log(`  [KEEP]    ${repo.padEnd(22)} pre-push custom existente preservado`);
    continue;
  }

  fs.writeFileSync(hookPath, buildHookScript(repo, cmd), { mode: 0o755 });
  fs.chmodSync(hookPath, 0o755);
  console.log(`  [OK]      ${repo.padEnd(22)} pre-push instalado`);
}
