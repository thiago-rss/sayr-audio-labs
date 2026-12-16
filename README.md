# Sayr Audio Labs — Portal & `sayr-core` (v2.3.0)

Hub unificado, vitrine e biblioteca compartilhada (`sayr-core`) da suíte **Sayr Audio Labs** — 100% *Zero-Build*, offline-first (PWA), CSP estrita e sem backend.

## Os 5 Estúdios da Suíte (Malha Cruzada `5×5` via `#s=...`)
1. **Oud Visualizer** (`App-Oud-Visualizer`) — Braço 24-TET/53-TET, motor acústico de 4 escolas, repertório clássico & jazz e 78 lições.
2. **Sayr Melograph** (`App-Sayr-Melograph`) — Análise de afinação em tempo real via `AudioWorklet`, Astrolábio 360° e curvas melódicas.
3. **Sayr FretLab** (`app-sayr-fretlab`) — Laboratório de cordas (4–8 cordas), física de tensões, Scala `.scl` e 52 lições.
4. **Sayr MicroLab** (`app-sayr-microlab`) — Teclado microtonal (12/19/24/31/32/53-TET), temperamentos históricos, Tonnetz e BLE MIDI.
5. **Sayr Iqa' Studio & DrumLab** (`app-sayr-iqa`) — Roda Rítmica 360° a 60 fps, bateria eletrônica de 8 pistas, 19 ritmos culturais, polirritmia `LCM`, Drone para improviso e *Onset* via `AudioWorklet`.

## Recursos do Portal (v2.3.0)
- **Identidade Atelier Unificada:** 16 temas WCAG AA/AAA × 4 arquiteturas × 6 idiomas (`PT/EN/ES/FR/AR-RTL/TR`) com sincronização `BroadcastChannel`.
- **Receitas de Estudo Multi-Estúdio:** 6 fluxos prontos que configuram contexto modal, A4 e temperamento em 1 clique para todos os estúdios.
- **Cofre Local de `.sayrpack`:** salve, filtre, renomeie, baixe e reabra sessões, tarefas e relatórios 100% offline no navegador.
- **Biblioteca Curada Offline:** 6 escalas Scala (`.scl`) e 4 pacotes `.sayrpack` de referência prontos para uso imediato.
- **Painel Local de Evolução:** métricas e curva SVG consolidadas a partir dos relatórios salvos no Cofre (privacidade total, sem servidor).

## Validação Completa da Suíte
```bash
node scripts/test-suite.mjs
```

### Novidades v2.3.0 & sayr-core v2.3.0
- **`core/hub/sayrpackCodec.js` (SSOT):** codec canônico `sayrpack/v1` (retrocompatível `oudpack/v1`) sincronizado nos 5 estúdios + Portal.
- **`core/audio/pitchEngine.js` (SSOT):** motor YIN/DI unificado em paridade SHA-256 entre *Oud Visualizer* e *Sayr Melograph*.
- **Central de Calibração Áudio & MIDI:** 5ª aba da Bancada do Portal com diagnóstico de navegador, 11 perfis de instrumento, teste de microfone VU + auto-calibração de ruído, painel de EQ/pré-ganho com broadcast ao vivo (`BroadcastChannel`) e scanner USB/BLE MIDI.

- **`core/theory/bibliographyRegistry.js` (SSOT · sayr-core v2.3.0):** 38 referências bibliográficas verificadas em 7 domínios (6 idiomas) acopladas às 185 lições dos 5 estúdios e à Biblioteca do Portal.
