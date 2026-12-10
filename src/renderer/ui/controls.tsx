import type { ReactNode } from 'react';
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
}) {
  return (
    <fieldset className="dg-segmented">
      <legend>{props.label}</legend>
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
