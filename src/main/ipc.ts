import { ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import { z } from 'zod';
import { cardPatchSchema } from '@shared/cards';
import { appearanceStyleSchema, themeNameSchema } from '@shared/appearance';
import { settingsSchema } from '@shared/config';
import { placeQuerySchema } from '@shared/places';
import type { InvokeChannels, SendChannels } from '@shared/ipc';
import { settingsPageNames } from '@shared/settingsPages';

const cardId = z.string().min(1).max(100);

const audioChange = z
  .object({ volume: z.number().min(0).max(1).optional(), muted: z.boolean().optional() })
  .strict();

/** Validação dos argumentos de cada canal (tudo que vem do renderer é tratado como não confiável). */
const invokeSchemas: { [K in keyof InvokeChannels]: z.ZodType<InvokeChannels[K]['args']> } = {
  'state:get': z.tuple([]),
  'cards:add': z.tuple([z.string().min(1).max(100)]),
  'cards:update': z.tuple([cardId, cardPatchSchema]) as z.ZodType<
    InvokeChannels['cards:update']['args']
  >,
  'cards:remove': z.tuple([cardId]),
  'settings:update': z.tuple([settingsSchema.partial().strict()]) as z.ZodType<
    InvokeChannels['settings:update']['args']
  >,
  'themes:save': z.tuple([themeNameSchema, appearanceStyleSchema]),
  'themes:rename': z.tuple([cardId, themeNameSchema]),
  'themes:remove': z.tuple([cardId]),
  'themes:apply-all': z.tuple([cardId]),
  'places:search': z.tuple([placeQuerySchema]),
  'weather:get': z.tuple([]),
  'system:get': z.tuple([]),
  'hardware:get': z.tuple([]),
  'audio:get': z.tuple([]),
  'audio:set-master': z.tuple([audioChange]),
  'audio:set-app': z.tuple([z.string().min(1).max(2048), audioChange]),
  'audio:set-device': z.tuple([z.string().min(1).max(300)]),
  'radios:get': z.tuple([]),
  'radios:set': z.tuple([z.enum(['wifi', 'bluetooth']), z.boolean()]),
  'windows:open-settings': z.tuple([z.enum(settingsPageNames)]),
  'data:get': z.tuple([z.string().min(1).max(40)]),
  // A operação é validada pelo schema do próprio domínio (WidgetDataService).
  'data:mutate': z.tuple([z.string().min(1).max(40), z.unknown()]),
  'clipboard:write-text': z.tuple([z.string().max(1_000_000)]),
  'clipboard:read-text': z.tuple([]),
  'shortcuts:add': z.tuple([
    cardId,
    z
      .array(
        z.object({
          kind: z.enum(['path', 'url']),
          target: z.string().max(2048),
          label: z.string().max(60).optional(),
        }),
      )
      .max(200),
  ]),
  'shortcuts:open': z.tuple([cardId, z.string().min(1).max(64)]),
  'shortcuts:icon': z.tuple([z.string().min(1).max(2048)]),
  'shortcuts:exists': z.tuple([z.array(z.string().max(2048)).max(60)]),
  'shortcuts:pick': z.tuple([z.enum(['file', 'folder'])]),
  'ui:confirm': z.tuple([
    z.object({
      title: z.string().max(80),
      message: z.string().max(300),
      detail: z.string().max(600),
      ok: z.string().min(1).max(30),
    }),
  ]),
  'ui:set-edit-mode': z.tuple([z.boolean()]),
  'ui:open-settings': z.union([z.tuple([]), z.tuple([cardId])]) as z.ZodType<
    InvokeChannels['ui:open-settings']['args']
  >,
  'app:open-data-folder': z.tuple([]),
  'backup:export': z.tuple([z.boolean()]),
  'backup:import': z.tuple([]),
};

const sendSchemas: { [K in keyof SendChannels]: z.ZodType<SendChannels[K]> } = {
  'card:ready': z.tuple([cardId]),
  'card:interactive': z.tuple([cardId, z.boolean()]),
  'card:drop-probe': z.tuple([cardId]),
  'card:resize': z.tuple([
    cardId,
    z.enum(['start', 'move', 'end']),
    z.number().finite(),
    z.number().finite(),
  ]),
};

export type InvokeHandlers = {
  [K in keyof InvokeChannels]: (
    event: IpcMainInvokeEvent,
    ...args: InvokeChannels[K]['args']
  ) => InvokeChannels[K]['result'] | Promise<InvokeChannels[K]['result']>;
};

export type SendHandlers = {
  [K in keyof SendChannels]: (event: IpcMainEvent, ...args: SendChannels[K]) => void;
};

/**
 * Registra os handlers. `isTrusted` confere se o remetente é uma janela do próprio app.
 */
export function registerIpc(
  invoke: InvokeHandlers,
  send: SendHandlers,
  isTrusted: (event: IpcMainEvent | IpcMainInvokeEvent) => boolean,
): void {
  for (const channel of Object.keys(invokeSchemas) as (keyof InvokeChannels)[]) {
    ipcMain.handle(channel, (event, ...raw: unknown[]) => {
      if (!isTrusted(event)) throw new Error('Remetente IPC não autorizado');
      const args = invokeSchemas[channel].parse(raw);
      const handler = invoke[channel] as (e: IpcMainInvokeEvent, ...a: unknown[]) => unknown;
      return handler(event, ...(args as unknown[]));
    });
  }
  for (const channel of Object.keys(sendSchemas) as (keyof SendChannels)[]) {
    ipcMain.on(channel, (event, ...raw: unknown[]) => {
      if (!isTrusted(event)) return;
      const parsed = sendSchemas[channel].safeParse(raw);
      if (!parsed.success) return;
      const handler = send[channel] as (e: IpcMainEvent, ...a: unknown[]) => void;
      handler(event, ...(parsed.data as unknown[]));
    });
  }
}
