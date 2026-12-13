# Sayr Audio Labs

**Portal Vitrine + Núcleo Compartilhado (`sayr-core`)** da suíte de estúdios musicais web offline para Maqam, microtonalidade (24-TET / 53-TET / Scala `.scl`), análise óptica de afinação e prática instrumental.

**Acesso online (GitHub Pages):** https://thiago-rss.github.io/sayr-audio-labs/

---

## Estúdios da Suíte

| Estúdio | Versão | Repositório | Acesso |
| :--- | :---: | :--- | :--- |
| **Oud Visualizer** | `v5.13.0` | `thiago-rss/app-oud-visualizer` | https://thiago-rss.github.io/app-oud-visualizer/ |
| **Sayr Melograph** | `v3.3.0` | `thiago-rss/app-sayr-melograph` | https://thiago-rss.github.io/app-sayr-melograph/ |
| **Sayr FretLab** | `v11.2.0` | `thiago-rss/app-sayr-fretlab` | https://thiago-rss.github.io/app-sayr-fretlab/ |
| **Sayr MicroLab** | `v1.10.1` | `thiago-rss/app-sayr-microlab` | https://thiago-rss.github.io/app-sayr-microlab/ |

---

## Arquitetura Zero-Build (`sayr-core` SSOT)

Todos os módulos compartilhados de Áudio/DSP, Web MIDI/MPE e Temas vivem como fonte única de verdade em `core/` (catalogados em `core/manifest.json`) e são sincronizados deterministicamente com verificação SHA-256 para os repositórios independentes — preservando cada PWA 100% autocontido, com CSP estrita e funcionamento offline completo.

- `core/audio/worklets/yinPitchWorklet.js` — Captura em ring-buffer na *Audio Render Thread*
- `core/audio/workletPitchBridge.js` — Ponte `AudioWorklet` com fallback transparente para `AnalyserNode`
- `core/audio/midiMpeBridge.js` — Web MIDI / MPE microtonal bidirecional (14-bit Pitch Bend)
- `core/audio/audioSignalChain.js` — Condicionamento universal de captura, gate e auto-calibração
- `core/audio/instrumentAudioRegistry.js` — Registro extensível de perfis acústicos/elétricos
- `core/themes/themes.js` — Galeria unificada de 16 temas WCAG AA/AAA × 4 arquiteturas
- `core/theory/modalEngine.js` — Motor modal microtonal 24-TET / 53-TET
- `core/theory/scalaKbm.js` — Temperamentos históricos, parser Scala `.scl`/`.kbm` e batimentos em Hz
- `core/audio/bleMidiBridge.js` — Ponte BLE MIDI GATT e pacotes MTS SysEx
- `core/security/securityGuard.js` — Sanitização de URLs, proteção anti-*Prototype Pollution* e limites de payload
- `core/hub/studioRegistry.js` — Registro da suíte (4 estúdios) e codec de pontes `#s=...`

---

## Portal Vitrine (`index.html`)

- **Sessão Sincronizada (`#s=...`):** seleciona Maqam/Escala, tônica, A4, temperamento, tema, arquitetura e idioma (PT, EN, ES, FR, AR [RTL], TR) e propaga automaticamente para os 4 estúdios.
- **Inspetor & Roteador `.sayrpack`:** valida tarefas de professor, relatórios de aluno e snapshots (`sayrpack/v1` / `oudpack/v1`) com proteção anti-*Prototype Pollution* e monta links diretos para o estúdio ideal.
- **Segurança & Offline:** CSP estrita (`script-src 'self'`), construção 100% via DOM API (zero `innerHTML`) e Service Worker com precache integral.

---

## Comandos de Desenvolvimento & QA

```bash
# Verificar paridade SHA-256 entre sayr-core e os 4 estúdios locais
npm run check:core

# Propagar atualizações do sayr-core para os 4 estúdios locais
npm run sync:core

# Validar apenas o Portal Vitrine (estático + Chrome Headless E2E)
npm run test:portal

# Validação completa de toda a suíte (sayr-core + Portal + 4 estúdios)
npm run test:suite
```

## Licença

MIT — consulte [LICENSE](./LICENSE).
