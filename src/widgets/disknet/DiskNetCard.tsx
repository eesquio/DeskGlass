import type { DriveStat, NetSample } from '@shared/systemStats';
import { useCardContext } from '@ui/CardContext';
import { useSystemStats, type SystemStatsView } from '@ui/systemStats';
import type { CardProps } from '../types';
import {
  diskLevel,
  driveTitle,
  formatBytes,
  formatRate,
  pickInterfaces,
  totalRate,
  usedRatio,
  type RateUnit,
} from './logic';
import type { DiskNetConfig } from './manifest';
import './disknet.css';

const GB = 1024 ** 3;

/** Dados de exemplo para a galeria (a prévia não depende do helper). */
function sample(): SystemStatsView {
  const nic = (i: number) => ({
    id: 'exemplo',
    name: 'Ethernet',
    description: 'Exemplo',
    kind: 'ethernet',
    hasGateway: true,
    rxPerSec: 900_000 + Math.sin(i / 4) * 600_000 + (i % 7) * 90_000,
    txPerSec: 120_000 + Math.cos(i / 5) * 80_000,
  });
  return {
    status: 'ok',
    drives: [
      { name: 'C:\\', label: '', kind: 'fixed', totalBytes: 931 * GB, freeBytes: 402 * GB },
      { name: 'D:\\', label: 'Arquivos', kind: 'fixed', totalBytes: 1863 * GB, freeBytes: 96 * GB },
    ],
    history: Array.from({ length: 60 }, (_, i) => ({ at: i, interfaces: [nic(i)] })),
  };
}

function Drive({ drive }: { drive: DriveStat }) {
  const level = diskLevel(drive);
  return (
    <div className={`dn-drive is-${level}`}>
      <div className="dn-drive__head">
        <span className="dn-drive__name">{driveTitle(drive)}</span>
        <span className="dn-drive__free">{formatBytes(drive.freeBytes)} livres</span>
      </div>
      <div className="dn-bar" aria-hidden>
        <div className="dn-bar__fill" style={{ width: `${usedRatio(drive) * 100}%` }} />
      </div>
      <div className="dn-drive__total">de {formatBytes(drive.totalBytes)}</div>
    </div>
  );
}

function Chart({ points }: { points: ({ rx: number; tx: number } | null)[] }) {
  const max = Math.max(1, ...points.map((p) => Math.max(p?.rx ?? 0, p?.tx ?? 0)));
  const line = (pick: (p: { rx: number; tx: number }) => number) =>
    points
      .map(
        (p, i) =>
          `${(i / Math.max(1, points.length - 1)) * 100},${100 - ((p ? pick(p) : 0) / max) * 96}`,
      )
      .join(' ');
  return (
    <svg className="dn-chart" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      <polyline className="dn-chart__rx" points={line((p) => p.rx)} />
      <polyline className="dn-chart__tx" points={line((p) => p.tx)} />
    </svg>
  );
}

function Network(props: {
  history: NetSample[];
  adapter: string;
  unit: RateUnit;
  chart: boolean;
  big: boolean;
}) {
  const latest = props.history.at(-1);
  const picked = latest ? pickInterfaces(latest.interfaces, props.adapter) : [];
  const total = totalRate(picked);
  const name =
    picked.length === 1 ? picked[0]!.name : picked.length > 1 ? `${picked.length} conexões` : null;
  const points = props.history.map((s) => totalRate(pickInterfaces(s.interfaces, props.adapter)));
  const value = (bytes: number | undefined) =>
    bytes === undefined ? '—' : formatRate(bytes, props.unit);

  return (
    <div className={`dn-net${props.big ? ' is-big' : ''}`}>
      {latest && picked.length === 0 ? (
        <div className="dn-empty">
          {props.adapter === 'auto' ? 'Sem conexão com a internet' : 'Adaptador desconectado'}
        </div>
      ) : (
        <>
          <div className="dn-net__rates">
            <div className="dn-rate is-rx" title="Download">
              <span className="dn-rate__arrow">↓</span>
              <span className="dn-rate__value">{value(total?.rx)}</span>
            </div>
            <div className="dn-rate is-tx" title="Upload">
              <span className="dn-rate__arrow">↑</span>
              <span className="dn-rate__value">{value(total?.tx)}</span>
            </div>
          </div>
          {props.chart && <Chart points={points} />}
          {name && <div className="dn-net__name">{name}</div>}
        </>
      )}
    </div>
  );
}

export function DiskNetCard({ config, layout }: CardProps<DiskNetConfig>) {
  const { preview } = useCardContext();
  const live = useSystemStats();
  const stats = preview ? sample() : live;

  if (!stats.drives && stats.history.length === 0) {
    return (
      <div className="dn">
        <div className="dn-empty">
          {stats.status === 'unavailable' ? 'Leitura do sistema indisponível' : 'Lendo…'}
        </div>
      </div>
    );
  }

  const drives = (stats.drives ?? []).filter(
    (d) => config.drives.length === 0 || config.drives.includes(d.name),
  );
  const showDrives = layout !== 'rede';
  const showNet = layout !== 'discos';

  return (
    <div className={`dn dn--${layout}${stats.status === 'unavailable' ? ' is-stale' : ''}`}>
      {showDrives && (
        <div className="dn-drives">
          {drives.map((d) => (
            <Drive key={d.name} drive={d} />
          ))}
          {drives.length === 0 && <div className="dn-empty">Nenhuma unidade</div>}
        </div>
      )}
      {showNet && (
        <Network
          history={stats.history}
          adapter={config.adapter}
          unit={config.unit}
          chart={config.showChart}
          big={layout === 'rede'}
        />
      )}
      {stats.status === 'unavailable' && (
        <div className="dn-stale">Leitura interrompida; tentando de novo…</div>
      )}
    </div>
  );
}
