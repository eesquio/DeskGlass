import { CheckIcon } from './icons';

interface CardCheckboxProps {
  checked: boolean;
  /** O que a caixa marca (ex.: o texto da tarefa), para leitores de tela. */
  label: string;
  readOnly: boolean;
  onChange(checked: boolean): void;
}

/** Caixa de marcar nas cores do tema do card. */
export function CardCheckbox({ checked, label, readOnly, onChange }: CardCheckboxProps) {
  const className = `dg-ccheck${checked ? ' is-checked' : ''}`;
  const mark = checked ? <CheckIcon /> : null;
  if (readOnly) return <span className={className}>{mark}</span>;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      data-interactive
      className={className}
      onClick={() => onChange(!checked)}
    >
      {mark}
    </button>
  );
}
