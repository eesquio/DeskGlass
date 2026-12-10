import { describe, expect, it } from 'vitest';
import {
  MAX_NAME_LENGTH,
  MAX_QUANTITY_LENGTH,
  applyShoppingOp,
  describeShopping,
  emptyShopping,
  shoppingOpSchema,
  splitItems,
  type ShoppingContent,
  type ShoppingItem,
} from './logic';

let n = 0;
const ctx = { now: 0, newId: () => `id${++n}` };
const item = (id: string, name: string, bought = false, quantity = ''): ShoppingItem => ({
  id,
  name,
  quantity,
  bought,
});
const content = (...items: ShoppingItem[]): ShoppingContent => ({ items });
const names = (c: ShoppingContent) =>
  c.items.map((i) => `${i.bought ? '✓' : ''}${i.name}${i.quantity ? `(${i.quantity})` : ''}`);

describe('applyShoppingOp', () => {
  it('adicionar: nome e quantidade aparados, entra antes dos comprados; nome vazio ignorado', () => {
    n = 0;
    const start = content(item('a', 'Pão'), item('x', 'Arroz', true));
    const next = applyShoppingOp(start, { type: 'add', name: ' Leite ', quantity: ' 2 L ' }, ctx);
    expect(names(next)).toEqual(['Pão', 'Leite(2 L)', '✓Arroz']);
    expect(next.items[1]!.id).toBe('id1');
    expect(applyShoppingOp(start, { type: 'add', name: '  ', quantity: '3' }, ctx)).toBe(start);
  });

  it('item repetido (sem diferenciar maiúsculas e acentos) não duplica', () => {
    const start = content(item('a', 'Pão', false, '10'), item('x', 'Café', true, '1'));
    const same = applyShoppingOp(start, { type: 'add', name: 'pao', quantity: '' }, ctx);
    expect(same).toBe(start);
    const updated = applyShoppingOp(start, { type: 'add', name: 'PÃO', quantity: '12' }, ctx);
    expect(names(updated)).toEqual(['Pão(12)', '✓Café(1)']);
    // Já comprado: volta para a lista, no fim dos que faltam, mantendo a quantidade.
    const again = applyShoppingOp(start, { type: 'add', name: 'cafe', quantity: '' }, ctx);
    expect(names(again)).toEqual(['Pão(10)', 'Café(1)']);
  });

  it('editar nome e quantidade; nome vazio ignorado; quantidade pode ser apagada', () => {
    const start = content(item('a', 'Pão', false, '10'));
    expect(
      names(applyShoppingOp(start, { type: 'edit', id: 'a', name: 'Pão de forma' }, ctx)),
    ).toEqual(['Pão de forma(10)']);
    expect(names(applyShoppingOp(start, { type: 'edit', id: 'a', quantity: ' ' }, ctx))).toEqual([
      'Pão',
    ]);
    expect(applyShoppingOp(start, { type: 'edit', id: 'a', name: ' ' }, ctx)).toBe(start);
    expect(applyShoppingOp(start, { type: 'edit', id: 'a', quantity: '10' }, ctx)).toBe(start);
  });

  it('marcar leva ao topo dos comprados; desmarcar volta ao fim dos que faltam', () => {
    const start = content(item('a', 'Pão'), item('b', 'Leite'), item('x', 'Arroz', true));
    const bought = applyShoppingOp(start, { type: 'toggle', id: 'a', bought: true }, ctx);
    expect(names(bought)).toEqual(['Leite', '✓Pão', '✓Arroz']);
    const back = applyShoppingOp(bought, { type: 'toggle', id: 'x', bought: false }, ctx);
    expect(names(back)).toEqual(['Leite', 'Arroz', '✓Pão']);
  });

  it('excluir um item e limpar só os comprados', () => {
    const start = content(item('a', 'Pão'), item('x', 'Arroz', true), item('y', 'Café', true));
    expect(names(applyShoppingOp(start, { type: 'remove', id: 'a' }, ctx))).toEqual([
      '✓Arroz',
      '✓Café',
    ]);
    const cleared = applyShoppingOp(start, { type: 'clear-bought' }, ctx);
    expect(names(cleared)).toEqual(['Pão']);
    expect(applyShoppingOp(cleared, { type: 'clear-bought' }, ctx)).toBe(cleared);
  });
});

describe('shoppingOpSchema / splitItems / describeShopping', () => {
  it('limites de tamanho', () => {
    const add = (name: string, quantity: string) => ({ type: 'add', name, quantity });
    expect(shoppingOpSchema.safeParse(add('x'.repeat(MAX_NAME_LENGTH), '')).success).toBe(true);
    expect(shoppingOpSchema.safeParse(add('x'.repeat(MAX_NAME_LENGTH + 1), '')).success).toBe(
      false,
    );
    expect(
      shoppingOpSchema.safeParse(add('Pão', 'x'.repeat(MAX_QUANTITY_LENGTH + 1))).success,
    ).toBe(false);
  });

  it('separa o que falta do que já foi comprado', () => {
    const { pending, bought } = splitItems(content(item('a', 'Pão'), item('x', 'Arroz', true)));
    expect(pending.map((i) => i.id)).toEqual(['a']);
    expect(bought.map((i) => i.id)).toEqual(['x']);
  });

  it('descrição para a confirmação de remover o card', () => {
    expect(describeShopping(emptyShopping())).toBeNull();
    expect(describeShopping(content(item('a', 'Pão')))).toBe('1 item da lista de compras');
    expect(describeShopping(content(item('a', 'Pão'), item('b', 'Leite', true)))).toBe(
      '2 itens da lista de compras',
    );
  });
});
