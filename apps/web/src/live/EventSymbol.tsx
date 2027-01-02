// Símbolo de un evento en las listas: acompaña a la frase, no la reemplaza.
import type { events } from '@ws/core';
import { Icon, type IconName, MapSymbol, SETTLEMENT_SYMBOLS } from '@ws/ui/icons';

const SIZE_PX = 14;

const ICON: Readonly<Record<string, IconName>> = {
  'sea.flooded': 'flood',
  'sea.isolated': 'flood',
  'territory.changed': 'layers',
  'subsistence.shifted': 'innovation',
  'famine.started': 'famine',
  'famine.ended': 'famine',
  'innovation.invented': 'innovation',
  'polity.formed': 'founded',
  'polity.absorbed': 'layers',
  'person.died': 'death',
  'ruler.succeeded': 'ruler',
  'war.declared': 'war',
  'war.ended': 'peace',
  'treaty.signed': 'peace',
};

export function EventSymbol({ event }: { readonly event: events.GameEvent }) {
  if (event.type === 'battle.fought') return <MapSymbol name="battle" size={SIZE_PX} />;
  if (event.type === 'polity.collapsed' || event.type === 'settlement.abandoned')
    return <MapSymbol name="ruin" size={SIZE_PX} />;
  if (event.type.startsWith('settlement.')) {
    const level = Number((event.data as Readonly<Record<string, unknown>>)['to'] ?? 0);
    return <MapSymbol name={SETTLEMENT_SYMBOLS[level] ?? 'village'} size={SIZE_PX} />;
  }
  return <Icon name={ICON[event.type] ?? 'layers'} size={SIZE_PX} />;
}
