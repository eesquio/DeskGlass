/**
 * Reconhece, a partir de leituras do mouse, um arraste que vem de fora dos cards. No modo de edição
 * a superfície do card é uma região de mover a janela, que não aceita arquivos soltos: é preciso
 * saber que vem algo de fora para desligá-la a tempo.
 */
export class IncomingDrag {
  private down: boolean | null = null;
  private fromOutside = false;

  /** Uma leitura; devolve o card que está recebendo um arraste de fora, ou null. */
  step(down: boolean, cardUnderPointer: string | null): string | null {
    if (down && this.down === false) this.fromOutside = cardUnderPointer === null;
    if (!down) this.fromOutside = false;
    this.down = down;
    return this.fromOutside ? cardUnderPointer : null;
  }
}
