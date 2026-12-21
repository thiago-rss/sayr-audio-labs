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
- SwiftUI (Swift 6 estrito, zero warnings) + `SayrDSPKernel` C++20 lock-free / allocation-free (28 modelos físicos/acústicos, motor percussivo de 28 vozes, convolução 8×512 taps, MPE por voz, Spectral Freeze, Audio-Through Resonator, FX v2/v3, 6-Slot Mod Matrix, Stage 2D, True Multi-Bus, Micro-Realism, 5 perfis de Mic/Preamp, Audio Looper 24-bit e Limiter -1.0 dBTP).
- **3 Plug-ins AUv3 validados 100% pelo Apple `auval` (`v40.0.0`):**
  1. `SayrAUv3.appex` (`aumu/s24t/Sayr` — Instrumento 24-TET, 59 parâmetros, 8 presets de fábrica);
  2. `SayrRetunerAUv3.appex` (`aumi/sret/Sayr` — MIDI FX Retuner microtonal, 6 parâmetros, 4 presets);
  3. `SayrResonatorAUv3.appex` (`aufx/sres/Sayr` — Efeito de áudio Resonator, 27 parâmetros, 6 presets + `fullState`).
- DrumLab 1–16 pistas com exportação SMF-1 + WAV 24-bit Master/Stems, Ensemble de câmara aberta, 6 idiomas (PT/EN/ES/FR/AR-RTL/TR), ponte `MTS-ESP` / `Ableton Link` e rubricas pedagógicas `.sayrpack/v3`.

## Diretriz Arquitetural Vigente — ADR-001 (Native-First macOS & Web LTS)
- **Foco de Inovação (`sayr-studio-macos` + 3 AUv3s):** todo novo desenvolvimento de DSP, modelagem física, efeitos, multi-bus, produção musical e integração DAW ocorre exclusivamente no estúdio nativo macOS.
- **Suíte Web em Modo LTS / Estável (`sayr-audio-labs` + 6 PWAs):** motor de áudio congelado na baseline `sayr-core` `v3.0.0` (`sayrSynthWorklet.js` `v3.0.0` + ponte WASM `v10.0.0`). Manutenção restrita a correções de bugs/segurança, paridade SSOT de catálogos e `.sayrpack`, e conteúdo pedagógico/repertório — sem novos ciclos de paridade DSP na Web.
- **Tauri (`sayr-desktop-tauri` v4.1.0):** mantido sob demanda apenas para empacotamento e distribuição Windows/Linux.

## Próximos Incrementos — Fase 11 (macOS Native-First)
- **Fase 11A — Expressividade Real-Time & Áudio Pro:** convolução estéreo verdadeira de 4 canais (`vDSP_conv`) com importação de IRs `.wav` do usuário (drag-and-drop) e articulação expressiva em tempo real (*hammer-on/pull-off/legato*, *zahfa/glissando* contínuo e *tremolo rash* acionado por aftertouch/CC).
- **Fase 11B — Arranjo Multi-Pista & Exportação de Estúdio:** Timeline nativa de Padrões/Arranjador unificando Audio Looper 24-bit, DrumLab 1–16 e Takht Companion com exportação simultânea de Stems WAV 24-bit + MIDI 24-TET + MusicXML, além de *Scene Mix Snapshots* livres de clique.
- **Fase 11C — Integração DAW & Ecossistema Apple:** *Drag-and-Drop* direto (`.mid`/`.wav`) do Melograph, Iqa' e Looper para Logic Pro, Reaper e Ableton Live; sincronização compartilhada via App Group de presets e escalas Scala `.scl` entre o app standalone e os 3 AUv3s.
- **Fase 11D — Acabamento Visual Metal & Distribuição:** Melograph/Espectrograma em Metal a 120 Hz (ProMotion); pipeline de assinatura Developer ID + Apple Notarization + `SayrStudio.dmg` Universal (e retomada sob demanda do pacote multi-sample `.sayrinst` gravado no Oud físico).

## Horizontes Futuros (2027+)
- **Companion iPadOS (SwiftUI Multiplataforma):** estender `SayrDSPKernel` C++20 e a Academia para iPad com multitoque e Apple Pencil no braço *fretless* e no *Melograph*.
- **Biblioteca Comunitária Offline:** pacotes `.sayrpack/v3` curados por professores e conservatórios com rubricas YIN automatizadas.
