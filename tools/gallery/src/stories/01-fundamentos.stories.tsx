import { ColorSwatch, Emblem, RampLegend } from '@ws/ui/components';
import { Icon, ICON_NAMES, MAP_SYMBOL_NAMES, MapSymbol } from '@ws/ui/icons';
import {
  BIOME_COLOR,
  COLOR,
  CONTRAST_PAIRS,
  MIN_CONTRAST,
  MOTION,
  POLITICAL_PALETTE,
  RAMP,
  SERIES_COLOR,
  SPACE,
  TYPE,
} from '@ws/ui/tokens';
import css from '../gallery.module.css';
import type { StoryPage } from '../story';

/** Luminancia relativa y contraste (WCAG 2.2). */
const luminance = (hex: string) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * ([0.2126, 0.7152, 0.0722][i] ?? 0), 0);
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const ratio = (n: number) =>
  `${n.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} : 1`;
/** `focus` → `--focus-…`: el nombre del token en CSS. */
const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const pages: readonly StoryPage[] = [
  {
    id: 'color',
    group: 'Fundamentos',
    title: 'Color',
    note: 'La interfaz es neutra y el color queda para el mapa y los datos. El rojo marca una sola cosa: lo actual o lo elegido.',
    stories: [
      {
        name: 'Interfaz',
        view: (
          <div className={css['grid']}>
            {Object.entries(COLOR).map(([name, hex]) => (
              <div key={name}>
                <div className={css['swatch']} style={{ background: hex }} />
                <p className={css['token']}>{name}</p>
                <p className={css['muted']}>{hex}</p>
              </div>
            ))}
          </div>
        ),
      },
      {
        name: 'Contraste AA',
        view: (
          <table className={css['states']}>
            <thead>
              <tr>
                <th scope="col">Muestra</th>
                <th scope="col">Par</th>
                <th scope="col">Uso</th>
                <th scope="col">Contraste</th>
                <th scope="col">Mínimo</th>
              </tr>
            </thead>
            <tbody>
              {CONTRAST_PAIRS.map((p) => (
                <tr key={`${p.fg}-${p.bg}-${p.use}`}>
                  <td>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '4px 10px',
                        background: COLOR[p.bg],
                        color: COLOR[p.fg],
                        ...(p.kind !== 'text' && { boxShadow: `inset 0 0 0 2px ${COLOR[p.fg]}` }),
                      }}
                    >
                      {p.kind === 'text' ? 'Mautu 1000' : <span aria-hidden="true">&emsp;</span>}
                    </span>
                  </td>
                  <td>
                    {p.fg} / {p.bg}
                  </td>
                  <td>{p.use}</td>
                  <td>{ratio(contrast(COLOR[p.fg], COLOR[p.bg]))}</td>
                  <td>{ratio(MIN_CONTRAST[p.kind])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ),
      },
      {
        name: 'Paleta política',
        view: (
          <div className={css['ramp']}>
            {POLITICAL_PALETTE.colors.map((c) => (
              <span key={c} style={{ background: c }} />
            ))}
          </div>
        ),
      },
      {
        name: 'Rampas de los modos de mapa',
        view: (
          <div className={css['stack']}>
            <RampLegend
              title="Cantidad: gente o cosas"
              colors={RAMP.quantity}
              ticks={['menos', 'más']}
            />
            <RampLegend title="Valor o intensidad" colors={RAMP.value} ticks={['menos', 'más']} />
            <RampLegend
              title="Por debajo y por encima de una referencia"
              colors={RAMP.diverging}
              ticks={['debajo', 'referencia', 'encima']}
            />
          </div>
        ),
      },
      {
        name: 'Series de gráficos y biomas',
        view: (
          <div className={css['stack']}>
            <ColorSwatch colors={SERIES_COLOR} />
            <ColorSwatch colors={Object.values(BIOME_COLOR)} />
          </div>
        ),
      },
    ],
  },
  {
    id: 'tipografia',
    group: 'Fundamentos',
    title: 'Tipografía',
    note: 'Schibsted Grotesk para la interfaz y los datos. Newsreader solo para leer: eventos, fichas y crónica.',
    stories: Object.entries(TYPE).map(([name, t]) => ({
      name: `${name} · ${t.size}/${t.line}`,
      view: (
        <p style={{ font: `var(--type-${kebab(name)})`, maxWidth: 'var(--measure)' }}>
          {name === 'reading'
            ? 'Jawai gobierna Mautu desde 960 d.C. Heredó el estado de Mujailpa, que lo había recibido tres años antes.'
            : 'Mautu, 1000 d.C.'}
        </p>
      ),
    })),
  },
  {
    id: 'espacio-y-movimiento',
    group: 'Fundamentos',
    title: 'Espacio y movimiento',
    note: 'Ocho pasos de espacio. El movimiento comunica un cambio de estado o no existe; con movimiento reducido, todas las duraciones son cero.',
    stories: [
      {
        name: 'Espacio',
        view: (
          <table className={css['states']}>
            <tbody>
              {Object.entries(SPACE).map(([step, px]) => (
                <tr key={step}>
                  <th scope="row">space-{step}</th>
                  <td>{px} px</td>
                  <td>
                    <div style={{ width: px, height: 12, background: COLOR.ink }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ),
      },
      {
        name: 'Movimiento',
        view: <pre className={css['muted']}>{JSON.stringify(MOTION, null, 2)}</pre>,
      },
    ],
  },
  {
    id: 'iconos',
    group: 'Fundamentos',
    title: 'Íconos, símbolos y emblemas',
    note: 'Los íconos son de Lucide, a un solo trazo. Los símbolos del mapa son propios y se leen a 16 px sobre cualquier color. El emblema de cada estado sale de su semilla: siempre el mismo.',
    stories: [
      {
        name: 'Íconos de interfaz',
        view: (
          <div className={css['grid']}>
            {ICON_NAMES.map((n) => (
              <div key={n} className={css['row']}>
                <Icon name={n} />
                <span className={css['muted']}>{n}</span>
              </div>
            ))}
          </div>
        ),
      },
      {
        name: 'Símbolos del mapa',
        view: (
          <div className={css['grid']}>
            {MAP_SYMBOL_NAMES.map((n) => (
              <div key={n} className={css['row']}>
                <MapSymbol name={n} />
                <MapSymbol name={n} size={32} />
                <span className={css['muted']}>{n}</span>
              </div>
            ))}
          </div>
        ),
      },
      {
        name: 'Símbolos sobre la paleta',
        view: (
          <div className={css['ramp']}>
            {POLITICAL_PALETTE.colors.map((c, i) => (
              <span key={c} style={{ background: c, display: 'grid', placeItems: 'center' }}>
                <MapSymbol name={MAP_SYMBOL_NAMES[i % MAP_SYMBOL_NAMES.length] ?? 'village'} />
              </span>
            ))}
          </div>
        ),
      },
      {
        name: 'Emblemas (semillas 1 a 48)',
        view: (
          <div className={css['row']}>
            {Array.from({ length: 48 }, (_, i) => (
              <Emblem key={i} seed={i + 1} width={45} />
            ))}
          </div>
        ),
      },
    ],
  },
];
export default pages;
