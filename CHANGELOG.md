# Changelog

Todas as mudanças relevantes do DeskGlass. Formato baseado em
[Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versionamento
[semântico](https://semver.org/lang/pt-BR/).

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
