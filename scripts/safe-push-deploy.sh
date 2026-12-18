#!/usr/bin/env bash
set -euo pipefail

# Sayr Audio Labs — Safe Commit, Pull-Rebase & Resilient Push/Deploy Script
# Uso:
#   bash scripts/safe-push-deploy.sh                 # push do estado atual da branch (sem criar commit novo)
#   bash scripts/safe-push-deploy.sh "feat: ..."     # faz check, git add -u (ou stage atual), commit e push resiliente
#   SKIP_CHECKS=1 bash scripts/safe-push-deploy.sh   # pula npm run check:portal

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$REPO_ROOT"

BRANCH="${DEPLOY_BRANCH:-$(git rev-parse --abbrev-ref HEAD)}"
REMOTE="${DEPLOY_REMOTE:-origin}"
COMMIT_MSG="${1:-}"
MAX_RETRIES="${PUSH_RETRIES:-4}"
BACKOFFS=(5 15 30 45)

echo "==> [Sayr Safe Deploy] Repositório: $REPO_ROOT"
echo "==> [Sayr Safe Deploy] Branch: $BRANCH -> $REMOTE"

# 1. Pre-flight: verificar arquivos rastreados vazios (exceto .nojekyll)
EMPTY_TRACKED="$(git ls-files -z | xargs -0 -I{} sh -c 'if [ -f "$1" ] && [ ! -s "$1" ] && [ "$(basename "$1")" != ".nojekyll" ]; then echo "$1"; fi' _ {} || true)"
if [ -n "$EMPTY_TRACKED" ]; then
  echo "ERRO: Arquivos rastreados vazios detectados (podem quebrar o deploy):" >&2
  echo "$EMPTY_TRACKED" >&2
  exit 1
fi

# 2. Pre-flight: rodar checagem do portal se disponível
if [ "${SKIP_CHECKS:-0}" != "1" ] && [ -f package.json ]; then
  if node -e "const p=require('./package.json'); process.exit(p.scripts && p.scripts['check:portal'] ? 0 : 1)" 2>/dev/null; then
    echo "==> [1/4] Validando portal (npm run check:portal)..."
    npm run check:portal
  elif [ -f scripts/check.mjs ]; then
    echo "==> [1/4] Validando PWA (node scripts/check.mjs)..."
    node scripts/check.mjs
  fi
fi

# 3. Commit opcional se uma mensagem foi fornecida
if [ -n "$COMMIT_MSG" ]; then
  if git diff --cached --quiet; then
    echo "==> [2/4] Nenhum arquivo em staging; aplicando git add -u..."
    git add -u
  fi
  if ! git diff --cached --quiet; then
    echo "==> [2/4] Criando commit: $COMMIT_MSG"
    git commit -m "$COMMIT_MSG"
  else
    echo "==> [2/4] Nada novo para commitar; prosseguindo com o push."
  fi
else
  echo "==> [2/4] Sem mensagem de commit; enviando commits locais existentes."
fi

# 4. Sincronizar com o remoto (rebase + autostash) antes do push
echo "==> [3/4] Sincronizando com $REMOTE/$BRANCH (pull --rebase --autostash)..."
git -c http.version=HTTP/1.1 \
    -c http.postBuffer=524288000 \
    -c http.lowSpeedLimit=0 \
    -c http.lowSpeedTime=999999 \
    pull --rebase --autostash "$REMOTE" "$BRANCH"

# 5. Push resiliente com HTTP/1.1, buffer 500MB e backoff exponencial
echo "==> [4/4] Enviando para $REMOTE/$BRANCH (até $MAX_RETRIES tentativas)..."
ATTEMPT=1
while [ "$ATTEMPT" -le "$MAX_RETRIES" ]; do
  echo "    Tentativa $ATTEMPT/$MAX_RETRIES..."
  if git -c http.version=HTTP/1.1 \
         -c http.postBuffer=524288000 \
         -c http.lowSpeedLimit=0 \
         -c http.lowSpeedTime=999999 \
         -c pack.windowMemory=256m \
         -c pack.packSizeLimit=256m \
         push --verbose "$REMOTE" "$BRANCH"; then
    echo "==> Push concluído com sucesso na tentativa $ATTEMPT!"
    break
  fi

  if [ "$ATTEMPT" -eq "$MAX_RETRIES" ]; then
    echo "ERRO: Falha no push após $MAX_RETRIES tentativas." >&2
    exit 1
  fi

  WAIT_SEC="${BACKOFFS[$((ATTEMPT - 1))]:-30}"
  echo "    Falha transitória de rede/upload. Aguardando ${WAIT_SEC}s antes de tentar novamente..."
  sleep "$WAIT_SEC"
  ATTEMPT=$((ATTEMPT + 1))
done

# 6. Monitoramento opcional via GitHub CLI (gh)
if command -v gh >/dev/null 2>&1; then
  echo "==> Status recente dos workflows no GitHub Actions:"
  gh run list --branch "$BRANCH" --limit 3 || true
  if [ "${WATCH_DEPLOY:-0}" = "1" ]; then
    LATEST_RUN="$(gh run list --branch "$BRANCH" --limit 1 --json databaseId -q '.[0].databaseId' 2>/dev/null || true)"
    if [ -n "$LATEST_RUN" ]; then
      echo "==> Acompanhando execução #$LATEST_RUN..."
      gh run watch "$LATEST_RUN" --exit-status
    fi
  fi
else
  echo "==> Dica: instale 'gh' (GitHub CLI) para acompanhar o deploy automaticamente (WATCH_DEPLOY=1)."
fi
