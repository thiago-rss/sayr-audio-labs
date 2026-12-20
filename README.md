# Sayr Audio Labs — Portal & `sayr-core` (v2.6.0)

Hub unificado, vitrine, contratos SSOT e biblioteca compartilhada (`sayr-core`) da suíte **Sayr Audio Labs** — 100% *Zero-Build*, offline-first (PWA), CSP estrita (7/7), zero CDN externa e sem backend.

## Arquitetura da Suíte (3 Repositórios-Tronco)
1. **`sayr-audio-labs` (Web Portal + `sayr-core` + `studio.html`)** — Integra 6 estúdios Web standalone em malha cruzada via `#s=...`, `BroadcastChannel` (`SayrSync`) e `.sayrpack` (5 schemas unificados):
   - **Oud Visualizer** (`App-Oud-Visualizer`, v5.13.0) — Braço 24-TET/53-TET, motor acústico, repertório clássico & jazz e 78 lições.
   - **Sayr Melograph** (`App-Sayr-Melograph`, v4.0.0) — Análise de afinação em tempo real via `AudioWorklet`, Astrolábio 360° e curvas melódicas.
   - **Sayr FretLab** (`app-sayr-fretlab`, v11.2.0) — Laboratório de cordas (4–8 cordas), física de tensões, Scala `.scl` e 52 lições.
   - **Sayr BassLab** (`app-sayr-basslab`, v1.2.0) — Baixo 4–6 cordas com modo fretless microtonal, Web MIDI/MPE 14-bit, trilhas modais guiadas e `.sayrpack`.
   - **Sayr MicroLab** (`app-sayr-microlab`, v5.2.0) — Teclado microtonal (12/19/24/31/32/53-TET), temperamentos históricos, Tonnetz e BLE MIDI.
   - **Sayr Iqa' Studio & DrumLab** (`app-sayr-iqa`, v2.2.0) — Roda Rítmica 360° a 60 fps, bateria eletrônica de 8 pistas, 19 ritmos culturais, polirritmia `LCM`, Drone, *Onset* via `AudioWorklet` e exportação WAV/MIDI SMF-1.
2. **`sayr-desktop-tauri` (v4.1.0)** — Shell desktop multiplataforma Tauri v2 (macOS, Linux, Windows) com áudio/MIDI nativos (`cpal` + `midir`), OSC UDP, pacote offline dos 6 estúdios e instaladores `.dmg`/`.msi`/`.AppImage`/`.deb`.
3. **`sayr-studio-macos` (v40.0.0)** — Aplicativo nativo SwiftUI (Swift 6) + motor C++20 `SayrDSPKernel` (22 modelos físicos + 28 vozes percussivas), plug-ins AUv3 (`aumu/s24t/Sayr` e `aumi/sret/Sayr`), DrumLab 16 pistas, Ensemble de câmara aberta, ponte `MTS-ESP` / `Ableton Link` e rubricas `.sayrpack/v3`.

## Recursos do Portal & `sayr-core`
- **Identidade Atelier Unificada:** 16 temas WCAG AA/AAA × 4 arquiteturas × 6 idiomas (`PT/EN/ES/FR/AR-RTL/TR`) com sincronização `BroadcastChannel`.
- **Contratos SSOT (`core/schemas/`):** definições canônicas de 24-TET (18 Maqamat, 9 Ajnas, 19 Iqa'at) e paridade universal de 5 schemas `.sayrpack` (`sayrpack/v1`, `v2`, `v3`, `1.0`, `oudpack/v1`) com proteção anti-prototype-pollution.
- **AudioWorklets Offline (`core/audio/worklets/`):** `yinPitchWorklet`, `onsetDetectorWorklet`, `masterClockWorklet` e `sayrSynthWorklet` (síntese física Karplus-Strong microtonal zero-GC).
- **Segurança & Integridade Contínua:** `npm run security:audit`, workflow semanal `security-integrity-audit.yml` com E2E headless, Dependabot e hooks locais `pre-push` nos 9 repositórios.

## Comandos de Validação
```bash
npm run qa:suite          # QA completo dos 7 apps Web (0 CDN, 0 DOM XSS, CSP 7/7, i18n 6x)
npm run release:check     # Paridade SSOT + 5 schemas .sayrpack + sayr-core
npm run security:audit    # Auditoria de segurança (CSP, segredos, workflows, SSOT, core)
npm run smoke:studios     # Smoke E2E headless (Portal + studio.html + 6 estúdios)
npm run hooks:status      # Status dos hooks pre-push nos 9 repositórios
```
