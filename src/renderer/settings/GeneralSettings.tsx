import { useCallback } from 'react';
import type { AppSettings } from '@shared/config';
import type { AppSnapshot } from '@shared/ipc';
import { Toggle } from '@ui/controls';
import { BackupSection } from './BackupSection';
import { ShortcutField } from './ShortcutField';

const api = window.deskglass;

export function GeneralSettings({ snapshot }: { snapshot: AppSnapshot }) {
  const { settings } = snapshot;
  const update = useCallback(
    (patch: Partial<AppSettings>) => void api.invoke('settings:update', patch),
    [],
  );
  const setShortcut = useCallback((editShortcut: string) => update({ editShortcut }), [update]);

  return (
    <section className="page">
      <header className="page__head">
        <h1>Geral</h1>
      </header>

      <div className="options">
        <Toggle
          label="Iniciar com o Windows"
          hint="Ao entrar no Windows, os cards aparecem e o DeskGlass fica na bandeja."
          checked={settings.autostart}
          onChange={(autostart) => update({ autostart })}
        />
        <Toggle
          label="Mostrar os cards"
          hint="Ocultar deixa a área de trabalho limpa sem apagar nenhum card."
          checked={settings.cardsVisible}
          onChange={(cardsVisible) => update({ cardsVisible })}
        />
      </div>

      <h2 className="page__section">Atalho do modo de edição</h2>
      <ShortcutField
        value={settings.editShortcut}
        registered={snapshot.shortcutRegistered}
        onChange={setShortcut}
      />

      <h2 className="page__section">Seus dados</h2>
      <p className="page__text">
        Cards e configurações ficam só neste computador, com cópias de segurança automáticas.
      </p>
      <div className="datapath">
        <code>{snapshot.dataPath}</code>
        <button className="btn" onClick={() => void api.invoke('app:open-data-folder')}>
          Abrir pasta
        </button>
      </div>

      <h2 className="page__section">Backup</h2>
      <BackupSection readOnly={snapshot.readOnly} />

      <p className="page__version">DeskGlass {snapshot.version}</p>
    </section>
  );
}
