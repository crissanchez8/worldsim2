// Ficha a página completa (P1.6, wireframe 4; dos columnas desde P2.11, D67): datos a la izquierda,
// historia a la derecha. Se ve a la fecha de la reproducción o, con la corrida terminada, al final.
import { useParams } from '@tanstack/react-router';
import { Breadcrumb, EmptyState, Panel, Segmented } from '@ws/ui/components';
import { EntityColumns } from '@ws/ui/layout';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EntityScopeProvider } from '../entity/context';
import { EntityFactList, EntityHead, EntityHistory, PolityLists } from '../entity/EntityParts';
import { entityFacts } from '../entity/entity-facts';
import { HAS_WHY, WhyPanel } from '../entity/WhyPanel';
import { capitalize, entityName } from '../live/event-text';
import { WorldLink } from '../ui/links';
import { useUi } from '../ui/store';
import { ENTITY_KINDS, type EntityKind } from '../worker/sim-protocol';
import css from './world.module.css';
import { WorldPage } from './WorldPage';

function isKind(value: string): value is EntityKind {
  return (ENTITY_KINDS as readonly string[]).includes(value);
}

export function EntityScreen() {
  const { t, i18n } = useTranslation();
  const { kind, id: rawId } = useParams({ from: '/mundo/resumen/$kind/$id' });
  const registry = useUi((s) => s.session?.registry);
  const [when, setWhen] = useState<'date' | 'end' | null>(null);
  const id = Number(rawId);
  const entity = isKind(kind) && Number.isInteger(id) && id > 0 ? { kind, id } : null;
  const name = entity && registry ? capitalize(entityName(t, registry, entity), i18n.language) : '';
  return (
    <WorldPage title={name}>
      {(session, status) => {
        if (!entity) return <EmptyState title={t('ui.inspector.notYet')} />;
        // Lo que ya se vio entero no adelanta nada, aunque después se haya rebobinado (D49).
        const ended = session.seen >= session.endK;
        // Sin elección del usuario: a la fecha, salvo que ahí todavía no exista (el resumen lista todo
        // lo ya visto y la reproducción pudo volver atrás).
        const exists = (k: number) =>
          entityFacts(entity, { t, i18n, session, k, link: () => null }) !== null;
        const atEnd = ended && (when === null ? !exists(status.k) : when === 'end');
        const k = atEnd ? session.endK : status.k;
        return (
          <EntityScopeProvider value={{ session, k, density: 'page' }}>
            <Breadcrumb
              label={t('ui.breadcrumb')}
              links={[
                <WorldLink key="summary" path="/mundo/resumen">
                  {t('ui.world.summary')}
                </WorldLink>,
              ]}
              current={name}
            />
            <div className={css['pageHead']}>
              <EntityHead entity={entity} />
              <div className={css['when']}>
                {!ended && <p className={css['muted']}>{t('ui.inspector.finalOnlyWhenDone')}</p>}
                <Segmented
                  label={t('ui.inspector.show')}
                  value={atEnd ? 'end' : 'date'}
                  onChange={setWhen}
                  options={[
                    { value: 'date', label: t('ui.inspector.showAtDate') },
                    {
                      value: 'end',
                      label: t('ui.inspector.showFinal'),
                      disabled: !ended,
                    },
                  ]}
                />
              </div>
            </div>
            <EntityColumns
              data={
                <>
                  <Panel title={t('ui.inspector.data')}>
                    <EntityFactList entity={entity} />
                  </Panel>
                  {HAS_WHY.has(entity.kind) && exists(k) && (
                    <WhyPanel
                      key={`${entity.kind}:${entity.id}`}
                      entity={entity}
                      canContinue={status.canContinue}
                    />
                  )}
                  {entity.kind === 'polity' && <PolityLists polity={entity.id} />}
                </>
              }
              history={<EntityHistory entity={entity} />}
            />
          </EntityScopeProvider>
        );
      }}
    </WorldPage>
  );
}
