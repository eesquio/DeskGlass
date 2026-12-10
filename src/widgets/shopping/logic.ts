import { z } from 'zod';
import type { DataContext } from '../data';

export const MAX_NAME_LENGTH = 100;
export const MAX_QUANTITY_LENGTH = 20;
/** Limite generoso, só para um arquivo corrompido não travar o card. */
export const MAX_ITEMS = 500;

const itemId = z.string().min(1).max(64);
const itemName = z.string().max(MAX_NAME_LENGTH);
/** Texto livre: "2", "1 kg", "3 pacotes". Vazio = sem quantidade. */
const itemQuantity = z.string().max(MAX_QUANTITY_LENGTH);

export const shoppingItemSchema = z.object({
  id: itemId,
  name: itemName,
  quantity: itemQuantity,
  bought: z.boolean(),
});
export type ShoppingItem = z.infer<typeof shoppingItemSchema>;

/** Ordem canônica: o que falta (na ordem em que foi adicionado), depois os comprados. */
export const shoppingContentSchema = z.object({
  items: z.array(shoppingItemSchema).max(MAX_ITEMS),
});
export type ShoppingContent = z.infer<typeof shoppingContentSchema>;

export const shoppingOpSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('add'), name: itemName, quantity: itemQuantity }),
  z.object({
    type: z.literal('edit'),
    id: itemId,
    name: itemName.optional(),
    quantity: itemQuantity.optional(),
  }),
  z.object({ type: z.literal('toggle'), id: itemId, bought: z.boolean() }),
  z.object({ type: z.literal('remove'), id: itemId }),
  /** Apaga todos os comprados (a interface pede confirmação antes). */
  z.object({ type: z.literal('clear-bought') }),
]);
export type ShoppingOp = z.infer<typeof shoppingOpSchema>;

export function emptyShopping(): ShoppingContent {
  return { items: [] };
}

export function splitItems(content: ShoppingContent): {
  pending: ShoppingItem[];
  bought: ShoppingItem[];
} {
  return {
    pending: content.items.filter((i) => !i.bought),
    bought: content.items.filter((i) => i.bought),
  };
}

/** Compara nomes sem diferenciar maiúsculas, acentos e espaços extras. */
function sameName(a: string, b: string): boolean {
  const key = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLocaleLowerCase('pt-BR');
  return key(a) === key(b);
}

export function applyShoppingOp(
  content: ShoppingContent,
  op: ShoppingOp,
  ctx: DataContext,
): ShoppingContent {
  const { pending, bought } = splitItems(content);
  switch (op.type) {
    case 'add': {
      const name = op.name.trim();
      const quantity = op.quantity.trim();
      if (!name) return content;
      const existing = content.items.find((i) => sameName(i.name, name));
      if (existing) {
        const nextQuantity = quantity || existing.quantity;
        if (!existing.bought && nextQuantity === existing.quantity) return content;
        const revived = { ...existing, quantity: nextQuantity, bought: false };
        if (!existing.bought) {
          return { items: content.items.map((i) => (i.id === existing.id ? revived : i)) };
        }
        return { items: [...pending, revived, ...without(bought, existing.id)] };
      }
      if (content.items.length >= MAX_ITEMS) return content;
      const created: ShoppingItem = { id: ctx.newId(), name, quantity, bought: false };
      return { items: [...pending, created, ...bought] };
    }
    case 'edit': {
      const current = content.items.find((i) => i.id === op.id);
      if (!current) return content;
      const name = op.name === undefined ? current.name : op.name.trim() || current.name;
      const quantity = op.quantity === undefined ? current.quantity : op.quantity.trim();
      if (name === current.name && quantity === current.quantity) return content;
      return {
        items: content.items.map((i) => (i.id === op.id ? { ...i, name, quantity } : i)),
      };
    }
    case 'toggle': {
      const current = content.items.find((i) => i.id === op.id);
      if (!current || current.bought === op.bought) return content;
      const changed = { ...current, bought: op.bought };
      return op.bought
        ? { items: [...without(pending, op.id), changed, ...bought] }
        : { items: [...pending, changed, ...without(bought, op.id)] };
    }
    case 'remove':
      if (!content.items.some((i) => i.id === op.id)) return content;
      return { items: without(content.items, op.id) };
    case 'clear-bought':
      if (bought.length === 0) return content;
      return { items: pending };
  }
}

function without(items: readonly ShoppingItem[], id: string): ShoppingItem[] {
  return items.filter((i) => i.id !== id);
}

export function describeShopping(content: ShoppingContent): string | null {
  const count = content.items.length;
  if (count === 0) return null;
  return `${count} ${count === 1 ? 'item' : 'itens'} da lista de compras`;
}
