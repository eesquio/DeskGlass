import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useCardContext } from '@ui/CardContext';

/** Tempo para a leitura do Windows alcançar o que a pessoa acabou de escolher. */
const SETTLE_MS = 1500;

/** Controle de volume (0 a 1). Mostra o valor escolhido na hora, sem esperar o Windows. */
export function VolumeSlider(props: {
  label: string;
  value: number;
  muted: boolean;
  onChange(value: number): void;
}) {
  const { win, preview } = useCardContext();
  const [draft, setDraft] = useState<number | null>(null);
  const timer = useRef(0);
  useEffect(() => () => win.clearTimeout(timer.current), [win]);

  const percent = Math.round((draft ?? props.value) * 100);
  const style = { '--fill': `${percent}%` } as CSSProperties;
  const className = `vol-slider${props.muted && draft === null ? ' is-muted' : ''}`;
  return (
    <>
      {preview ? (
        <span className={`${className} is-static`} style={style} />
      ) : (
        <input
          type="range"
          data-interactive
          className={className}
          style={style}
          aria-label={props.label}
          min={0}
          max={100}
          value={percent}
          onChange={(e) => {
            const next = Number(e.target.value) / 100;
            setDraft(next);
            win.clearTimeout(timer.current);
            timer.current = win.setTimeout(() => setDraft(null), SETTLE_MS);
            props.onChange(next);
          }}
        />
      )}
      <span className="vol-value">{percent}</span>
    </>
  );
}
