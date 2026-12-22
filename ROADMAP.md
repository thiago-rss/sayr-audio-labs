# Sayr Audio Labs — Roadmap Estratégico Unificado (v2026.12 · ADR-003)

> Fotografia viva e plano de evolução do ecossistema **Sayr Audio Labs** sob a diretriz **ADR-003**:
> **`sayr-audio-labs` (Casa Oficial da Pedagogia na Web + `sayr-core` + 6 PWAs)**, **`sayr-studio-macos` (`v47.0.0` · Hub Desktop de Produção Microtonal & 8 Plugins AUv3)** e **`app-sayr-dream-suite` (`v4.0.0` · Laboratório Experimental & 4 AUv3s)**.

## Diretriz Arquitetural Vigente — ADR-003 (Pedagogia na Web vs. Produção Microtonal & DAW no Desktop)
Substitui o congelamento estrito da Web (ADR-001) e consolida os 3 pilares do ADR-002:

1. **Web (`sayr-audio-labs` + 6 PWAs) — Casa Oficial & Democrática da Pedagogia e Prática:**
   - Acesso imediato e 100% offline em celular, tablet, Chromebook, Windows e macOS sem instalação nem DAW.
   - Concentra currículos, dossiês teóricos, repertório, treino auditivo, afinação óptica (`Melograph`), ciclos rítmicos (`Iqa'`) e Modo Professor (`.sayrpack/v3`).
   - Integração bidirecional com o Desktop via **Scala (`.scl`/`.kbm`)**, **`.sayrpack/v3`** e **MusicXML 4.0**.
2. **Desktop Nativo (`sayr-studio-macos` v47.0.0 + 8 AUv3s) — Hub de Produção Microtonal & Ponte Instrumento Real ↔ DAW:**
   - Perfil padrão **Estúdio & Produção DAW** (`SayrWorkspaceProfile.production`), focado em quebrar o teto 12-TET das DAWs (Logic Pro, Reaper, Ableton Live, GarageBand).
   - **Ponte Instrumento Real ↔ DAW:** `SayrOudRigAUv3` (`aufx/soud/Sayr`) para Oud físico com cordas duplas (*courses*: De-Piezo, Body IR, Double-Course Tracker sem *octave-flip*, Harmonizer 24-TET, Sympathetic Bank) + porta virtual CoreMIDI **`Sayr Audio-to-MPE Out`** (`±48 st`, MPE Lower Zone).
   - **8 Plugins AUv3 embutidos e validados (`scripts/build-plugins-only.sh`):** `SayrAUv3` (`aumu/s24t`), `SayrRetunerAUv3` (`aumi/sret`), `SayrResonatorAUv3` (`aufx/sres`), `SayrOudRigAUv3` (`aufx/soud`) e os 4 plugins da **Sayr Dream Suite** (`SayrTapeAUv3`, `SayrBodyAUv3`, `SayrKinetixAUv3`, `SayrOpticAUv3`).
3. **Laboratório Experimental (`app-sayr-dream-suite` v4.0.0) — Papéis Oficiais:**
   - **Sayr Tape (`aufx/stpe`):** Processador de Áudio & Live Tape Looper (Host/Iqa' Sync, varispeed Hermite, freeze).
   - **Sayr Body (`aufx/sbdy`):** Processador / Ressonador Modal Acústico (Modal Pitch Lock + exportação de IR para `SharedVault`).
   - **Sayr Optic (`aumu/sopt`):** Instrumento Digital Aditivo Microtonal (6 paletas, ADSR, ZDF SVF, Per-Voice MPE + Scala 128).
   - **Sayr Kinetix (`aumi/sknx`):** Modulador & Gerador Físico MIDI-MPE / CC74 / CC1 / CC11 / OSC.
4. **Desktop Multiplataforma (`sayr-desktop-tauri` v4.1.0):** mantido sob demanda para empacotamento offline Windows/Linux.

## Estado Atual Consolidado (Concluído)

### 1. Fundação de Segurança, Integridade e Offline-First
- **CSP Estrita 7/7 & Zero CDN Externa:** todos os 7 apps Web (`index.html`, `studio.html` e 6 estúdios standalone) operam 100% offline com Service Workers atualizados, `object-src 'none'` e zero `unsafe-inline`/`unsafe-eval`.
- **Zero DOM XSS:** migração completa de `innerHTML` e `document.write` para `DOMParser` / helpers seguros (`safeDom`) auditados no `qa:suite`.
- **SSOT & Paridade `.sayrpack` 5-Schema:** contratos JSON em `core/schemas/` e codec universal (`sayrpack/v1`, `v2`, `v3`, `1.0`, `oudpack/v1`) sincronizados entre Web, Tauri, Dream Suite e macOS com proteção anti-prototype-pollution.

### 2. Suíte Pedagógica Web (6 Estúdios Standalone + Portal)
- **Oud Visualizer (v5.13.0):** braço 24-TET/53-TET, 78 lições com Study Coach e dossiês teóricos.
- **Sayr Melograph (v4.0.0):** YIN em `AudioWorklet`, Astrolábio 360° e plotagem USB-MIDI/MPE ao vivo.
- **Sayr FretLab (v11.2.0):** cordas 4–8, tensão física, Scala `.scl` e 52 lições.
- **Sayr BassLab (v1.2.0):** baixo 4–6 cordas fretless microtonal, Web MIDI/MPE 14-bit, `.sayrpack` e trilhas práticas modais.
- **Sayr MicroLab (v5.2.0):** 12/19/24/31/32/53-TET, temperamentos históricos, Tonnetz e BLE MIDI.
- **Sayr Iqa' Studio & DrumLab (v2.2.0):** roda 360°, 19 ritmos, polirritmia LCM, onset worklet e exportação WAV/MIDI SMF-1.

### 3. Estúdio Nativo macOS & Hub DAW (`sayr-studio-macos` v47.0.0)
- **ADR-003 Fases A, B e C concluídas:** 3 kernels C++20 lock-free (`SayrDSPKernel`, `SayrDreamDSPKernel` v4.0, `SayrOudRigKernel` v46.0), **8 plugins AUv3** embutidos e codesigned, ponte `SayrAudioToMPEBridge`, perfil padrão `.production`, diagnóstico de bundle 8/8 AUv3s e App Group Shared Vault (`shared-presets.json`, `shared-scala.json`, `shared-irs/*.wav`).

## Horizontes Futuros
- **Pacote Multi-Sample Real `.sayrinst` (em suspenso):** captação de notas acústicas reais no Oud físico para o motor híbrido Hermite (`sayr_dsp_load_sample_zone`).
- **Sayr Optic Sidechain Spectral Filter:** modo secundário de filtro espectral/vocoder via *sidechain* no `SayrOpticAUv3`.
- **Companion iPadOS & Biblioteca Pedagógica Comunitária:** pacotes `.sayrpack/v3` curados por professores e conservatórios com rubricas YIN automatizadas.
