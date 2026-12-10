import { useState } from 'react';
import { AddField } from '@ui/AddField';
import { CardCheckbox } from '@ui/CardCheckbox';
import { useCardContext } from '@ui/CardContext';
import { ConfirmButton } from '@ui/ConfirmButton';
import { confirmDialog, mutateWidgetData, useWidgetData } from '@ui/data';
import { CloseIcon } from '@ui/icons';
import { InlineText } from '@ui/InlineText';
import type { PerCardDoc } from '../data';
import type { CardProps } from '../types';
import {
  MAX_NAME_LENGTH,
  MAX_QUANTITY_LENGTH,
  emptyShopping,
  splitItems,
  type ShoppingContent,
  type ShoppingItem,
  type ShoppingOp,
} from './logic';
import type { ShoppingConfig } from './manifest';
import '@ui/cardControls.css';
import './shopping.css';

const DOMAIN = 'shopping';
const EMPTY = emptyShopping();

const SAMPLE: ShoppingContent = {
  items: [
    { id: 'a', name: 'Leite', quantity: '2 L', bought: false },
    { id: 'b', name: 'Pão francês', quantity: '10', bought: false },
    { id: 'c', name: 'Café', quantity: '', bought: false },
    { id: 'd', name: 'Tomate', quantity: '1 kg', bought: false },
    { id: 'e', name: 'Arroz', quantity: '5 kg', bought: true },
  ],
};

type Send = (op: ShoppingOp) => void;

export function ShoppingCard({ config, layout }: CardProps<ShoppingConfig>) {
  const { cardId, preview } = useCardContext();
  const doc = useWidgetData<PerCardDoc<ShoppingContent>>(DOMAIN);
  const [quantity, setQuantity] = useState('');
  const saved = doc?.cards[cardId];
  const readOnly = preview;
  const content = readOnly && !saved?.items.length ? SAMPLE : (saved ?? EMPTY);
  if (!readOnly && doc === null) return <div className="shop" />;

  const send: Send = (op) => void mutateWidgetData(DOMAIN, { cardId, op });
  const { pending, bought } = splitItems(content);

  const clearBought = async () => {
    const count = bought.length;
    const ok = await confirmDialog({
      title: 'Limpar comprados',
      message: `Tirar da lista ${count === 1 ? 'o item comprado' : `os ${count} itens comprados`}?`,
      detail: 'Os itens marcados como comprados serão apagados. Esta ação não pode ser desfeita.',
      ok: 'Limpar',
    });
    if (ok) send({ type: 'clear-bought' });
  };

  return (
    <div className={`shop shop--${layout}`}>
      <header className="shop__head">
        <span className="shop__title">{config.title.trim() || 'Compras'}</span>
        <span className="shop__count">
          {pending.length === 0 && bought.length > 0
            ? 'Tudo comprado'
            : `${pending.length} ${pending.length === 1 ? 'item' : 'itens'}`}
        </span>
      </header>
      <div className="shop__scroll dg-scroll" data-interactive={readOnly ? undefined : true}>
        {content.items.length === 0 && (
          <p className="shop__empty">Lista vazia. Escreva abaixo o que falta comprar.</p>
        )}
        <ItemList items={pending} readOnly={readOnly} send={send} />
        {bought.length > 0 && (
          <>
            <div className="shop__bought-head">
              <span>Comprados ({bought.length})</span>
              {!readOnly && (
                <button
                  type="button"
                  className="shop__clear"
                  data-interactive
                  onClick={() => void clearBought()}
                >
                  Limpar comprados
                </button>
              )}
            </div>
            <ItemList items={bought} readOnly={readOnly} send={send} />
          </>
        )}
      </div>
      <AddField
        placeholder="Item"
        label="Adicionar item"
        maxLength={MAX_NAME_LENGTH}
        readOnly={readOnly}
        onAdd={(name) => {
          send({ type: 'add', name, quantity });
          setQuantity('');
        }}
        extra={
          <input
            className="dg-cinput shop__qty-input"
            data-interactive
            spellCheck={false}
            placeholder="Qtd"
            aria-label="Quantidade (opcional)"
            maxLength={MAX_QUANTITY_LENGTH}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        }
      />
    </div>
  );
}

function ItemList({
  items,
  readOnly,
  send,
}: {
  items: ShoppingItem[];
  readOnly: boolean;
  send: Send;
}) {
  if (items.length === 0) return null;
  return (
    <ul className="shop__list">
      {items.map((item) => (
        <li key={item.id} className={`shop__row${item.bought ? ' is-bought' : ''}`}>
          <CardCheckbox
            checked={item.bought}
            label={item.name}
            readOnly={readOnly}
            onChange={(checked) => send({ type: 'toggle', id: item.id, bought: checked })}
          />
          <InlineText
            className="shop__name"
            text={item.name}
            maxLength={MAX_NAME_LENGTH}
            readOnly={readOnly}
            label="Editar item"
            onSave={(name) => send({ type: 'edit', id: item.id, name })}
          />
          <InlineText
            className="shop__qty"
            text={item.quantity}
            maxLength={MAX_QUANTITY_LENGTH}
            readOnly={readOnly}
            label="Editar quantidade"
            placeholder="qtd"
            allowEmpty
            onSave={(quantity) => send({ type: 'edit', id: item.id, quantity })}
          />
          {!readOnly && (
            <ConfirmButton
              className="dg-cbtn shop__delete"
              label="Excluir item"
              onConfirm={() => send({ type: 'remove', id: item.id })}
            >
              <CloseIcon />
            </ConfirmButton>
          )}
        </li>
      ))}
    </ul>
  );
}
