# Integração dos cards com a área de trabalho do Windows

Este documento explica como os cards do DeskGlass ficam "colados" na área de trabalho,
por que a abordagem foi escolhida e como ela foi testada. Código: `src/main/desktop/`.

## Requisitos

- Cada card é uma janela própria, sem borda, transparente, fora da barra de tarefas e do Alt+Tab.
- Os cards ficam **atrás** das janelas dos outros programas, mesmo depois de clicados.
- Os cards **não somem** com Win+D ("mostrar área de trabalho") nem com Win+M.
- Sobrevivem ao reinício do Explorer, bloqueio/desbloqueio, suspensão e troca de monitores.

## Abordagem escolhida

| Passo                 | Como                                                                                                                  | Por quê                                                                                                      |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 1. Janela             | `BrowserWindow` com `frame: false`, `transparent: true`, `focusable: false`, `skipTaskbar: true`, `thickFrame: false` | Sem borda, sem sombra, não rouba foco, sem Aero Snap                                                         |
| 2. Estilo             | `WS_EX_TOOLWINDOW` ligado, `WS_EX_APPWINDOW` desligado                                                                | Fora do Alt+Tab e da barra de tarefas                                                                        |
| 3. Dono               | `SetWindowLongPtr(GWLP_HWNDPARENT, Progman)`                                                                          | Janelas pertencentes à área de trabalho continuam visíveis com Win+D e ficam sempre acima do papel de parede |
| 4. Fundo da pilha     | `SetWindowPos(HWND_BOTTOM)` depois de mostrar                                                                         | Coloca o card logo acima da área de trabalho, atrás de todo o resto                                          |
| 5. Manter no fundo    | Hook de `WM_WINDOWPOSCHANGING` troca qualquer pedido de mudança de Z-order por `HWND_BOTTOM`                          | Clicar/arrastar o card não o traz para frente                                                                |
| 6. Explorer reiniciou | Hook da mensagem registrada `TaskbarCreated` na janela host (sem dono, recebe broadcasts) reaplica os passos 2–4      | A janela `Progman` antiga deixa de existir                                                                   |

### Alternativas descartadas

- **Filho de `WorkerW`/`SHELLDLL_DefView`** (técnica de papéis de parede animados): o card fica
  atrás dos ícones e não recebe cliques; além disso a hierarquia mudou no Windows 11 24H2.
- **Reagir depois (`SetWinEventHook` + `SetWindowPos`)**: causa piscadas e depende de outro processo.
- **Janela única em tela cheia com todos os cards**: impede o blur nativo por card e complica o clique nos ícones.

## Armadilhas encontradas no spike (Tarefa 4)

1. **Posicionar no `did-create-window` não funciona.** O fluxo do `window.open` ainda reposiciona
   e reordena a janela depois desse evento: os cards ficavam em (0,0), alguns invisíveis e no topo
   da pilha. Solução: o host avisa (`card:ready`) quando o card já renderizou; só então o
   principal aplica posição, integração, `showInactive()` e `HWND_BOTTOM`.
2. **Chamadas koffi aninhadas corrompem argumentos.** `SetWindowPos` feito via koffi dispara
   `WM_WINDOWPOSCHANGING` de forma síncrona; o hook lia a memória com outra chamada koffi, e a
   chamada externa perdia os argumentos (o card voltava para 0,0). Solução: todas as funções
   nativas passam por `guard()` (`win32.ts`), e o hook não age enquanto `isInNativeCall()` for
   verdadeiro — nesse intervalo é o próprio app pedindo `HWND_BOTTOM`.
3. **O callback de `hookWindowMessage` é síncrono** (confirmado lendo o `WINDOWPOS` e conferindo o hwnd),
   então alterar `hwndInsertAfter` dentro dele tem efeito.

## Cliques e modo de edição

- **Fora do modo de edição** o card chama `setIgnoreMouseEvents(true, { forward: true })`: a janela
  ganha `WS_EX_TRANSPARENT` e os cliques chegam aos ícones da área de trabalho. O `forward` mantém
  os eventos de movimento do mouse; quando o ponteiro está sobre um elemento `[data-interactive]`
  o host avisa (`card:interactive`) e o principal volta a aceitar cliques só enquanto ele estiver ali.
- **No modo de edição** (atalho global, bandeja ou configurações) o card aceita cliques, a
  superfície inteira vira região de arraste (`-webkit-app-region: drag`, movimento nativo do
  Windows) e aparecem a barra (travar, configurar, remover) e a alça de redimensionar. A alça manda
  deslocamentos (`card:resize`) e o principal aplica `setBounds` respeitando os limites do widget.
- **Fim do arraste** (`moved`, disparado no `WM_EXITSIZEMOVE`) e **fim do redimensionamento** gravam
  a posição na topologia de monitores atual (`placementFromRect`) e reenquadram o card na área visível.
- **Card travado**: sem região de arraste e sem alça; trocar de modelo não muda o tamanho.

## Teclado nos cards (Fase 3)

- Só os cards de widgets que declaram `needsKeyboard` no manifesto (Bloco de notas, Tarefas,
  Lista de compras) são criados com `focusable: true`; os demais continuam com
  `WS_EX_NOACTIVATE` (`focusable: false`) e nunca recebem foco.
- Clicar num campo de texto ativa o card (ele passa a receber o teclado), mas o estilo
  `WS_EX_TOOLWINDOW` o mantém fora do Alt+Tab e o hook de `WM_WINDOWPOSCHANGING` o mantém atrás
  das janelas dos programas: medido com `SetForegroundWindow` (o mesmo caminho de um clique), o
  card virou a janela de primeiro plano e continuou abaixo de todas as janelas de programas; só
  subiu dentro do grupo de cards (todos pertencem a `Progman`).
- Fora do modo de edição, os campos levam `data-interactive`: o card só aceita o clique sobre
  eles. Com o ponteiro fora do campo o card volta a deixar o clique passar, mas o foco do teclado
  continua no campo.
- O corretor ortográfico do Chromium fica desligado em todas as janelas (`spellcheck: false`):
  ele baixaria dicionários da internet, e a única rede permitida é o Open-Meteo.
- Copiar e colar pelos botões dos cards usam a área de transferência do processo principal
  (`clipboard:write-text` / `clipboard:read-text`), que funciona mesmo com o card sem foco.

## Quando a integração é reaplicada

| Evento                                             | Ação                                                         |
| -------------------------------------------------- | ------------------------------------------------------------ |
| `TaskbarCreated` (Explorer reiniciou)              | reanexa (dono, estilo, fundo) e reposiciona, após 1,5 s      |
| `resume` / `unlock-screen`                         | idem e atualiza os relógios (`clock:refresh`)                |
| `WM_TIMECHANGE` (horário do sistema mudou)         | atualiza os relógios                                         |
| `display-added/removed/metrics-changed` (debounce) | reposiciona todos os cards com `resolvePlacement` sem gravar |

## Desfoque (Fase 2)

O CSS (`backdrop-filter`) só desfoca o conteúdo da própria página, não o que está atrás da janela.
Duas abordagens foram testadas no spike da Fase 2:

| Abordagem                                                                                                                                                              | Resultado                                                                                                                                                                                 | Decisão       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| **A. Desfoque nativo** — `SetWindowCompositionAttribute(WCA_ACCENT_POLICY)` com `ACCENT_ENABLE_BLURBEHIND` ("Vidro") ou `ACCENT_ENABLE_ACRYLICBLURBEHIND` ("Acrílico") | Desfoca o papel de parede e os ícones atrás do card; continua desfocado com o card inativo (ao contrário do `backgroundMaterial` do Electron, que fica opaco sem foco); arrastar funciona | **Escolhida** |
| B. Papel de parede desfocado desenhado pelo próprio card                                                                                                               | Exigiria ler a imagem e o modo de ajuste de cada monitor, acompanhar apresentações de slides e o Windows Spotlight, e não desfocaria os ícones                                            | Descartada    |

Detalhes da abordagem A (`src/main/desktop/blur.ts`):

- A API não é documentada, mas é estável desde o Windows 10 e usada por utilitários conhecidos
  (TranslucentTB, Rainmeter). Se um dia falhar, o card continua funcionando, só sem desfoque.
- **Cantos:** o DWM do Windows 11 ignora a região da janela (`SetWindowRgn`/`setShape`) ao
  desenhar o fundo desfocado — com um recorte de raio livre sobravam pontas desfocadas nos cantos
  (verificado comparando pixels com e sem o app). O único recorte que o DWM respeita é o
  arredondamento dele próprio (`DWMWA_WINDOW_CORNER_PREFERENCE`), que só existe em três tamanhos:
  retos (0), pequenos (4 px) e arredondados (8 px). Por isso, **com desfoque o raio do card é um
  desses três** (`effectiveRadius` em `shared/appearance.ts`; o CSS usa o mesmo valor). Sem
  desfoque o raio é livre (0–32 px). O DWM acompanha sozinho mudanças de tamanho e de escala.
- `DWMWA_BORDER_COLOR = NONE` remove a borda de 1 px que o DWM desenharia; a borda é a do tema.
- Com cantos arredondados o Windows desenha uma **sombra suave própria** em volta do card; a
  opção "Sombra" do card (que precisa de margem transparente dentro da janela) só vale sem
  desfoque. O "Brilho" é interno e funciona sempre.
- A intensidade do desfoque é fixa pelo Windows; o usuário escolhe entre Nenhum, Vidro e Acrílico
  e controla a cor e a opacidade da camada por cima.
- O evento `resize` pode chegar de dentro de uma chamada nativa; `applyBlur` adia nesse caso,
  porque chamadas koffi aninhadas corrompem a memória (o app fechava com falha de segmentação).

## Renderizador único

Todos os cards são janelas filhas abertas pelo host oculto com `window.open('about:blank', 'card:<id>')`
e compartilham o mesmo processo de renderização. Medição (build de produção, Windows 11 26300):

| Cards                                        | Processos | Working set total | Memória privada total | CPU (10 relógios por segundo) |
| -------------------------------------------- | --------- | ----------------- | --------------------- | ----------------------------- |
| 3                                            | 4         | 330 MB            | 176 MB                | —                             |
| 10                                           | 4         | 336 MB            | 182 MB                | ~0,16% de um núcleo           |
| 2 + configurações abertas (0.1.0 empacotado) | 5         | 429 MB            | 246 MB                | —                             |
| 2 + configurações abertas (0.2.0 empacotado) | 5         | 466 MB            | 281 MB                | —                             |

Com um processo por card seriam ~10 processos de renderização a mais (~40–60 MB cada).

## Área de transferência (Fase 4)

- O histórico usa `AddClipboardFormatListener` na janela host: o Windows manda
  `WM_CLIPBOARDUPDATE` a cada cópia (`hookWindowMessage`), sem varredura periódica. Avisos em
  sequência são agrupados (150 ms) antes de ler o texto.
- O observador só existe enquanto houver um card de histórico; remover o último o desliga.
- Cópias marcadas como privadas são ignoradas antes de ler o texto:
  `ExcludeClipboardContentFromMonitorProcessing`, `Clipboard Viewer Ignore` ou
  `CanIncludeInClipboardHistory` = 0 (o mesmo critério do histórico do Windows, Win+V). Para ler
  esse DWORD o app abre a área de transferência (`OpenClipboard`) e a fecha logo em seguida; se
  ela estiver ocupada, a cópia é tratada como privada.
- A API de área de transferência do Electron 45 no processo principal é assíncrona e não lê
  formatos brutos, por isso a verificação das marcas é feita em `src/main/desktop/win32.ts`.

## Helper nativo (Fase 4)

- `native/DeskGlass.Helper` (.NET 10 Native AOT) roda como processo filho com stdio em pipe e
  `windowsHide`; sai sozinho quando a entrada fecha, inclusive se o app for encerrado à força
  (testado matando o processo pai).
- Leituras de disco e rede só acontecem com um card de Disco e rede visível. Com os cards ocultos o
  helper fica aberto (~11 MB), parado.

## Áudio e rádios (Fase 5)

- **Volume** (Core Audio, `native/DeskGlass.Helper/Audio.cs`): as sessões são lidas em todas as
  saídas ligadas e agrupadas por executável. Leitura a cada 1 s, só com um card de Volume visível.
- **Saída de áudio**: o Windows não tem API pública para trocar a saída padrão. O helper usa
  `IPolicyConfig`, não documentada, mas estável desde o Windows 7. Como a barra de tarefas, muda os
  papéis de mídia e sistema e não toca no de comunicações (chamadas).
- **Wi-Fi e Bluetooth**: `Windows.Devices.Radios`, API pública, sem administrador. O usuário pode
  negar em Configurações → Privacidade → Rádios; o card explica e abre essa página.
- **Modo avião**: sem API pública para trocar. O estado vem do registro
  (`RadioManagement\SystemRadioState`, 1 = ligado) e o clique abre `ms-settings:network-airplanemode`.
- **Arraste em controles**: enquanto um botão do mouse está pressionado sobre um
  `[data-interactive]`, o card continua aceitando o mouse; ao soltar, decide pelo que está sob o
  ponteiro.

## Soltar arquivos num card (0.7.0)

- Fora do modo de edição o card é transparente ao mouse (`WS_EX_TRANSPARENT`) e o Windows nem o
  considera destino de um arraste. O movimento repassado pelo Electron não diz se há botão
  pressionado; a página avisa que o ponteiro está numa `[data-dropzone]` (`card:drop-probe`) e o
  principal confere com `GetAsyncKeyState`. Com botão pressionado, o card aceita o mouse até 300 ms
  depois de soltar.
- No modo de edição a superfície é região de arraste da janela, que recusa o que é solto. O principal
  lê o mouse a cada 100 ms (um timer, só nesse modo) e, se o botão foi pressionado fora dos cards,
  desliga a região enquanto o arraste estiver sobre o card (`incomingDrag.ts`).
- O mesmo timer solta o card se o ponteiro saiu sem a página ser avisada.
- O efeito é sempre "vínculo": o arquivo original nunca é movido.
- Ícones: `icon.get` no helper (`IShellItemImageFactory`, 192 px). Quem só tem ícone pequeno volta
  numa moldura; o helper percebe e devolve o de 48 px.

## Resultados dos testes

Ver `docs/testes-manuais.md`. O script `scripts/checar-desktop.ps1` automatiza parte das verificações
(estado das janelas, ordem Z, Win+D, Win+M e captura de tela).
