# Sayr Studio (macOS Nativo) — Roadmap Estratégico de Evolução

> Guia técnico e musical para as próximas fases do **Sayr Studio** (`desktop-macos/` — SwiftUI + Metal GPU + CoreAudio/C++20 `SayrDSPKernel` + Tauri Desktop Sync).
>
> **Estado Atual (Ciclo Completo v14.0.0 — Fases 1 a 5 Concluídas):** Suíte nativa macOS multi-janelas com `SayrDSPKernel v2` (pitch-bend contínuo lock-free, MPE ±48st, percussão modal Bessel, 5 IRs curados até 8192 taps, compressor óptico/limiter, espectro 32 bandas), Melograph científico (vibrato Hz, ornamentos, comparador de temperamentos, auto-A4 e histórico local), Iqa' sequenciador A→B→C com Auto-Fill e Stems WAV multi-faixa, CoreMIDI Virtual Out 14-bit, AnaMark `.tun`, suíte de testes C++20/Swift e empacotamento `.dmg`.

---

## [x] Fase 1 — Expressividade, Física e Micro-Dinâmica de Instrumentos (v10.0) — Concluído

**Objetivo:** Aproximar a resposta tátil e acústica do Oud, do FretLab e do MicroLab à sensação orgânica de instrumentos acústicos reais e controladores expressivos modernos.

### 1.1 Expressividade Contínua & MPE / CoreMIDI Avançado
- **Pitch-Bend Contínuo em Tempo Real no Motor C++20:** Substituir o retuning por degraus durante o arrasto por interpolação suave (`smoothPitchRatio`) amostra a amostra no `SayrDSPKernel`, permitindo glissando contínuo sem re-ataque artificial da corda e vibrato senoidal controlado por pressão/eixo Y.
- **Suporte Completo a MIDI MPE (MIDI Polyphonic Expression):** Mapeamento independente de pitch-bend (±48 semitons configurável), pressão de canal (*aftertouch* para sustentar/modular vibrato em Ney e Arco) e CC74 (*slide* para posição da palheta *Risha*).
- **Trackpad Force Touch (macOS Nativo):** Leitura de `NSEvent.pressure` e `stage` no Canvas do Oud e do FretLab para modular velocidade inicial do ataque, profundidade de vibrato e pressão de arco em tempo real.

### 1.2 Física Acústica de Cordas e Corpo
- **Acoplamento Simpático Bidirecional:** Evoluir o modelo atual de cordas simpáticas para um banco de ressoadores acoplados à tábua harmônica (bridge coupling), reagindo não apenas à tônica/quinta, mas a harmônicos superiores (3º e 5º parciais) e à afinação real selecionada pelo usuário.
- **Ruído de Traste, Dedo e Palheta (Transient Micro-Modeling):** Adicionar camada sutil de ruído de ataque parametrizável (unha, palheta *Risha* de chifre, feltro, arco com breu) e leve deslizamento de dedo no braço *fretless* durante glissandos rápidos.
- **Animação de Ondas Estacionárias com Harmônicos:** Exibir nós harmônicos (oitava, décima segunda) na animação 60fps das cordas quando excitadas em regiões específicas do braço.

### 1.3 FretLab & MicroLab Expressivos
- **Bend Interativo no FretLab:** Permitir arrastar verticalmente qualquer casa trastejada para executar bends microtonais precisos (-50¢/+50¢/+100¢) com indicador visual de alvo no corredor microtonal.
- **Teclado Isomórfico (Wicki-Hayden / Harmonic Table) no MicroLab:** Nova lente de execução além do teclado 24-TET linear e do diagrama polar, facilitando a visualização de intervalos neutros (150¢ / 350¢) e acordes microtonais.

---

## [x] Fase 2 — Motor Sonoro `SayrDSP Core v2` (v11.0) — Concluído

**Objetivo:** Consolidar o `SayrDSPKernel` como um motor de síntese física e espacialização de nível de estúdio, mantendo latência sub-5 ms e zero alocações na thread de áudio.

### 2.1 Novos Modelos Físicos e Articulação
- **Percussão por Modelagem Modal (Membrana + Aro):** Evoluir a síntese de *Darbuka*, *Bendir* e *Riqq* para bancos de filtros modais ressonantes (modos de Bessel para membrana circular) com variação de ponto de impacto (*center-to-rim* contínuo) e humanização de velocidade/timbre (*round-robin* físico) para evitar efeito metralhadora.
- **Família de Cordas Friccionadas e Sopro Aprimoradas:** Refinar o modelo *Arco* (*Kamancheh* / *Rabab*) com curva de fricção *stick-slip* de Helmholtz e o modelo *Ney* com controle de sobre-sopro (*overblowing* para mudança de oitava) e ruído de embocadura dependente da dinâmica.

### 2.2 Espacialização & Convolução de Alta Resolução
- **Convolução Particionada Uniforme (FFT/vDSP):** Expandir o limite atual de taps do carregador de IR customizado para suportar respostas ao impulso longas (até 4–6 segundos de reverberação de salas acústicas reais, cúpulas e câmaras) com custo constante de CPU via `vDSP_fft_zrip`.
- **Banco Curado de IRs Acústicos Embutidos:** Incluir presets nativos de corpos e espaços (Oud Sírio, Oud Turco, Sala de Câmara de Madeira, Pátio de Pedra, Estúdio Seco) selecionáveis direto no Ateliê Acústico.

### 2.3 Cadeia de Masterização & Telemetria
- **Compressor Óptico Suave + Limiter True-Peak (4x Oversampling):** Proteção transparente no barramento Master contra clipagem em acordes densos com ressonância simpática alta.
- **Analisador de Espectro (FFT 1024-pt) no Ateliê Acústico:** Alternância entre Osciloscópio temporal e Espectro em frequência sobreposto à curva interativa do EQ de 3 bandas.

---

## [x] Fase 3 — Melograph & Pedagogia Inteligente (v12.0) — Concluído

**Objetivo:** Transformar o `Sayr Melograph` e os Dossiês de Estudo em um laboratório completo de afinação, fraseado modal (*Sayr*) e prática deliberada.

### 3.1 Análise de Entonação de Precisão Científica
- **Detecção de Vibrato e Portamento:** Medição automática de taxa de vibrato (Hz), amplitude pico-a-pico (cents) e identificação de ornamentos (*glissando*, *mordente*, *trilo*) sobre a curva YIN.
- **Comparador de Temperamentos Sobrepostos:** Visualizar simultaneamente no Melograph os corredores de referência de dois sistemas (ex.: 24-TET vs. Turco 53-TET ou Afinação Justa/Pitagórica), mostrando desvios exatos em cents e komas Holdrianos.
- **Calibração Automática de A4:** Botão de detecção automática do diapasão de referência a partir de gravações históricas importadas (.wav/.mp3/.m4a), ajustando o grid do Melograph à gravação original.

### 3.2 Treinador de Fraseado (*Taqsim* & *Sayr* Coach)
- **Sessões Guiadas com Feedback em Tempo Real:** Exercícios de entonação e condução melódica onde o Melograph avalia se o músico respeitou o percurso característico do Maqam (tônica → bloco inferior → dominante → resolução) e registra a pontuação de precisão (±12¢).
- **Histórico de Progresso Local:** Persistência local (JSON/SQLite privado no macOS, 100% offline) da evolução de precisão por Maqam, por grau microtonal (especialmente terças e sétimas neutras) e por precisão rítmica em milissegundos no Iqa' Studio.
- **Anotações e Marcadores no Melograph Offline:** Permitir criar marcadores nomeados de modulação (*Intiqal*) na linha do tempo de gravações importadas e exportar o relatório visual em PDF vetorial.

---

## [x] Fase 4 — Ritmo, Composição & Interoperabilidade DAW / AUv3 (v13.0) — Concluído

**Objetivo:** Integrar o Sayr Studio ao fluxo profissional de produção musical no macOS (Logic Pro, Ableton Live, Reaper, Dorico, MuseScore).

### 4.1 Iqa' Studio Profissional
- **Sequenciador Multi-Seção (A → B → C → Virada/Fill):** Encadeamento programável de compassos com preenchimentos automáticos de transição e métricas compostas mistas (ex.: 10/8 *Sama'i* modulando para 3/8 *Vals*).
- **Groove Templates & Micro-Timing por Passo:** Deslocamento fino individual em milissegundos por batida (swing árabe, balanço turco *aksak*, antecipação de *Dum*) com visualização direta na Roda 360°.
- **Exportação de Stems em Áudio (WAV Multi-Faixa):** Renderização offline ultrarrápida do ciclo rítmico e do drone em arquivos WAV separados por peça (`Dum`, `Tak`, `Ka`, `Riqq`, `Drone`) prontos para arrastar na DAW.

### 4.2 Ponte Nativa com DAWs e Notação
- **Plug-in Audio Unit v3 (AUv3):** Empacotar o `SayrDSPKernel` como instrumento AUv3 nativo do macOS (Universal Binary arm64/x86_64) para tocar os modelos físicos e microafinações diretamente dentro do Logic Pro e Ableton Live.
- **CoreMIDI Out & Ableton Link:** Sincronização de clock de precisão com DAWs e envio de MIDI 14-bit / MPE ao vivo a partir do braço do Oud, do FretLab, do MicroLab e do Motif Studio.
- **Importação/Exportação MTS-ESP & Tun (.tun):** Além de Scala `.scl` e `.kbm`, suporte nativo ao protocolo ODDSound MTS-ESP para sincronizar microafinação em tempo real com sintetizadores externos.

---

## [x] Fase 5 — Ecossistema Nativo macOS, Performance & Distribuição (v14.0) — Concluído

**Objetivo:** Elevar o acabamento, a confiabilidade e a distribuição do aplicativo macOS ao padrão de software criativo de referência.

### 5.1 Experiência Nativa macOS
- **Atalhos Globais, Menu Bar Completo e Quick Look:** Integração profunda com a barra de menus do macOS, suporte a múltiplas janelas (ex.: Oud em um monitor e Melograph em tela cheia no segundo monitor) e visualização Quick Look para arquivos `.sayrpack`.
- **Metal Shaders Customizados (`ShaderLibrary`):** Migrar efeitos de brilho harmônico, ondas acústicas de membrana e halos de ressonância para shaders Metal dedicados (`.metal`), reduzindo o uso de CPU gráfico em telas ProMotion 120Hz.
- **Acessibilidade e Contraste Adaptativo:** Navegação completa via teclado, VoiceOver para leituras de notas/cents/graus e ajustes automáticos de contraste nos 16 temas visuais.

### 5.2 Qualidade, Testes e Distribuição
- **Suíte Automatizada de Testes DSP & Teoria:** Testes unitários em C++ (sanidade de filtros, estabilidade numérica, detecção YIN sintética com tolerância < 0,5¢) e testes Swift para conversões 24-TET, Scala `.scl`/`.kbm`, exportação MIDI 14-bit e MusicXML 4.0.
- **Assinatura, Notarização e Empacotamento Universal (.dmg):** Pipeline automatizado de build Universal (Apple Silicon + Intel), assinatura Developer ID, notarização Apple e atualização silenciosa (Sparkle) para distribuição contínua.

---

## Matriz de Prioridades Imediatas (Próximo Sprint Recomendado)

| Prioridade | Entrega | Impacto Musical / UX | Dependência Técnica |
| :--- | :--- | :--- | :--- |
| **P0** | Pitch-bend contínuo lock-free no `SayrDSPKernel` | Glissando e vibrato sem re-ataque artificial no Oud | `SayrDSPKernel.cpp` + `OudPortalView.swift` |
| **P0** | Suporte a pressão Force Touch + MPE CoreMIDI | Dinâmica expressiva real para Oud, Ney e Arco | `SayrMidiEngine.swift` + `SayrAudioEngine.swift` |
| **P1** | Convolução particionada (IRs longos) + Analisador FFT | Espacialização realista e inspeção espectral no Ateliê | `SayrDSPKernel.cpp` (`vDSP`) + `StudioWorkbenchView.swift` |
| **P1** | Exportação de Stems WAV no Iqa' Studio + Sequenciador A→B→C | Integração imediata com produção musical em DAW | `SayrAudioEngine.swift` + `IqaPortalView.swift` |
| **P2** | Histórico local de entonação e precisão rítmica | Acompanhamento real de evolução pedagógica | Novo módulo `StudyAnalyticsStore.swift` |
| **P2** | Empacotamento AUv3 (Instrumento Microtonal) | Uso do motor Sayr dentro de Logic Pro / Ableton Live | Novo target Xcode/SwiftPM AUv3 |
