// Resumen (P1.6, wireframe 3, D57; con el Design System desde P2.11): hasta lo ya visto en la
// reproducción (al terminar, el panorama final). Cifras, tres gráficos y todo lo que existió.
import { Eras } from '@ws/content';
import { NO_LEVEL } from '@ws/history';
import { formatNumber, formatYear } from '@ws/i18n';
import { Chart, type ChartProps } from '@ws/ui/charts';
import {
  DataTable,
  EmptyState,
  Figure,
  FigureRow,
  Panel,
  type TableColumn,
  Tabs,
} from '@ws/ui/components';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PlainEntityLink } from '../entity/EntityLink';
import { formatAxisYear, formatCompact, formatPercent, formatPersons } from '../entity/format';
import type { LiveSession } from '../live/live-session';
import { peakOf, summarySeries } from '../summary/chart-data';
import {
  countLists,
  type EntityRowsResult,
  entityRows,
  type ListKind,
  LISTS,
} from '../summary/entity-rows';
import css from './world.module.css';
import { WorldPage } from './WorldPage';

/** Alto de la lista (px): entra debajo de los gráficos sin tapar la pantalla. */
const TABLE_HEIGHT_PX = 480;

export function SummaryScreen() {
  const { t } = useTranslation();
  return (
    <WorldPage title={t('ui.summary.title')}>
      {(session) => (
        <>
          <Head session={session} />
          {session.seen > 0 && <Charts session={session} seen={session.seen} />}
          <Lists session={session} seen={session.seen} />
        </>
      )}
    </WorldPage>
  );
}

function Head({ session }: { readonly session: LiveSession }) {
  const { t, i18n } = useTranslation();
  const { history, seen } = session;
  if (!history) return null;
  const year = session.yearAt(seen);
  const a = history.data.aggregates;
  const counts = countLists(session, year);
  let settlements = 0;
  for (const level of history.frameAtIndex(seen).level) if (level !== NO_LEVEL) settlements++;
  const shown = formatYear(i18n, year);
  return (
    <>
      <div className={css['pageHead']}>
        <div>
          <h1>{t('ui.summary.title')}</h1>
          <p className={css['muted']}>
            {seen >= session.endK
              ? t('ui.summary.final', { year: shown })
              : t('ui.summary.until', { year: shown })}
          </p>
        </div>
      </div>
      <FigureRow>
        <Figure
          label={t('ui.summary.population')}
          value={formatPersons(i18n, a.population[seen] ?? 0)}
        />
        <Figure
          label={t('ui.summary.polities')}
          value={formatNumber(i18n, a.polities[seen] ?? 0)}
          note={t('ui.summary.foundedTotal', {
            count: counts.polity,
            total: formatNumber(i18n, counts.polity),
          })}
        />
        <Figure label={t('ui.summary.wars')} value={formatNumber(i18n, counts.war)} />
        <Figure label={t('ui.summary.settlements')} value={formatNumber(i18n, settlements)} />
        <Figure
          label={t('ui.summary.era')}
          value={t(
            `content.era.${Eras.rows[a.era[seen] ?? 0]?.key ?? 'prehistory'}` as 'content.era.prehistory',
          )}
        />
      </FigureRow>
    </>
  );
}

function Charts({ session, seen }: { readonly session: LiveSession; readonly seen: number }) {
  const { t, i18n } = useTranslation();
  const history = session.history;
  const data = useMemo(
    () => history && summarySeries(history.data.aggregates, seen, (k) => session.yearAt(k)),
    [history, session, seen],
  );
  if (!data) return null;
  const population = peakOf(data.population, data.years);
  const polities = peakOf(data.polities, data.years);
  const largest = data.largest.at(-1) ?? 0;
  const count = (value: number) => formatNumber(i18n, Math.round(value));
  const year = (value: number) => formatYear(i18n, value);

  const chart = (
    key: string,
    title: string,
    subtitle: string,
    values: Float64Array,
    color: number,
  ) => {
    const props: ChartProps = {
      kind: 'line',
      title,
      subtitle,
      x: data.years,
      xLabel: t('ui.summary.year'),
      series: [{ key, label: subtitle, values, color }],
      formatX: (x) => formatAxisYear(i18n, x),
      formatValue: count,
      formatAxis: (value) => formatCompact(i18n, value),
      viewLabels: { table: t('ui.summary.viewTable'), chart: t('ui.summary.viewChart') },
    };
    return <Chart key={key} {...props} />;
  };
  return (
    <div className={css['charts']}>
      {chart(
        'population',
        population.atPeak
          ? t('ui.summary.chart.populationPeak', { value: formatCompact(i18n, population.last) })
          : t('ui.summary.chart.populationBelow', {
              pct: formatPercent(i18n, 1 - population.last / population.max),
              year: year(population.maxYear),
            }),
        t('ui.summary.chart.populationUnit'),
        data.population,
        0,
      )}
      {chart(
        'polities',
        polities.max === 0
          ? t('ui.summary.chart.politiesNone')
          : polities.atPeak
            ? t('ui.summary.chart.politiesPeak', { total: count(polities.last) })
            : t('ui.summary.chart.politiesBelow', {
                count: polities.last,
                total: count(polities.last),
                max: count(polities.max),
                year: year(polities.maxYear),
              }),
        t('ui.summary.chart.politiesUnit'),
        data.polities,
        1,
      )}
      {chart(
        'largest',
        largest === 0
          ? t('ui.summary.chart.largestNone')
          : t('ui.summary.chart.largest', {
              pct: formatPercent(i18n, largest / Math.max(1, population.last)),
            }),
        t('ui.summary.chart.largestUnit'),
        data.largest,
        2,
      )}
    </div>
  );
}

type Row = EntityRowsResult['rows'][number];

function Lists({ session, seen }: { readonly session: LiveSession; readonly seen: number }) {
  const { t, i18n } = useTranslation();
  const [list, setList] = useState<ListKind>('polity');
  const counts = countLists(session, session.yearAt(seen));
  const version = session.registry.version;
  const table = useMemo(
    () => entityRows(list, session, seen, t, i18n),
    // version: el registro muta en su lugar; su versión es lo que cambia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list, session, seen, t, i18n, version],
  );
  const columns = useMemo(
    () =>
      table.columns.map((c, i): TableColumn<Row> => ({
        key: c.key,
        label: t(`ui.column.${c.key}` as 'ui.column.name'),
        ...(c.kind && { kind: c.kind }),
        cell: (row) => {
          const cell = row.cells[i];
          return cell?.ref ? (
            <PlainEntityLink entity={cell.ref}>{cell.text}</PlainEntityLink>
          ) : (
            cell?.text
          );
        },
        sort: (row) => row.cells[i]?.sort ?? 0,
      })),
    [table.columns, t],
  );
  const label = t(`ui.kinds.${list}` as 'ui.kinds.polity');
  return (
    <Panel title={t('ui.summary.lists')}>
      <Tabs
        label={t('ui.summary.lists')}
        value={list}
        onChange={setList}
        items={LISTS.map((value) => ({
          value,
          label: t(`ui.kinds.${value}` as 'ui.kinds.polity'),
          count: formatNumber(i18n, counts[value]),
        }))}
      >
        <DataTable
          key={list}
          label={label}
          columns={columns}
          rows={table.rows}
          rowKey={rowKey}
          initialSort={{ key: table.sort, dir: -1 }}
          height={TABLE_HEIGHT_PX}
          empty={<EmptyState title={t('ui.summary.empty')} />}
        />
      </Tabs>
    </Panel>
  );
}

const rowKey = (row: Row) => row.key;
