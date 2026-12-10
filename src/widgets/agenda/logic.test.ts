import { describe, expect, it } from 'vitest';
import {
  agendaOpSchema,
  applyAgendaOp,
  dayTitle,
  dayView,
  emptyAgenda,
  localProvider,
  shiftDate,
  splitByToday,
  timelineLanes,
  timelineRange,
  type Appointment,
  type AgendaDoc,
} from './logic';

const SP = 'America/Sao_Paulo';
const utc = (s: string) => Date.parse(s);
const ctx = (id: string) => ({ now: 0, newId: () => id });
const base = { title: 'X', date: '2026-12-10', start: '', end: '', location: '', notes: '' };
const add = (doc: AgendaDoc, id: string, o: Partial<typeof base>) =>
  applyAgendaOp(doc, { type: 'add', ...base, ...o }, ctx(id));

function sample(): AgendaDoc {
  let doc = emptyAgenda();
  doc = add(doc, 'tarde', { title: 'Dentista', start: '14:00', end: '15:00', location: 'Centro' });
  doc = add(doc, 'cedo', { title: 'Reunião', start: '09:00', end: '10:30' });
  doc = add(doc, 'feriado', { title: 'Plantão', start: '' });
  doc = add(doc, 'almoco', { title: 'Almoço', start: '12:00' });
  doc = add(doc, 'amanha', { title: 'Viagem', date: '2026-12-11', start: '07:00' });
  return doc;
}

describe('compromissos', () => {
  it('valida: fim exige início e vem depois dele; data existe', () => {
    const op = (o: Partial<typeof base>) => ({ type: 'add', ...base, ...o });
    expect(agendaOpSchema.safeParse(op({ start: '09:00', end: '10:00' })).success).toBe(true);
    expect(agendaOpSchema.safeParse(op({ start: '', end: '10:00' })).success).toBe(false);
    expect(agendaOpSchema.safeParse(op({ start: '10:00', end: '10:00' })).success).toBe(false);
    expect(agendaOpSchema.safeParse(op({ date: '2026-02-30' })).success).toBe(false);
    expect(agendaOpSchema.safeParse(op({ title: '  ' })).success).toBe(false);
  });

  it('adiciona como local, edita e remove', () => {
    let doc = add(emptyAgenda(), 'a', { title: '  Médico ', location: ' Clínica ' });
    expect(doc.appointments[0]).toMatchObject({
      id: 'a',
      source: 'local',
      title: 'Médico',
      location: 'Clínica',
    });
    doc = applyAgendaOp(doc, { type: 'update', id: 'a', ...base, title: 'Médico 2' }, ctx('z'));
    expect(doc.appointments[0]).toMatchObject({ id: 'a', title: 'Médico 2', source: 'local' });
    expect(applyAgendaOp(doc, { type: 'remove', id: 'a' }, ctx('z')).appointments).toEqual([]);
  });

  it('o provedor local entrega os compromissos do dia', () => {
    const provider = localProvider(sample());
    expect(provider).toMatchObject({ id: 'local', name: 'DeskGlass' });
    expect(provider.appointmentsOn('2026-12-11').map((a) => a.title)).toEqual(['Viagem']);
  });
});

describe('dayView', () => {
  const list = (doc: AgendaDoc, date: string) => localProvider(doc).appointmentsOn(date);

  it('dia inteiro primeiro, depois por horário; passou, em andamento e próximo', () => {
    // 09:30 em São Paulo
    const view = dayView(list(sample(), '2026-12-10'), '2026-12-10', utc('2026-12-10T12:30Z'), SP);
    expect(view.items.map((i) => `${i.appointment.title}:${i.status}`)).toEqual([
      'Plantão:allday',
      'Reunião:now',
      'Almoço:upcoming',
      'Dentista:upcoming',
    ]);
    expect(view.nextId).toBe('almoco');
  });

  it('sem fim conta como 1 h para "em andamento"', () => {
    const at = (hhmm: string) => utc(`2026-12-10T${hhmm}:00-03:00`);
    const status = (now: number) =>
      dayView(list(sample(), '2026-12-10'), '2026-12-10', now, SP).items.find(
        (i) => i.appointment.id === 'almoco',
      )?.status;
    expect(status(at('12:30'))).toBe('now');
    expect(status(at('13:00'))).toBe('past');
  });

  it('outro dia: tudo passou ou tudo está por vir', () => {
    const now = utc('2026-12-11T12:00Z');
    expect(
      dayView(list(sample(), '2026-12-10'), '2026-12-10', now, SP).items.every(
        (i) => i.status === 'past',
      ),
    ).toBe(true);
    const future = dayView(
      list(sample(), '2026-12-10'),
      '2026-12-10',
      utc('2026-12-09T12:00Z'),
      SP,
    );
    expect(future.items.map((i) => i.status)).toEqual([
      'allday',
      'upcoming',
      'upcoming',
      'upcoming',
    ]);
    expect(future.nextId).toBeNull();
  });
});

describe('navegação e linha do tempo', () => {
  it('título do dia', () => {
    const today = '2026-12-10';
    expect(dayTitle('2026-12-10', today)).toBe('Hoje');
    expect(dayTitle('2026-12-11', today)).toBe('Amanhã');
    expect(dayTitle('2026-12-09', today)).toBe('Ontem');
    expect(dayTitle('2026-12-14', today)).toBe('Seg 14/12');
    expect(dayTitle('2027-01-05', today)).toBe('Ter 05/01/2027');
  });

  it('avança e volta dias atravessando mês e ano', () => {
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('faixa de horas: 8 às 20, ampliada para caber os compromissos', () => {
    const appts = (times: [string, string][]) =>
      times.map(
        ([start, end], i) => ({ ...base, id: `${i}`, source: 'local', start, end }) as Appointment,
      );
    expect(timelineRange(appts([]))).toEqual({ startHour: 8, endHour: 20 });
    expect(
      timelineRange(
        appts([
          ['06:30', '07:00'],
          ['21:15', ''],
        ]),
      ),
    ).toEqual({
      startHour: 6,
      endHour: 23,
    });
  });

  it('painel: próximos em ordem, anteriores do mais recente para o mais antigo', () => {
    let doc = sample();
    doc = add(doc, 'velho', { title: 'Antigo', date: '2026-11-01' });
    doc = add(doc, 'menos', { title: 'Semana passada', date: '2026-12-03' });
    const { upcoming, past } = splitByToday(doc, '2026-12-10');
    expect(upcoming.map((a) => a.title)).toEqual([
      'Plantão',
      'Reunião',
      'Almoço',
      'Dentista',
      'Viagem',
    ]);
    expect(past.map((a) => a.title)).toEqual(['Semana passada', 'Antigo']);
  });
});

describe('timelineLanes', () => {
  const appt = (id: string, start: string, end: string) =>
    ({ ...base, id, source: 'local', start, end }) as Appointment;
  it('sobrepostos lado a lado; separados ocupam a largura toda', () => {
    const lanes = timelineLanes([
      appt('a', '09:00', '10:00'),
      appt('b', '09:30', '11:00'),
      appt('c', '10:00', '10:30'),
      appt('d', '14:00', ''),
    ]);
    expect(lanes.get('a')).toEqual({ lane: 0, lanes: 2 });
    expect(lanes.get('b')).toEqual({ lane: 1, lanes: 2 });
    expect(lanes.get('c')).toEqual({ lane: 0, lanes: 2 });
    expect(lanes.get('d')).toEqual({ lane: 0, lanes: 1 });
  });
});
