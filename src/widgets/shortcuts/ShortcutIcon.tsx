import { useEffect, useState } from 'react';
import { shortcutIcon } from '@ui/services';
import { displayLabel, type Shortcut } from './logic';

/** Ícone do Windows para caminhos; sites ganham um círculo com a inicial (sem baixar favicon). */
export function ShortcutIcon({ item }: { item: Shortcut }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (item.kind !== 'path') return;
    let alive = true;
    void shortcutIcon(item.target).then((icon) => alive && setSrc(icon));
    return () => {
      alive = false;
    };
  }, [item.kind, item.target]);

  if (item.kind === 'url' || !src) {
    const letter = displayLabel(item).charAt(0).toUpperCase() || '?';
    return (
      <span className={`sc-icon sc-icon--${item.kind === 'url' ? 'site' : 'file'}`} aria-hidden>
        {item.kind === 'url' ? letter : ''}
      </span>
    );
  }
  return <img className="sc-icon" src={src} alt="" draggable={false} />;
}
