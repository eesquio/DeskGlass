import { definePerCardDomain } from '../data';
import {
  applyShoppingOp,
  describeShopping,
  emptyShopping,
  shoppingContentSchema,
  shoppingOpSchema,
} from './logic';

/** `data/shopping.json`: os itens de cada lista de compras. */
export const dataDomain = definePerCardDomain({
  id: 'shopping',
  version: 1,
  content: shoppingContentSchema,
  emptyContent: emptyShopping,
  op: shoppingOpSchema,
  apply: applyShoppingOp,
  describe: describeShopping,
});
