# Sayr Audio Labs — Roadmap Estratégico Unificado (v2026.12)

> Fotografia viva e plano de evolução da suíte **Sayr Audio Labs** nos seus 3 repositórios-tronco:
> **`sayr-audio-labs` (Web Portal + `sayr-core` + 6 PWAs)**, **`sayr-desktop-tauri` (v4.1.0)** e **`sayr-studio-macos` (v40.0.0)**.

## Estado Atual Consolidado (Concluído)

### 1. Fundação de Segurança, Integridade e Offline-First
- **CSP Estrita 7/7 & Zero CDN Externa:** todos os 7 apps Web (`index.html`, `studio.html` e 6 estúdios standalone) operam 100% offline com Service Workers atualizados, `object-src 'none'` e zero `unsafe-inline`/`unsafe-eval`.
- **Zero DOM XSS:** migração completa de `innerHTML` e `document.write` para `DOMParser` / helpers seguros (`safeDom`) auditados no `qa:suite`.
- **SSOT & Paridade `.sayrpack` 5-Schema:** contratos JSON em `core/schemas/` e codec universal (`sayrpack/v1`, `v2`, `v3`, `1.0`, `oudpack/v1`) sincronizados entre Web, Tauri e macOS com proteção anti-prototype-pollution.
- **Ciclo Contínuo de Segurança:** `scripts/security-audit.mjs`, workflow semanal `security-integrity-audit.yml` (com E2E headless), Dependabot semanal (`github-actions` + `cargo`), privilégio mínimo (`permissions: { contents: read }`) e hooks `pre-push` ativos nos 9 repositórios.

### 2. Suíte Web (6 Estúdios Standalone + Portal)
- **Oud Visualizer (v5.13.0):** braço 24-TET/53-TET, 78 lições com Study Coach e dossiês teóricos.
- **Sayr Melograph (v4.0.0):** YIN em `AudioWorklet`, Astrolábio 360° e plotagem USB-MIDI/MPE ao vivo.
- **Sayr FretLab (v11.2.0):** cordas 4–8, tensão física, Scala `.scl` e 52 lições.
- **Sayr BassLab (v1.2.0):** baixo 4–6 cordas fretless microtonal, Web MIDI/MPE 14-bit, `.sayrpack` e trilhas práticas modais.
- **Sayr MicroLab (v5.2.0):** 12/19/24/31/32/53-TET, temperamentos históricos, Tonnetz e BLE MIDI.
- **Sayr Iqa' Studio & DrumLab (v2.2.0):** roda 360°, 19 ritmos, polirritmia LCM, onset worklet e exportação WAV/MIDI SMF-1.
- **AudioWorklet de Síntese (`sayrSynthWorklet.js`):** síntese Karplus-Strong microtonal zero-GC com fallback Web Audio no `sayr-core`.

### 3. Desktop Multiplataforma (`sayr-desktop-tauri` v4.1.0)
- Tauri v2 independente com CI em 3 sistemas operacionais (macOS, Linux, Windows), `cargo test --locked`, `--features native-audio` (`cpal` + `midir`), OSC UDP e workflow `.github/workflows/tauri-release.yml` para `.dmg`, `.msi`, `.AppImage` e `.deb`.

### 4. Estúdio Nativo macOS (`sayr-studio-macos` v40.0.0)
- SwiftUI (Swift 6 sem `nonisolated(unsafe)`) + `SayrDSPKernel` C++20 modularizado (22 modelos físicos com gate determinístico + motor percussivo de 28 vozes).
- Plug-ins AUv3 (`SayrAUv3.appex` `aumu/s24t/Sayr` e `SayrRetunerAUv3.appex` `aumi/sret/Sayr`) com gate `validate-auv3.sh` no CI.
- DrumLab 1–16 pistas com exportação SMF-1 + WAV 24-bit Master/Stems, Ensemble de câmara aberta, 6 idiomas (PT/EN/ES/FR/AR-RTL/TR), ponte `MTS-ESP` / `Ableton Link` e rubricas pedagógicas `.sayrpack/v3`.

## Próximos Horizontes (2027+)
- **Assinatura Developer ID & Notarização Apple:** fechar distribuição Gatekeeper/Notary para `SayrStudio.dmg` Universal e extensão AUv3, mais validação `auval` em DAWs (Logic Pro, Ableton Live, Reaper).
- **Companion iPadOS (SwiftUI Multiplataforma):** estender `SayrDSPKernel` C++20 e a Academia para iPad com multitoque e Apple Pencil no braço *fretless* e no *Melograph*.
- **Convolução Estéreo Verdadeira (4 Canais) & Biblioteca Comunitária Offline:** pacotes `.sayrpack/v3` curados por professores e conservatórios com rubricas YIN automatizadas.
