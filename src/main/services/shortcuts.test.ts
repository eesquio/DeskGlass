import { describe, expect, it, vi } from 'vitest';
import type { ShortcutCopy } from '@widgets/shortcuts/main';
import { createShortcutActions } from './shortcuts';

/** O original foi apagado da área de trabalho; só resta a cópia. */
const LNK = 'C:\\Nao\\Existe.lnk';
const doc = {
  schemaVersion: 1,
  cards: {
    c1: {
      items: [
        { id: 'pasta', kind: 'path', target: 'C:\\Users\\Ana\\Documentos', label: '' },
        { id: 'sumiu', kind: 'path', target: 'C:\\Nao\\Existe', label: '' },
        { id: 'site', kind: 'url', target: 'https://exemplo.com/', label: '' },
        // Gravado por uma versão com bug ou editado à mão: nunca deve ser aberto.
        { id: 'copia', kind: 'path', target: LNK, label: '', copy: { ext: '.lnk', data: 'QQ==' } },
        { id: 'antigo', kind: 'path', target: 'C:\\Desktop\\Velho.lnk', label: '' },
        { id: 'ruim', kind: 'url', target: 'javascript:alert(1)', label: '' },
      ],
    },
  },
};

function setup() {
  const deps = {
    getDoc: () => doc,
    // Assíncrono: um caminho de rede fora do ar não pode travar o processo principal.
    exists: vi.fn(async (p: string) => !p.startsWith('C:\\Nao\\Existe')),
    openPath: vi.fn(async () => ''),
    openExternal: vi.fn(async () => {}),
    fileIcon: vi.fn(async (p: string) => `icone:${p}`),
    readCopy: vi.fn(async (): Promise<string | null> => 'AAAA'),
    writeCopy: vi.fn(async (c: ShortcutCopy) => `D:\\cache\\${c.data}${c.ext}`),
    mutate: vi.fn(),
  };
  return { deps, actions: createShortcutActions(deps) };
}

describe('ações dos atalhos', () => {
  it('abre a pasta e o site gravados', async () => {
    const { deps, actions } = setup();
    await expect(actions.open('c1', 'pasta')).resolves.toEqual({ ok: true });
    expect(deps.openPath).toHaveBeenCalledWith('C:\\Users\\Ana\\Documentos');
    await expect(actions.open('c1', 'site')).resolves.toEqual({ ok: true });
    expect(deps.openExternal).toHaveBeenCalledWith('https://exemplo.com/');
  });

  it('caminho que não existe, item ou card desconhecido → not-found sem abrir nada', async () => {
    const { deps, actions } = setup();
    await expect(actions.open('c1', 'sumiu')).resolves.toEqual({ ok: false, reason: 'not-found' });
    await expect(actions.open('c1', 'zzz')).resolves.toEqual({ ok: false, reason: 'not-found' });
    await expect(actions.open('c9', 'pasta')).resolves.toEqual({ ok: false, reason: 'not-found' });
    expect(deps.openPath).not.toHaveBeenCalled();
  });

  it('endereço inválido gravado nos dados nunca é entregue ao Windows', async () => {
    const { deps, actions } = setup();
    await expect(actions.open('c1', 'ruim')).resolves.toEqual({ ok: false, reason: 'failed' });
    expect(deps.openExternal).not.toHaveBeenCalled();
  });

  it('falha do Windows ao abrir vira failed', async () => {
    const { deps, actions } = setup();
    deps.openPath.mockResolvedValueOnce('Nenhum programa associado');
    await expect(actions.open('c1', 'pasta')).resolves.toEqual({ ok: false, reason: 'failed' });
  });

  it('ícone do Windows em cache; caminho inexistente ou relativo → null', async () => {
    const { deps, actions } = setup();
    await expect(actions.icon('C:\\Users\\Ana\\Documentos')).resolves.toBe(
      'icone:C:\\Users\\Ana\\Documentos',
    );
    await actions.icon('C:\\Users\\Ana\\Documentos');
    expect(deps.fileIcon).toHaveBeenCalledTimes(1);
    await expect(actions.icon('C:\\Nao\\Existe')).resolves.toBeNull();
    await expect(actions.icon('relativo')).resolves.toBeNull();
  });

  it('existe: diz quais caminhos sumiram, sem consultar caminhos relativos', async () => {
    const { deps, actions } = setup();
    await expect(
      actions.exists(['C:\\Users\\Ana\\Documentos', 'C:\\Nao\\Existe', 'relativo']),
    ).resolves.toEqual([true, false, false]);
    expect(deps.exists).toHaveBeenCalledTimes(2);
  });
});

describe('cópia própria dos atalhos', () => {
  it('o original sumiu: abre, existe e tem ícone pela cópia', async () => {
    const { deps, actions } = setup();
    await expect(actions.open('c1', 'copia')).resolves.toEqual({ ok: true });
    expect(deps.openPath).toHaveBeenCalledWith('D:\\cache\\QQ==.lnk');
    await expect(actions.exists([LNK])).resolves.toEqual([true]);
    await expect(actions.icon(LNK)).resolves.toBe('icone:D:\\cache\\QQ==.lnk');
  });

  it('adicionar guarda a cópia só de atalhos e diz o que ficou de fora', async () => {
    const { deps, actions } = setup();
    const result = await actions.add('c1', [
      { kind: 'path', target: 'C:\\Desktop\\Jogo.lnk' },
      { kind: 'path', target: 'C:\\foto.png' },
      { kind: 'path', target: 'C:\\Users\\Ana\\Documentos' },
      { kind: 'url', target: 'https://a.com/', label: 'A' },
    ]);
    expect(result).toEqual(['duplicate']);
    expect(deps.mutate.mock.calls.map(([, op]) => op)).toEqual([
      {
        ...{ type: 'add', kind: 'path', target: 'C:\\Desktop\\Jogo.lnk' },
        copy: { ext: '.lnk', data: 'AAAA' },
      },
      { type: 'add', kind: 'path', target: 'C:\\foto.png' },
      { type: 'add', kind: 'url', target: 'https://a.com/', label: 'A' },
    ]);
  });

  it('cópia ilegível: o atalho entra mesmo assim, apontando para o original', async () => {
    const { deps, actions } = setup();
    deps.readCopy.mockResolvedValueOnce(null);
    await actions.add('c1', [{ kind: 'path', target: 'C:\\Desktop\\Jogo.lnk' }]);
    expect(deps.mutate).toHaveBeenCalledWith('c1', {
      ...{ type: 'add', kind: 'path', target: 'C:\\Desktop\\Jogo.lnk' },
    });
  });

  it('ao abrir o app, completa os atalhos antigos que ainda existem', async () => {
    const { deps, actions } = setup();
    await actions.adoptCopies();
    expect(deps.mutate.mock.calls).toEqual([
      ['c1', { type: 'attach', id: 'antigo', copy: { ext: '.lnk', data: 'AAAA' } }],
    ]);
  });
});
