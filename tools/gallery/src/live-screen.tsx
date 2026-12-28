// La vista en vivo armada SOLO con el Design System (maqueta de alta fidelidad del checkpoint 2),
// sobre un render real de la semilla 1 en 1000 d.C.
import {
  Button,
  ButtonLink,
  ColorSwatch,
  Dialog,
  EntityHeader,
  EventList,
  IconButton,
  Kbd,
  Legend,
  Panel,
} from '@ws/ui/components';
import { MapSymbol, SETTLEMENT_SYMBOLS } from '@ws/ui/icons';
import { DateReadout, LiveShell, TopBar, WorldTitle } from '@ws/ui/layout';
import { POLITICAL_PALETTE } from '@ws/ui/tokens';
import { useEffect, useState } from 'react';
import { yearOfK } from './data/format';
import { FactList, tickerItems, Why } from './data/mautu';
import vivo from './data/vivo.json';
import { ERAS, POLITY, SETTLEMENT_LEVELS, TIMELINE, WORLD } from './data/world-real';
import css from './gallery.module.css';
import { MapModes, TimeDemo } from './time-demo';

const SHORTCUTS = [
  { keys: ['Espacio'], does: 'Pausar o seguir' },
  { keys: ['1', '2', '3', '4'], does: 'Elegir la velocidad' },
  { keys: ['M'], does: 'Pasar al siguiente modo de mapa' },
  { keys: ['←', '→'], does: 'Moverse 100 años' },
  { keys: ['⇧', '←', '→'], does: 'Moverse 1.000 años' },
  { keys: ['['], does: 'Plegar los modos de mapa' },
  { keys: ['Esc'], does: 'Cerrar la ficha' },
  { keys: ['?'], does: 'Ver estos atajos' },
] as const;

/** Desde qué nivel se dibuja el símbolo a esta distancia (ciudad); la capital, siempre. */
const MIN_LEVEL = 2;
type Settlement = readonly [x: number, y: number, level: number, capital: boolean, name: string];

function RealMap({ onSelect }: { readonly onSelect: () => void }) {
  const shown = (vivo.settlements as unknown as Settlement[]).filter(
    ([, , level, capital]) => capital || level >= MIN_LEVEL,
  );
  return (
    // La maqueta abre la única ficha que tiene; en la app, el clic elige lo que hay debajo.
    <svg
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Mapa político en 1000 d.C."
      className={css['map']}
      onClick={onSelect}
    >
      <image href="maps/vivo.jpg" width={1440} height={900} />
      {shown.map(([x, y, level, capital]) => (
        <g key={`${x}-${y}`} transform={`translate(${x - 8} ${y - 8})`}>
          <MapSymbol name={capital ? 'capital' : (SETTLEMENT_SYMBOLS[level] ?? 'village')} />
        </g>
      ))}
    </svg>
  );
}

export function LiveScreen() {
  const [k, setK] = useState<number>(WORLD.k);
  const [rail, setRail] = useState(true);
  const [selected, setSelected] = useState(true);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '?') setHelp(true);
      else if (e.key === '[') setRail((v) => !v);
      else if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) setSelected(false);
    };
    // En captura: hay que mirar si había un diálogo ANTES de que esta misma tecla lo cierre.
    window.addEventListener('keydown', onKey, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKey, { capture: true });
    };
  }, []);

  const band = TIMELINE.bands.findLast((b) => b.from <= k);
  return (
    <LiveShell
      topBar={
        <TopBar
          title={<WorldTitle heading name={WORLD.title} details={WORLD.params} />}
          center={<DateReadout year={yearOfK(k)} era={ERAS[band?.era ?? 0] ?? ''} />}
          actions={
            <>
              <ButtonLink href="#/datos" variant="quiet" icon="summary">
                Resumen
              </ButtonLink>
              <Button variant="quiet" icon="save">
                Guardar
              </Button>
              <Button variant="quiet" icon="share">
                Compartir
              </Button>
              <Dialog
                title="Atajos de teclado"
                closeLabel="Cerrar"
                open={help}
                onOpenChange={setHelp}
                trigger={<IconButton icon="help" label="Atajos de teclado" />}
              >
                <table className={css['states']}>
                  <tbody>
                    {SHORTCUTS.map((s) => (
                      <tr key={s.does}>
                        <th scope="row">{s.does}</th>
                        <td>
                          <span className={css['row']}>
                            {s.keys.map((key) => (
                              <Kbd key={key}>{key}</Kbd>
                            ))}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Dialog>
            </>
          }
        />
      }
      map={
        <RealMap
          onSelect={() => {
            setSelected(true);
          }}
        />
      }
      rail={{
        label: 'Modo de mapa',
        open: rail,
        onToggle: () => {
          setRail((v) => !v);
        },
        toggleLabel: rail ? 'Plegar los modos de mapa' : 'Mostrar los modos de mapa',
        children: (
          <>
            <MapModes />
            <Legend
              items={[
                {
                  key: 'state',
                  label: 'un color por estado',
                  swatch: <ColorSwatch colors={POLITICAL_PALETTE.colors.slice(5, 9)} />,
                },
                { key: 'capital', label: 'Capital', swatch: <MapSymbol name="capital" /> },
                ...SETTLEMENT_LEVELS.slice(MIN_LEVEL).map((label, i) => ({
                  key: label,
                  label,
                  swatch: <MapSymbol name={SETTLEMENT_SYMBOLS[i + MIN_LEVEL] ?? 'city'} />,
                })),
              ]}
            />
          </>
        ),
      }}
      inspector={
        selected
          ? {
              label: 'Inspector',
              children: (
                <>
                  <div className={css['inspectorHead']}>
                    <EntityHeader
                      kind={POLITY.kind}
                      name={POLITY.name}
                      status={POLITY.status}
                      emblemSeed={POLITY.colorSeed}
                    />
                    <IconButton
                      icon="close"
                      label="Cerrar la ficha"
                      onClick={() => {
                        setSelected(false);
                      }}
                    />
                  </div>
                  <FactList facts={POLITY.facts} />
                  <div>
                    <ButtonLink href="#/ficha" icon="open">
                      Abrir la ficha
                    </ButtonLink>
                  </div>
                  <Panel title="¿Por qué?" level={3}>
                    <div className={css['stackWide']}>
                      {POLITY.why.stats.map((s) => (
                        <Why key={s.label} stat={s} level={4} />
                      ))}
                    </div>
                  </Panel>
                </>
              ),
            }
          : null
      }
      bottomLabel="Tiempo"
      bottom={
        <>
          <TimeDemo k={k} onScrub={setK} />
          <EventList
            label="Teletipo"
            variant="ticker"
            causeLabel="por"
            items={tickerItems(() => {
              setSelected(true);
            })}
          />
        </>
      }
    />
  );
}
