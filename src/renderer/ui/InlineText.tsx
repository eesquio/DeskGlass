import { useRef, useState } from 'react';

interface InlineTextProps {
  text: string;
  maxLength: number;
  readOnly: boolean;
  /** Rótulo do campo de edição. */
  label: string;
  className: string;
  /** Recebe o texto aparado, só quando mudou e não está vazio. */
  onSave(text: string): void;
}

/** Texto que vira campo com dois cliques: Enter ou sair do campo salva, Esc cancela. */
export function InlineText({
  text,
  maxLength,
  readOnly,
  label,
  className,
  onSave,
}: InlineTextProps) {
  const [editing, setEditing] = useState<string | null>(null);
  // Enter salva e desmonta o campo; o blur que pode vir em seguida não salva de novo.
  const closed = useRef(false);

  if (readOnly || editing === null) {
    return (
      <span
        className={className}
        data-interactive={readOnly ? undefined : true}
        title={readOnly ? undefined : 'Clique duas vezes para editar'}
        onDoubleClick={() => {
          if (readOnly) return;
          closed.current = false;
          setEditing(text);
        }}
      >
        {text}
      </span>
    );
  }

  const finish = (save: boolean) => {
    if (closed.current) return;
    closed.current = true;
    const value = editing.trim();
    setEditing(null);
    if (save && value && value !== text) onSave(value);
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
