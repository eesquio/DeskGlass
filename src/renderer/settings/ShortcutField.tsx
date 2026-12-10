import { useEffect, useState } from 'react';
import { acceleratorFromKey, formatAccelerator } from '@shared/accelerator';
import { DEFAULT_EDIT_SHORTCUT } from '@shared/config';

interface ShortcutFieldProps {
  value: string;
  registered: boolean;
  onChange(accelerator: string): void;
}

/** Mostra o atalho atual e grava um novo a partir das teclas pressionadas. */
export function ShortcutField({ value, registered, onChange }: ShortcutFieldProps) {
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    if (!recording) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        setRecording(false);
        return;
      }
      const accelerator = acceleratorFromKey(e);
      if (accelerator) {
        setRecording(false);
        if (accelerator !== value) onChange(accelerator);
      }
    };
    const stop = () => setRecording(false);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', stop);
    };
  }, [recording, value, onChange]);

  return (
    <div className="shortcut">
      <div className="shortcut__row">
        <kbd className={recording ? 'shortcut__keys is-recording' : 'shortcut__keys'}>
          {recording ? 'Pressione a nova combinação…' : formatAccelerator(value)}
        </kbd>
        <button className="btn" onClick={() => setRecording((r) => !r)}>
          {recording ? 'Cancelar' : 'Alterar'}
        </button>
        {!recording && value !== DEFAULT_EDIT_SHORTCUT && (
          <button className="btn btn--quiet" onClick={() => onChange(DEFAULT_EDIT_SHORTCUT)}>
            Restaurar padrão
          </button>
        )}
      </div>
      {!registered && !recording ? (
        <p className="shortcut__warn" role="alert">
          {formatAccelerator(value)} não pôde ser registrado: outro programa pode estar usando essa
          combinação. Escolha outra.
        </p>
      ) : (
        <p className="page__note">
          Liga e desliga o modo de edição de qualquer lugar. Use Ctrl, Alt ou Win com outra tecla;
          Esc cancela.
        </p>
      )}
    </div>
  );
}
