// Tabla real de estados del resumen de P1 (semilla 1, hasta 1895 d.C.), leída de `ui-es.json`.
import ui from './ui-es.json';

export interface PolityRow {
  readonly name: string;
  readonly founded: number;
  readonly ended: number | null;
  readonly provinces: number;
  readonly population: number;
}

const COLUMNS = 6;
const toNumber = (text: string) => Number(text.replaceAll('.', ''));
const toYear = (text: string): number | null => {
  const m = /^([\d.]+) (a|d)\.C\.$/.exec(text);
  return m ? toNumber(m[1] ?? '') * (m[2] === 'a' ? -1 : 1) : null;
};

function parse(): PolityRow[] {
  const cells = (ui.summary.split('Capital\n')[1] ?? '').split('\n').filter(Boolean);
  const rows: PolityRow[] = [];
  for (let i = 0; i + COLUMNS <= cells.length; i += COLUMNS) {
    const [name = '', founded = '', ended = '', provinces = '', population = ''] = cells.slice(i);
    const from = toYear(founded);
    if (from === null) break;
    rows.push({
      name,
      founded: from,
      ended: toYear(ended),
      provinces: toNumber(provinces),
      population: toNumber(population),
    });
  }
  return rows;
}

export const POLITY_ROWS: readonly PolityRow[] = parse();
