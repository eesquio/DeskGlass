import { Toggle } from '@ui/controls';
import { confirmDialog, mutateWidgetData, useWidgetData } from '@ui/data';
import type { ConfigPanelProps } from '../types';
import { overflowAt, type ClipboardDoc, type ClipboardSettings } from './logic';
import type { ClipboardConfig } from './manifest';
import '@ui/panelList.css';

const DOMAIN = 'clipboard';
const ITEM_CHOICES = [10, 25, 50, 100, 200, 500];
const CHAR_CHOICES = [
  { value: 1_000, label: '1 mil caracteres' },
  { value: 5_000, label: '5 mil caracteres' },
  { value: 20_000, label: '20 mil caracteres' },
  { value: 100_000, label: '100 mil caracteres' },
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function ClipboardConfigPanel({ config, onChange }: ConfigPanelProps<ClipboardConfig>) {
  const doc = useWidgetData<ClipboardDoc>(DOMAIN);
  const settings = doc?.settings;
  const setSettings = (change: Partial<ClipboardSettings>) =>
    void mutateWidgetData(DOMAIN, { type: 'settings', ...change });

  const changeMaxItems = async (maxItems: number) => {
    if (!doc) return;
    const lost = overflowAt(doc, maxItems);
    if (lost > 0) {
      const ok = await confirmDialog({
        title: 'Reduzir o histórico',
        message: `Guardar só os últimos ${maxItems} itens?`,
        detail: `${plural(lost, 'item mais antigo será apagado', 'itens mais antigos serão apagados')}. Os fixados continuam. Esta ação não pode ser desfeita.`,
        ok: 'Reduzir',
      });
      if (!ok) return;
    }
    setSettings({ maxItems });
  };

  const unpinned = doc ? doc.items.filter((i) => !i.pinned).length : 0;
  const pinned = doc ? doc.items.length - unpinned : 0;
  const clear = async () => {
    const ok = await confirmDialog({
      title: 'Limpar histórico',
      message: `Apagar ${plural(unpinned, 'item', 'itens')} do histórico?`,
      detail:
        (pinned > 0
          ? `${plural(pinned, 'item fixado continua', 'itens fixados continuam')}. `
          : '') + 'Esta ação não pode ser desfeita.',
      ok: 'Limpar',
    });
    if (ok) void mutateWidgetData(DOMAIN, { type: 'clear' });
  };

  return (
    <>
      <p className="dg-pform__note is-warn">
        Tudo o que você copia fica guardado neste computador, em texto simples, inclusive senhas
        copiadas de sites ou documentos. Cópias que os gerenciadores de senha marcam como privadas
        (KeePass, Bitwarden, 1Password…) são ignoradas. Nada vai para a internet.
      </p>

      {settings && (
        <>
          <Toggle
            label="Pausar a captura"
            hint="Pause antes de copiar algo sensível."
            checked={settings.paused}
            onChange={(paused) => setSettings({ paused })}
          />
          <label className="dg-textfield">
            <span>Guardar os últimos</span>
            <select
              className="dg-input"
              value={settings.maxItems}
              onChange={(e) => void changeMaxItems(Number(e.target.value))}
            >
              {[...new Set([...ITEM_CHOICES, settings.maxItems])]
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n} value={n}>
                    {n} itens (fixados não contam)
                  </option>
                ))}
            </select>
          </label>
          <label className="dg-textfield">
            <span>Tamanho máximo de cada item</span>
            <select
              className="dg-input"
              value={settings.maxItemChars}
              onChange={(e) => setSettings({ maxItemChars: Number(e.target.value) })}
            >
              {CHAR_CHOICES.some((c) => c.value === settings.maxItemChars) || (
                <option value={settings.maxItemChars}>{settings.maxItemChars} caracteres</option>
              )}
              {CHAR_CHOICES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <p className="dg-panel-hint">
            Textos maiores não entram no histórico (não são cortados).
          </p>
          <div className="dg-pform__buttons">
            <button
              type="button"
              className="dg-btn"
              disabled={unpinned === 0}
              onClick={() => void clear()}
            >
              Limpar histórico{unpinned > 0 ? ` (${unpinned})` : ''}
            </button>
          </div>
        </>
      )}

      <Toggle
        label="Campo de busca no card"
        checked={config.showSearch}
        onChange={(showSearch) => onChange({ ...config, showSearch })}
      />
    </>
  );
}
