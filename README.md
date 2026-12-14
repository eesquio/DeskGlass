# DeskGlass

Widgets em cards de vidro na área de trabalho do Windows 11. Os cards ficam atrás das janelas,
continuam visíveis com Win+D, guardam posição e tamanho por monitor e não atrapalham o clique
nos ícones da área de trabalho.

Versão atual: **0.8.0**. Veja o [CHANGELOG](CHANGELOG.md).

## O que já funciona

- Widgets **Hora** (digital, analógico, grande minimalista, flip; 12/24 h; segundos) e
  **Data** (dia e semana, dia da semana, data completa, calendário mensal com número da semana).
- **Relógio mundial**: hora local e de até duas cidades, com diferença de horário, "amanhã" e
  "ontem" e indicação de dia ou noite. Modelos lista, colunas e analógicos.
- **Clima** pelo Open-Meteo: temperatura atual, previsão de 5 dias, nascer e pôr do sol e fase da
  lua, em °C ou °F. Sem internet, mostra o último dado com o aviso "Sem conexão. Dados de HH:MM".
- **Bloco de notas**: várias notas por card em abas, folha única ou lista ao lado; salva sozinho
  enquanto você digita, com botões de copiar a nota e colar no cursor.
- **Tarefas**: adicionar, editar (clique duplo), marcar, excluir, reordenar arrastando ou com
  Alt+↑/↓, concluídas recolhíveis.
- **Lista de compras**: itens com quantidade opcional, marcar como comprado e "Limpar comprados"
  (com confirmação). Repetir um item atualiza a quantidade em vez de duplicar.
- **Lembretes** com data e hora, repetição diária, semanal, mensal ou anual (aniversários),
  notificação do Windows e som opcional. Funcionam com o app aberto por dias, com o PC suspenso ou
  desligado na hora (avisa uma vez ao voltar, dizendo para quando era) e não se repetem ao
  reiniciar.
- **Contagem regressiva**: vários eventos por card, dias de calendário até a data (horas e minutos
  nas últimas 24 h), eventos anuais; modelos lista e destaque.
- **Cronômetro, Timer e Pomodoro**: iniciar, pausar, zerar e pular etapa; ciclos de foco e pausa
  configuráveis; aviso no fim mesmo com os cards ocultos; o tempo continua certo após reiniciar.
- **Agenda do dia**: compromissos cadastrados no app, em lista ou linha do tempo, com o que está em
  andamento e navegação entre os dias.
- **Histórico da área de transferência**: os últimos textos copiados (10 a 500, configurável),
  clicar para copiar de novo, fixar, buscar sem se preocupar com acentos, pausar a captura e
  limpar tudo (com confirmação). Textos acima do limite de tamanho não entram. Cópias que
  gerenciadores de senha marcam como privadas são ignoradas, mas uma senha copiada de um texto
  comum fica guardada: o card e as configurações avisam. Nada vai para a nuvem.
- **Atalhos rápidos**: botões para abrir pastas, arquivos, programas e sites, com os ícones do
  Windows, em grade, lista ou barra. Arraste um ou vários itens da área de trabalho, do Explorer ou
  do navegador e solte direto no card. Os ícones acompanham o tamanho do card e, na barra, crescem
  sob o ponteiro. O card guarda uma cópia dos atalhos: você pode apagar os da área de trabalho.
- **Disco e rede**: espaço usado e livre de cada unidade (aviso acima de 90%) e velocidade de
  download e upload em tempo real, com gráfico do último minuto; em Mbps ou MB/s.
- **CPU, GPU e memória**: temperatura e uso da CPU e da GPU e a memória RAM em uso; você escolhe
  quais mostrar. Sem administrador e sem instalar driver: por isso a temperatura da CPU só aparece
  em PCs ASUS, que já trazem o driver da fabricante (nos outros o card mostra "—").
- **Volume por aplicativo**: volume e mudo de cada programa, volume geral e escolha da saída de
  áudio (a de mídia; a saída de chamadas continua como você escolheu no Windows).
- **Atalhos do sistema**: liga e desliga o Wi-Fi e o Bluetooth sem administrador, com um segundo
  clique antes de desligar. O Windows não deixa outros programas trocarem o modo avião: o card
  mostra o estado e abre a página dele.
- **Aparência** por card: cor e opacidade do fundo, desfoque do Windows (Vidro ou Acrílico), cor
  do texto e de destaque, cantos, borda, sombra ou brilho, fonte e tamanho do texto, com
  pré-visualização ao vivo de cada modelo.
- **Temas** prontos (Vidro fosco, Escuro, Claro, Neon, Minimalista) e temas próprios: salve os
  ajustes de um card como tema, renomeie, apague (com confirmação) e aplique a todos os cards.
- **Modo de edição** pelo atalho `Ctrl+Alt+Shift+E` (configurável), pela bandeja ou pelas
  configurações: arrastar, redimensionar, travar, configurar e remover cada card.
- Posição e tamanho **por monitor**: ao desconectar um monitor os cards vão para a área visível; ao
  reconectar voltam ao lugar original.
- Ícone na **bandeja**: mostrar/ocultar cards, modo de edição, adicionar widget, configurações, sair.
- **Backup**: exporta tudo para um arquivo `.deskglass` e importa de volta, com confirmação e uma
  cópia automática do que existia antes.
- **Iniciar com o Windows** (sem administrador) e instância única.
- Janela de **configurações** com galeria de widgets e pré-visualização ao vivo.

## Instalação

Baixe o `DeskGlass-Setup-0.8.0.exe` em
[Releases](https://github.com/eesquio/DeskGlass/releases/latest) e execute. A instalação é por usuário (não pede administrador) e cria um
atalho no menu Iniciar. O instalador ainda não é assinado digitalmente; o Windows SmartScreen pode
pedir confirmação ("Mais informações" → "Executar assim mesmo").

Para desinstalar: Configurações do Windows → Aplicativos → DeskGlass. Seus dados são mantidos.

## Seus dados

- Ficam em `%APPDATA%\DeskGlass\`: `config.json` (cards, temas e configurações), a pasta
  `backups\` e a pasta `data\`, um arquivo por assunto: `notes.json`, `tasks.json`,
  `shopping.json`, `reminders.json`, `countdown.json`, `timer.json`, `agenda.json`,
  `clipboard.json` (histórico da área de transferência), `shortcuts.json` e `weather-cache.json`
  (último clima de cada cidade, para abrir sem internet). A pasta `shortcut-cache\` é só um
  apoio dos atalhos, refeita quando falta.
- Remover um card pede confirmação e diz o que será apagado junto ("3 notas", "5 tarefas").
  Lembretes e compromissos são do app todo: remover o card não os apaga. O histórico da área de
  transferência é apagado quando você remove o último card de histórico (o diálogo avisa).
- O arquivo de backup (Configurações → Geral) traz cards, temas, configurações e todos os dados. Não
  é criptografado: guarde-o como guardaria suas notas. O histórico da área de transferência fica
  fora, a menos que você marque a opção. Importar **substitui** o que existe; a cópia do estado
  anterior fica em `backups\antes-da-restauracao-<data>.deskglass` e pode ser importada do mesmo
  jeito (o histórico da área de transferência não entra nessa cópia). Um backup sem o histórico
  também não apaga o atual: ele continua guardado até você limpá-lo.
- Ao atualizar da 0.1.0, o `config.json` é convertido sozinho para o novo formato, sem perder cards
  nem posições; a versão anterior fica guardada em `backups\`.
- Toda gravação é atômica (arquivo temporário + troca) e há cópias de segurança automáticas,
  exceto do histórico da área de transferência (o que você limpa não sobra em `backups\`).
  Se o arquivo for corrompido (ex.: queda de energia), o app carrega a cópia mais recente e guarda
  o arquivo ruim renomeado como `config.corrompido-<data>.json`.
- Não há telemetria. As únicas chamadas de rede vão para o Open-Meteo, feitas pelo processo
  principal: a busca de cidades envia o nome digitado e o clima envia as coordenadas da cidade
  escolhida. Nenhum outro endereço é aceito pelo app.

## Desenvolvimento

Requisitos: Windows 11, Node.js 22+ e npm. Para compilar o helper nativo (`npm run build` e
`npm run dist` fazem isso sozinhos): .NET SDK 10 e o Visual Studio (ou Build Tools) com a carga
"Desenvolvimento para desktop com C++", usada pelo Native AOT. Regras do projeto em [AGENTS.md](AGENTS.md); design em
[docs/specs/2026-12-10-deskglass-design.md](docs/specs/2026-12-10-deskglass-design.md).

```powershell
npm install              # instala dependências
npm run dev              # app em desenvolvimento (dados em %APPDATA%\DeskGlass-dev)
npm run typecheck        # checagem de tipos
npm run lint             # ESLint
npm test                 # testes Vitest
npm run test:e2e         # compila e testa o app de verdade (abre janelas por ~20 s)
npm run build:native     # compila o helper .NET para resources/native/
npm run build            # helper + app, para out/
npm run dist             # gera o instalador em release/
```

Se o `npm install` rodar com scripts desativados, o binário do Electron não é baixado; rode
`node node_modules/electron/install.js` uma vez.

### Assinatura do instalador

A versão atual sai sem assinatura digital, que exige um certificado pago em nome de quem publica.
Para assinar, defina `CSC_LINK` (arquivo `.pfx`) e `CSC_KEY_PASSWORD` antes de `npm run dist`: o
electron-builder assina o app e o instalador sozinho.

### Atualização automática

Ainda não existe: para atualizar, rode o instalador novo por cima (os dados são mantidos e
convertidos). Ela exigiria uma segunda chamada de rede além do Open-Meteo, e por isso ficou fora até
haver uma decisão sobre onde publicar as versões. O versionamento semântico, o instalador NSIS por
usuário e as migrações de dados já são os que o `electron-updater` espera.

Documentação técnica:

- [docs/integracao-desktop.md](docs/integracao-desktop.md) — como os cards ficam na área de trabalho
- [docs/testes-manuais.md](docs/testes-manuais.md) — checklist manual (Win+D, monitores, suspensão…)
- `scripts/checar-desktop.ps1` — automatiza parte do checklist
- `native/DeskGlass.Helper` — helper .NET 10 (Native AOT) que lê unidades, contadores de rede, CPU, GPU e memória, e ajusta volume, Wi-Fi e Bluetooth;
  conversa com o app por stdio, uma mensagem JSON por linha, e fecha sozinho com o app

## Licença

[MIT](LICENSE): você pode usar, modificar e distribuir, mantendo o aviso de autoria. Sem garantias.
