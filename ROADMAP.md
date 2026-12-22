# Sayr Audio Labs — Roadmap Estratégico Unificado (v2026.12 · ADR-003 · Ciclos 1–8)

> Fotografia viva e plano de evolução do ecossistema **Sayr Audio Labs** sob a diretriz **ADR-003**:
> **`sayr-audio-labs` (`v2.7.0` · Casa Oficial da Pedagogia na Web + `sayr-core` + Biblioteca `.sayrpack/v3` + 6 PWAs)**, **`sayr-studio-macos` (`v49.0.0` · Hub Desktop de Produção Microtonal, Trilhas `.sayrpack/v3` & 8 Plugins AUv3)** e **`app-sayr-dream-suite` (`v4.1.0` · Laboratório Experimental & 4 AUv3s)**.

## Diretriz Arquitetural Vigente — ADR-003 (Pedagogia na Web vs. Produção Microtonal & DAW no Desktop)
Substitui o congelamento estrito da Web (ADR-001) e consolida os 3 pilares do ADR-002:

1. **Web (`sayr-audio-labs` v2.7.0 + 6 PWAs) — Casa Oficial & Democrática da Pedagogia e Prática:**
   - Acesso imediato e 100% offline em celular, tablet, Chromebook, Windows e macOS sem instalação nem DAW.
   - Concentra currículos, dossiês teóricos, repertório, treino auditivo, afinação óptica (`Melograph`), ciclos rítmicos (`Iqa'`), Biblioteca Visual de Trilhas `.sayrpack/v3` (`portal/js/packLibraryView.js`) e grade simétrica **3×2** no portal.
   - Integração bidirecional com o Desktop via **Scala (`.scl`/`.kbm`)**, **`.sayrpack/v3`** e **MusicXML 4.0**.
2. **Desktop Nativo (`sayr-studio-macos` v49.0.0 + 8 AUv3s) — Hub de Produção Microtonal & Ponte Instrumento Real ↔ DAW:**
   - Perfil padrão **Estúdio & Produção DAW** (`SayrWorkspaceProfile.production`), focado em quebrar o teto 12-TET das DAWs (Logic Pro, Reaper, Ableton Live, GarageBand).
   - **Ponte DAW Profunda & MTS-ESP (Ciclo 1):** ODDSound MTS-ESP Master dinâmico (`libMTS.dylib` + `SharedVault/mts-esp-active.json` + MTS Bulk Dump SysEx de 408 bytes), `SayrAudioToMPEBridge` v2 (Ch 15 Drone/Bordão + 4 perfis de calibração) e guia `docs/DAW_ROUTING_TEMPLATES.md`.
   - **Oud Real & Efeitos Não-Temperados (Ciclo 2):** `SayrOudRigAUv3` (`aufx/soud/Sayr`) v2 com perfis de entrada (`Piezo/Fishman Blend`, `Microfone Acústico`, `Guitarra Elétrica`, `Linha/Preamp`), estágio *Jawari* / ponte simpática, Harmonizer Modal 24-TET de 2 vozes e Delay/Shimmer travado no Maqam.
   - **8 Plugins AUv3 embutidos e validados (`scripts/build-auv3.sh` / `scripts/build-plugins-only.sh`):** `SayrAUv3` (`aumu/s24t`), `SayrRetunerAUv3` (`aumi/sret`), `SayrResonatorAUv3` (`aufx/sres`), `SayrOudRigAUv3` (`aufx/soud`) e os 4 plugins da **Sayr Dream Suite** (`SayrTapeAUv3`, `SayrBodyAUv3`, `SayrKinetixAUv3`, `SayrOpticAUv3`).
3. **Laboratório Experimental (`app-sayr-dream-suite` v4.1.0 · Ciclo 3) — Papéis Oficiais:**
   - **Sayr Tape (`aufx/stpe`):** Processador de Áudio & Live Tape Looper (Host/Iqa' Sync, loops polimétricos de Iqa' `10/8`, `9/8`, `7/8`, `10/16`, `4/4` e varispeed quantizado em 24-TET).
   - **Sayr Body (`aufx/sbdy`):** Processador / Ressonador Modal Acústico (Modal Pitch Lock + exportação de IR para `SharedVault`).
   - **Sayr Optic (`aumu/sopt`):** Instrumento Digital Aditivo Microtonal & **Sidechain Spectral Filter de 16 bandas** afinadas no Maqam/Scala.
   - **Sayr Kinetix (`aumi/sknx`):** Modulador & Gerador Físico MIDI-MPE / CC74 / CC1 / CC11 / OSC com **Audio-Driven Physics** (envelope-follower).
4. **Desktop Multiplataforma (`sayr-desktop-tauri` v4.1.0):** mantido sob demanda para empacotamento offline Windows/Linux.

## Estado Atual Consolidado (Concluído)

### 1. Fundação de Segurança, Integridade e Offline-First
- **CSP Estrita 7/7 & Zero CDN Externa:** todos os 7 apps Web (`index.html`, `studio.html` e 6 estúdios standalone) operam 100% offline com Service Workers atualizados (`sayr-portal-v2.7.0`), `object-src 'none'` e zero `unsafe-inline`/`unsafe-eval`.
- **Zero DOM XSS:** migração completa de `innerHTML` e `document.write` para `DOMParser` / helpers seguros (`safeDom`) auditados no `qa:suite`.
- **SSOT & Paridade `.sayrpack` 5-Schema:** contratos JSON em `core/schemas/` e codec universal (`sayrpack/v1`, `v2`, `v3`, `1.0`, `oudpack/v1`) sincronizados entre Web, Tauri, Dream Suite e macOS com proteção anti-prototype-pollution e 157/157 alvos de paridade `sayr-core`.

### 2. Suíte Pedagógica Web (6 Estúdios Standalone + Portal · Ciclo 4)
- **Oud Visualizer (v5.14.0):** braço 24-TET/53-TET, **27 capítulos / 82 lições / 82 dossiês teóricos** nos 6 idiomas com Study Coach (incluindo Cap. 27: Posições Fechadas nas 6 Ordens, Dulab, Taqsim em 4 atos e Transições em Compassos Ímpares, 121 assets offline em `sw.js`).
- **Sayr Melograph (v4.0.0):** YIN em `AudioWorklet`, Astrolábio 360° e plotagem USB-MIDI/MPE ao vivo.
- **Sayr FretLab (v11.2.0):** cordas 4–8, tensão física, Scala `.scl` e 52 lições.
- **Sayr BassLab (v1.2.0):** baixo 4–6 cordas fretless microtonal, Web MIDI/MPE 14-bit, `.sayrpack` e trilhas práticas modais.
- **Sayr MicroLab (v5.2.0):** 12/19/24/31/32/53-TET, temperamentos históricos, Tonnetz e BLE MIDI.
- **Sayr Iqa' Studio & DrumLab (v2.2.0):** roda 360°, 19 ritmos, polirritmia LCM, onset worklet e exportação WAV/MIDI SMF-1.

### 3. Estúdio Nativo macOS & Hub DAW (`sayr-studio-macos` v49.0.0 · Ciclos 1–3, 5, 6 e 8)
- **ADR-003 Fases A/B/C + Ciclos 1–3, 5, 6 e 8 concluídos:** 3 kernels C++20 lock-free (`SayrDSPKernel`, `SayrDreamDSPKernel` v4.1, `SayrOudRigKernel` v48.0), **8 plugins AUv3** embutidos e codesigned, ODDSound MTS-ESP Master + SysEx 408B, ponte `SayrAudioToMPEBridge` v2 (Ch 15 Drone + 4 perfis), templates de roteamento DAW (Logic Pro, Reaper, Ableton Live) e App Group Shared Vault (`shared-presets.json`, `shared-scala.json`, `shared-irs/*.wav`, `mts-esp-active.json`).
- **Ciclo 5 (Exposição AUv3 v4.1 da Dream Suite):** `SayrTapeAUv3` com `iqaPreset` (Livre, `10/8 Sama'i`, `9/8 Aksak`, `7/8 Dawr Hindi`, `10/16 Jurjina`, `4/4 Maqsum`) e `quantizeVarispeed24TET`; `SayrOpticAUv3` com `sidechainMix` e bus de entrada estéreo para o **Sidechain Spectral Filter de 16 bandas**; `SayrKinetixAUv3` com `audioTriggerSensitivity` e `audioTriggerThresholdDb`.
- **Ciclo 6 (Empacotamento & Certificação macOS 8-AUv3):** `scripts/release-macos.sh`, `scripts/smoke-test.sh` e `scripts/notarize-and-certify.sh` unificados para assinar inside-out, validar e empacotar todos os **8 AUv3s** (`s24t`, `sret`, `sres`, `stpe`, `sbdy`, `sknx`, `sopt`, `soud`).
- **Ciclo 8 (Integração Nativa `.sayrpack/v3` & MTS-ESP Master Live):** catálogo offline `SayrCommunityPacksCatalog` com paridade 1:1 com `sayr-audio-labs/packs/`, normalização de aliases de temperamento/Iqa' em `SayrPackSyncEngine` (`24-TET` → `tet24`, `turkish_53tet` → `istanbul53`, `samai_thaqil` → `samai`), seletor visual 2×2 de trilhas na `SanctuaryHomeView`, barra compacta de navegação passo-a-passo `SayrActiveTrailBarView`, publicação automática no `SayrMTSESPMasterBridge` e cobertura QA no **Bloco 38** de `scripts/run-tests.sh`.

### 4. Biblioteca Pedagógica Comunitária `.sayrpack/v3` & Portal Visual (Ciclo 7)
- **Catálogo `packs/` (`packs/index.json`) + `portal/js/packLibraryView.js`:** 4 trilhas/packs curados em conformidade com `core/schemas/sayrpack.schema.json` (`rast-cairo-six-courses`, `bayati-dulab-risha`, `nawa-athar-taqsim-4acts` e `hijaz-samai-10-8`), seletor visual integrado ao portal Web com pré-visualização de passos, download direto `.sayrpack.json`, lançamento contextual para os estúdios Web e grade 3×2 reorganizada no portal (`sayr-portal-v2.7.0`).

## Horizontes Futuros (Ciclos 9+)
- **Pacote Multi-Sample Real `.sayrinst` (em suspenso):** captação de notas acústicas reais no Oud físico para o motor híbrido Hermite (`sayr_dsp_load_sample_zone`).
- **Companion iPadOS & Expansão Comunitária:** expansão da biblioteca `packs/` por professores e conservatórios com rubricas YIN automatizadas.
