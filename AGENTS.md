# AGENTS.md — regras do projeto DeskGlass

Leia este arquivo antes de alterar qualquer coisa. Design completo em
`docs/specs/2026-12-10-deskglass-design.md`; integração com a área de trabalho em
`docs/integracao-desktop.md`.

## Idioma

- Toda a interface, mensagens ao usuário, documentação, CHANGELOG e mensagens de commit em **português do Brasil**.
- Nomes de código (variáveis, funções, tipos, arquivos de código) em inglês. Comentários em português.

## Arquitetura (resumo)

| Pasta                    | Responsabilidade                                                                          | Pode importar                      |
| ------------------------ | ----------------------------------------------------------------------------------------- | ---------------------------------- |
| `src/main/`              | Processo principal: janelas, bandeja, integração Win32, monitores, persistência, serviços | `shared`, `widgets/*/main.ts`      |
| `src/preload/`           | Ponte IPC tipada (`window.deskglass`)                                                     | `shared`                           |
| `src/renderer/host/`     | Documento oculto que desenha todos os cards em janelas filhas                             | `shared`, `widgets`, `renderer/ui` |
| `src/renderer/settings/` | Janela de configurações                                                                   | `shared`, `widgets`, `renderer/ui` |
| `src/renderer/ui/`       | Componentes e estilos compartilhados                                                      | `shared`                           |
| `src/widgets/<id>/`      | Um widget isolado (manifesto, componentes, modelos, lógica + testes)                      | `shared`, `renderer/ui`            |
| `src/shared/`            | Tipos, contrato IPC, lógica pura (sem Electron, sem DOM)                                  | nada além de libs puras            |
| `native/`                | Helper C# .NET 10 (a partir da Fase 4)                                                    | —                                  |

Regras:

1. **Lógica de negócio é pura** (em `shared/` ou `widgets/<id>/logic.ts`) e tem teste Vitest ao lado (`*.test.ts`).
2. **Widgets nunca usam `window`/`document` globais.** Use `useCardContext()` (`win`, `doc`): os cards são
   desenhados pelo host oculto dentro de janelas filhas. Para a hora atual use `useNow(unidade)` (`@ui/useNow`).
   Elementos clicáveis de um widget levam `data-interactive`: fora do modo de edição o card deixa o
   clique passar para a área de trabalho, exceto sobre eles. Áreas que aceitam arquivos soltos levam
   `data-dropzone`.
3. **Widget novo = pasta nova** em `src/widgets/<id>/` com `manifest.ts` (exporta `manifest`: nome, ícone,
   limites de tamanho, modelos, schema zod e padrões — sem React, o processo principal também lê) e
   `index.tsx` (exporta `definition` = manifesto + `Card` + `ConfigPanel`). O registry descobre sozinho
   (`import.meta.glob`). Não edite o núcleo para registrar widgets.
4. **Toda gravação de dados passa por um `DocumentRepository`** (gravação atômica, backup, migração).
   Nunca use `fs.writeFile` direto em arquivos de dados do usuário.
5. **Mudou o formato de um arquivo de dados?** Incremente `schemaVersion` e escreva a migração com teste.
6. **Nunca apague dados do usuário sem confirmação** explícita na interface.
7. **Rede**: a única chamada externa permitida é ao Open-Meteo. Nada de telemetria.
8. **IPC**: todo canal é declarado em `src/shared/ipc.ts`; payloads vindos do renderer são validados com zod no principal.
9. **Consumo**: nada de `setInterval` por card; use o ticker compartilhado. Pause atualizações quando os cards estiverem ocultos.
10. Código Win32 fica só em `src/main/desktop/`. Qualquer mudança ali exige repetir o checklist de `docs/testes-manuais.md`.

## Convenções

- TypeScript estrito (`strict`, `noUncheckedIndexedAccess`). Sem `any` implícito; `any` explícito só com comentário justificando.
- Formatação: Prettier (aspas simples, com ponto e vírgula, largura 100).
- Componentes React em PascalCase, um por arquivo quando forem públicos.
- Commits pequenos e descritivos em pt-BR, no imperativo: `Adiciona widget de data`, `Corrige Z-order após Win+D`.
- Versionamento semântico; `CHANGELOG.md` atualizado a cada fase (formato Keep a Changelog).

## Comandos

```powershell
npm install              # instala dependências
npm run dev              # app em desenvolvimento (hot reload)
npm run typecheck        # checagem de tipos (main + renderer)
npm run lint             # ESLint
npm run format           # Prettier (escreve)
npm test                 # testes Vitest (lógica de negócio)
npm run test:e2e         # compila e testa o app real, em e2e/ (pasta de dados temporária)
npm run build:native     # helper .NET (native/) → resources/native/deskglass-helper.exe
npm run build            # helper + app, para out/
npm run dist             # gera o instalador NSIS em release/
```

Antes de cada commit: `npm run typecheck`, `npm run lint` e `npm test` precisam passar.
Antes de encerrar uma fase: também `npm run test:e2e`, `npm run dist` e o checklist manual de `docs/testes-manuais.md`.

## Dados do usuário

- Pasta: `%APPDATA%\DeskGlass\` (`app.getPath('userData')`). Em desenvolvimento: `%APPDATA%\DeskGlass-dev\`.
- `config.json` (configurações, cards e temas), `backups/` (rotativos), `data/*.json` por domínio.
  Todos com `schemaVersion`.
- Conteúdo de widgets: um `DataDomain` por arquivo (`src/widgets/<id>/main.ts` exporta `dataDomain`).
  Por card (chave = id do card): `notes`, `tasks`, `shopping`, `countdown`, `timer`, `shortcuts`.
  Do app todo: `reminders`, `agenda`, `clipboard` (apagado ao remover o último card de histórico;
  `removeCard`/`describeCard` recebem a lista de cards de antes da remoção). Mais `weather-cache.json` (último clima de cada cidade).
- Renderers mandam **operações** (`data:mutate`), nunca o documento: o principal valida com zod,
  aplica o redutor puro, valida o resultado, grava e transmite (`data:changed`).
- Helper nativo (`native/DeskGlass.Helper`, .NET 10 Native AOT): processo filho com uma mensagem
  JSON por linha no stdio (`{"id","method","params"}` → `{"id","result"}` ou `{"id","error"}`); cliente em
  `src/main/services/helper.ts`. Método novo = `Protocol.cs` + tipo no cliente. Sem rede.
  Leituras periódicas usam `LiveStateService` (principal) e `createLiveStore` (renderer).
- Atalhos rápidos guardam o conteúdo de `.lnk`/`.url` em `shortcuts.json` (`copy`, base64);
  `shortcut-cache/` só tem os arquivos que o Windows abre e pode ser apagada. Item novo entra por
  `shortcuts:add` (o principal lê a cópia), não por `data:mutate`.
- Backup (`.deskglass`): `src/main/services/backupFile.ts` (formato, validação e migração) e
  `backupService.ts` (fluxo). Domínio novo entra sozinho; domínio desconhecido ou versão mais nova é
  recusado. `--user-data-dir` aponta para outra pasta de dados e não mexe no início com o Windows.
- Avisos com hora marcada (lembretes, fim de timer) passam pelo `AlertScheduler` do principal
  (espera máxima de 60 s, reavalia ao retomar/desbloquear/mudar o relógio); o domínio informa os
  avisos pendentes (`alerts`) e registra o disparo (`fire`), gravado na hora.
