import type { HardwareState } from '@shared/hardware';
import type { LiveState } from '@shared/live';
import { useCardContext } from '@ui/CardContext';
import { useHardware } from '@ui/hardware';
import type { CardProps } from '../types';
import { hardwareRows, type HardwareRow } from './logic';
import type { HardwareConfig } from './manifest';
import './hardware.css';

const GB = 1024 ** 3;

/** Dados de exemplo para a galeria (a prévia não depende do helper). */
const SAMPLE: LiveState<HardwareState> = {
  status: 'ok',
  value: {
    cpu: { usage: 23, temperature: 58 },
    gpu: { usage: 41, temperature: 52 },
    memory: { usedBytes: 12.4 * GB, totalBytes: 32 * GB },
  },
};

function Row({ row }: { row: HardwareRow }) {
  return (
    <div className="hw-row">
      <div className="hw-row__head">
        <span className="hw-row__name">{row.label}</span>
        {row.info !== undefined && <span className="hw-row__info">{row.info}</span>}
        {row.usage !== undefined && (
          <span className="hw-row__usage">{row.usage === null ? '—' : `${row.usage}%`}</span>
        )}
      </div>
      {row.usage !== undefined && (
        <div className="hw-bar" aria-hidden>
          <div className="hw-bar__fill" style={{ width: `${row.usage ?? 0}%` }} />
        </div>
      )}
    </div>
  );
}

export function HardwareCard({ config }: CardProps<HardwareConfig>) {
  const { preview } = useCardContext();
  const live = useHardware();
  const { status, value } = preview ? SAMPLE : live;
  const stale = status === 'unavailable';

  if (!value) {
    return (
      <div className="hw">
        <div className="hw-empty">{stale ? 'Leitura do sistema indisponível' : 'Lendo…'}</div>
      </div>
    );
  }

  const rows = hardwareRows(value, config.show);
  return (
    <div className={`hw${stale ? ' is-stale' : ''}`}>
      {rows.map((row) => (
        <Row key={row.id} row={row} />
      ))}
      {rows.length === 0 && (
        <div className="hw-empty">Escolha o que mostrar nas configurações do card</div>
      )}
      {stale && <div className="hw-stale">Leitura interrompida; tentando de novo…</div>}
    </div>
  );
}
