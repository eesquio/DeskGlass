import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { AppSnapshot } from '@shared/ipc';

// Provisório (Tarefa 5): a janela de configurações completa vem na Tarefa 9.
const api = window.deskglass;

function App() {
  const [state, setState] = useState<AppSnapshot | null>(null);
  useEffect(() => {
    void api.invoke('state:get').then(setState);
    return api.on('state:changed', setState);
  }, []);
  if (!state) return null;
  return (
    <main style={{ fontFamily: 'Segoe UI', color: '#eee', padding: 24 }}>
      <h1>DeskGlass {state.version}</h1>
      <p>{state.cards.length} cards</p>
      <button onClick={() => void api.invoke('cards:add', 'clock')}>Adicionar Hora</button>{' '}
      <button onClick={() => void api.invoke('ui:set-edit-mode', !state.editMode)}>
        {state.editMode ? 'Sair do modo de edição' : 'Modo de edição'}
      </button>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
