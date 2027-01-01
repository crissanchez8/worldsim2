import {
  Badge,
  Breadcrumb,
  Button,
  type ButtonVariant,
  Dialog,
  Disclosure,
  EmptyState,
  EntityLink,
  IconButton,
  Kbd,
  Notice,
  Popover,
  Progress,
  RadioList,
  Segmented,
  Select,
  Skeleton,
  Slider,
  Tabs,
  TextField,
  Tooltip,
  useToast,
} from '@ws/ui/components';
import { useState } from 'react';
import { people } from '../data/format';
import { FactList } from '../data/mautu';
import { POLITY } from '../data/world-real';
import css from '../gallery.module.css';
import type { StoryPage } from '../story';

const VARIANTS: readonly { readonly v: ButtonVariant; readonly label: string }[] = [
  { v: 'primary', label: 'Simular' },
  { v: 'secondary', label: 'Guardar' },
  { v: 'quiet', label: 'Compartir' },
];

function ButtonStates() {
  return (
    <table className={css['states']}>
      <thead>
        <tr>
          <th scope="col">Variante</th>
          <th scope="col">Normal</th>
          <th scope="col">Con ícono</th>
          <th scope="col">Ocupado</th>
          <th scope="col">Deshabilitado</th>
          <th scope="col">Compacto</th>
          <th scope="col">Grande</th>
        </tr>
      </thead>
      <tbody>
        {VARIANTS.map(({ v, label }) => (
          <tr key={v}>
            <th scope="row">{v}</th>
            <td>
              <Button variant={v}>{label}</Button>
            </td>
            <td>
              <Button
                variant={v}
                icon={v === 'quiet' ? 'share' : v === 'primary' ? 'play' : 'save'}
              >
                {label}
              </Button>
            </td>
            <td>
              <Button variant={v} busy>
                {label}
              </Button>
            </td>
            <td>
              <Button variant={v} disabled>
                {label}
              </Button>
            </td>
            <td>
              <Button variant={v} size="compact">
                {label}
              </Button>
            </td>
            <td>
              <Button variant={v} size="large">
                {label}
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SegmentedDemo() {
  const [when, setWhen] = useState('date');
  const [lang, setLang] = useState('es');
  return (
    <div className={css['row']}>
      <Segmented
        label="Momento de los datos"
        value={when}
        onChange={setWhen}
        options={[
          { value: 'date', label: 'A la fecha' },
          { value: 'end', label: 'Al final' },
        ]}
      />
      <Segmented
        label="Idioma"
        size="compact"
        value={lang}
        onChange={setLang}
        options={[
          { value: 'es', label: 'es' },
          { value: 'en', label: 'en' },
        ]}
      />
      <Segmented
        label="Momento, sin terminar la corrida"
        value="date"
        onChange={setWhen}
        options={[
          { value: 'date', label: 'A la fecha' },
          { value: 'end', label: 'Al final', disabled: true },
        ]}
      />
    </div>
  );
}

function FormDemo() {
  const [seed, setSeed] = useState('1');
  const [land, setLand] = useState(30);
  const [map, setMap] = useState('continents');
  const [size, setSize] = useState('medium');
  const [planet, setPlanet] = useState('pangaea');
  const [rain, setRain] = useState(0);
  return (
    <div className={css['stack']}>
      <TextField
        label="Semilla"
        hint="La misma semilla genera siempre el mismo mundo."
        value={seed}
        onChange={setSeed}
        action={
          <Button
            icon="random"
            onClick={() => {
              setSeed(String((Number(seed) * 48271 + 11) % 100000));
            }}
          >
            Otra al azar
          </Button>
        }
      />
      <Select
        label="Tipo de mapa"
        value={map}
        onChange={setMap}
        options={[
          { value: 'continents', label: 'Continentes' },
          { value: 'pangaea', label: 'Pangea' },
          { value: 'archipelago', label: 'Archipiélago' },
        ]}
      />
      <Slider
        label="Tierra"
        hint="Parte del planeta que no es mar. La Tierra tiene 29 %."
        value={land}
        min={20}
        max={50}
        step={1}
        format={(v) => `${v} %`}
        onChange={setLand}
      />
      <RadioList
        label="Tamaño"
        value={size}
        onChange={setSize}
        options={[
          { value: 'small', label: 'Chico', note: '400 provincias' },
          { value: 'medium', label: 'Mediano', note: '1.500 provincias' },
          { value: 'large', label: 'Grande', note: 'llega más adelante', disabled: true },
        ]}
      />
      <RadioList
        label="Planeta"
        notes="below"
        value={planet}
        onChange={setPlanet}
        options={[
          {
            value: 'pangaea',
            label: 'Pangea joven',
            note: 'Un solo continente, con montañas altas y el centro seco.',
          },
          { value: 'ice', label: 'Era de hielo', note: 'Costas muy recortadas y 3 °C menos.' },
        ]}
      />
      <Disclosure label="Ajustar a mano">
        <Slider
          label="Lluvia"
          value={rain}
          min={-40}
          max={40}
          step={10}
          format={(v) => `${v} %`}
          onChange={setRain}
        />
      </Disclosure>
    </div>
  );
}

function ToastDemo() {
  const toast = useToast();
  return (
    <div className={css['row']}>
      <Button
        icon="save"
        onClick={() => {
          toast('Guardado hasta 1000 d.C.');
        }}
      >
        Guardar
      </Button>
      <Button
        icon="copy"
        onClick={() => {
          toast('No se pudo copiar el link', 'error');
        }}
      >
        Copiar con error
      </Button>
    </div>
  );
}

function TabsDemo() {
  const [tab, setTab] = useState('polities');
  return (
    <Tabs
      label="Entidades"
      value={tab}
      onChange={setTab}
      items={[
        { value: 'polities', label: 'Estados', count: '256' },
        { value: 'settlements', label: 'Asentamientos', count: people(1256) },
        { value: 'wars', label: 'Guerras', count: people(1016) },
      ]}
    >
      <p>Acá va el contenido de la pestaña elegida.</p>
    </Tabs>
  );
}

const pages: readonly StoryPage[] = [
  {
    id: 'botones',
    group: 'Componentes',
    title: 'Botones y opciones',
    note: 'Una sola acción principal por pantalla. El texto dice qué va a pasar; el ícono solo queda para acciones universales como cerrar o plegar.',
    stories: [
      { name: 'Button', view: <ButtonStates /> },
      {
        name: 'IconButton',
        view: (
          <div className={css['row']}>
            <IconButton icon="close" label="Cerrar" />
            <IconButton icon="back" label="Volver" />
            <IconButton icon="collapse" label="Plegar panel" />
            <IconButton icon="help" label="Atajos de teclado" disabled />
          </div>
        ),
      },
      { name: 'Segmented', view: <SegmentedDemo /> },
    ],
  },
  {
    id: 'formulario',
    group: 'Componentes',
    title: 'Formulario',
    note: 'El rótulo siempre a la vista, la ayuda debajo y el error al lado del campo que falló.',
    stories: [
      { name: 'Crear un mundo', view: <FormDemo /> },
      {
        name: 'Error, deshabilitado y solo lectura',
        view: (
          <div className={css['stack']}>
            <TextField
              label="Semilla con error"
              value="1.5"
              error="La semilla tiene que ser un número entero."
            />
            <TextField label="Semilla fija" value="1" disabled />
            <TextField
              label="Link del mundo"
              value="https://worldsim2.pages.dev/mundo?seed=1"
              readOnly
              action={<Button icon="copy">Copiar</Button>}
            />
            <Slider
              label="Tierra, fija"
              value={30}
              min={20}
              max={50}
              step={1}
              format={(v) => `${v} %`}
              onChange={() => undefined}
              disabled
            />
          </div>
        ),
      },
    ],
  },
  {
    id: 'superposiciones',
    group: 'Componentes',
    title: 'Lo que flota',
    note: 'Primero se intenta en la misma superficie. El popover no bloquea; el diálogo es el último recurso. Escape cierra todos y el foco vuelve a donde estaba.',
    stories: [
      {
        name: 'Popover',
        view: (
          <Popover
            title="Compartir este mundo"
            closeLabel="Cerrar"
            trigger={<Button icon="share">Compartir</Button>}
          >
            <TextField
              label="Link"
              hint="Quien lo abra ve exactamente la misma historia."
              value="https://worldsim2.pages.dev/mundo?seed=1"
              readOnly
            />
          </Popover>
        ),
      },
      {
        name: 'Dialog',
        view: (
          <Dialog
            title="Borrar la partida guardada"
            closeLabel="Cerrar"
            trigger={<Button>Borrar partida</Button>}
            cancelLabel="Cancelar"
            actions={<Button variant="primary">Borrar</Button>}
          >
            <p>Se borra la semilla 1 guardada en este navegador. No se puede deshacer.</p>
          </Dialog>
        ),
      },
      {
        name: 'Tooltip',
        view: (
          <Tooltip text="Vuelve a simular desde el último guardado">
            <Button>Continuar</Button>
          </Tooltip>
        ),
      },
      {
        name: 'Tarjeta de entidad',
        view: (
          <p>
            El estado más extenso en 1000 d.C. es{' '}
            <EntityLink
              href="#/ficha"
              preview={{
                kind: 'Estado',
                name: POLITY.name,
                emblemSeed: POLITY.colorSeed,
                facts: <FactList facts={POLITY.facts.slice(0, 4)} />,
              }}
            >
              Mautu
            </EntityLink>{' '}
            (pasá el mouse o enfocá el nombre).
          </p>
        ),
      },
    ],
  },
  {
    id: 'avisos',
    group: 'Componentes',
    title: 'Avisos y estados',
    note: 'Cada mensaje dice qué pasó y qué se puede hacer. El tono nunca depende solo del color: siempre lleva ícono y texto.',
    stories: [
      {
        name: 'Notice',
        view: (
          <div className={css['stackWide']}>
            <Notice tone="info">
              Estás viendo un mundo compartido: se simula entero al abrirlo.
            </Notice>
            <Notice tone="success">El mundo coincide con el original.</Notice>
            <Notice
              tone="warning"
              action={
                <Button size="compact" variant="quiet">
                  Ver detalles
                </Button>
              }
            >
              El link es de otra versión del motor: la historia puede ser distinta.
            </Notice>
            <Notice tone="error">No hay espacio en el navegador para guardar esta partida.</Notice>
          </div>
        ),
      },
      {
        name: 'Progress',
        view: (
          <div className={css['stack']}>
            <Progress label="Simulando la historia" value={62} max={100} valueText="62 %" />
            <Progress label="Generando el planeta" value={null} max={100} />
          </div>
        ),
      },
      {
        name: 'Skeleton',
        view: (
          <div className={css['stack']}>
            <Skeleton lines={5} label="Cargando la ficha" />
          </div>
        ),
      },
      {
        name: 'Vacío y error',
        view: (
          <div className={css['pair']}>
            <EmptyState title="Todavía no hay guerras" action={<Button>Volver al mapa</Button>}>
              <p>La primera se declara cuando dos estados vecinos entran en conflicto.</p>
            </EmptyState>
            <EmptyState
              tone="error"
              title="No se pudo leer el archivo"
              action={<Button>Elegir otro archivo</Button>}
            >
              <p>El .wsim está incompleto. Volvé a exportarlo desde el mundo original.</p>
            </EmptyState>
          </div>
        ),
      },
      {
        name: 'Badge y Kbd',
        view: (
          <div className={css['row']}>
            <Badge>activo</Badge>
            <Badge tone="warning">en guerra</Badge>
            <Badge tone="success">en paz</Badge>
            <Badge tone="error">caído</Badge>
            <Kbd>Espacio</Kbd>
            <Kbd>?</Kbd>
          </div>
        ),
      },
      { name: 'Toast', view: <ToastDemo /> },
    ],
  },
  {
    id: 'navegacion',
    group: 'Componentes',
    title: 'Navegación',
    note: 'Pestañas para ver otro grupo en el mismo lugar; migas para saber dónde estás.',
    stories: [
      { name: 'Tabs', view: <TabsDemo /> },
      {
        name: 'Breadcrumb',
        view: (
          <Breadcrumb
            label="Migas"
            links={[
              <a key="w" href="#/vivo">
                Semilla 1
              </a>,
              <a key="p" href="#/datos">
                Estados
              </a>,
            ]}
            current="Mautu"
          />
        ),
      },
    ],
  },
];
export default pages;
