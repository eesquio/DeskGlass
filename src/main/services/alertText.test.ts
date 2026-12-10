import { describe, expect, it } from 'vitest';
import { notificationText } from './alertText';

const SP = 'America/Sao_Paulo';
const at = Date.parse('2026-12-10T11:00Z'); // 08:00 em São Paulo
const alert = { key: 'r@1', at, title: 'Remédio', body: 'Depois do café', sound: true };

describe('notificationText', () => {
  it('na hora: título e observação', () => {
    expect(notificationText(alert, 0, at, SP)).toEqual({
      title: 'Remédio',
      body: 'Depois do café',
    });
  });

  it('atrasado mais de um minuto: diz para quando era', () => {
    expect(notificationText(alert, 4.5 * 3_600_000, at + 4.5 * 3_600_000, SP)).toEqual({
      title: 'Remédio',
      body: 'Era para 08:00\nDepois do café',
    });
    expect(notificationText({ ...alert, body: '' }, 30_000, at + 30_000, SP).body).toBe('');
  });
});
