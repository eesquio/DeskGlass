import { useState } from 'react';
import type { BackupProblem, BackupResult } from '@shared/backup';
import { Toggle } from '@ui/controls';

const api = window.deskglass;

const PROBLEMS: Record<BackupProblem, string> = {
  'not-backup': 'Este arquivo não é um backup do DeskGlass.',
  damaged: 'O arquivo está danificado ou incompleto. Nada foi alterado.',
  newer:
    'Este backup foi feito por uma versão mais nova do DeskGlass. Atualize o app e tente de novo.',
  'too-big': 'O arquivo é grande demais para ser um backup do DeskGlass.',
  'read-only':
    'Os dados atuais são de uma versão mais nova do DeskGlass e estão protegidos. Atualize o app para importar.',
};

function describe(action: 'export' | 'import', result: BackupResult): string | null {
  switch (result.status) {
    case 'canceled':
      return null;
    case 'invalid':
      return PROBLEMS[result.reason];
    case 'failed':
      return action === 'export'
        ? 'Não foi possível salvar o arquivo. Confira o espaço em disco e a pasta escolhida.'
        : 'Não foi possível concluir a importação. Uma cópia do que existia fica em "backups", na pasta de dados.';
    case 'done':
      return action === 'export'
        ? `Backup salvo em ${result.path}`
        : `Backup importado. O que existia antes está em ${result.path}`;
  }
}

export function BackupSection({ readOnly }: { readOnly: boolean }) {
  const [includeClipboard, setIncludeClipboard] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const run = async (action: 'export' | 'import') => {
    setBusy(true);
    setMessage(null);
    let result: BackupResult;
    try {
      result =
        action === 'export'
          ? await api.invoke('backup:export', includeClipboard)
          : await api.invoke('backup:import');
    } catch {
      result = { status: 'failed' };
    }
    const text = describe(action, result);
    setMessage(text ? { text, ok: result.status === 'done' } : null);
    setBusy(false);
  };

  return (
    <>
      <p className="page__text">
        Um arquivo com todos os cards, temas, configurações, notas, tarefas, lembretes e atalhos,
        para guardar em outro lugar ou levar para outro PC. Ele não é criptografado: quem abrir o
        arquivo lê o que você escreveu.
      </p>
      <div className="options">
        <Toggle
          label="Incluir o histórico da área de transferência"
          hint="Pode conter senhas que você copiou."
          checked={includeClipboard}
          onChange={setIncludeClipboard}
        />
      </div>
      <div className="backup__actions">
        <button className="btn" disabled={busy} onClick={() => void run('export')}>
          Exportar…
        </button>
        <button className="btn" disabled={busy || readOnly} onClick={() => void run('import')}>
          Importar…
        </button>
      </div>
      {message && (
        <p className={`backup__message${message.ok ? '' : ' is-error'}`} role="status">
          {message.text}
        </p>
      )}
    </>
  );
}
