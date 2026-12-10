import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

// Spike da Tarefa 4: abre cards de teste em janelas filhas e desenha neles a partir daqui.
const count = Number(new URLSearchParams(location.search).get('spike') ?? '0');

function SpikeCard({ index, win }: { index: number; win: Window }) {
  const [now, setNow] = useState(() => new Date());
  const [clicks, setClicks] = useState(0);
  useEffect(() => window.deskglass.cardReady(`spike-${index}`), [index]);
  useEffect(() => {
    const id = win.setInterval(() => setNow(new Date()), 1000);
    return () => win.clearInterval(id);
  }, [win]);
  return (
    <div
      onClick={() => setClicks((c) => c + 1)}
      style={{
        boxSizing: 'border-box',
        height: '100vh',
        borderRadius: 18,
        padding: 18,
        background: 'rgba(30, 40, 80, 0.45)',
        border: '1px solid rgba(255,255,255,0.35)',
        color: 'white',
        fontFamily: 'Segoe UI Variable, Segoe UI, sans-serif',
        userSelect: 'none',
      }}
    >
      <div style={{ fontSize: 14, opacity: 0.8 }}>DeskGlass · card de teste {index}</div>
      <div style={{ fontSize: 44, fontWeight: 600 }}>{now.toLocaleTimeString('pt-BR')}</div>
      <div style={{ fontSize: 12, opacity: 0.8 }}>cliques: {clicks}</div>
    </div>
  );
}

function openCard(index: number): void {
  const child = window.open('about:blank', `card:spike-${index}`);
  if (!child) throw new Error('window.open bloqueado');
  child.document.title = `DeskGlass card spike-${index}`;
  const style = child.document.createElement('style');
  style.textContent = 'html,body{margin:0;background:transparent;overflow:hidden}';
  child.document.head.appendChild(style);
  const root = child.document.createElement('div');
  child.document.body.appendChild(root);
  createRoot(root).render(<SpikeCard index={index} win={child} />);
}

for (let i = 0; i < count; i++) openCard(i);
