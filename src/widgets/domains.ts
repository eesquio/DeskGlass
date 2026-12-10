import type { DataDomain } from './data';

// Descobre os domínios de dados: cada widget com `dataDomain` em main.ts entra sozinho.
const modules = import.meta.glob<{ dataDomain?: DataDomain }>('./*/main.ts', { eager: true });

export const dataDomains: readonly DataDomain[] = Object.values(modules)
  .map((m) => m.dataDomain)
  .filter((d): d is DataDomain => d !== undefined);
