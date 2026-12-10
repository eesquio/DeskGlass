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

| #   | Teste                                                                        | Esperado                                                                                  | Resultado                                                              | Data / build       |
| --- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------ |
| D1  | Abrir o app                                                                  | Cards aparecem na posição salva, atrás das janelas, fora da barra de tarefas e do Alt+Tab | ✅ (spike, 3 e 10 cards)                                               | 2026-12-10 · spike |
| D2  | Win+D                                                                        | Cards continuam visíveis; ao repetir Win+D voltam para trás das janelas                   | ✅ automatizado (`-Acao win-d`) + captura                              | 2026-12-10 · spike |
| D3  | Win+M / Win+Shift+M                                                          | Cards continuam visíveis e no fundo                                                       | ✅ automatizado (`-Acao win-m`)                                        | 2026-12-10 · spike |
| D4  | Clicar num card com a área de trabalho à mostra                              | Card não recebe foco nem sobe na pilha                                                    | ✅ (foco continua no Progman; card segue atrás do Claude ao restaurar) | 2026-12-10 · spike |
| D5  | Reiniciar o Explorer (Gerenciador de Tarefas → Windows Explorer → Reiniciar) | Cards somem por instantes e voltam, atrás das janelas                                     | ⏳                                                                     |                    |
| D6  | Bloquear (Win+L) e desbloquear                                               | Cards no mesmo lugar e no fundo                                                           | ⏳                                                                     |                    |
| D7  | Suspender e retomar                                                          | Cards no mesmo lugar; relógio correto imediatamente                                       | ⏳                                                                     |                    |
| D8  | Desconectar o monitor secundário                                             | Cards dele vão para o principal, visíveis                                                 | ⏳                                                                     |                    |
| D9  | Reconectar o monitor secundário                                              | Cards voltam à posição original                                                           | ⏳                                                                     |                    |
| D10 | Mudar a resolução / escala de um monitor                                     | Cards dentro da área visível, ancorados no canto mais próximo                             | ⏳                                                                     |                    |
| D11 | Arrastar um card entre monitores com escalas diferentes                      | Tamanho visual coerente, posição salva no monitor de destino                              | ⏳                                                                     |                    |

## Cards e modo de edição

| #   | Teste                                                                    | Esperado                                                                         | Resultado | Data / build |
| --- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------- | --------- | ------------ |
| C1  | Fora do modo de edição, clicar num ícone da área de trabalho sob um card | O ícone recebe o clique                                                          | —         |              |
| C2  | Modo de edição pelo atalho e pela bandeja                                | Cards mostram barra (mover, travar, configurar, remover) e alça de redimensionar | —         |              |
| C3  | Arrastar e redimensionar; reiniciar o app                                | Posição e tamanho preservados                                                    | —         |              |
| C4  | Travar um card                                                           | Sem alças de mover e redimensionar                                               | —         |              |
| C5  | Remover um card                                                          | Pede confirmação antes                                                           | —         |              |
