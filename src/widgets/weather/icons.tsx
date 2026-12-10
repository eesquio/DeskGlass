import { useId, type ReactNode } from 'react';
import type { WeatherIconKind } from './logic';

/** Nuvem em 32×32, base em y = 22. */
const CLOUD = 'M9 22H23A5 5 0 0 0 23 12A7 7 0 0 0 10.2 14.1A4 4 0 0 0 9 22Z';

const SUN_RAYS = Array.from({ length: 8 }, (_, i) => i * 45);

function Sun({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g className="wx-icon__sun">
      <circle cx={cx} cy={cy} r={r} />
      {SUN_RAYS.map((a) => (
        <line
          key={a}
          x1={cx}
          y1={cy - r * 1.55}
          x2={cx}
          y2={cy - r * 2.05}
          transform={`rotate(${a} ${cx} ${cy})`}
        />
      ))}
    </g>
  );
}

function Moon({ scale = 1, x = 0, y = 0 }: { scale?: number; x?: number; y?: number }) {
  return (
    <path
      className="wx-icon__moon"
      transform={`translate(${x} ${y}) scale(${scale})`}
      d="M25 19.5A10.5 10.5 0 0 1 12.5 7 10.5 10.5 0 1 0 25 19.5Z"
    />
  );
}

/** Astro parcialmente atrás da nuvem: a nuvem "recorta" o astro com uma máscara. */
function BehindCloud({ children, lift = 0 }: { children: ReactNode; lift?: number }) {
  const id = `wx-mask-${useId().replace(/:/g, '')}`;
  return (
    <>
      <mask id={id}>
        <rect width="32" height="32" fill="white" />
        <path
          d={CLOUD}
          transform={`translate(3 ${3 - lift})`}
          fill="black"
          stroke="black"
          strokeWidth="5"
        />
      </mask>
      <g mask={`url(#${id})`}>{children}</g>
      <path className="wx-icon__cloud" d={CLOUD} transform={`translate(3 ${3 - lift})`} />
    </>
  );
}

function Precipitation({ kind }: { kind: 'garoa' | 'chuva' | 'neve' | 'trovoada' }) {
  const xs = [11, 16, 21];
  return (
    <>
      <path className="wx-icon__cloud" d={CLOUD} transform="translate(0 -4)" />
      {kind === 'chuva' &&
        xs.map((x) => <line key={x} className="wx-icon__drop" x1={x} y1={22} x2={x - 2} y2={28} />)}
      {kind === 'garoa' &&
        xs.map((x) => (
          <line key={x} className="wx-icon__drop" x1={x} y1={22.5} x2={x - 1} y2={25.5} />
        ))}
      {kind === 'neve' &&
        xs.map((x, i) => (
          <circle key={x} className="wx-icon__flake" cx={x - 1} cy={i === 1 ? 27 : 25} r={1.3} />
        ))}
      {kind === 'trovoada' && (
        <path className="wx-icon__bolt" d="M17.5 19.5 13.5 25.5H17L15 30.5" />
      )}
    </>
  );
}

const BODIES: Record<WeatherIconKind, () => ReactNode> = {
  sol: () => <Sun cx={16} cy={16} r={5.6} />,
  lua: () => <Moon scale={1.05} x={-1} y={-1} />,
  'sol-nuvem': () => (
    <BehindCloud lift={1}>
      <Sun cx={12} cy={11} r={4.4} />
    </BehindCloud>
  ),
  'lua-nuvem': () => (
    <BehindCloud lift={1}>
      <Moon scale={0.75} x={-2} y={-3} />
    </BehindCloud>
  ),
  nuvem: () => <path className="wx-icon__cloud" d={CLOUD} transform="translate(0 -1)" />,
  nevoeiro: () => (
    <g className="wx-icon__fog">
      <line x1="7" y1="11" x2="25" y2="11" />
      <line x1="4" y1="16" x2="22" y2="16" />
      <line x1="9" y1="21" x2="28" y2="21" />
      <line x1="6" y1="26" x2="20" y2="26" />
    </g>
  ),
  garoa: () => <Precipitation kind="garoa" />,
  chuva: () => <Precipitation kind="chuva" />,
  neve: () => <Precipitation kind="neve" />,
  trovoada: () => <Precipitation kind="trovoada" />,
};

export function WeatherIcon({ kind, label }: { kind: WeatherIconKind; label?: string }) {
  return (
    <svg
      className="wx-icon"
      viewBox="0 0 32 32"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {BODIES[kind]()}
    </svg>
  );
}

/**
 * Lua na fase dada (0 nova … 0,5 cheia). No hemisfério sul o lado iluminado é o oposto
 * do norte: a crescente "aponta" para o outro lado.
 */
export function MoonPhaseIcon({ phase, southern }: { phase: number; southern: boolean }) {
  const r = 10;
  const k = Math.cos(2 * Math.PI * phase);
  const rx = Math.abs(k) * r;
  const waxing = phase < 0.5;
  const outer = waxing ? 1 : 0;
  const inner = waxing ? (k > 0 ? 0 : 1) : k > 0 ? 1 : 0;
  const lit = `M16 6A${r} ${r} 0 0 ${outer} 16 26A${rx} ${r} 0 0 ${inner} 16 6Z`;
  return (
    <svg className="wx-moon" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r={r} className="wx-moon__disc" />
      <path
        d={lit}
        className="wx-moon__lit"
        transform={southern ? 'matrix(-1 0 0 1 32 0)' : undefined}
      />
    </svg>
  );
}
