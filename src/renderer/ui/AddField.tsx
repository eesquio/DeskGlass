import { useState, type ReactNode } from 'react';
import { PlusIcon } from './icons';

interface AddFieldProps {
  placeholder: string;
  /** Rótulo do botão e do campo (ex.: "Adicionar tarefa"). */
  label: string;
  maxLength: number;
  readOnly: boolean;
  onAdd(text: string): void;
  /** Campo extra ao lado (ex.: quantidade), já controlado por quem usa. */
  extra?: ReactNode;
}

/** Campo para adicionar um item: Enter ou "+" adiciona e limpa, mantendo o foco. */
export function AddField({ placeholder, label, maxLength, readOnly, onAdd, extra }: AddFieldProps) {
  const [value, setValue] = useState('');
  if (readOnly) {
    return (
      <div className="dg-addfield">
        <span className="dg-cinput dg-addfield__static">{placeholder}</span>
      </div>
    );
  }
  const text = value.trim();
  return (
    <form
      className="dg-addfield"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text) return;
        onAdd(text);
        setValue('');
      }}
    >
      <input
        className="dg-cinput"
        data-interactive
        spellCheck={false}
        placeholder={placeholder}
        aria-label={label}
        maxLength={maxLength}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      {extra}
      <button
        type="submit"
        className="dg-cbtn"
        data-interactive
        title={label}
        aria-label={label}
        disabled={!text}
      >
        <PlusIcon />
      </button>
    </form>
  );
}
