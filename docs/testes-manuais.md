# Testes manuais

Repita este checklist sempre que mexer em `src/main/desktop/`, em janelas de card ou em
posicionamento. Parte dele é automatizada por `scripts/checar-desktop.ps1`:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\checar-desktop.ps1 -Acao estado
powershell -ExecutionPolicy Bypass -File scripts\checar-desktop.ps1 -Acao win-d
powershell -ExecutionPolicy Bypass -File scripts\checar-desktop.ps1 -Acao win-m
```

Legenda: ✅ passou · ❌ falhou · ⏳ pendente (precisa de ação humana) · — não se aplica ainda

## Integração com a área de trabalho

| #   | Teste                                                                        | Esperado                                                                                  | Resultado                                                                                                    | Data / build       |
| --- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------ |
| D1  | Abrir o app                                                                  | Cards aparecem na posição salva, atrás das janelas, fora da barra de tarefas e do Alt+Tab | ✅ (dev e versão empacotada)                                                                                 | 2026-12-10 · 0.1.0 |
| D2  | Win+D                                                                        | Cards continuam visíveis; ao repetir Win+D voltam para trás das janelas                   | ✅ automatizado (`-Acao win-d`) + captura                                                                    | 2026-12-10 · spike |
| D3  | Win+M / Win+Shift+M                                                          | Cards continuam visíveis e no fundo                                                       | ✅ automatizado (`-Acao win-m`)                                                                              | 2026-12-10 · spike |
| D4  | Clicar num card com a área de trabalho à mostra                              | Card não recebe foco nem sobe na pilha                                                    | ✅ (foco continua no Progman; card segue atrás do Claude ao restaurar)                                       | 2026-12-10 · spike |
| D5  | Reiniciar o Explorer (Gerenciador de Tarefas → Windows Explorer → Reiniciar) | Cards somem por instantes e voltam, atrás das janelas                                     | ⏳ manual; reanexação simulada ✅ (card fechado à força + TaskbarCreated no host → card reaberto e no fundo) | 2026-12-10 · 0.1.0 |
| D6  | Bloquear (Win+L) e desbloquear                                               | Cards no mesmo lugar e no fundo                                                           | ⏳                                                                                                           |                    |
| D7  | Suspender e retomar                                                          | Cards no mesmo lugar; relógio correto imediatamente                                       | ⏳                                                                                                           |                    |
| D8  | Desconectar o monitor secundário                                             | Cards dele vão para o principal, visíveis                                                 | ⏳                                                                                                           |                    |
| D9  | Reconectar o monitor secundário                                              | Cards voltam à posição original                                                           | ⏳                                                                                                           |                    |
| D10 | Mudar a resolução / escala de um monitor                                     | Cards dentro da área visível, ancorados no canto mais próximo                             | ⏳                                                                                                           |                    |
| D11 | Arrastar um card entre monitores com escalas diferentes                      | Tamanho visual coerente, posição salva no monitor de destino                              | ⏳                                                                                                           |                    |

## Cards e modo de edição

| #   | Teste                                                                    | Esperado                                                                         | Resultado                                                                         | Data / build       |
| --- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------ |
| C1  | Fora do modo de edição, clicar num ícone da área de trabalho sob um card | O ícone recebe o clique                                                          | ✅ janela ganha WS_EX_TRANSPARENT fora do modo de edição; clique em ícone real ⏳ | 2026-12-10 · 0.1.0 |
| C2  | Modo de edição pelo atalho e pela bandeja                                | Cards mostram barra (mover, travar, configurar, remover) e alça de redimensionar | ✅ atalho (automatizado); bandeja ⏳                                              | 2026-12-10 · 0.1.0 |
| C3  | Arrastar e redimensionar; reiniciar o app                                | Posição e tamanho preservados                                                    | ✅ arrastar +200/+100, redimensionar 300×130→400×180, reinício mantém             | 2026-12-10 · 0.1.0 |
| C4  | Travar um card                                                           | Sem alças de mover e redimensionar                                               | ✅ travado não move; barra mostra “travado”                                       | 2026-12-10 · 0.1.0 |
| C5  | Remover um card                                                          | Pede confirmação antes                                                           | ✅ diálogo nativo; Esc cancela, confirmar remove                                  | 2026-12-10 · 0.1.0 |
| C6  | Trocar o modelo de um card nas configurações                             | Card muda de modelo e assume o tamanho sugerido (se não estiver travado)         | ✅ digital→analógico: 300×130→220×220                                             | 2026-12-10 · 0.1.0 |
| C7  | Gravar outro atalho em Geral e usá-lo                                    | Novo atalho liga/desliga o modo de edição; "Restaurar padrão" volta ao original  | ✅ Ctrl+Alt+K                                                                     | 2026-12-10 · 0.1.0 |
| C8  | Bandeja: Mostrar/ocultar, Modo de edição, Adicionar widget, Sair         | Cada item funciona; Sair grava os dados antes de fechar                          | ⏳                                                                                |                    |
| C9  | Instalar com DeskGlass-Setup-0.1.0.exe e ligar "Iniciar com o Windows"   | Instala sem administrador; após reiniciar o Windows os cards aparecem sozinhos   | ⏳                                                                                |                    |

## Aparência, temas e widgets (Fase 2)

| #   | Teste                                                         | Esperado                                                                                   | Resultado                                                                   | Data / build       |
| --- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- | ------------------ |
| A1  | Um card em cada tema pronto                                   | Vidro fosco e Claro com acrílico, Escuro com sombra, Neon com brilho, Minimalista só texto | ✅ captura da área de trabalho                                              | 2026-12-10 · 0.2.0 |
| A2  | Card com desfoque: olhar os cantos de perto                   | Sem pontas desfocadas fora da curva                                                        | ✅ comparação de pixels com e sem o app, inclusive após o card ser recriado | 2026-12-10 · 0.2.0 |
| A3  | Card com desfoque num monitor com escala 150% ou 200%         | Cantos do DWM e do CSS continuam coincidindo                                               | ⏳                                                                          |                    |
| A4  | Mudar ajustes, "Salvar como tema", renomear, apagar           | Tema aparece em Temas; apagar pede confirmação e os cards voltam ao Vidro fosco            | ✅ (Esc cancela; confirmar apaga)                                           | 2026-12-10 · 0.2.0 |
| A5  | "Usar o tema X em todos os cards"                             | Pede confirmação; todos os cards trocam de tema e perdem os ajustes                        | ✅ cancelar; confirmar ⏳ (lógica coberta por teste)                        | 2026-12-10 · 0.2.0 |
| A6  | Abrir a 0.2.0 com um `config.json` da 0.1.0                   | Cards, posições e configurações preservados; arquivo regravado como versão 2               | ✅                                                                          | 2026-12-10 · 0.2.0 |
| W1  | Relógio mundial com Nova York e Tóquio                        | Diferença de horário correta, "amanhã" em Tóquio à noite, sol/lua coerentes                | ✅                                                                          | 2026-12-10 · 0.2.0 |
| W2  | Buscar cidade (Relógio mundial e Clima)                       | Resultados em português com fuso; sem conexão, aviso claro (Relógio: escolher por fuso)    | ✅ (sem conexão simulado com `--proxy-server=127.0.0.1:9`)                  | 2026-12-10 · 0.2.0 |
| W3  | Clima: abrir sem internet com cache                           | Mostra o último dado e "Sem conexão. Dados de HH:MM" em todos os modelos                   | ✅ (proxy inexistente)                                                      | 2026-12-10 · 0.2.0 |
| W4  | Clima: abrir sem internet e sem cache; depois com internet    | Mensagem "aparece quando a internet voltar"; com internet o clima chega sozinho            | ✅                                                                          | 2026-12-10 · 0.2.0 |
| W5  | Clima com os cards ocultos por mais de 30 min, depois mostrar | Nenhuma requisição enquanto ocultos; ao mostrar, atualiza                                  | ✅ teste automatizado; manual ⏳                                            |                    |
| W6  | Suspender com o Wi-Fi desligado, ligar o Wi-Fi e retomar      | Clima tenta de novo logo após retomar                                                      | ⏳                                                                          |                    |
| W7  | Card de Clima sem cidade: botão "Escolher cidade"             | Abre as configurações já no card                                                           | ✅                                                                          | 2026-12-10 · 0.2.0 |
