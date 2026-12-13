/**
 * Sinal sonoro dos avisos (lembretes, fim de timer): um arpejo curto e suave, gerado na hora
 * com Web Audio (sem arquivo de som). Toca no host, que tem autoplay liberado.
 */

let context: AudioContext | null = null;
/** Osciladores ainda tocando (dois avisos podem se sobrepor). */
let playing = 0;

/** Notas (Hz) e início (s) de cada uma; o arpejo toca duas vezes. */
const NOTES: readonly [number, number][] = [
  [659.25, 0],
  [830.61, 0.16],
  [987.77, 0.32],
  [659.25, 1.1],
  [830.61, 1.26],
  [987.77, 1.42],
];

export function playChime(volume = 0.22): void {
  try {
    context ??= new AudioContext();
    const ctx = context;
    void ctx.resume();
    const start = ctx.currentTime + 0.05;
    for (const [frequency, offset] of NOTES) {
      const at = start + offset;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(volume, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
      gain.connect(ctx.destination);
      // Seno com um pouco de harmônico: som de sino, não de bipe.
      for (const [type, mult, level] of [
        ['sine', 1, 1],
        ['sine', 2, 0.18],
      ] as const) {
        const osc = ctx.createOscillator();
        const partial = ctx.createGain();
        osc.type = type;
        osc.frequency.value = frequency * mult;
        partial.gain.value = level;
        osc.connect(partial).connect(gain);
        playing++;
        // Acabou: solta a saída de áudio. Aberta, ela faz o Windows achar que o app está sempre
        // tocando (aparece no volume e pode impedir a suspensão do PC).
        osc.onended = () => {
          if (--playing === 0) void ctx.suspend();
        };
        osc.start(at);
        osc.stop(at + 0.95);
      }
    }
  } catch (error) {
    console.warn('Não foi possível tocar o sinal do aviso:', error);
  }
}
