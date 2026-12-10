# DeskGlass

Widgets em cards de vidro na área de trabalho do Windows 11. Os cards ficam atrás das janelas,
continuam visíveis com Win+D, guardam posição e tamanho por monitor e não atrapalham o clique
nos ícones da área de trabalho.

Versão atual: **0.1.0** (Fase 1 de 6). Veja o [CHANGELOG](CHANGELOG.md).

## O que já funciona

- Widgets **Hora** (digital, analógico, grande minimalista, flip; 12/24 h; segundos) e
  **Data** (dia e semana, dia da semana, data completa, calendário mensal com número da semana).
- **Modo de edição** pelo atalho `Ctrl+Alt+Shift+E` (configurável), pela bandeja ou pelas
  configurações: arrastar, redimensionar, travar, configurar e remover cada card.
- Posição e tamanho **por monitor**: ao desconectar um monitor os cards vão para a área visível; ao
  reconectar voltam ao lugar original.
- Ícone na **bandeja**: mostrar/ocultar cards, modo de edição, adicionar widget, configurações, sair.
- **Iniciar com o Windows** (sem administrador) e instância única.
- Janela de **configurações** com galeria de widgets e pré-visualização ao vivo.

## Instalação

Execute `DeskGlass-Setup-0.1.0.exe`. A instalação é por usuário (não pede administrador) e cria um
atalho no menu Iniciar. O instalador ainda não é assinado digitalmente; o Windows SmartScreen pode
pedir confirmação ("Mais informações" → "Executar assim mesmo").

Para desinstalar: Configurações do Windows → Aplicativos → DeskGlass. Seus dados são mantidos.

## Seus dados

- Ficam em `%APPDATA%\DeskGlass\` (`config.json` e a pasta `backups\`).
- Toda gravação é atômica (arquivo temporário + troca) e há cópias de segurança automáticas.
  Se o arquivo for corrompido (ex.: queda de energia), o app carrega a cópia mais recente e guarda
  o arquivo ruim renomeado como `config.corrompido-<data>.json`.
- Nada é enviado para a internet e não há telemetria. A partir da Fase 2, o widget Clima consultará
  apenas o Open-Meteo.

## Desenvolvimento

Requisitos: Windows 11, Node.js 22+ e npm. Regras do projeto em [AGENTS.md](AGENTS.md); design em
[docs/specs/2026-12-10-deskglass-design.md](docs/specs/2026-12-10-deskglass-design.md).

```powershell
npm install              # instala dependências
npm run dev              # app em desenvolvimento (dados em %APPDATA%\DeskGlass-dev)
npm run typecheck        # checagem de tipos
npm run lint             # ESLint
npm test                 # testes Vitest
npm run build            # compila para out/
npm run dist             # gera o instalador em release/
```

Se o `npm install` rodar com scripts desativados, o binário do Electron não é baixado; rode
`node node_modules/electron/install.js` uma vez.

Documentação técnica:

- [docs/integracao-desktop.md](docs/integracao-desktop.md) — como os cards ficam na área de trabalho
- [docs/testes-manuais.md](docs/testes-manuais.md) — checklist manual (Win+D, monitores, suspensão…)
- `scripts/checar-desktop.ps1` — automatiza parte do checklist
