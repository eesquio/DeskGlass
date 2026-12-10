import type { DataDomain } from '../data';
import {
  AGENDA_VERSION,
  agendaDocSchema,
  agendaOpSchema,
  applyAgendaOp,
  emptyAgenda,
  type AgendaDoc,
  type AgendaOp,
} from './logic';

/**
 * `data/agenda.json`: compromissos do app todo (os mesmos em todos os cards de Agenda).
 * Remover um card não apaga compromissos.
 */
export const dataDomain: DataDomain<AgendaDoc, AgendaOp> = {
  id: 'agenda',
  version: AGENDA_VERSION,
  schema: agendaDocSchema,
  opSchema: agendaOpSchema,
  defaults: emptyAgenda,
  migrations: [{ from: 0, migrate: () => ({ appointments: [] }) }],
  apply: applyAgendaOp,
};
