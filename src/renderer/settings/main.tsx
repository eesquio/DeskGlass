import { createRoot } from 'react-dom/client';

function App() {
  return <h1>DeskGlass {window.deskglass.version}</h1>;
}

createRoot(document.getElementById('root')!).render(<App />);
