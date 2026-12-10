import { useState, type CSSProperties, type ReactNode } from 'react';
import './controls.css';

/** Interruptor com rótulo, usado nos painéis de configuração dos widgets. */
export function Toggle(props: {
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
  hint?: ReactNode;
}) {
  return (
    <label className="dg-toggle">
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
      <span className="dg-toggle__track" aria-hidden="true" />
      <span className="dg-toggle__text">
        <span>{props.label}</span>
        {props.hint && <small>{props.hint}</small>}
      </span>
    </label>
  );
}

/** Lista de opções exclusivas exibida como botões segmentados. */
export function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange(value: T): void;
  /** Rótulo só para leitores de tela (quando a linha já mostra o rótulo ao lado). */
  hideLabel?: boolean;
}) {
  return (
    <fieldset className={`dg-segmented${props.hideLabel ? ' dg-segmented--inline' : ''}`}>
      <legend className={props.hideLabel ? 'dg-visually-hidden' : undefined}>{props.label}</legend>
      <div className="dg-segmented__options">
        {props.options.map((o) => (
          <button
            key={o.value}
            type="button"
            className={o.value === props.value ? 'is-selected' : ''}
            aria-pressed={o.value === props.value}
            onClick={() => props.onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Controle deslizante com o valor formatado ao lado. */
export function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format(value: number): string;
  onChange(value: number): void;
}) {
  const percent = ((props.value - props.min) / (props.max - props.min)) * 100;
  return (
    <span className="dg-slider">
      <input
        type="range"
        aria-label={props.label}
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        style={{ '--fill': `${percent}%` } as CSSProperties}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
      <output className="dg-slider__value">{props.format(props.value)}</output>
    </span>
  );
}

/** Escolha de cor (seletor do sistema) com amostra e código. */
export function ColorField(props: { label: string; value: string; onChange(value: string): void }) {
  return (
    <label className="dg-color" title={props.label}>
      <input
        type="color"
        aria-label={props.label}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      />
      <span className="dg-color__swatch" style={{ background: props.value }} aria-hidden="true" />
      <span className="dg-color__code">{props.value.toUpperCase()}</span>
    </label>
  );
}

/** Campo de texto com rótulo acima. */
export function TextField(props: {
  label: string;
  value: string;
  onChange(value: string): void;
  maxLength?: number;
  placeholder?: string;
  hint?: ReactNode;
}) {
  return (
    <label className="dg-textfield">
      <span>{props.label}</span>
      <input
        type="text"
        value={props.value}
        maxLength={props.maxLength}
        placeholder={props.placeholder}
        spellCheck={false}
        onChange={(e) => props.onChange(e.target.value)}
      />
      {props.hint && <small>{props.hint}</small>}
    </label>
  );
}

/**
 * Número inteiro com unidade ao lado. Enquanto a pessoa digita, só valores válidos (dentro de
 * min e max) são aplicados; ao sair do campo ele volta a mostrar o valor em vigor.
 */
export function NumberField(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  hint?: ReactNode;
  onChange(value: number): void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="dg-textfield dg-numberfield">
      <span>{props.label}</span>
      <span className="dg-numberfield__box">
        <input
          type="number"
          inputMode="numeric"
          min={props.min}
          max={props.max}
          step={1}
          value={draft ?? String(props.value)}
          onChange={(e) => {
            const text = e.target.value;
            setDraft(text);
            const n = Number(text);
            if (text !== '' && Number.isInteger(n) && n >= props.min && n <= props.max) {
              props.onChange(n);
            }
          }}
          onBlur={() => setDraft(null)}
        />
        {props.suffix && <span className="dg-numberfield__suffix">{props.suffix}</span>}
      </span>
      {props.hint && <small>{props.hint}</small>}
    </label>
  );
}
