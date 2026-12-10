import { useRef, useState } from 'react';

interface InlineTextProps {
  text: string;
  maxLength: number;
  readOnly: boolean;
  /** Rótulo do campo de edição. */
  label: string;
  className: string;
  /** Recebe o texto aparado, só quando mudou (e não está vazio, salvo com `allowEmpty`). */
  onSave(text: string): void;
  /** Mostrado, apagado, quando o texto está vazio (ex.: "qtd"). */
  placeholder?: string;
  allowEmpty?: boolean;
}

/** Texto que vira campo com dois cliques: Enter ou sair do campo salva, Esc cancela. */
export function InlineText({
  text,
  maxLength,
  readOnly,
  label,
  className,
  onSave,
  placeholder,
  allowEmpty = false,
}: InlineTextProps) {
  const [editing, setEditing] = useState<string | null>(null);
  // Enter salva e desmonta o campo; o blur que pode vir em seguida não salva de novo.
  const closed = useRef(false);

  if (readOnly || editing === null) {
    if (!text && (readOnly || !placeholder)) return null;
    return (
      <span
        className={text ? className : `${className} is-placeholder`}
        data-interactive={readOnly ? undefined : true}
        title={readOnly ? undefined : 'Clique duas vezes para editar'}
        onDoubleClick={() => {
          if (readOnly) return;
          closed.current = false;
          setEditing(text);
        }}
      >
        {text || placeholder}
      </span>
    );
  }

  const finish = (save: boolean) => {
    if (closed.current) return;
    closed.current = true;
    const value = editing.trim();
    setEditing(null);
    if (save && (value || allowEmpty) && value !== text) onSave(value);
  };

  return (
    <input
      className={`dg-cinput ${className} is-editing`}
      data-interactive
      autoFocus
      spellCheck={false}
      aria-label={label}
      value={editing}
      maxLength={maxLength}
      onChange={(e) => setEditing(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(true);
        else if (e.key === 'Escape') finish(false);
      }}
      onBlur={() => finish(true)}
    />
  );
}
