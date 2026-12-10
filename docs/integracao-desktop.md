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

## Renderizador único

Todos os cards são janelas filhas abertas pelo host oculto com `window.open('about:blank', 'card:<id>')`
e compartilham o mesmo processo de renderização. Medição (build de produção, Windows 11 26300):

| Cards | Processos | Working set total | Memória privada total | CPU (10 relógios por segundo) |
| ----- | --------- | ----------------- | --------------------- | ----------------------------- |
| 3     | 4         | 330 MB            | 176 MB                | —                             |
| 10    | 4         | 336 MB            | 182 MB                | ~0,16% de um núcleo           |

Com um processo por card seriam ~10 processos de renderização a mais (~40–60 MB cada).

## Resultados dos testes

Ver `docs/testes-manuais.md`. O script `scripts/checar-desktop.ps1` automatiza parte das verificações
(estado das janelas, ordem Z, Win+D, Win+M e captura de tela).
