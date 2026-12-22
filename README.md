# Sayr Audio Labs — Portal Pedagógico Web & `sayr-core` (v2.7.0 · ADR-003)

Casa oficial e democrática da **Pedagogia & Prática Microtonal** do ecossistema **Sayr Audio Labs** — 100% *Zero-Build*, offline-first (PWA), CSP estrita (7/7), zero CDN externa e sem backend, acessível em qualquer navegador (celular, tablet, Chromebook, Windows ou macOS) e sincronizada ao Hub Desktop DAW via `.scl`, `.sayrpack/v3` e MusicXML 4.0.

## Arquitetura do Ecossistema (ADR-003)
1. **Pilar 1 — Pedagogia & Prática na Web (`sayr-audio-labs` v2.7.0 + 6 PWAs):** integra 6 estúdios Web standalone em grade simétrica 3×2 e malha cruzada via `#s=...`, `BroadcastChannel` (`SayrSync`) e `.sayrpack/v3` (5 schemas unificados):
   - **Oud Visualizer** (`App-Oud-Visualizer`, v5.14.0) — Braço 24-TET/53-TET, motor acústico, repertório clássico & jazz e **27 capítulos / 82 lições** em 6 idiomas.
   - **Sayr Melograph** (`App-Sayr-Melograph`, v4.0.0) — Análise de afinação em tempo real via `AudioWorklet`, Astrolábio 360° e curvas melódicas.
   - **Sayr FretLab** (`app-sayr-fretlab`, v11.2.0) — Laboratório de cordas (4–8 cordas), física de tensões, Scala `.scl` e 52 lições.
   - **Sayr BassLab** (`app-sayr-basslab`, v1.2.0) — Baixo 4–6 cordas com modo fretless microtonal, Web MIDI/MPE 14-bit, trilhas modais guiadas e `.sayrpack`.
   - **Sayr MicroLab** (`app-sayr-microlab`, v5.2.0) — Teclado microtonal (12/19/24/31/32/53-TET), temperamentos históricos, Tonnetz e BLE MIDI.
   - **Sayr Iqa' Studio & DrumLab** (`app-sayr-iqa`, v2.2.0) — Roda Rítmica 360° a 60 fps, bateria eletrônica de 8 pistas, 19 ritmos culturais, polirritmia `LCM`, Drone, *Onset* via `AudioWorklet` e exportação WAV/MIDI SMF-1.
2. **Pilar 2 — Hub Desktop de Produção Microtonal & Ponte DAW (`sayr-studio-macos` v49.0.0):** aplicativo nativo macOS + **8 plugins AUv3** (`SayrAUv3`, `SayrRetunerAUv3`, `SayrResonatorAUv3`, `SayrOudRigAUv3` para Oud real com cordas duplas, `SayrTapeAUv3`, `SayrBodyAUv3`, `SayrKinetixAUv3` e `SayrOpticAUv3`) + **ODDSound MTS-ESP Master**, ponte virtual CoreMIDI **`Sayr Audio-to-MPE Out`** e catálogo nativo de trilhas **`.sayrpack/v3`**.
3. **Pilar 3 — Laboratório Experimental (`app-sayr-dream-suite` v4.1.0):** estação modular experimental (Tauri v2 + WASM C++20 `SayrDreamDSPKernel v4.1`) sincronizada ao App Group Shared Vault (`shared-scala.json` e `shared-irs/*.wav`).
4. **Empacotamento Multiplataforma (`sayr-desktop-tauri` v4.1.0):** shell Tauri v2 sob demanda para distribuição offline Windows/Linux.

## Recursos do Portal & `sayr-core`
- **Biblioteca Comunitária `.sayrpack/v3` (`packs/` + `packLibraryView.js`):** seletor visual integrado ao Portal com 4 trilhas curadas (`Rast no Cairo`, `Bayati Dulab & Risha`, `Nawa Athar · Taqsim em 4 Atos` e `Hijaz & Sama'i Thaqil 10/8`), filtros por estúdio, etapas expansíveis, lançamento direto nos PWAs, inspeção no Cofre e download offline (pré-cacheadas no Service Worker `sayr-portal-v2.7.0`).
- **Identidade Atelier Unificada:** 16 temas WCAG AA/AAA × 4 arquiteturas × 6 idiomas (`PT/EN/ES/FR/AR-RTL/TR`) com sincronização `BroadcastChannel`.
- **Contratos SSOT (`core/schemas/`):** definições canônicas de 24-TET (18 Maqamat, 9 Ajnas, 19 Iqa'at) e paridade universal de 5 schemas `.sayrpack` (`sayrpack/v1`, `v2`, `v3`, `1.0`, `oudpack/v1`) com proteção anti-prototype-pollution.
- **AudioWorklets Offline (`core/audio/worklets/`):** `yinPitchWorklet`, `onsetDetectorWorklet`, `masterClockWorklet` e `sayrSynthWorklet` (síntese física Karplus-Strong microtonal zero-GC).
- **Segurança & Integridade Contínua:** `npm run security:audit`, workflow semanal `security-integrity-audit.yml` com E2E headless, Dependabot e hooks locais `pre-push` nos repositórios do ecossistema.

## Comandos de Validação
```bash
npm run qa:suite          # QA completo dos 7 apps Web (0 CDN, 0 DOM XSS, CSP 7/7, i18n 6x)
npm run release:check     # Paridade SSOT + 5 schemas .sayrpack + sayr-core (157/157 alvos)
npm run security:audit    # Auditoria de segurança (CSP, segredos, workflows, SSOT, core)
npm run smoke:studios     # Smoke E2E headless (Portal + studio.html + 6 estúdios)
npm run hooks:status      # Status dos hooks pre-push nos repositórios
```
