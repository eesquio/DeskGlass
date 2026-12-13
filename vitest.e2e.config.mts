import { mergeConfig } from 'vitest/config';
import base from './vitest.config.mts';

// Testes de ponta a ponta: abrem o app compilado (`npm run test:e2e` compila antes). Um arquivo por
// vez, porque cada um abre janelas de verdade na área de trabalho.
const config = mergeConfig(base, {
  test: { testTimeout: 60_000, hookTimeout: 60_000, fileParallelism: false },
});
config.test.include = ['e2e/**/*.test.ts'];
export default config;
