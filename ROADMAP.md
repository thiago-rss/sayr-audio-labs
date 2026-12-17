# Sayr Studio (macOS Nativo) — Roadmap Estratégico de Evolução

> Guia técnico e musical para as próximas fases do **Sayr Studio** (`desktop-macos/` — SwiftUI + Metal GPU + CoreAudio/C++20 `SayrDSPKernel` + Tauri Desktop Sync).
>
> **Estado Atual (Ciclo Completo v22.0.0 — Fases 1–22 Concluídas):** Suíte nativa macOS multi-janelas com **Academia de Estudos Aprofundados** (**26 Módulos · 78 Lições · 78 Dossiês · Gerador de Études 24-TET · Validação Acústica YIN ao Vivo ±22¢ · Backup `.json` & Boletim PDF Vetorial**), `SayrDSPKernel v4` (8 modelos físicos, palco estéreo M/S + posição de microfone roseta/ponte, Ensemble Virtual *Takht*, exportador Multi-Pista 4 Canais WAV, MIDI Clock 24 PPQN, MTS `.syx`, 5 IRs até 8192 taps), **Editor Visual de Curvas Microtonais** (Cents / Komas Holdrianos / Batimentos Hz), pacotes **`.sayrpack` v2** e **Acessibilidade VoiceOver Musical + Alto Contraste Adaptativo (WCAG)**.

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

## [x] Ciclo v15.0 — Profundidade Enciclopédica, `SayrDSPKernel v3` & Refinamento Gráfico (v15.1–v15.3) — Concluído

- **Pilar 1 · Database (v15.1):** Expansão do banco modal para **45 Maqamat, Dastgahs Persas e Ragas Indianos**, **14 Cadências** modais, **32 Iqa'at / Usuls** (incluindo Aksak 9/8, Karsilama, Devr-i Hindi 7/8, Curcuna 10/16, Chiftetelli 8/4, Muhajjar 14/4, Mudawwar 12/4 e Fakhit 20/4) e **22 Dossiês Interativos** dedicados.
- **Pilar 2 · Sonoro `SayrDSPKernel v3` (v15.2):** 3 novos modelos físicos em C++20 (**Bağlama / Saz**, **Santur** e **Kamancheh**, totalizando 8 instrumentos), controle contínuo de desafinação de cursos duplos (`0–6¢`), 4 perfis de excitador (*Risha*, *Unha*, *Feltro*, *Arco*) e humanizador rítmico *center-to-rim* no motor de percussão modal.
- **Pilar 3 · Gráfico & Interação (v15.3 / v15.0.0):** Espectrograma **Waterfall 2.5D** acelerado via `.drawingGroup()` (120Hz), grade 4×2 de 8 timbres no Ateliê Acústico, **Mapa Constelação de Modulação (*Intiqal*)** interativo (`⌘⇧I`), nós harmônicos estacionários (2º e 3º parciais) nas cordas do Oud e atalho direto de Modo Palco / Zen (`⌘⇧F`).

## [x] Ciclo v16.0 — MIDI Clock 24 PPQN, MTS `.syx`, Detector Offline de Maqam, Transcrição MusicXML 4.0 & Temperamentos Históricos — Concluído

- **MIDI Clock Master Out (24 PPQN) & MTS Bulk Tuning Dump (`.syx`):** Sincronização de transporte (`0xFA`/`0xF8`/`0xFC`) em tempo real via CoreMIDI Virtual Out e exportação de tabela de afinação MIDI Tuning Standard de 408 bytes (resolução de `0,0061¢` nas 128 notas).
- **IA Pedagógica Offline no Melograph:** Detector estatístico 24-TET de Maqam & *Intiqal* (Top 3 afinidades em tempo real com pulo modal em 1 clique) + transcrição direta da curva YIN para **MusicXML 4.0** com quartos de tom.
- **Drone Inteligente com Seguimento de *Intiqal*:** Alternância no Mapa Constelação (`⌘⇧I`) para o Drone 3:2 acompanhar automaticamente a tônica tradicional ao modular.
- **Temperamentos Históricos no Menu / MicroLab:** Presets musicológicos **Al-Farabi (27:22)**, **Safi al-Din (17 limas)**, **Arel-Ezgi-Uzdilek (53-TET)** e **Entonação Justa 5-Limit**.

## [x] Ciclo v17.0 — Academia de Estudos Aprofundados (Importação Completa WEB) & Refinamento Gráfico — Concluído

- **Importação Completa do Currículo WEB (`App-Oud-Visualizer`):** 26 Módulos estruturados em 5 níveis (*Base*, *Intermediário*, *Avançado*, *Mestre* e *Mundo & Estúdio*), **78 Lições** numeradas (`#01`–`#78`) e **78 Dossiês Teóricos** completos com Tarefa Prática, Dica Auditiva, Estrutura/Sayr, Temperamento, Armadilhas Comuns e Repertório de Referência, todos mapeados 1:1 para os 5 modos nativos (`Maqam`, `Jins`, `Escala`, `Acorde`, `Cadência`).
- **Study Coach Nativo & Motor de Revisão Espaçada:** 3 estágios de domínio (*Iniciado 2d*, *Em Prática 4d*, *Dominado 10d*), **Call & Response** em 3 velocidades (`0.65×`, `0.85×`, `1.0×`), **Rotina de Aquecimento Diário (10 min)** em 3 fases, **Contraste Auditivo A/B (`b3` vs `3-`)**, **Caderno de Anotações Pessoais** por lição e **Diário de Prática** persistidos offline em `analytics.json`.
- **Refinamento Gráfico:** Nova interface de 3 abas na Academia (`Dossiê & Teoria`, `Coach & Prática`, `Caderno & Revisão`) com busca em tempo real, anel de progresso circular acelerado via `.drawingGroup()` e **Banner de Continuidade da Academia** integrado diretamente na tela inicial (`SanctuaryHomeView`).

---

## [x] Ciclo v18.0–v22.0 — Études Gerativos, Takht Virtual, Curvas Microtonais, `.sayrpack` v2 & Acessibilidade (v22.0.0) — Concluído

- **Fase 18 (v18.0) · Estudos Técnicos Gerativos & Validação YIN ao Vivo:** Novo motor `StudyEtudeGenerator.swift` com 5 arquétipos 24-TET (*Arpejo de Jins*, *Bordadura Zahfa*, *Salto Característico*, *Palhetada Risha* e *Cadência de Sayr*), reprodução sincronizada, carga no Motif Studio e exportação MusicXML 4.0; validação acústica YIN em tempo real (±22¢) com 3 checkpoints (*Tônica*, *Grau Modal*, *Ghammaz*) na aba *Coach & Prática*; backup/restauração portátil `.json` (`StudyAnalyticsStore`) e **Boletim PDF Vetorial** do estudante (`StudySheetExporter`).
- **Fase 19 (v19.0) · Ensemble Virtual (*Takht*), Multi-Pista 4 Canais & `SayrDSPKernel v4`:** Acompanhamento modal *Takht* sincronizado com o ciclo Iqa' (tônica no *Dum*, *Ghammaz* no *Tak*, grau característico no *Ka*); exportação offline Multi-Pista em 4 arquivos WAV (`01-Instrumento-Solo.wav`, `02-Takht-Ostinato.wav`, `03-Drone-Bourdon.wav`, `04-Percussao-Iqa.wav`); e estágio estéreo M/S + posicionamento de microfone (*Roseta ↔ Ponte*) no kernel C++20 (`sayr_dsp_set_stereo_stage`).
- **Fase 20 (v20.0) · Editor Visual de Curvas Microtonais & `.sayrpack` v2:** Nova aba *Curva Microtonal* no MicroLab com sliders finos por grau (`±55¢`), leitura ao vivo em **Komas Holdrianos (`¢/22.64`)** e **batimentos em Hz** contra 24-TET, alternância A/B e presets históricos; upgrade do formato `.sayrpack` para `sayrpack/v2` (retrocompatível com v1) preservando tabela customizada de cents, sequenciador Iqa', preset de IR, lição ativa e nota em Markdown.
- **Fases 21–22 (v21.0–v22.0) · Acessibilidade Musical, Alto Contraste & Suíte de Testes Expandida:** Modo **Alto Contraste Adaptativo (`AA`)** nas 16 paletas, rótulos/dicas **VoiceOver Musical**, suíte automatizada C++20/Swift ampliada (palco estéreo, 5 arquétipos de études e round-trip JSON) e sincronização de distribuição `v22.0.0`. *(Itens dependentes de Xcode completo e certificado Apple Developer ID — extensão `.appex` AUv3, extensão Quick Look do Finder, compilação `.metallib` e Notarização Apple — foram estruturados no próximo ciclo abaixo.)*

--- 

## Próximo Ciclo Extenso — Roadmap Estratégico v23.0 a v28.0

### Fase 23 — Projeto Xcode Nativo, Plug-in AUv3 (`SayrDSP.appex`) & Finder Quick Look (v23.0)
- **Workspace Xcode (`SayrStudio.xcodeproj`) Multi-Target:** Migrar o build CLI para um projeto Xcode com alvos dedicados: App Principal (macOS Universal arm64/x86_64), Framework `SayrDSPCore.framework`, Extensão Audio Unit v3 e Extensão Quick Look.
- **Instrumento AUv3 (`SayrDSP.appex`):** Expor os 8 modelos físicos do `SayrDSPKernel v4`, a matriz de microafinação (24-TET, 53-TET, Scala `.scl`/`.kbm`, Curva Microtonal) e o palco estéreo M/S diretamente no Logic Pro, Ableton Live, Reaper e GarageBand com automação completa de `AUParameterTree`.
- **Extensão Quick Look (`.sayrpack` & `.scl`):** Preview nativo instantâneo na barra de espaço do Finder exibindo o diagrama polar 24-TET, escala, tônica, andamento e notas da lição sem abrir o app.

### Fase 24 — Shaders Metal Compilados (`.metallib`) & Telemetria ProMotion 120Hz (v24.0)
- **Pipeline `metal` → `metallib` em Hardware:** Substituir os desenhos intensivos de Canvas por shaders MSL compilados para o espectrograma Waterfall 2.5D, ondas estacionárias harmônicas no braço do Oud/FretLab e constelação *Intiqal*.
- **Modo Baixo Consumo para Bateria (Apple Silicon):** Adaptação dinâmica de taxa de quadros (`120Hz` ativo durante interação/áudio → `30Hz` em repouso) com perfilamento contínuo via Instruments/Metal System Trace.

### Fase 25 — *Taqsim AI* Offline, Reconhecimento de Ornamentos & Análise de Gravações Históricas (v25.0)
- **Detector de Ornamentos Microtonais no Melograph:** Classificação automática em tempo real (100% offline) de *Zahfa* (deslizamento de ¼ de tom), *Mordente*, *Trilo Modal* e taxa/amplitude de vibrato sobre gravações importadas.
- **Gerador de Frases de *Taqsim* por Cadeias de Markov Modais:** Motor probabilístico treinado nas regras tradicionais de *Sayr* (início no *Jins* inferior → desenvolvimento no *Ghammaz* → modulação *Intiqal* controlada → cadência *Qafla* na tônica) para estudo comparativo e criação de variações didáticas.
- **Sincronia de Áudio de Referência com Marcadores de *Intiqal*:** Player A/B de loop sem alteração de afinação (*time-stretch* via `AVAudioUnitTimePitch` de alta precisão) para estudar gravações clássicas de Farid al-Atrash, Munir Bashir e Simon Shaheen em 50%–100% da velocidade.

### Fase 26 — `SayrDSPKernel v5`: Novos Instrumentos Globais & Síntese Híbrida Modal/Waveguide (v26.0)
- **6 Novos Modelos Físicos (Total 14 Instrumentos):** *Tar* Persa (ressonador duplo de pele/madeira), *Setar* (ataque suave de unha com corda *sim-e zard*), *Sarod* (escala metálica *fretless* + 15 cordas simpáticas), *Tanbur* Turco (braço longo e timbre cristalino), *Duduk* Armênio (palheta dupla com formantes quentes) e *Ney* Persa (técnica *interdental*).
- **Convolução Estéreo Verdadeira (*True Stereo IR* — 4 Canais L→L, L→R, R→L, R→R):** Evolução do convolver vDSP para salas reais com imagem espacial tridimensional e controle independente de reflexões iniciais (*Early Reflections*) vs. cauda difusa.
- **ODDSound MTS-ESP & Ableton Link Nativo:** Ponte C++ bidirecional para sincronizar tabela microtonal ao vivo com sintetizadores externos e alinhar fase de compasso em rede local.

### Fase 27 — Ecossistema Didático Colaborativo & `.sayrpack` v3 para Professores e Conservatórios (v27.0)
- **Editor de Lições Autorais & Rubricas de Avaliação:** Interface integrada para professores criarem módulos personalizados com objetivos de precisão em cents, áudio de referência embutido e critérios de aprovação automática via YIN.
- **Pacotes `.sayrpack` v3 com Mídia Comprimida (FLAC/Opus + Markdown + SVG):** Empacotamento autocontido de partituras, IRs e gravações de demonstração em arquivo único compartilhável.
- **Sincronização Local P2P (Bonjour / MultipeerConnectivity):** Compartilhamento instantâneo de presets, escalas, *Iqa'at* e andamento mestre entre Macs/iPads na mesma sala de aula ou ensaio sem depender de nuvem.

### Fase 28 — Assinatura Developer ID, Notarização Apple, Sparkle & Versão Companion iPadOS (v28.0)
- **CI/CD Universal + Assinatura & Notarização Apple:** Pipeline automatizado (`xcodebuild archive` → `codesign --options runtime` → `notarytool submit` → `stapler staple`) gerando `.dmg` Universal assinado e verificado pelo Gatekeeper.
- **Atualizações Silenciosas com Sparkle 2:** Feed EdDSA assinado (`appcast.xml`) com notas de versão dentro do app e delta updates leves.
- **Arquitetura Compartilhada macOS + iPadOS (SwiftUI Multiplataforma):** Reaproveitamento do núcleo `SayrDSPKernel` C++20 e dos 26 módulos da Academia para levar o braço *fretless* com Apple Pencil/Multitouch ao iPad.
