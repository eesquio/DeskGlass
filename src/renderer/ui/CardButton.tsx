import type { ReactNode } from 'react';

interface CardButtonProps {
  label: string;
  /** Pré-visualização: vira só desenho (nada focável dentro de um preview oculto). */
  readOnly: boolean;
  disabled?: boolean;
  className?: string;
  onClick(): void;
  children: ReactNode;
}

/** Botão dentro de um card (aceita o clique mesmo fora do modo de edição). */
export function CardButton({
  label,
  readOnly,
  disabled,
  className = 'dg-cbtn',
  onClick,
  children,
}: CardButtonProps) {
  if (readOnly) return <span className={className}>{children}</span>;
  return (
    <button
      type="button"
      data-interactive
      className={className}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
