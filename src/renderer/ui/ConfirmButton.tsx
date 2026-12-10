import { useEffect, useState, type ReactNode } from 'react';

interface ConfirmButtonProps {
  /** Executa no segundo clique. */
  onConfirm(): void;
  /** Rótulo acessível do botão no estado normal. */
  label: string;
  /** Texto exibido pedindo a confirmação. */
  confirmLabel?: string;
  className?: string;
  children: ReactNode;
}

const RESET_MS = 3000;

/**
 * Botão de exclusão em dois cliques: o primeiro troca o conteúdo por "Excluir?", o segundo
 * executa. Volta ao normal sozinho depois de 3 s ou ao perder o foco.
 */
export function ConfirmButton({
  onConfirm,
  label,
  confirmLabel = 'Excluir?',
  className,
  children,
}: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), RESET_MS);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      data-interactive
      className={`dg-confirm${armed ? ' dg-confirm--armed' : ''}${className ? ` ${className}` : ''}`}
      aria-label={armed ? confirmLabel : label}
      title={armed ? undefined : label}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
        }
      }}
    >
      {armed ? confirmLabel : children}
    </button>
  );
}
