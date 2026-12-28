// La ficha en dos columnas (D67) con el Design System: datos a la izquierda, historia a la derecha.
import {
  Breadcrumb,
  ButtonLink,
  EntityHeader,
  EntityLink,
  EventList,
  InlineList,
  Panel,
  Segmented,
} from '@ws/ui/components';
import { EntityColumns, PageShell, TopBar, WorldTitle } from '@ws/ui/layout';
import { useState } from 'react';
import { FactList, historyItems, Why } from './data/mautu';
import { POLITY, WORLD } from './data/world-real';
import css from './gallery.module.css';

export function EntityScreen() {
  const [when, setWhen] = useState('date');
  return (
    <PageShell
      topBar={
        <TopBar
          title={<WorldTitle name={WORLD.title} details={WORLD.params} />}
          actions={
            <ButtonLink href="#/vivo" variant="quiet" icon="back">
              Volver al mapa
            </ButtonLink>
          }
        />
      }
    >
      <Breadcrumb
        label="Migas"
        links={[
          <a key="r" href="#/datos">
            Resumen
          </a>,
          <a key="e" href="#/datos">
            Estados
          </a>,
        ]}
        current={POLITY.name}
      />
      <div className={css['pageHead']}>
        <EntityHeader
          size="page"
          kind={POLITY.kind}
          name={POLITY.name}
          status={POLITY.status}
          asOf={WORLD.year}
          emblemSeed={POLITY.colorSeed}
        />
        <Segmented
          label="Momento de los datos"
          value={when}
          onChange={setWhen}
          options={[
            { value: 'date', label: 'A la fecha' },
            { value: 'end', label: 'Al final' },
          ]}
        />
      </div>
      <EntityColumns
        data={
          <>
            <Panel title="Datos">
              <FactList facts={POLITY.facts} />
            </Panel>
            <Panel title="¿Por qué?">
              <div className={css['stackWide']}>
                {POLITY.why.stats.map((s) => (
                  <Why key={s.label} stat={s} />
                ))}
              </div>
            </Panel>
            <Panel title="Gobernantes">
              <InlineList>
                <span className={css['muted']}>{POLITY.rulersEarlier} anteriores</span>
                {POLITY.rulers.map((r) => (
                  <EntityLink key={r} href="#/ficha">
                    {r}
                  </EntityLink>
                ))}
              </InlineList>
            </Panel>
            <Panel title="Guerras">
              <InlineList>
                {POLITY.wars.map((w) => (
                  <span key={`${w.against}${w.year}`}>
                    <EntityLink href="#/ficha">{w.against}</EntityLink>{' '}
                    <span className={css['muted']}>{w.year}</span>
                  </span>
                ))}
              </InlineList>
            </Panel>
          </>
        }
        history={
          <Panel title="Historia">
            <EventList
              label={`Historia de ${POLITY.name}`}
              variant="history"
              causeLabel="por"
              items={historyItems(40)}
            />
          </Panel>
        }
      />
    </PageShell>
  );
}
