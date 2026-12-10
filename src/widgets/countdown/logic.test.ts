import { describe, expect, it } from 'vitest';
import {
  applyCountdownOp,
  countdownDisplay,
  eventDateLabel,
  type CountdownState,
  countdown,
  countdownOpSchema,
  describeCountdown,
  emptyCountdown,
  sortEvents,
  type CountdownEvent,
} from './logic';

const NY = 'America/New_York';
const SP = 'America/Sao_Paulo';
const HOUR = 3_600_000;
const utc = (s: string) => Date.parse(s);
const ev = (o: Partial<CountdownEvent>): CountdownEvent => ({
  id: 'e',
  name: 'Natal',
  date: '2026-12-24',
  time: '',
  yearly: false,
  ...o,
});

describe('countdown', () => {
  it('conta dias de calendário: o horário de verão não muda a contagem', () => {
    const now = utc('2026-03-07T17:00Z'); // 12:00 em Nova York; o relógio adianta em 8/3
    expect(countdown(ev({ date: '2026-03-09' }), now, NY)).toMatchObject({
      status: 'future',
      days: 2,
      remainingMs: null,
    });
    const timed = countdown(ev({ date: '2026-03-09', time: '12:00' }), now, NY);
    expect(timed).toMatchObject({ status: 'future', days: 2 });
    expect(timed.remainingMs).toBe(47 * HOUR);
  });

  it('evento hoje: "hoje", com ou sem hora, antes ou depois dela', () => {
    const now = utc('2026-12-24T15:00Z'); // 12:00 em São Paulo
    expect(countdown(ev({}), now, SP)).toMatchObject({ status: 'today', days: 0 });
    expect(countdown(ev({ time: '20:00' }), now, SP)).toMatchObject({
      status: 'today',
      remainingMs: 8 * HOUR,
    });
    expect(countdown(ev({ time: '09:00' }), now, SP)).toMatchObject({
      status: 'today',
      remainingMs: -3 * HOUR,
    });
  });

  it('já passou: dias desde o evento', () => {
    expect(countdown(ev({ date: '2026-12-20' }), utc('2026-12-24T15:00Z'), SP)).toMatchObject({
      status: 'past',
      days: 4,
    });
  });

  it('anual: próximo aniversário; 29/2 vira 28/2 nos anos comuns', () => {
    const now = utc('2026-12-24T15:00Z');
    expect(countdown(ev({ date: '1990-12-20', yearly: true }), now, SP)).toMatchObject({
      status: 'future',
      date: '2027-12-20',
      days: 361,
    });
    expect(countdown(ev({ date: '2000-02-29', yearly: true }), now, SP)).toMatchObject({
      date: '2027-02-28',
      days: 66,
    });
    expect(
      countdown(ev({ date: '2000-02-29', yearly: true }), utc('2027-03-01T15:00Z'), SP),
    ).toMatchObject({ date: '2028-02-29' });
    expect(countdown(ev({ date: '1990-12-24', yearly: true }), now, SP)).toMatchObject({
      status: 'today',
      date: '2026-12-24',
    });
    // Começa no futuro: a primeira ocorrência é a própria data.
    expect(countdown(ev({ date: '2027-05-01', yearly: true }), now, SP)).toMatchObject({
      date: '2027-05-01',
    });
  });
});

describe('eventos do card', () => {
  const ctx = (id: string) => ({ now: 0, newId: () => id });
  const add = (name: string, date: string, id: string, content = emptyCountdown()) =>
    applyCountdownOp(content, { type: 'add', name, date, time: '', yearly: false }, ctx(id));

  it('adiciona, edita e remove', () => {
    let c = add('  Viagem  ', '2027-01-10', 'a');
    expect(c.events).toEqual([
      { id: 'a', name: 'Viagem', date: '2027-01-10', time: '', yearly: false },
    ]);
    c = applyCountdownOp(
      c,
      {
        type: 'update',
        id: 'a',
        name: 'Viagem à praia',
        date: '2027-01-12',
        time: '08:30',
        yearly: false,
      },
      ctx('x'),
    );
    expect(c.events[0]).toMatchObject({ id: 'a', name: 'Viagem à praia', time: '08:30' });
    expect(applyCountdownOp(c, { type: 'remove', id: 'a' }, ctx('x')).events).toEqual([]);
  });

  it('valida nome, data e hora', () => {
    const op = (date: string, time = '', name = 'x') => ({
      type: 'add',
      name,
      date,
      time,
      yearly: false,
    });
    expect(countdownOpSchema.safeParse(op('2027-01-10', '08:30')).success).toBe(true);
    expect(countdownOpSchema.safeParse(op('2027-02-30')).success).toBe(false);
    expect(countdownOpSchema.safeParse(op('2027-01-10', '25:00')).success).toBe(false);
    expect(countdownOpSchema.safeParse(op('2027-01-10', '', ' ')).success).toBe(false);
  });

  it('ordem: hoje, depois os próximos, os que passaram no fim', () => {
    let c = add('Passou', '2026-12-01', 'p');
    c = add('Longe', '2027-06-01', 'l', c);
    c = add('Hoje', '2026-12-24', 'h', c);
    c = add('Perto', '2026-12-30', 'n', c);
    c = add('Passou ontem', '2026-12-23', 'o', c);
    const order = sortEvents(c, utc('2026-12-24T15:00Z'), SP).map((x) => x.event.name);
    expect(order).toEqual(['Hoje', 'Perto', 'Longe', 'Passou ontem', 'Passou']);
  });

  it('descreve o que será apagado com o card', () => {
    expect(describeCountdown(emptyCountdown())).toBeNull();
    expect(describeCountdown(add('A', '2027-01-01', 'a'))).toBe('1 evento');
    expect(describeCountdown(add('B', '2027-01-01', 'b', add('A', '2027-01-01', 'a')))).toBe(
      '2 eventos',
    );
  });
});

describe('textos do card', () => {
  const st = (o: Partial<CountdownState>): CountdownState => ({
    status: 'future',
    days: 12,
    date: '2027-01-05',
    remainingMs: null,
    ...o,
  });
  it('número grande e unidade', () => {
    expect(countdownDisplay(st({}), '')).toEqual({ value: '12', unit: 'dias' });
    expect(countdownDisplay(st({ days: 1 }), '')).toEqual({ value: '1', unit: 'dia' });
    expect(countdownDisplay(st({ days: 1, remainingMs: 5 * HOUR + 20 * 60_000 }), '08:00')).toEqual(
      { value: '5 h 20 min', unit: 'faltam' },
    );
    expect(countdownDisplay(st({ status: 'today', days: 0 }), '')).toEqual({
      value: 'Hoje',
      unit: '',
    });
    expect(
      countdownDisplay(st({ status: 'today', days: 0, remainingMs: 8 * HOUR }), '20:00'),
    ).toEqual({ value: '8 h', unit: 'hoje às 20:00' });
    expect(
      countdownDisplay(st({ status: 'today', days: 0, remainingMs: 44 * 60_000 + 1 }), '12:45'),
    ).toEqual({ value: '45 min', unit: 'hoje às 12:45' });
    expect(countdownDisplay(st({ status: 'today', days: 0, remainingMs: -HOUR }), '09:00')).toEqual(
      {
        value: 'Hoje',
        unit: 'às 09:00',
      },
    );
    expect(countdownDisplay(st({ status: 'past', days: 4 }), '')).toEqual({
      value: 'Já passou',
      unit: 'há 4 dias',
    });
    expect(countdownDisplay(st({ status: 'past', days: 1 }), '')).toEqual({
      value: 'Já passou',
      unit: 'ontem',
    });
  });

  it('data do evento, com ano só quando não é o atual', () => {
    expect(eventDateLabel('2026-12-24', '', 2026)).toBe('Qui 24/12');
    expect(eventDateLabel('2026-12-24', '20:00', 2026)).toBe('Qui 24/12, 20:00');
    expect(eventDateLabel('2027-01-05', '', 2026)).toBe('Ter 05/01/2027');
  });
});
