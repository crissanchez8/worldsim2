import { Chart } from '@ws/ui/charts';
import {
  Breakdown,
  ColorSwatch,
  DataTable,
  EmptyState,
  EntityHeader,
  EntityLink,
  EventList,
  Fact,
  Facts,
  Figure,
  FigureRow,
  InlineList,
  Legend,
  Panel,
  Sparkline,
  type TableColumn,
} from '@ws/ui/components';
import { MapSymbol, SETTLEMENT_SYMBOLS } from '@ws/ui/icons';
import { POLITICAL_PALETTE } from '@ws/ui/tokens';
import { millions, people, yearText } from '../data/format';
import { historyItems, tickerItems, Why } from '../data/mautu';
import { type PolityRow, POLITY_ROWS } from '../data/polities';
import world from '../data/world.json';
import { POLITY, PROVINCE, SETTLEMENT_LEVELS } from '../data/world-real';
import css from '../gallery.module.css';
import type { StoryPage } from '../story';
import { MapModes, MapModesGrouped, TimeDemo } from '../time-demo';

const yearSort = (r: PolityRow) => r.founded;
const COLUMNS: readonly TableColumn<PolityRow>[] = [
  {
    key: 'name',
    label: 'Nombre',
    width: 'minmax(0, 1.4fr)',
    cell: (r) => <EntityLink href="#/ficha">{r.name}</EntityLink>,
    sort: (r) => r.name,
  },
  {
    key: 'founded',
    label: 'Fundación',
    kind: 'date',
    cell: (r) => yearText(r.founded),
    sort: yearSort,
  },
  {
    key: 'ended',
    label: 'Fin',
    kind: 'date',
    cell: (r) => (r.ended === null ? '—' : yearText(r.ended)),
    sort: (r) => r.ended ?? Number.MAX_SAFE_INTEGER,
  },
  {
    key: 'provinces',
    label: 'Provincias',
    kind: 'number',
    cell: (r) => people(r.provinces),
    sort: (r) => r.provinces,
  },
  {
    key: 'population',
    label: 'Población',
    kind: 'number',
    cell: (r) => people(r.population),
    sort: (r) => r.population,
  },
];

const VIEW = { table: 'Ver tabla', chart: 'Ver gráfico' };
const AXES = {
  x: world.years,
  xLabel: 'Año',
  formatX: yearText,
  formatValue: people,
  viewLabels: VIEW,
} as const;

const pages: readonly StoryPage[] = [
  {
    id: 'datos',
    group: 'Datos y dominio',
    title: 'Datos',
    note: 'Los números van a la derecha y alineados por cifra. Un bloque se abre con un filete, no con una caja.',
    stories: [
      {
        name: 'Cifras principales',
        view: (
          <FigureRow>
            <Figure label="Población" value="420.357.589" note="personas">
              <Sparkline values={world.population} />
            </Figure>
            <Figure label="Estados activos" value="73" note="de 256 fundados">
              <Sparkline values={world.polities} />
            </Figure>
            <Figure label="Guerras" value="1016" />
          </FigureRow>
        ),
      },
      {
        name: 'Panel, Facts e InlineList',
        view: (
          <div className={css['stack']}>
            <Panel title="Provincia 401">
              <Facts>
                <Fact label="Asentamiento" note={PROVINCE.settlementLevel}>
                  <EntityLink href="#/ficha">{PROVINCE.settlement}</EntityLink>
                </Fact>
                <Fact label="Población" note={`${PROVINCE.urban} urbana`}>
                  {PROVINCE.population}
                </Fact>
                <Fact label="Conoce">
                  <InlineList>
                    {PROVINCE.knows.map((k) => (
                      <span key={k}>{k}</span>
                    ))}
                  </InlineList>
                </Fact>
              </Facts>
            </Panel>
          </div>
        ),
      },
      {
        name: `DataTable (${POLITY_ROWS.length} estados)`,
        view: (
          <DataTable
            label="Estados"
            columns={COLUMNS}
            rows={POLITY_ROWS}
            rowKey={(r) => r.name}
            initialSort={{ key: 'population', dir: -1 }}
            height={320}
            empty={null}
          />
        ),
      },
      {
        name: 'DataTable sin filas',
        view: (
          <DataTable
            label="Guerras"
            columns={COLUMNS}
            rows={[]}
            rowKey={(r) => r.name}
            height={320}
            empty={<EmptyState title="Todavía no hay estados" />}
          />
        ),
      },
    ],
  },
  {
    id: 'porque',
    group: 'Datos y dominio',
    title: '¿Por qué?',
    note: 'Cada barra es lo que ese término cambió de verdad, en el orden en que lo aplica el motor. Se lee igual sin color: cada renglón dice la operación y la cantidad.',
    stories: [
      { name: 'Multiplica', view: <Whys stats={PROVINCE.why.stats.slice(0, 1)} /> },
      { name: 'Suma', view: <Whys stats={PROVINCE.why.stats.slice(1, 2)} /> },
      {
        name: 'Resta (ejemplo, no sale de una corrida)',
        view: (
          <div className={css['panel']}>
            <Breakdown
              label="Cosecha"
              value="54"
              unit="t por km²"
              base={{ label: 'base', amount: 100, text: '100' }}
              terms={[
                { key: 'drought', source: 'Sequía', op: 'mul', amount: 0.6, text: '× 0,6' },
                { key: 'war', source: 'Guerra', op: 'add', amount: -6, text: '− 6' },
              ]}
            />
          </div>
        ),
      },
      { name: 'En el inspector', view: <Whys stats={POLITY.why.stats} /> },
    ],
  },
  {
    id: 'entidades',
    group: 'Datos y dominio',
    title: 'Entidades y eventos',
    note: 'Todo nombre del mundo es un enlace a su historia. Los eventos dicen qué pasó y, cuando se sabe, por qué.',
    stories: [
      {
        name: 'EntityHeader',
        view: (
          <div className={css['stackWide']}>
            <EntityHeader
              size="page"
              kind="Estado"
              name="Mautu"
              status="activo"
              asOf="1000 d.C."
              emblemSeed={POLITY.colorSeed}
            />
            <EntityHeader
              kind="Estado"
              name="Mautu"
              status="activo"
              emblemSeed={POLITY.colorSeed}
            />
            <EntityHeader
              kind="Gran ciudad"
              name="Maimai"
              status="capital de Mautu"
              symbol={<MapSymbol name="capital" size={24} />}
            />
          </div>
        ),
      },
      {
        name: 'Teletipo',
        view: (
          <EventList
            label="Últimos eventos"
            variant="ticker"
            causeLabel="por"
            items={tickerItems(() => undefined)}
          />
        ),
      },
      {
        name: 'Historia con causas',
        view: (
          <EventList
            label="Historia de Mautu"
            variant="history"
            causeLabel="por"
            items={historyItems(14)}
          />
        ),
      },
    ],
  },
  {
    id: 'tiempo',
    group: 'Datos y dominio',
    title: 'Tiempo',
    note: 'Las eras y los hitos aparecen recién cuando los viste. Flechas: 100 años. Mayúsculas o Re Pág: 1.000.',
    stories: [{ name: 'Controles y línea de tiempo', view: <TimeDemo /> }],
  },
  {
    id: 'graficos',
    group: 'Datos y dominio',
    title: 'Gráficos',
    note: 'El título dice la conclusión y el subtítulo, qué se mide. Se leen con el mouse, con las flechas o como tabla. Datos de la semilla 1.',
    stories: [
      {
        name: 'Línea',
        view: (
          <Chart
            {...AXES}
            kind="line"
            title="La población se multiplica por 47 en casi catorce mil años"
            subtitle="Personas en todo el mundo"
            formatAxis={millions}
            series={[{ key: 'population', label: 'Población', values: world.population }]}
          />
        ),
      },
      {
        name: 'Área apilada',
        view: (
          <Chart
            {...AXES}
            kind="area"
            title="En 1900, 12 de cada 100 personas viven en ciudades"
            subtitle="Personas según dónde viven"
            formatAxis={millions}
            series={[
              { key: 'rural', label: 'Campo', values: world.rural },
              { key: 'urban', label: 'Ciudad', values: world.urban },
            ]}
          />
        ),
      },
      {
        name: 'Barras',
        view: (
          <Chart
            {...AXES}
            kind="bars"
            title="El pico de guerras llega entre 1500 y 1000 a.C."
            subtitle="Guerras declaradas en cada tramo de 500 años (el último llega a 1900 d.C.)"
            x={world.warBins}
            formatAxis={people}
            series={[{ key: 'wars', label: 'Guerras', values: world.wars }]}
          />
        ),
      },
    ],
  },
  {
    id: 'mapa',
    group: 'Datos y dominio',
    title: 'Mapa',
    note: 'Capturas del motor real con el estilo y la paleta finales. Dos estados vecinos nunca comparten color y cada uno conserva el suyo casi siempre.',
    stories: [
      {
        name: 'Modos de mapa',
        view: (
          <div className={css['row']} style={{ alignItems: 'flex-start' }}>
            <div className={css['rail']}>
              <MapModes />
            </div>
            <div className={css['rail']}>
              <MapModesGrouped />
            </div>
          </div>
        ),
      },
      {
        name: 'Leyenda',
        view: (
          <Legend
            items={[
              {
                key: 'state',
                label: 'un color por estado',
                swatch: <ColorSwatch colors={POLITICAL_PALETTE.colors.slice(0, 4)} />,
              },
              ...SETTLEMENT_LEVELS.map((label, i) => ({
                key: label,
                label,
                swatch: <MapSymbol name={SETTLEMENT_SYMBOLS[i] ?? 'village'} />,
              })),
            ]}
          />
        ),
      },
      { name: '3 mundos, 3 fechas', view: <Worlds /> },
      {
        name: '30 mundos medidos',
        view: (
          <Facts>
            <Fact label="Vecinos con el mismo color">0</Fact>
            <Fact label="Estados que nunca cambian de color" note="87,1 % en el peor mundo">
              91,0 %
            </Fact>
            <Fact label="Cambios de color de un estado">4 como máximo</Fact>
          </Facts>
        ),
      },
    ],
  },
];

function Whys({ stats }: { readonly stats: readonly Parameters<typeof Why>[0]['stat'][] }) {
  return (
    <div className={`${css['panel']} ${css['stackWide']}`}>
      {stats.map((s) => (
        <Why key={s.label} stat={s} />
      ))}
    </div>
  );
}

const WORLDS = [
  { id: 1, name: 'Semilla 1, continentes', states: [57, 100, 74] },
  { id: 2, name: 'Semilla 7, archipiélago', states: [70, 69, 63] },
  { id: 3, name: 'Semilla 42, pangea', states: [55, 42, 40] },
] as const;
const DATES = [
  { id: 'a', year: '2501 a.C.' },
  { id: 'b', year: '501 a.C.' },
  { id: 'c', year: '1800 d.C.' },
] as const;

function Worlds() {
  return (
    <div className={css['maps']}>
      {WORLDS.flatMap((w) =>
        DATES.map((d, i) => (
          <figure key={`${w.id}${d.id}`}>
            <img
              src={`maps/atlas-${w.id}${d.id}.jpg`}
              alt={`Mapa político de la ${w.name.toLowerCase()} en ${d.year}`}
              width={1440}
              height={900}
              loading="lazy"
            />
            <figcaption>
              {w.name}. {d.year}, {w.states[i]} estados
            </figcaption>
          </figure>
        )),
      )}
    </div>
  );
}

export default pages;
