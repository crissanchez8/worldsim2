import { AtlasMock } from '../atlas-screen';
import { CreateMock } from '../create-screen';
import { EntityScreen } from '../entity-screen';
import { LiveScreen } from '../live-screen';
import type { StoryPage } from '../story';

const pages: readonly StoryPage[] = [
  { id: 'vivo', group: 'Pantallas', title: 'Vista en vivo', note: '', full: <LiveScreen /> },
  {
    id: 'ficha',
    group: 'Pantallas',
    title: 'Ficha de un estado',
    note: '',
    full: <EntityScreen />,
  },
  {
    id: 'crear',
    group: 'Pantallas',
    title: 'Crear, con génesis (maqueta P3)',
    note: '',
    full: <CreateMock />,
  },
  {
    id: 'atlas',
    group: 'Pantallas',
    title: 'Mapa con rótulos y modos (maqueta P3)',
    note: '',
    full: <AtlasMock />,
  },
];
export default pages;
