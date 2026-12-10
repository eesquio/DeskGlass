import { TextField } from '@ui/controls';
import type { ConfigPanelProps } from '../types';
import type { ShoppingConfig } from './manifest';

export function ShoppingConfigPanel({ config, onChange }: ConfigPanelProps<ShoppingConfig>) {
  return (
    <>
      <TextField
        label="Nome da lista"
        hint="Aparece no topo do card."
        value={config.title}
        maxLength={40}
        placeholder="Compras"
        onChange={(title) => onChange({ ...config, title })}
      />
      <p className="dg-panel-hint">
        No card: escreva o item e, se quiser, a quantidade (2, 1 kg, 3 pacotes). Um item repetido
        não duplica: a quantidade é atualizada. Clique duas vezes num item para editar. Os itens
        ficam em data\shopping.json.
      </p>
    </>
  );
}
