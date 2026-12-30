// Guardia del Design System (P2.11): los colores de la app salen de los tokens de `@ws/ui`. Un
// literal acá es un color que la dirección aprobada no conoce.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = import.meta.dirname;
const LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/gi;

const sources = readdirSync(ROOT, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.(tsx?|css)$/.test(f.name) && !/\.test\.tsx?$/.test(f.name))
  .map((f) => join(f.parentPath, f.name));

/** Sin comentarios: pueden nombrar un color al explicar algo. */
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '');

describe('colores de la app', () => {
  it('ninguno escrito a mano: todos son tokens', () => {
    expect(sources.length).toBeGreaterThan(40);
    const found = sources.flatMap((path) =>
      [...code(readFileSync(path, 'utf8')).matchAll(LITERAL)].map(
        (m) => `${relative(ROOT, path)}: ${m[0]}`,
      ),
    );
    expect(found).toEqual([]);
  });

  it('el detector encuentra lo que busca', () => {
    expect('color: #fff; background: rgb(0 0 0 / 0.5)'.match(LITERAL)).toHaveLength(2);
    expect('var(--color-ink) #/ficha'.match(LITERAL)).toBeNull();
  });
});
