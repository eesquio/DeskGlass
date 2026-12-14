# DeskGlass — Documento de design

Data: 2026-12-10 · Status: aprovado (stack e plano confirmados pelo usuário)

## 1. Intenção

DeskGlass é um sistema de widgets em forma de cards de vidro transparentes que vivem na
área de trabalho do Windows 11. Cada card fica atrás das janelas dos outros programas,
não some com Win+D, lembra a posição e o tamanho por monitor (o usuário tem um monitor
principal de 32" e um secundário de 27", com escalas de DPI possivelmente diferentes) e
guarda todos os dados localmente, com segurança contra perda. É distribuído como instalador
`.exe` por usuário, sem exigir administrador. Interface e documentação em pt-BR.

## 2. Objetivos, não objetivos e antiobjetivos

**Objetivos**

- 16 widgets (ver especificação original) entregues em 6 fases, cada fase compilando e testada.
- Núcleo robusto: integração com a área de trabalho, posicionamento por monitor, persistência segura.
- Baixo consumo ocioso (meta: ~250 MB de RAM no total e CPU próxima de 0%).
- Widgets isolados e registrados automaticamente; adicionar um widget não mexe no núcleo.

**Fora do escopo**: cotações, frase do dia, fotos, player de música,
notícias/RSS, status de servidores, modo foco, contador de hábitos. Atualização automática
fica para depois (estrutura preparada).

**Antiobjetivos** (falharia mesmo "funcionando")

- Perder ou corromper notas, tarefas ou lembretes.
- Cards que roubam foco, aparecem no Alt+Tab ou bloqueiam cliques nos ícones da área de trabalho.
- Qualquer tráfego de rede além do Open-Meteo; qualquer telemetria.
- Apagar dados do usuário sem confirmação.

## 3. Restrições

- Windows 11 (testado no build 26300), dois monitores com DPI possivelmente distintos.
- Instalação por usuário (sem admin), NSIS.
- Ferramentas disponíveis: Node 22, npm, Git, .NET SDK 10, VS Build Tools 2022.
- TypeScript estrito, ESLint, Prettier, Vitest. Versionamento semântico a partir de 0.1.0.

## 4. Abordagens consideradas

| Abordagem                                                                                              | Prós                                                                                               | Contras                                                                                                                                           | Decisão                                |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **A. Electron + TS + React, koffi para Win32, helper .NET para áudio/rádios/rede, renderizador único** | Janelas transparentes maduras; ecossistema completo; integração Win32 dentro do processo da janela | Instalador maior (~90 MB)                                                                                                                         | **Escolhida**                          |
| B. Tauri 2 (Rust + WebView2)                                                                           | Instalador pequeno, tudo nativo sem helper                                                         | Toda a parte de sistema em Rust; multi-janela transparente no WebView2 menos madura; ganho de RAM pequeno frente à opção A com renderizador único | Descartada                             |
| C. Electron com um processo de renderização por card                                                   | Isolamento total entre cards                                                                       | ~40–60 MB por card (700 MB+ com 15 cards)                                                                                                         | Plano B se o renderizador único falhar |

## 5. Arquitetura

```
Processo principal (Node/Electron)
 ├─ app/        bootstrap, instância única, bandeja, atalho global, iniciar com o Windows
 ├─ windows/    HostWindow (oculta), CardWindowController (1 por card), SettingsWindow
 ├─ desktop/    integração Win32 via koffi (dono = Progman, Z-order no fundo, TaskbarCreated)
 ├─ displays/   leitura dos monitores e aplicação do posicionamento calculado em shared/
 ├─ storage/    repositórios (interface) + JSON atômico + backups + migrações
 └─ services/   (fases seguintes) clima, agendador, clipboard, ponte com o helper
Preload        ponte IPC tipada (contrato em shared/ipc.ts)
Renderer
 ├─ host/       documento oculto que desenha TODOS os cards nas janelas filhas (window.open)
 └─ settings/   janela de configurações
widgets/<id>/  manifesto, componentes, modelos visuais, lógica pura + testes
shared/        tipos, contrato IPC, lógica pura (posicionamento, datas, migrações)
native/        helper C# .NET 10 Native AOT (Fase 4+), JSON por linha via stdio
```

### 5.1 Renderizador único

- O processo principal cria uma janela **host** oculta (`show: false`, `backgroundThrottling: false`).
- O host reconcilia a lista de cards: para cada card chama `window.open('about:blank', 'card:<id>')`.
  O principal intercepta com `setWindowOpenHandler` (opções: sem borda, transparente, sem barra
  de tarefas, `show: false`) e recebe a `BrowserWindow` em `did-create-window`.
- Janelas filhas da mesma origem compartilham o processo de renderização do host. O host copia os
  estilos para o documento filho e cria uma raiz React (`createRoot`) dentro dele.
- Regras para widgets: nunca usar o `window`/`document` globais; usar o `CardContext`
  (`win`, `doc`) — o host está oculto, então `requestAnimationFrame` deve ser o da janela do card.
- Se o spike mostrar que não funciona (transparência, eventos, estabilidade), troca-se para a
  abordagem C sem mudar os widgets (mesmo `CardContext`).

### 5.2 Integração com a área de trabalho (Win32 via koffi)

1. Estilo estendido: adiciona `WS_EX_TOOLWINDOW`, remove `WS_EX_APPWINDOW` (fora do Alt+Tab e da barra de tarefas).
2. Dono da janela (`GWLP_HWNDPARENT`) = `Progman`. Janelas pertencentes à área de trabalho
   sobrevivem ao Win+D e ficam sempre acima do papel de parede/ícones.
3. `hookWindowMessage(WM_WINDOWPOSCHANGING)`: o callback é síncrono; lê o `WINDOWPOS` pelo ponteiro
   do `lParam` e força `hwndInsertAfter = HWND_BOTTOM` sempre que houver mudança de Z-order.
   Assim o card continua atrás das outras janelas mesmo ao ser clicado.
4. `RegisterWindowMessage("TaskbarCreated")`: quando o Explorer reinicia, reanexa todos os cards.
5. Eventos de energia/sessão (`resume`, `unlock-screen`) e de monitores reaplicam posição e Z-order.
6. Cliques: fora do modo de edição a janela ignora o mouse (`setIgnoreMouseEvents(true, {forward: true})`)
   e só passa a recebê-lo quando o ponteiro está sobre um elemento marcado como interativo.
7. Cards não recebem foco por padrão (`focusable: false`); widgets que precisam de teclado
   declaram `needsKeyboard` no manifesto (Fase 3).

Detalhes, limitações e testes manuais: `docs/integracao-desktop.md` e `docs/testes-manuais.md`.

### 5.3 Posicionamento por monitor (lógica pura em `shared/placement.ts`)

- **Chave do monitor**: nome amigável (`display.label`) + índice para nomes repetidos (ordenados por x).
  Não inclui resolução nem escala, para sobreviver a mudanças de resolução.
- **Chave de topologia**: chaves dos monitores conectados, ordenadas e unidas.
- **Placement salvo**: `{ monitorKey, anchorX: 'left'|'right', anchorY: 'top'|'bottom', offsetX, offsetY, width, height }`
  em DIP, relativo à área de trabalho do monitor, ancorado nas bordas mais próximas
  (um card no canto inferior direito continua lá se a resolução mudar).
- O card guarda `placements: Record<topologyKey, Placement>` e `lastTopologyKey`.
- **Resolução**: (1) placement da topologia atual; (2) senão, o placement mais recente cujo monitor
  existe; (3) senão, o mais recente reposicionado proporcionalmente no monitor principal. O resultado
  é sempre limitado ao tamanho mín./máx. do widget e à área visível. Calcular o resultado nunca
  altera os dados salvos; só mover/redimensionar grava, e apenas na topologia atual.

### 5.4 Persistência

- Interface `DocumentRepository<T>` (`load`, `save`, `flush`) — trocável por SQLite depois.
- `JsonFileRepository`: grava em `arquivo.tmp`, `fsync`, renomeia por cima (com novas tentativas para
  `EPERM`/`EBUSY` causados por antivírus/indexador). Saves com debounce e `flush` ao sair.
- Backups rotativos em `%APPDATA%/DeskGlass/backups` (um por início do app + um por dia, mantém os 10 mais recentes).
- Arquivo corrompido: é renomeado para `.corrompido-<data>` (nunca apagado) e o backup válido mais recente é carregado.
- `schemaVersion` na raiz de cada arquivo; migrações encadeadas e testadas. Se o arquivo vier de uma versão
  mais nova do app, ele é carregado mas nunca sobrescrito.

### 5.5 Widgets

`WidgetDefinition`: `id`, `nome`, `descricao`, `tamanho { min, max, padrao }`, `modelos[]`,
`configPadrao`, `schema` (zod), `Card`, `Configuracao` (opcional), `needsKeyboard`.
O registry usa `import.meta.glob('./*/index.ts')` — widget novo é só uma pasta nova.
Pré-visualização dos modelos na configuração usa o próprio componente `Card` em escala reduzida.

### 5.6 Consumo

- Relógio com segundos: um único "ticker" alinhado ao segundo, compartilhado por todos os cards.
  Sem segundos: atualiza na virada do minuto. Animações em CSS.
- Cards ocultos (pela bandeja) pausam os tickers.

## 6. Fases

1. Esqueleto, spike de área de trabalho e renderizador único, cards (arrastar, redimensionar, travar,
   modo de edição), posição por monitor, persistência segura, bandeja, atalho, iniciar com Windows,
   instância única, configurações básicas, widgets Hora e Data. → 0.1.0
2. Personalização visual completa (incl. spike de blur: acrílico nativo × desfoque do papel de parede),
   temas, Relógio mundial, Clima (Open-Meteo + cache + fase da lua local). → 0.2.0
3. Notas, Tarefas, Compras, Lembretes (agendador robusto), Contagem regressiva, Cronômetro/Pomodoro, Agenda. → 0.3.0
4. Clipboard, Atalhos rápidos, Disco e rede (nasce o helper .NET). → 0.4.0
5. Volume por aplicativo, Wi-Fi/Bluetooth/modo avião (helper). → 0.5.0
6. Backup/restauração, polimento, instalador final, testes de ponta a ponta. → 0.6.0

## 7. Decisões deixadas para quem implementa (registradas como decisão própria)

- Atalho global padrão do modo de edição: `Ctrl+Alt+Shift+E` (configurável).
- Ícone do app gerado por script (`scripts/gerar-icones.mjs`), sem dependências.
- `koffi` 2.x (API estável e conhecida) em vez da 3.x recém-lançada.
- TypeScript 6.0 (o typescript-eslint ainda não suporta o 7.x).
- Assinatura de código do instalador: decidido na Fase 6 — sem assinatura por enquanto (exige
  certificado pago); o README explica como ligar.
- CPU, GPU e memória (0.8.0): estava fora do escopo e entrou a pedido, em versão simples. Uso e
  temperatura da GPU vêm do núcleo gráfico do Windows (D3DKMT, qualquer fabricante). A temperatura
  da CPU vem do driver que os PCs ASUS já trazem (`ATKACPI`, só consulta). Descartados: driver de
  kernel próprio ou de terceiros (exige administrador) e a zona térmica do Windows (fixa em 28 °C
  no PC de teste; um número errado é pior que "—").
