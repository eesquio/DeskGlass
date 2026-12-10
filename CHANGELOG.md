# Changelog

Todas as mudanças relevantes do DeskGlass. Formato baseado em
[Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versionamento
[semântico](https://semver.org/lang/pt-BR/).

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
