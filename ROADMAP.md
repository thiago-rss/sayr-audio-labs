# Sayr Studio (macOS Nativo) — Roadmap Estratégico de Evolução

> Guia técnico e musical para as próximas fases do **Sayr Studio** (`desktop-macos/` — SwiftUI + Metal GPU + CoreAudio/C++20 `SayrDSPKernel` + Tauri Desktop Sync).
>
> **Estado Atual (Ciclo Completo v17.0.0 — Fases 1–5 + Ciclos v15, v16 e v17 Concluídos):** Suíte nativa macOS multi-janelas com **Academia de Estudos Aprofundados** importada 100% da versão WEB (**26 Módulos · 78 Lições · 78 Dossiês Teóricos · Study Coach · Revisão Espaçada**), catálogo enciclopédico (45 Maqamat/Dastgahs/Ragas, 14 Cadências, 32 Iqa'at/Usuls), `SayrDSPKernel v3` (8 modelos físicos, MIDI Clock 24 PPQN, MTS `.syx`, 5 IRs até 8192 taps), IA Pedagógica Offline no Melograph (Detector de Maqam + MusicXML 4.0) e visualização 120Hz.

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

## Próximo Ciclo — Roadmap Estratégico v18.0 a v22.0

### Fase 18 — Estudos Técnicos Gerativos (Études) & Validação YIN ao Vivo no Coach (v18.0)
- **Gerador Nativo de Études 24-TET:** Portar o motor de estudos técnicos da versão WEB (arpejos de *Jins*, bordaduras de *Zahfa*, saltos de *Hijaz*, padrões de palheta *Risha* e condução de *Sayr*) com reprodução sincronizada no braço do Oud/FretLab e exportação direta para PDF/MusicXML.
- **Validação Acústica ao Vivo no Call & Response & Checkpoints YIN:** Conectar o microfone/DI YIN do `SayrAudioEngine` diretamente à aba *Coach & Prática* para pontuar automaticamente cada nota tocada na fase *Sua Vez* (precisão média em cents gravada no `StudyAnalyticsStore`).
- **Relatório Imprimível & Backup Portátil do Estudante (`.json` / PDF):** Exportar e restaurar todo o progresso da Academia (estágios, anotações, diário, histórico YIN) em um arquivo portátil compatível com a versão WEB, além de boletim PDF de evolução.

### Fase 19 — Ensemble Virtual (*Takht*) & Gravador Multi-Pista Interno (v19.0)
- **Takht Virtual Interativo:** Acompanhamento leve em tempo real (*Riqq* + *Darbuka* + *Drone* + ostinato modal de *Qanun*/*Oud* grave) que responde dinamicamente à intensidade do microfone/instrumento.
- **Gravador Multi-Pista (4 Canais WAV):** Captura simultânea e separada de Microfone (voz/Oud acústico), Instrumento Sintetizado, Percussão Iqa' e Drone em arquivos WAV prontos para mixagem na DAW.
- **Presets de Sala & Microfonação Estéreo (`SayrDSPKernel v4`):** Simulação de posicionamento de microfone (roseta vs. braço vs. ambiente estéreo M/S) com largura estéreo ajustável.

### Fase 20 — Editor Visual de Temperamentos Históricos & Ecossistema `.sayrpack` v2 (v20.0)
- **Editor Interativo de Curvas de Entonação (Cents / Komas / Razões Justas):** Ajuste visual grau a grau com auditoria de batimentos em Hz em tempo real e comparação A/B entre sistemas históricos (Al-Farabi, Safi al-Din, 53-TET, 31-TET, 72-TET).
- **Pacotes Curriculares `.sayrpack` v2:** Formato unificado contendo Maqam customizado, afinação `.scl`/`.kbm`, sequência Iqa' A→B→C, IR acústico embutido e lição/dossiê autoral em Markdown para professores e alunos.
- **Quick Look no Finder:** Pré-visualização instantânea de arquivos `.sayrpack` e `.scl` exibindo o diagrama polar 24-TET e metadados sem abrir o aplicativo.

### Fase 21 — Plug-in Audio Unit v3 (AUv3), MTS-ESP & Ableton Link (v21.0)
- **Instrumento AUv3 Nativo (`SayrDSP.appex`):** Empacotar o `SayrDSPKernel` (8 modelos físicos + microafinação 24-TET/53-TET/Scala) como plug-in Universal (Apple Silicon + Intel) utilizável diretamente no Logic Pro, Ableton Live, Reaper e GarageBand.
- **ODDSound MTS-ESP (Master & Client):** Sincronização microtonal em tempo real entre o Sayr Studio e sintetizadores externos na mesma sessão de DAW.
- **Ableton Link & Relógio MIDI Bidirecional:** Sincronismo de andamento, fase de compasso e troca de seções A→B→C com DAWs e dispositivos na rede local.

### Fase 22 — Distribuição Profissional, Shaders `.metallib` & Acessibilidade Musical (v22.0)
- **Pipeline Xcode / Developer ID + Notarização Apple + Sparkle:** Build Universal assinado, notarizado pela Apple e empacotado em `.dmg` com atualizações automáticas silenciosas.
- **Shaders `.metallib` Compilados (ProMotion 120Hz):** Migração das ondas estacionárias, espectrograma Waterfall 2.5D e constelação *Intiqal* para shaders Metal compilados de baixíssimo consumo energético.
- **Acessibilidade VoiceOver Musical & Contraste WCAG AAA:** Leitura sonora de graus, desvios em cents e golpes rítmicos, com navegação 100% por teclado e alto contraste certificado nas 16 paletas.
