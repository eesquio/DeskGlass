import { z } from 'zod';

// Importado antes de tudo nas duas páginas. Sem isto o zod testa `new Function` ao carregar, o que
// a política de segurança das páginas bloqueia (e registra como erro no console).
z.config({ jitless: true });
