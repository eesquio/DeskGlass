import { describe, expect, it } from 'vitest';
import {
  MAX_SHORTCUTS,
  addProblem,
  applyShortcutsOp,
  copyableExtension,
  describeShortcuts,
  displayLabel,
  emptyShortcuts,
  isAbsolutePath,
  normalizeUrl,
  shortcutsOpSchema,
  type ShortcutsContent,
  type ShortcutsOp,
} from './logic';

let seq = 0;
const ctx = { now: 1, newId: () => `s${++seq}` };
const run = (ops: ShortcutsOp[], content: ShortcutsContent = emptyShortcuts()) =>
  ops.reduce((c, op) => applyShortcutsOp(c, op, ctx), content);
const targets = (c: ShortcutsContent) => c.items.map((i) => i.target);

describe('normalizeUrl', () => {
  it('completa o https e aceita só http e https', () => {
    expect(normalizeUrl('exemplo.com')).toBe('https://exemplo.com/');
    expect(normalizeUrl('  https://www.gov.br/receita  ')).toBe('https://www.gov.br/receita');
    expect(normalizeUrl('http://localhost:3000')).toBe('http://localhost:3000/');
  });

  it('recusa esquemas perigosos e texto que não é endereço', () => {
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('file:///C:/Windows')).toBeNull();
    expect(normalizeUrl('ms-settings:network')).toBeNull();
    expect(normalizeUrl('lista de compras')).toBeNull();
    expect(normalizeUrl('palavra')).toBeNull();
    expect(normalizeUrl('')).toBeNull();
  });
});

describe('caminhos e nomes', () => {
  it('caminho absoluto do Windows (letra ou rede)', () => {
    expect(isAbsolutePath('C:\\Users\\Ana\\Documentos')).toBe(true);
    expect(isAbsolutePath('D:\\')).toBe(true);
    expect(isAbsolutePath('\\\\servidor\\pasta')).toBe(true);
    expect(isAbsolutePath('relativo\\x')).toBe(false);
    expect(isAbsolutePath('C:sem-barra')).toBe(false);
  });

  it('nome padrão de cada tipo', () => {
    const item = (target: string, kind: 'path' | 'url' = 'path') => ({
      id: 'x',
      kind,
      target,
      label: '',
    });
    expect(displayLabel(item('C:\\Program Files\\Mozilla Firefox\\firefox.exe'))).toBe('firefox');
    expect(displayLabel(item('C:\\Users\\Ana\\Desktop\\Spotify.lnk'))).toBe('Spotify');
    expect(displayLabel(item('C:\\Users\\Ana\\Documentos\\relatório.pdf'))).toBe('relatório.pdf');
    expect(displayLabel(item('C:\\Users\\Ana\\Documentos\\'))).toBe('Documentos');
    expect(displayLabel(item('D:\\'))).toBe('Unidade (D:)');
    expect(displayLabel(item('https://www.youtube.com/feed', 'url'))).toBe('youtube.com');
    expect(displayLabel({ ...item('D:\\'), label: 'Backup' })).toBe('Backup');
  });
});

describe('redutor', () => {
  it('adicionar caminho e site; repetido não duplica; inválido é ignorado', () => {
    const c = run([
      { type: 'add', kind: 'path', target: 'C:\\Users\\Ana\\Documentos' },
      { type: 'add', kind: 'url', target: 'exemplo.com' },
      { type: 'add', kind: 'url', target: 'https://exemplo.com/' },
      { type: 'add', kind: 'path', target: 'c:\\users\\ana\\documentos' },
      { type: 'add', kind: 'url', target: 'javascript:alert(1)' },
      { type: 'add', kind: 'path', target: 'relativo' },
    ]);
    expect(targets(c)).toEqual(['C:\\Users\\Ana\\Documentos', 'https://exemplo.com/']);
  });

  it('renomear (vazio volta ao nome padrão), mover e excluir', () => {
    let c = run(
      ['A', 'B', 'C'].map((l) => ({ type: 'add', kind: 'path', target: `C:\\${l}` }) as const),
    );
    const [a, b, cc] = c.items;
    c = applyShortcutsOp(c, { type: 'rename', id: a!.id, label: '  Pasta A  ' }, ctx);
    expect(c.items[0]!.label).toBe('Pasta A');
    c = applyShortcutsOp(c, { type: 'rename', id: a!.id, label: '   ' }, ctx);
    expect(displayLabel(c.items[0]!)).toBe('A');
    c = applyShortcutsOp(c, { type: 'move', id: cc!.id, to: 0 }, ctx);
    expect(targets(c)).toEqual(['C:\\C', 'C:\\A', 'C:\\B']);
    c = applyShortcutsOp(c, { type: 'remove', id: b!.id }, ctx);
    expect(targets(c)).toEqual(['C:\\C', 'C:\\A']);
    expect(applyShortcutsOp(c, { type: 'remove', id: 'zzz' }, ctx)).toBe(c);
    expect(applyShortcutsOp(c, { type: 'move', id: cc!.id, to: 0 }, ctx)).toBe(c);
  });

  it('limite de atalhos por card', () => {
    const many = Array.from({ length: MAX_SHORTCUTS + 3 }, (_, i) => ({
      type: 'add' as const,
      kind: 'path' as const,
      target: `C:\\item${i}`,
    }));
    expect(run(many).items).toHaveLength(MAX_SHORTCUTS);
  });

  it('descrição para o diálogo de remoção', () => {
    expect(describeShortcuts(emptyShortcuts())).toBeNull();
    expect(describeShortcuts(run([{ type: 'add', kind: 'url', target: 'a.com' }]))).toBe(
      '1 atalho',
    );
    expect(
      describeShortcuts(
        run([
          { type: 'add', kind: 'url', target: 'a.com' },
          { type: 'add', kind: 'url', target: 'b.com' },
        ]),
      ),
    ).toBe('2 atalhos');
  });
});

describe('addProblem', () => {
  const content = run([{ type: 'add', kind: 'path', target: 'C:\\Pasta' }]);

  it('diz por que um item não entra, e null quando entra', () => {
    expect(addProblem(content, 'path', 'C:\\Outra')).toBeNull();
    expect(addProblem(content, 'path', 'c:\\pasta')).toBe('duplicate');
    expect(addProblem(content, 'url', 'javascript:alert(1)')).toBe('invalid');
    const full = {
      items: Array.from({ length: MAX_SHORTCUTS }, (_, i) => ({
        id: String(i),
        kind: 'path' as const,
        target: `C:\\${i}`,
        label: '',
      })),
    };
    expect(addProblem(full, 'path', 'C:\\nova')).toBe('full');
  });
});

describe('cópia própria do atalho', () => {
  const copy = { ext: '.lnk' as const, data: 'AAAA' };
  const lnk = 'C:\\Users\\Ana\\Desktop\\Jogo.lnk';

  it('entra junto com o item e aparece com o nome do original', () => {
    const { items } = run([{ type: 'add', kind: 'path', target: lnk, copy }]);
    expect(items[0]).toMatchObject({ target: lnk, copy });
    expect(displayLabel(items[0]!)).toBe('Jogo');
  });

  it('attach completa um item antigo, uma vez só', () => {
    const before = run([{ type: 'add', kind: 'path', target: lnk }]);
    const id = before.items[0]!.id;
    const ctx = { now: 0, newId: () => 'x' };
    const after = applyShortcutsOp(before, { type: 'attach', id, copy }, ctx);
    expect(after.items[0]!.copy).toEqual(copy);
    const again = { ext: '.lnk' as const, data: 'BBBB' };
    expect(applyShortcutsOp(after, { type: 'attach', id, copy: again }, ctx)).toBe(after);
  });

  it('só atalhos têm cópia; arquivos comuns não', () => {
    expect(copyableExtension(lnk)).toBe('.lnk');
    expect(copyableExtension('C:\\x\\Steam.URL')).toBe('.url');
    expect(copyableExtension('C:\\x\\foto.png')).toBeNull();
    expect(copyableExtension('C:\\pasta.lnk\\a')).toBeNull();
  });

  it('a cópia inválida ou grande demais é recusada pelo formato', () => {
    const add = { type: 'add', kind: 'path', target: lnk };
    expect(shortcutsOpSchema.safeParse({ ...add, copy }).success).toBe(true);
    for (const bad of [
      { ext: '.exe', data: 'AAAA' },
      { ext: '.lnk', data: '../../x' },
      { ext: '.lnk', data: 'A'.repeat(100_000) },
    ]) {
      expect(shortcutsOpSchema.safeParse({ ...add, copy: bad }).success).toBe(false);
    }
  });
});
