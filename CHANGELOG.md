# Changelog

Todas as mudanças relevantes do DeskGlass. Formato baseado em
[Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versionamento
[semântico](https://semver.org/lang/pt-BR/).

## [0.8.0] - 2026-12-14

Temperatura e uso do PC.

### Adicionado

- Widget CPU, GPU e memória: temperatura e uso (%) da CPU e da GPU, e quanto da memória RAM está em
  uso, a cada 2 segundos. Cada um dos cinco itens pode ser ligado ou desligado no card.
- A leitura não pede administrador nem instala driver. A temperatura da CPU só aparece em PCs ASUS,
  que já trazem o driver da fabricante; nos outros o card mostra "—".

## [0.7.0] - 2026-12-13

Atalhos rápidos mais diretos.

### Adicionado

- Soltar atalhos, arquivos, pastas e links direto no card de Atalhos rápidos, um ou vários de uma
  vez, dentro ou fora do modo de edição. O card se destaca enquanto o item está sobre ele e avisa
  quando algo não entra.
- Cópia própria dos atalhos (`.lnk`, `.url`, `.appref-ms`): continuam funcionando se o original for
  apagado da área de trabalho, e vão junto no backup. Os atalhos que já estavam nos cards ganham a
  cópia ao abrir esta versão, se o original ainda existir.
- Na barra, o ícone sob o ponteiro cresce e sobe, e os vizinhos acompanham.

### Alterado

- Na barra e na grade, os ícones acompanham o tamanho do card.
- Ícones em alta resolução e sem a seta de atalho.
- `data/shortcuts.json` passa ao formato 2. A 0.6.0 abre esse arquivo só para leitura.

## [0.6.0] - 2026-12-13

Fase 6: backup e restauração, polimento e testes de ponta a ponta.

### Adicionado

- Configurações → Geral → Backup: exportar todos os cards, temas, configurações e dados para um
  arquivo `.deskglass` e importar de volta, neste ou em outro PC. O histórico da área de
  transferência só entra se a opção for marcada.
- Importar confere o arquivo inteiro antes de mudar qualquer coisa, converte backups de versões
  antigas, pede confirmação e guarda uma cópia do que existia em `backups\` (as 5 mais recentes).
  Avisos que venceram enquanto o backup estava guardado não disparam.
- Testes de ponta a ponta no app de verdade (`npm run test:e2e`).
- Atalhos rápidos: a lista explica por que um item solto ou digitado não entrou.

### Corrigido

- Em raros casos um card podia abrir invisível até o app ser reiniciado.
- O ícone de um atalho volta quando o arquivo volta a existir (ex.: pendrive reconectado).

### Segurança e privacidade

- O executável instalado não aceita ser usado como Node avulso nem depuração do processo principal.

## [0.5.0] - 2026-12-13

Fase 5: volume por aplicativo e atalhos do sistema.

### Adicionado

- Widget Volume por aplicativo: volume e mudo de cada programa (com o ícone do Windows), volume
  geral e escolha da saída de áudio; modelos completo, só programas e só volume geral; opção de
  mostrar só o que está tocando.
- Widget Atalhos do sistema: liga e desliga Wi-Fi e Bluetooth, com segundo clique antes de desligar
  (configurável). O modo avião mostra o estado e abre a página do Windows, que não oferece a troca a
  outros programas. Sem adaptador, bloqueado ou sem permissão, o card explica e abre a página certa.
- Helper nativo: áudio (Core Audio) e rádios (API pública do Windows), sem administrador.

### Corrigido

- O sinal sonoro dos avisos deixava a saída de áudio aberta até o app fechar: o Windows via o
  DeskGlass tocando o tempo todo.
- Soltar o mouse fora do card durante um arraste não deixa mais o card bloqueando cliques.

### Segurança e privacidade

- As páginas das Configurações do Windows abertas pelo app vêm de uma lista fixa.

## [0.4.0] - 2026-12-10

Fase 4: widgets de sistema e o helper nativo.

### Adicionado

- Helper nativo .NET 10 (Native AOT, ~1,3 MB, sem runtime instalado): processo filho do app que lê
  unidades e contadores de rede; fecha sozinho quando o app fecha, inclusive à força, e é reaberto
  com espera crescente se cair.
- Widget Disco e rede: espaço usado e livre por unidade (fixas e removíveis; aviso acima de 90%),
  download e upload em tempo real com gráfico do último minuto, em Mbps ou MB/s; escolha das
  unidades e do adaptador (automático = o que tem gateway). Lê o sistema só com o card visível.
- Widget Histórico da área de transferência: últimos N textos (10 a 500), limite de tamanho por
  item (texto maior não entra), fixar, buscar sem acento, copiar de novo com um clique, pausar a
  captura e limpar tudo com confirmação. Captura por aviso do Windows, sem varredura, e só enquanto
  existir um card de histórico.
- Widget Atalhos rápidos: pastas, arquivos, programas e sites com os ícones do Windows, em grade,
  lista ou barra; adicionar pelo diálogo do Windows ou arrastando do Explorer ou do navegador para a
  lista nas configurações; renomear, reordenar e excluir. Atalho cujo alvo sumiu aparece apagado.

### Alterado

- `npm run build` e `npm run dist` compilam também o helper (`npm run build:native`).
- Os domínios de dados do app todo recebem a lista de cards ao remover um card, para saber se era
  o último de um tipo.

### Segurança e privacidade

- O histórico da área de transferência ignora cópias que os gerenciadores de senha marcam como
  privadas (os mesmos critérios do histórico do Windows, Win+V) e avisa, no card e nas
  configurações, que senhas copiadas de textos comuns ficam guardadas. Fica só neste computador, em
  `data\clipboard.json`, sem cópias de segurança (o que você limpa não sobra em `backups\`); remover o
  último card de histórico apaga o histórico.
- Atalhos: o app abre só o que está gravado no card, conferido de novo na hora (caminho absoluto ou
  site http/https); endereços como `javascript:` ou `file:` são recusados. Sites abrem no navegador
  padrão; o DeskGlass não baixa ícones de sites.
- Helper compilado com o .NET 10.0.14, que corrige a falha GHSA-p3jp-9v83-76w9 da 10.0.12.

## [0.3.0] - 2026-12-10

Fase 3: widgets de produtividade, com o conteúdo guardado com segurança e avisos confiáveis.

### Adicionado

- Widget Bloco de notas: várias notas por card (abas, folha única ou lista ao lado), salvamento
  automático enquanto digita e ao sair do campo, copiar a nota e colar no cursor. Apagar uma nota
  com texto pede confirmação.
- Widget Tarefas: adicionar, editar com clique duplo, marcar, excluir (dois cliques), reordenar
  arrastando pela alça ou com Alt+↑/↓, concluídas recolhíveis; modelos lista, compacta e cartões.
- Widget Lista de compras: quantidade opcional, comprados no fim, "Limpar comprados" com
  confirmação; repetir um item atualiza a quantidade em vez de duplicar.
- Widget Lembretes: data e hora, repetição diária, semanal, mensal (dia 31 vira o último dia dos
  meses curtos) ou anual (29/2 vira 28/2 nos anos comuns), notificação do Windows e som opcional.
  Cadastro no painel do card; modelos próximos e lista completa.
- Agendador de avisos no processo principal: espera no máximo 60 s entre verificações, reavalia ao
  retomar da suspensão, desbloquear ou mudar o relógio; aviso atrasado aparece uma vez dizendo
  para quando era e nunca se repete ao reiniciar.
- Widget Contagem regressiva: vários eventos por card, dias de calendário até a data, horas e
  minutos nas últimas 24 h, eventos anuais; modelos lista e destaque.
- Widget Cronômetro e Pomodoro: cronômetro, timer e Pomodoro (foco, pausas curta e longa, ciclos,
  próxima etapa automática opcional); o tempo vem do relógio e sobrevive a reinício; aviso no fim
  com notificação e som opcional; modelos digital e anel de progresso.
- Widget Agenda do dia: compromissos com início e fim opcionais, local e observação; dia inteiro
  primeiro, em andamento e próximo destacados, navegação entre os dias; modelos lista e linha do
  tempo. A estrutura de fontes já prevê o Google Calendar.
- Digitação nos cards de notas, tarefas e compras sem tirá-los do fundo nem colocá-los no Alt+Tab.
- Remover um card diz o que será apagado junto com ele.

### Alterado

- O conteúdo dos widgets fica em `data\<assunto>.json`, cada arquivo com `schemaVersion`,
  gravação atômica e cópias de segurança próprias; `config.json` continua na versão 2.

### Segurança e privacidade

- Corretor ortográfico desligado em todas as janelas: o do Chromium baixaria dicionários da
  internet, uma chamada de rede fora do Open-Meteo.
- A área de transferência é lida e escrita só pelo processo principal, e só quando você toca em
  copiar ou colar num card; nada vai para a nuvem.

## [0.2.0] - 2026-12-10

Fase 2: personalização visual completa, Relógio mundial e Clima.

### Adicionado

- Aparência por card: cor e opacidade do fundo, desfoque do Windows (Nenhum, Vidro ou Acrílico),
  cor do texto e de destaque, cantos, espessura e cor da borda, sombra (suave, forte) ou brilho,
  fonte (sistema, geométrica, serifada, monoespaçada, manuscrita) e tamanho do texto. Cada ajuste
  alterado é marcado em relação ao tema, e o card volta ao tema com um clique.
- Temas prontos: Vidro fosco, Escuro, Claro, Neon e Minimalista, com miniaturas ao vivo.
- Temas próprios: salvar os ajustes de um card como tema, renomear e apagar (com confirmação; os
  cards que o usavam voltam ao Vidro fosco mantendo os próprios ajustes).
- "Usar em todos os cards" (com confirmação), que também define o tema dos cards novos.
- Página Temas nas configurações, com os temas prontos, os seus e quantos cards usam cada um.
- Widget Relógio mundial: hora local e de até duas cidades, nome escolhido pelo usuário,
  diferença de horário, "amanhã"/"ontem", dia ou noite pelo nascer e pôr do sol (ou 6h–18h sem
  coordenadas); modelos lista, colunas e analógicos; 12/24 h.
- Widget Clima (Open-Meteo, sem chave): temperatura atual e sensação, umidade, vento, chance de
  chuva, previsão de 5 dias, nascer e pôr do sol e fase da lua; modelos agora, detalhado, previsão e
  completo; °C ou °F.
- Busca de cidades pelo nome (geocoding do Open-Meteo); sem conexão, o Relógio mundial permite
  escolher pelo fuso horário.
- Clima com cache local: abre sem internet com o último dado e o aviso "Sem conexão. Dados de
  HH:MM"; atualiza a cada 30 minutos, uma vez por cidade, e pausa com os cards ocultos.

### Alterado

- `config.json` passa para `schemaVersion` 2 (ajustes por card, temas próprios, tema padrão);
  arquivos da 0.1.0 são migrados automaticamente.
- Com desfoque, os cantos do card são retos, pequenos (4 px) ou arredondados (8 px): é o que o
  Windows 11 consegue recortar sem deixar pontas desfocadas. Sem desfoque o raio é livre.

### Segurança e privacidade

- Toda chamada de rede passa por um único ponto no processo principal que só aceita HTTPS para
  `api.open-meteo.com` e `geocoding-api.open-meteo.com`.

## [0.1.0] - 2026-12-10

Fase 1: base do app e os primeiros widgets.

### Adicionado

- Cards transparentes na área de trabalho: atrás das janelas, fora da barra de tarefas e do
  Alt+Tab, visíveis com Win+D e Win+M, sem roubar foco ao serem clicados.
- Modo de edição (atalho global `Ctrl+Alt+Shift+E`, bandeja ou configurações) com arrastar,
  redimensionar com limites por widget, travar, configurar e remover com confirmação.
- Fora do modo de edição os cliques atravessam os cards até os ícones da área de trabalho.
- Posição e tamanho por monitor, ancorados na borda mais próxima; reposicionamento automático
  quando um monitor é desconectado ou muda de resolução, sem perder a posição original.
- Reintegração automática após reinício do Explorer, desbloqueio e retomada da suspensão.
- Widget Hora: digital, analógico, grande minimalista e flip; 12/24 h e segundos.
- Widget Data: dia e semana, dia da semana, data completa e calendário mensal (semana começando
  no domingo ou na segunda, número da semana ISO, destaque de hoje).
- Janela de configurações com galeria e pré-visualização ao vivo, lista de cards, editor com
  miniaturas dos modelos, atalho configurável e acesso à pasta de dados.
- Ícone na bandeja, iniciar com o Windows (sem administrador) e instância única.
- Persistência com gravação atômica, cópias de segurança rotativas, recuperação de arquivo
  corrompido e migração de formato (`schemaVersion`).
- Instalador NSIS por usuário, sem administrador.
