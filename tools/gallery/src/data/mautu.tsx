// Contenido real de Mautu (semilla 1, 1000 d.C.) armado con los componentes: lo comparten las
// historias sueltas y las dos pantallas completas.
import {
  Breakdown,
  type BreakdownTerm,
  EntityLink,
  type EventItem,
  Fact,
  Facts,
} from '@ws/ui/components';
import { Icon, MapSymbol } from '@ws/ui/icons';
import type { ReactNode } from 'react';
import { type Fact as FactData, POLITY, TICKER, type TickerLine, type WhyStat } from './world-real';

const HERE = '#/ficha';
const number = (text: string) =>
  Number(text.replace(' %', '').replaceAll('.', '').replace(',', '.'));

export function FactList({ facts }: { readonly facts: readonly FactData[] }) {
  return (
    <Facts>
      {facts.map((f) => (
        <Fact key={f.label} label={f.label} note={f.note}>
          {f.link ? <EntityLink href={HERE}>{f.value}</EntityLink> : f.value}
        </Fact>
      ))}
    </Facts>
  );
}

export function Why({ stat, level = 3 }: { readonly stat: WhyStat; readonly level?: 3 | 4 }) {
  return (
    <Breakdown
      label={stat.label}
      value={stat.value}
      unit={stat.unit}
      level={level}
      base={{ label: 'base', amount: number(stat.base), text: stat.base }}
      terms={stat.terms.map((t): BreakdownTerm => ({
        key: t.source,
        source: t.source,
        op: t.op === '×' ? 'mul' : 'add',
        amount: number(t.value),
        text: `${t.op} ${t.value}`,
      }))}
    />
  );
}

const SYMBOL: Record<TickerLine['kind'], ReactNode> = {
  ruler: <Icon name="ruler" size={14} />,
  death: <Icon name="death" size={14} />,
  famine: <Icon name="famine" size={14} />,
  war: <Icon name="war" size={14} />,
  peace: <Icon name="peace" size={14} />,
  battle: <MapSymbol name="battle" size={14} />,
};

export const tickerItems = (onSelect: (text: string) => void): EventItem[] =>
  TICKER.map((e, i) => ({
    key: String(i),
    year: e.year,
    symbol: SYMBOL[e.kind],
    text: e.text,
    onSelect: () => {
      onSelect(e.text);
    },
  }));

const historySymbol = (text: string): ReactNode => {
  if (text.includes('gobierna')) return SYMBOL.ruler;
  if (text.startsWith('Muere')) return SYMBOL.death;
  if (text.startsWith('Batalla')) return SYMBOL.battle;
  if (text.includes('declara la guerra')) return SYMBOL.war;
  if (/^(Paz|Termina la guerra)/.test(text)) return SYMBOL.peace;
  if (text.includes(' pasa de ')) return <Icon name="layers" size={14} />;
  return <Icon name="founded" size={14} />;
};

export const historyItems = (limit: number): EventItem[] =>
  POLITY.events.slice(0, limit).map((e, i) => ({
    key: String(i),
    year: e.year,
    symbol: historySymbol(e.text),
    text: e.text,
    ...(e.cause && { cause: e.cause }),
  }));
