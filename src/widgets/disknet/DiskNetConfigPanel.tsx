import { isFilterInterface } from '@shared/systemStats';
import { Segmented, Toggle } from '@ui/controls';
import { useSystemStats } from '@ui/systemStats';
import type { ConfigPanelProps } from '../types';
import { driveTitle, isSystemAdapter } from './logic';
import type { DiskNetConfig } from './manifest';
import '@ui/panelList.css';

const UNITS = [
  { value: 'bits', label: 'Mbps' },
  { value: 'bytes', label: 'MB/s' },
] as const;

export function DiskNetConfigPanel({ config, layout, onChange }: ConfigPanelProps<DiskNetConfig>) {
  const stats = useSystemStats();
  const set = (change: Partial<DiskNetConfig>) => onChange({ ...config, ...change });
  const drives = stats.drives ?? [];
  const interfaces = (stats.history.at(-1)?.interfaces ?? []).filter(
    (nic) => !isFilterInterface(nic.name) && !isSystemAdapter(nic),
  );
  // O adaptador escolhido continua na lista mesmo desconectado.
  const knownAdapter = config.adapter === 'auto' || interfaces.some((n) => n.id === config.adapter);

  const shown = (name: string) => config.drives.length === 0 || config.drives.includes(name);
  const toggleDrive = (name: string, on: boolean) => {
    const current = config.drives.length === 0 ? drives.map((d) => d.name) : config.drives;
    const next = on ? [...current, name] : current.filter((d) => d !== name);
    // Todas marcadas = vazio, para unidades novas (pendrive) aparecerem sozinhas.
    set({ drives: drives.every((d) => next.includes(d.name)) ? [] : next });
  };

  return (
    <>
      {layout !== 'rede' && (
        <section className="dg-plist" aria-label="Unidades">
          <div className="dg-plist__head">
            <h3>Unidades</h3>
          </div>
          {drives.length === 0 && (
            <p className="dg-panel-hint">
              {stats.status === 'unavailable'
                ? 'Leitura do sistema indisponível.'
                : 'Lendo as unidades…'}
            </p>
          )}
          {drives.map((d) => (
            <Toggle
              key={d.name}
              label={driveTitle(d)}
              checked={shown(d.name)}
              onChange={(on) => toggleDrive(d.name, on)}
            />
          ))}
          <p className="dg-panel-hint">
            Unidades de rede não aparecem: consultar um servidor fora do ar travaria a leitura.
          </p>
        </section>
      )}

      {layout !== 'discos' && (
        <>
          <label className="dg-textfield">
            <span>Conexão</span>
            <select
              className="dg-input"
              value={config.adapter}
              onChange={(e) => set({ adapter: e.target.value })}
            >
              <option value="auto">Automática (a conexão com a internet)</option>
              {interfaces.map((nic) => (
                <option key={nic.id} value={nic.id}>
                  {nic.name} — {nic.description}
                </option>
              ))}
              {!knownAdapter && <option value={config.adapter}>Adaptador desconectado</option>}
            </select>
          </label>
          <Segmented
            label="Unidade de velocidade"
            value={config.unit}
            options={UNITS}
            onChange={(unit) => set({ unit })}
          />
          <Toggle
            label="Gráfico dos últimos 60 segundos"
            checked={config.showChart}
            onChange={(showChart) => set({ showChart })}
          />
        </>
      )}
    </>
  );
}
