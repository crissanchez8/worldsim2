// Escribe `src/tokens.css` desde los tokens en TS (D61): `pnpm --filter @ws/ui tokens`.
import { writeFileSync } from 'node:fs';
import { tokensCss } from '../src/tokens/css';

const file = new URL('../src/tokens.css', import.meta.url);
writeFileSync(file, tokensCss());
console.log(`tokens.css actualizado (${tokensCss().split('\n').length} líneas)`);
